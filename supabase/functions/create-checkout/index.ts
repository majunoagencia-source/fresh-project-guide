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

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

  const supabaseClient = createClient(supabaseUrl, supabaseAnonKey);
  const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

  try {
    logStep("Function started");

    const mpToken = Deno.env.get("MERCADOPAGO_ACCESS_TOKEN");
    if (!mpToken) throw new Error("MERCADOPAGO_ACCESS_TOKEN is not set");

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("Authorization header missing");
    const token = authHeader.replace("Bearer ", "");
    const { data } = await supabaseClient.auth.getUser(token);
    const user = data.user;
    if (!user?.email) throw new Error("User not authenticated or email not available");
    logStep("User authenticated", { email: user.email });

    const { planKey, couponCode } = await req.json();
    if (!planKey) throw new Error("planKey is required");
    logStep("Plan key received", { planKey, couponCode });

    if (planKey === "mensal") {
      throw new Error("O plano mensal está temporariamente indisponível para novas assinaturas.");
    }

    // Plan configuration
    const plans: Record<string, { reason: string; amount: number; frequency: number; frequencyType: string }> = {
      mensal: { reason: "CriArte - Plano Mensal", amount: 29.90, frequency: 1, frequencyType: "months" },
      semestral: { reason: "CriArte - Plano Semestral", amount: 149.90, frequency: 6, frequencyType: "months" },
      anual: { reason: "CriArte - Plano Anual", amount: 249.90, frequency: 12, frequencyType: "months" },
    };

    const plan = plans[planKey];
    if (!plan) throw new Error("Invalid plan key");

    let finalAmount = plan.amount;
    let couponId: string | null = null;

    // Validate coupon server-side
    if (couponCode) {
      const { data: coupon, error: couponError } = await supabaseAdmin
        .from("coupons")
        .select("*")
        .eq("code", couponCode.toUpperCase().trim())
        .eq("active", true)
        .single();

      if (couponError || !coupon) {
        throw new Error("Cupom inválido ou inativo");
      }

      if (!coupon.applicable_plans.includes(planKey)) {
        throw new Error("Cupom não válido para este plano");
      }

      if (coupon.expires_at && new Date(coupon.expires_at) < new Date()) {
        throw new Error("Cupom expirado");
      }

      if (coupon.max_uses) {
        const { count } = await supabaseAdmin
          .from("coupon_usage")
          .select("*", { count: "exact", head: true })
          .eq("coupon_id", coupon.id);
        if ((count || 0) >= coupon.max_uses) {
          throw new Error("Cupom atingiu o limite de uso");
        }
      }

      if (coupon.max_uses_per_user) {
        const { count } = await supabaseAdmin
          .from("coupon_usage")
          .select("*", { count: "exact", head: true })
          .eq("coupon_id", coupon.id)
          .eq("user_id", user.id);
        if ((count || 0) >= coupon.max_uses_per_user) {
          throw new Error("Você já usou este cupom o máximo de vezes permitido");
        }
      }

      if (coupon.discount_type === "percentage") {
        finalAmount = plan.amount * (1 - coupon.discount_value / 100);
      } else {
        finalAmount = plan.amount - coupon.discount_value;
      }
      finalAmount = Math.max(0, Math.round(finalAmount * 100) / 100);
      couponId = coupon.id;

      logStep("Coupon applied", {
        code: coupon.code,
        type: coupon.discount_type,
        value: coupon.discount_value,
        originalAmount: plan.amount,
        finalAmount,
      });
    }

    // Record coupon usage
    if (couponId) {
      await supabaseAdmin.from("coupon_usage").insert({
        coupon_id: couponId,
        user_id: user.id,
        plan_key: planKey,
        original_amount: plan.amount,
        discounted_amount: finalAmount,
      });
    }

    const origin = req.headers.get("origin") || "https://criartecomproposito.com.br";
    
    // Build the notification URL for webhooks
    const notificationUrl = `${supabaseUrl}/functions/v1/mp-webhook`;

    logStep("Notification URL", { notificationUrl });
    logStep("Back URL", { backUrl: `${origin}/payment-processing?plan=${planKey}` });

    // Create subscription with notification_url and correct back_url
    const response = await fetch("https://api.mercadopago.com/preapproval", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${mpToken}`,
      },
      body: JSON.stringify({
        reason: couponCode
          ? `${plan.reason} (cupom: ${couponCode.toUpperCase()})`
          : plan.reason,
        external_reference: user.id,
        notification_url: notificationUrl,
        auto_recurring: {
          frequency: plan.frequency,
          frequency_type: "months",
          transaction_amount: finalAmount,
          currency_id: "BRL",
        },
        payer_email: user.email,
        back_url: `${origin}/payment-processing?plan=${planKey}`,
        status: "pending",
      }),
    });

    const result = await response.json();
    logStep("MP response", { status: response.status, id: result.id, finalAmount });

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
