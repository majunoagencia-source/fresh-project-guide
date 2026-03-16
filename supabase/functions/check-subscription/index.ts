import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[CHECK-SUBSCRIPTION] ${step}${detailsStr}`);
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
    logStep("Function started");

    const mpToken = Deno.env.get("MERCADOPAGO_ACCESS_TOKEN");
    if (!mpToken) throw new Error("MERCADOPAGO_ACCESS_TOKEN is not set");

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("No authorization header provided");

    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userError } = await supabaseClient.auth.getUser(token);
    if (userError) throw new Error(`Authentication error: ${userError.message}`);
    const user = userData.user;
    if (!user?.email) throw new Error("User not authenticated or email not available");
    logStep("User authenticated", { userId: user.id, email: user.email });

    // Search for active subscriptions by external_reference (user ID) first
    let response = await fetch(
      `https://api.mercadopago.com/preapproval/search?external_reference=${user.id}&status=authorized`,
      { headers: { "Authorization": `Bearer ${mpToken}` } }
    );
    let result = await response.json();
    logStep("MP search by external_reference", { status: response.status, total: result.results?.length });

    // Fallback to email search if no results
    if (!result.results || result.results.length === 0) {
      response = await fetch(
        `https://api.mercadopago.com/preapproval/search?payer_email=${encodeURIComponent(user.email)}&status=authorized`,
        { headers: { "Authorization": `Bearer ${mpToken}` } }
      );
      result = await response.json();
      logStep("MP search by email fallback", { status: response.status, total: result.results?.length });
    }

    if (!response.ok) {
      throw new Error(`Mercado Pago error [${response.status}]: ${JSON.stringify(result)}`);
    }

    const activeSubscriptions = result.results?.filter(
      (sub: any) => sub.status === "authorized"
    ) || [];

    const hasActiveSub = activeSubscriptions.length > 0;
    let planType = null;
    let subscriptionEnd = null;

    if (hasActiveSub) {
      // If multiple active subs, pick the one with the highest frequency (best plan)
      const sub = activeSubscriptions.sort((a: any, b: any) => 
        (b.auto_recurring?.frequency || 1) - (a.auto_recurring?.frequency || 1)
      )[0];
      
      const frequency = sub.auto_recurring?.frequency || 1;
      
      if (frequency === 1) planType = "mensal";
      else if (frequency === 6) planType = "semestral";
      else if (frequency === 12) planType = "anual";
      else planType = "mensal";

      subscriptionEnd = sub.next_payment_date || null;
      
      logStep("Active subscription found", { id: sub.id, planType, frequency, subscriptionEnd });

      // Update profile - always update to best active plan
      await supabaseClient
        .from("profiles")
        .update({
          status: "aprovado",
          plan_type: planType,
          plan_expires_at: subscriptionEnd,
          active: true,
        })
        .eq("id", user.id);
      logStep("Profile updated to plan", { planType });
    } else {
      logStep("No active subscription found");
    }

    return new Response(JSON.stringify({
      subscribed: hasActiveSub,
      plan_type: planType,
      subscription_end: subscriptionEnd,
    }), {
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
