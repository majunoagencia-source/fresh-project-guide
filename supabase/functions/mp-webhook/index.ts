import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[MP-WEBHOOK] ${step}${detailsStr}`);
};

// Plan hierarchy for upgrade detection
const PLAN_RANK: Record<string, number> = {
  free: 0,
  mensal: 1,
  semestral: 2,
  anual: 3,
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ ok: true, message: "Webhook endpoint active. Use POST." }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  }

  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } }
  );

  try {
    logStep("Webhook received", { method: req.method, url: req.url });

    const mpToken = Deno.env.get("MERCADOPAGO_ACCESS_TOKEN");
    if (!mpToken) throw new Error("MERCADOPAGO_ACCESS_TOKEN is not set");

    // Validate webhook signature if secret is configured
    const webhookSecret = Deno.env.get("MP_WEBHOOK_SECRET");
    if (webhookSecret) {
      const xSignature = req.headers.get("x-signature");
      const xRequestId = req.headers.get("x-request-id");
      
      if (xSignature && xRequestId) {
        logStep("Signature validation", { xRequestId, hasSignature: !!xSignature });
        const parts = Object.fromEntries(
          xSignature.split(",").map((p: string) => {
            const [k, v] = p.split("=");
            return [k.trim(), v.trim()];
          })
        );

        if (parts.ts && parts.v1) {
          const url = new URL(req.url);
          const dataId = url.searchParams.get("data.id") || "";
          const manifest = `id:${dataId};request-id:${xRequestId};ts:${parts.ts};`;
          
          const key = await crypto.subtle.importKey(
            "raw",
            new TextEncoder().encode(webhookSecret),
            { name: "HMAC", hash: "SHA-256" },
            false,
            ["sign"]
          );
          const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(manifest));
          const computedHash = Array.from(new Uint8Array(signature))
            .map((b) => b.toString(16).padStart(2, "0"))
            .join("");

          if (computedHash !== parts.v1) {
            logStep("Signature mismatch - rejecting");
            return new Response(JSON.stringify({ error: "Invalid signature" }), {
              headers: { ...corsHeaders, "Content-Type": "application/json" },
              status: 401,
            });
          }
          logStep("Signature validated successfully");
        }
      }
    }

    const body = await req.json();
    logStep("Webhook body", body);

    const { type, data: notifData, action } = body;

    // Accept subscription_preapproval, preapproval, and payment types
    const acceptedTypes = ["subscription_preapproval", "preapproval", "subscription_authorized_payment"];
    if (!acceptedTypes.includes(type)) {
      logStep("Ignoring notification type", { type, action });
      return new Response(JSON.stringify({ ok: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    const preapprovalId = notifData?.id;
    if (!preapprovalId) {
      logStep("No preapproval ID in notification");
      return new Response(JSON.stringify({ ok: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    // Fetch the preapproval details from MP
    const mpResponse = await fetch(`https://api.mercadopago.com/preapproval/${preapprovalId}`, {
      headers: { "Authorization": `Bearer ${mpToken}` },
    });

    const sub = await mpResponse.json();
    logStep("Preapproval details", {
      id: sub.id,
      status: sub.status,
      payer_email: sub.payer_email,
      external_reference: sub.external_reference,
      frequency: sub.auto_recurring?.frequency,
    });

    if (!mpResponse.ok) {
      throw new Error(`MP API error: ${JSON.stringify(sub)}`);
    }

    // Find user: prefer external_reference (user_id), fallback to email
    let userId: string | null = null;

    if (sub.external_reference) {
      const { data: profile } = await supabaseClient
        .from("profiles")
        .select("id, plan_type, status")
        .eq("id", sub.external_reference)
        .single();
      
      if (profile) {
        userId = profile.id;
        logStep("User found by external_reference", { userId, currentPlan: profile.plan_type, currentStatus: profile.status });
      }
    }

    // Fallback: search by email
    if (!userId && sub.payer_email) {
      const { data: profiles } = await supabaseClient
        .from("profiles")
        .select("id, plan_type, status")
        .eq("email", sub.payer_email);

      if (profiles && profiles.length > 0) {
        userId = profiles[0].id;
        logStep("User found by email", { userId, email: sub.payer_email });
      }
    }

    if (!userId) {
      logStep("No user found", { external_reference: sub.external_reference, email: sub.payer_email });
      return new Response(JSON.stringify({ ok: true, message: "No matching user" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    if (sub.status === "authorized") {
      const frequency = sub.auto_recurring?.frequency || 1;
      let newPlanType = "mensal";
      if (frequency === 6) newPlanType = "semestral";
      else if (frequency === 12) newPlanType = "anual";

      const subscriptionEnd = sub.next_payment_date || null;

      // Get current profile to check for upgrade
      const { data: currentProfile } = await supabaseClient
        .from("profiles")
        .select("plan_type, status")
        .eq("id", userId)
        .single();

      const currentRank = PLAN_RANK[currentProfile?.plan_type || "free"] || 0;
      const newRank = PLAN_RANK[newPlanType] || 0;

      logStep("Plan comparison", { 
        currentPlan: currentProfile?.plan_type, 
        newPlan: newPlanType,
        currentRank, 
        newRank,
        isUpgrade: newRank >= currentRank 
      });

      // Always update if new plan rank >= current (handles upgrades and same-plan renewals)
      if (newRank >= currentRank) {
        const { error: updateError } = await supabaseClient
          .from("profiles")
          .update({
            status: "aprovado",
            plan_type: newPlanType,
            plan_expires_at: subscriptionEnd,
            active: true,
          })
          .eq("id", userId);

        if (updateError) {
          logStep("ERROR updating profile", { error: updateError });
        } else {
          logStep("Profile upgraded successfully", { userId, from: currentProfile?.plan_type, to: newPlanType, subscriptionEnd });
        }
      } else {
        logStep("Skipping downgrade", { current: currentProfile?.plan_type, new: newPlanType });
      }
    } else if (sub.status === "cancelled" || sub.status === "paused") {
      logStep("Subscription inactive", { status: sub.status, userId });
      // Optionally downgrade - but don't immediately remove access
    }

    return new Response(JSON.stringify({ ok: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logStep("ERROR", { message: errorMessage });
    return new Response(JSON.stringify({ error: errorMessage }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
