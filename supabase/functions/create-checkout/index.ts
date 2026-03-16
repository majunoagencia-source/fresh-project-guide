import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[CREATE-CHECKOUT] ${step}${detailsStr}`);
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_ANON_KEY") ?? ""
  );

  try {
    logStep("Function started");

    const mpToken = Deno.env.get("MERCADOPAGO_ACCESS_TOKEN");
    if (!mpToken) throw new Error("MERCADOPAGO_ACCESS_TOKEN is not set");

    const authHeader = req.headers.get("Authorization")!;
    const token = authHeader.replace("Bearer ", "");
    const { data } = await supabaseClient.auth.getUser(token);
    const user = data.user;
    if (!user?.email) throw new Error("User not authenticated or email not available");
    logStep("User authenticated", { email: user.email });

    const { planKey } = await req.json();
    if (!planKey) throw new Error("planKey is required");
    logStep("Plan key received", { planKey });

    // Plan configuration
    const plans: Record<string, { reason: string; amount: number; frequency: number; frequencyType: string }> = {
      mensal: { reason: "CriArte - Plano Mensal", amount: 29.90, frequency: 1, frequencyType: "months" },
      semestral: { reason: "CriArte - Plano Semestral", amount: 149.90, frequency: 6, frequencyType: "months" },
      anual: { reason: "CriArte - Plano Anual", amount: 249.90, frequency: 12, frequencyType: "months" },
    };

    const plan = plans[planKey];
    if (!plan) throw new Error("Invalid plan key");

    const origin = req.headers.get("origin") || "https://fresh-project-guide.lovable.app";

    // Create a subscription (preapproval) directly without a plan
    const response = await fetch("https://api.mercadopago.com/preapproval", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${mpToken}`,
      },
      body: JSON.stringify({
        reason: plan.reason,
        auto_recurring: {
          frequency: plan.frequency,
          frequency_type: "months",
          transaction_amount: plan.amount,
          currency_id: "BRL",
        },
        payer_email: user.email,
        back_url: `${origin}/pricing?checkout=success`,
        status: "pending",
      }),
    });

    const result = await response.json();
    logStep("MP response", { status: response.status, id: result.id });

    if (!response.ok) {
      throw new Error(`Mercado Pago error [${response.status}]: ${JSON.stringify(result)}`);
    }

    return new Response(JSON.stringify({ url: result.init_point, subscriptionId: result.id }), {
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
