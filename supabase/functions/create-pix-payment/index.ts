import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const logStep = (step: string, details?: unknown) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : "";
  console.log(`[CREATE-PIX-PAYMENT] ${step}${detailsStr}`);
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

    const authHeader = req.headers.get("Authorization")!;
    const token = authHeader.replace("Bearer ", "");
    const { data } = await supabaseClient.auth.getUser(token);
    const user = data.user;
    if (!user?.email) throw new Error("User not authenticated or email not available");
    logStep("User authenticated", { email: user.email });

    const { planKey, couponCode, isRenewal } = await req.json();
    if (!planKey) throw new Error("planKey is required");
    logStep("Plan key received", { planKey, couponCode, isRenewal });

    if (planKey === "mensal") {
      throw new Error("O plano mensal está temporariamente indisponível para renovações.");
    }

    const plans: Record<string, { title: string; amount: number; months: number }> = {
      semestral: { title: "CriArte - Semestral (Pix)", amount: 149.90, months: 6 },
      anual: { title: "CriArte - Anual (Pix)", amount: 249.90, months: 12 },
    };

    const plan = plans[planKey];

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

      if (couponError || !coupon) throw new Error("Cupom inválido ou inativo");
      if (!coupon.applicable_plans.includes(planKey)) throw new Error("Cupom não válido para este plano");
      if (coupon.expires_at && new Date(coupon.expires_at) < new Date()) throw new Error("Cupom expirado");

      if (coupon.max_uses) {
        const { count } = await supabaseAdmin
          .from("coupon_usage")
          .select("*", { count: "exact", head: true })
          .eq("coupon_id", coupon.id);
        if ((count || 0) >= coupon.max_uses) throw new Error("Cupom atingiu o limite de uso");
      }

      if (coupon.max_uses_per_user) {
        const { count } = await supabaseAdmin
          .from("coupon_usage")
          .select("*", { count: "exact", head: true })
          .eq("coupon_id", coupon.id)
          .eq("user_id", user.id);
        if ((count || 0) >= coupon.max_uses_per_user) throw new Error("Você já usou este cupom o máximo de vezes permitido");
      }

      if (coupon.discount_type === "percentage") {
        finalAmount = plan.amount * (1 - coupon.discount_value / 100);
      } else {
        finalAmount = plan.amount - coupon.discount_value;
      }
      finalAmount = Math.max(0.01, Math.round(finalAmount * 100) / 100);
      couponId = coupon.id;

      logStep("Coupon applied", { code: coupon.code, originalAmount: plan.amount, finalAmount });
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

    const notificationUrl = `${supabaseUrl}/functions/v1/mp-webhook`;

    logStep("Creating direct Pix payment", { finalAmount, notificationUrl });

    // Create direct Pix payment via Mercado Pago Payments API
    const response = await fetch("https://api.mercadopago.com/v1/payments", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${mpToken}`,
        "X-Idempotency-Key": `${user.id}-${planKey}-${Date.now()}`,
      },
      body: JSON.stringify({
        transaction_amount: finalAmount,
        description: couponCode
          ? `${plan.title} (cupom: ${couponCode.toUpperCase()})`
          : plan.title,
        payment_method_id: "pix",
        payer: {
          email: user.email,
        },
        external_reference: JSON.stringify({
          user_id: user.id,
          plan_key: planKey,
          months: plan.months,
          payment_type: "pix_onetime",
          is_renewal: !!isRenewal,
        }),
        notification_url: notificationUrl,
      }),
    });

    const result = await response.json();
    logStep("MP Payment response", {
      status: response.status,
      id: result.id,
      payment_status: result.status,
      has_qr: !!result.point_of_interaction?.transaction_data?.qr_code,
    });

    if (!response.ok) {
      throw new Error(`Mercado Pago error [${response.status}]: ${JSON.stringify(result)}`);
    }

    const txData = result.point_of_interaction?.transaction_data;
    if (!txData?.qr_code) {
      throw new Error("QR Code não gerado pelo Mercado Pago");
    }

    return new Response(JSON.stringify({
      qr_code: txData.qr_code,
      qr_code_base64: txData.qr_code_base64,
      payment_id: result.id,
      amount: finalAmount,
      expiration: result.date_of_expiration,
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
