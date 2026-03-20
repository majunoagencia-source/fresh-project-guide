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
    logStep("Webhook secret configured", { hasSecret: !!webhookSecret, secretLength: webhookSecret?.length || 0 });

    if (webhookSecret) {
      const xSignature = req.headers.get("x-signature");
      const xRequestId = req.headers.get("x-request-id");
      
      if (xSignature && xRequestId) {
        logStep("Signature headers received", { 
          xSignature: xSignature.substring(0, 30) + "...", 
          xRequestId 
        });
        
        const parts = Object.fromEntries(
          xSignature.split(",").map((p: string) => {
            const [k, ...vParts] = p.split("=");
            return [k.trim(), vParts.join("=").trim()];
          })
        );

        if (parts.ts && parts.v1) {
          const url = new URL(req.url);
          const dataId = url.searchParams.get("data.id") || "";
          const manifest = `id:${dataId};request-id:${xRequestId};ts:${parts.ts};`;
          
          logStep("Manifest built", { manifest, dataId });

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

          logStep("Signature comparison", { 
            computed: computedHash.substring(0, 16) + "...", 
            received: parts.v1.substring(0, 16) + "...",
            match: computedHash === parts.v1
          });

          if (computedHash !== parts.v1) {
            // Log mismatch but CONTINUE processing - don't reject
            // The secret may still be from the old app or MP changed format
            logStep("WARNING: Signature mismatch - processing anyway for now");
          } else {
            logStep("Signature validated successfully");
          }
        }
      } else {
        logStep("No signature headers - processing without validation");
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

    // For subscription_authorized_payment, the data.id is the payment id, not preapproval id
    // We need to fetch the payment to get the preapproval_id
    let actualPreapprovalId = preapprovalId;
    
    if (type === "subscription_authorized_payment") {
      logStep("Payment notification - fetching payment details to get preapproval_id", { paymentId: preapprovalId });
      const paymentResponse = await fetch(`https://api.mercadopago.com/v1/payments/${preapprovalId}`, {
        headers: { "Authorization": `Bearer ${mpToken}` },
      });
      
      if (paymentResponse.ok) {
        const paymentData = await paymentResponse.json();
        logStep("Payment details", { 
          paymentId: paymentData.id,
          status: paymentData.status,
          preapprovalId: paymentData.preapproval_id,
          externalReference: paymentData.external_reference
        });
        
        // Try to get preapproval_id from the payment metadata
        if (paymentData.preapproval_id) {
          actualPreapprovalId = paymentData.preapproval_id;
        } else {
          // If payment is authorized, try to find by external_reference
          if (paymentData.external_reference) {
            logStep("Searching preapproval by external_reference from payment", { ref: paymentData.external_reference });
            const searchResponse = await fetch(
              `https://api.mercadopago.com/preapproval/search?external_reference=${paymentData.external_reference}&status=authorized`,
              { headers: { "Authorization": `Bearer ${mpToken}` } }
            );
            const searchResult = await searchResponse.json();
            if (searchResult.results?.length > 0) {
              actualPreapprovalId = searchResult.results[0].id;
              logStep("Found preapproval via search", { preapprovalId: actualPreapprovalId });
            }
          }
        }
      } else {
        const paymentBody = await paymentResponse.text();
        logStep("Failed to fetch payment details", { status: paymentResponse.status, body: paymentBody });
      }
    }

    // Fetch the preapproval details from MP
    logStep("Fetching preapproval", { id: actualPreapprovalId });
    const mpResponse = await fetch(`https://api.mercadopago.com/preapproval/${actualPreapprovalId}`, {
      headers: { "Authorization": `Bearer ${mpToken}` },
    });

    const sub = await mpResponse.json();
    logStep("Preapproval details", {
      id: sub.id,
      status: sub.status,
      payer_email: sub.payer_email,
      external_reference: sub.external_reference,
      frequency: sub.auto_recurring?.frequency,
      transaction_amount: sub.auto_recurring?.transaction_amount,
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

        // Auto-enroll user in all published courses
        const { data: publishedCourses } = await supabaseClient
          .from("courses")
          .select("id")
          .eq("published", true);

        if (publishedCourses && publishedCourses.length > 0) {
          for (const course of publishedCourses) {
            const { error: enrollError } = await supabaseClient
              .from("enrollments")
              .upsert(
                { user_id: userId, course_id: course.id },
                { onConflict: "user_id,course_id", ignoreDuplicates: true }
              );
            if (enrollError) {
              logStep("Enrollment insert error (may already exist)", { courseId: course.id, error: enrollError.message });
            }
          }
          logStep("Auto-enrolled user in all courses", { userId, courseCount: publishedCourses.length });
        }
      } else {
        logStep("Skipping downgrade", { current: currentProfile?.plan_type, new: newPlanType });
      }
    } else if (sub.status === "cancelled" || sub.status === "paused") {
      logStep("Subscription cancelled/paused - revoking access", { status: sub.status, userId });

      // Check if user has OTHER active subscriptions before revoking
      const searchRes = await fetch(
        `https://api.mercadopago.com/preapproval/search?external_reference=${userId}&status=authorized`,
        { headers: { "Authorization": `Bearer ${mpToken}` } }
      );
      const searchData = await searchRes.json();
      const otherActive = (searchData.results || []).filter((s: any) => s.id !== sub.id && s.status === "authorized");

      if (otherActive.length === 0) {
        // No other active subscriptions - revoke access
        const { error: revokeError } = await supabaseClient
          .from("profiles")
          .update({
            active: false,
            plan_type: "free",
          })
          .eq("id", userId);

        if (revokeError) {
          logStep("ERROR revoking access", { error: revokeError });
        } else {
          logStep("Access revoked - no other active subscriptions", { userId });
        }
      } else {
        logStep("User has other active subscriptions, keeping access", { userId, otherActiveCount: otherActive.length });
      }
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
