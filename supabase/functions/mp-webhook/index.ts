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

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } }
  );

  try {
    logStep("Webhook received", { method: req.method });

    const mpToken = Deno.env.get("MERCADOPAGO_ACCESS_TOKEN");
    if (!mpToken) throw new Error("MERCADOPAGO_ACCESS_TOKEN is not set");

    const body = await req.json();
    logStep("Webhook body", body);

    // MP sends different notification types
    const { type, action, data: notifData } = body;

    // We care about preapproval (subscription) updates
    if (type !== "subscription_preapproval" && type !== "preapproval") {
      logStep("Ignoring notification type", { type });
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
    logStep("Preapproval details", { id: sub.id, status: sub.status, payer_email: sub.payer_email });

    if (!mpResponse.ok) {
      throw new Error(`MP API error: ${JSON.stringify(sub)}`);
    }

    const payerEmail = sub.payer_email;
    if (!payerEmail) {
      logStep("No payer email found");
      return new Response(JSON.stringify({ ok: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    // Find user by email
    const { data: profiles } = await supabaseClient
      .from("profiles")
      .select("id")
      .eq("email", payerEmail);

    if (!profiles || profiles.length === 0) {
      logStep("No profile found for email", { payerEmail });
      return new Response(JSON.stringify({ ok: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    const userId = profiles[0].id;

    if (sub.status === "authorized") {
      // Active subscription - determine plan type
      const frequency = sub.auto_recurring?.frequency || 1;
      let planType = "mensal";
      if (frequency === 6) planType = "semestral";
      else if (frequency === 12) planType = "anual";

      const subscriptionEnd = sub.next_payment_date || null;

      await supabaseClient
        .from("profiles")
        .update({
          status: "aprovado",
          plan_type: planType,
          plan_expires_at: subscriptionEnd,
          active: true,
        })
        .eq("id", userId);

      logStep("Profile activated", { userId, planType });
    } else if (sub.status === "cancelled" || sub.status === "paused") {
      logStep("Subscription inactive", { status: sub.status, userId });
      // Optionally deactivate - but keep plan_type for reference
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

