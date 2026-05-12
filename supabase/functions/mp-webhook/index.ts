import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const PROVIDER_SOURCE = "mercado_pago";

const logStep = async (supabase: any, level: string, category: string, message: string, metadata?: any) => {
  const detailsStr = metadata ? ` - ${JSON.stringify(metadata)}` : "";
  console.log(`[MP-WEBHOOK] [${level.toUpperCase()}] ${message}${detailsStr}`);
  
  try {
    await supabase.from("system_logs").insert({
      level,
      category,
      message,
      metadata
    });
  } catch (e) {
    console.error("Failed to write to system_logs:", e);
  }
};

const PLAN_RANK: Record<string, number> = {
  free: 0,
  mensal: 1,
  semestral: 2,
  anual: 3,
};

const buildProviderState = (planType: string | null, subscriptionEnd: string | null, subscriptionStatus: string) => ({
  provider_plan_type: planType,
  provider_plan_expires_at: subscriptionEnd,
  provider_subscription_status: subscriptionStatus,
  provider_synced_at: new Date().toISOString(),
});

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
    const webhookSecret = Deno.env.get("MP_WEBHOOK_SECRET");
    const xSignature = req.headers.get("x-signature");
    const xRequestId = req.headers.get("x-request-id");
    const url = new URL(req.url);
    const dataId = url.searchParams.get("data.id") || url.searchParams.get("id") || "";

    // 1. HARDENING: HMAC FAIL-CLOSED
    if (!webhookSecret) {
      await logStep(supabaseClient, "critical", "security", "ABORTED: Webhook secret NOT configured. Refusing to process for security.");
      return new Response(JSON.stringify({ error: "Service unavailable (Security configuration missing)" }), { status: 503, headers: corsHeaders });
    }

    if (!xSignature || !xRequestId) {
      await logStep(supabaseClient, "security", "webhook", "REJECTED: Missing signature headers", { dataId });
      return new Response(JSON.stringify({ error: "Missing signature" }), { status: 401, headers: corsHeaders });
    }

    const parts = Object.fromEntries(
      xSignature.split(",").map((p: string) => {
        const [k, ...vParts] = p.split("=");
        return [k.trim(), vParts.join("=").trim()];
      })
    );

    if (!parts.ts || !parts.v1) {
      await logStep(supabaseClient, "security", "webhook", "REJECTED: Invalid signature format", { xSignature });
      return new Response(JSON.stringify({ error: "Invalid signature format" }), { status: 401, headers: corsHeaders });
    }

    // Replay Attack Protection: Check timestamp (5 minutes tolerance)
    const timestamp = parseInt(parts.ts);
    const now = Math.floor(Date.now() / 1000);
    if (Math.abs(now - timestamp) > 300) {
      await logStep(supabaseClient, "security", "webhook", "REJECTED: Replay attack detected / Clock skew", { ts: parts.ts, now });
      return new Response(JSON.stringify({ error: "Signature expired" }), { status: 401, headers: corsHeaders });
    }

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
      await logStep(supabaseClient, "security", "webhook", "REJECTED: Signature mismatch", { manifest, computed: computedHash, received: parts.v1 });
      return new Response(JSON.stringify({ error: "Signature mismatch" }), { status: 401, headers: corsHeaders });
    }
    
    await logStep(supabaseClient, "info", "webhook", "Signature validated successfully", { dataId });

    const body = await req.json();
    
    // 2. ATOMIC IDEMPOTENCY: Try to reserve this event
    const eventId = body.id || dataId || `fallback_${Date.now()}`;
    
    // Insert with status 'processing'. Unique constraint will block duplicates.
    const { error: idempotencyError } = await supabaseClient
      .from("processed_webhooks")
      .insert({
        provider_event_id: String(eventId),
        provider: PROVIDER_SOURCE,
        status: "processing",
        payload: body
      });

    if (idempotencyError) {
      // If error is 23505 (unique constraint violation), it's already being processed or done
      if (idempotencyError.code === "23505") {
        await logStep(supabaseClient, "info", "webhook", "Event already processing or processed, skipping", { eventId });
        return new Response(JSON.stringify({ ok: true, duplicated: true }), { headers: corsHeaders });
      }
      // Log other errors but maybe proceed? No, better safe.
      await logStep(supabaseClient, "error", "webhook", "Failed to record idempotency state", { error: idempotencyError });
      return new Response(JSON.stringify({ error: "Internal server error" }), { status: 500, headers: corsHeaders });
    }

    // 3. Rate Limiting (DEACTIVATED for now as it's causing production blocking)
    // We already have idempotency and signature validation.
    /*
    const { data: allowed, error: rateLimitError } = await supabaseClient.rpc("check_rate_limit", {
      _identifier: "mp_webhook",
      _endpoint: "webhook_process",
      _limit: 500,
      _window_seconds: 60
    });
    
    if (rateLimitError) {
      await logStep(supabaseClient, "warn", "webhook", "Rate limit check failed (RPC error), proceeding anyway", { error: rateLimitError });
    } else if (allowed === false) {
      await logStep(supabaseClient, "warn", "webhook", "Rate limit exceeded for webhook processing");
      await supabaseClient.from("processed_webhooks").update({ status: 'rate_limited' }).eq("provider_event_id", String(eventId));
      return new Response(JSON.stringify({ error: "Rate limit exceeded" }), { status: 429, headers: corsHeaders });
    }
    */

    const { type, data: notifData, action } = body;
    const acceptedTypes = ["subscription_preapproval", "preapproval", "subscription_authorized_payment", "payment"];
    if (!acceptedTypes.includes(type)) {
      await logStep(supabaseClient, "info", "webhook", "Ignoring notification type", { type, action });
      await supabaseClient.from("processed_webhooks").update({ status: 'ignored' }).eq("provider_event_id", String(eventId));
      return new Response(JSON.stringify({ ok: true, ignored: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    const mpToken = Deno.env.get("MERCADOPAGO_ACCESS_TOKEN");
    if (!mpToken) throw new Error("MERCADOPAGO_ACCESS_TOKEN is not set");

    // Handle one-time payments (Pix/Checkout Pro)
    if (type === "payment") {
      const paymentId = notifData?.id;
      if (!paymentId) {
        await supabaseClient.from("processed_webhooks").update({ status: 'invalid_data' }).eq("provider_event_id", String(eventId));
        return new Response(JSON.stringify({ ok: true }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 200,
        });
      }

      await logStep(supabaseClient, "info", "webhook", "Fetching payment details for one-time payment", { paymentId });
      const paymentResponse = await fetch(`https://api.mercadopago.com/v1/payments/${paymentId}`, {
        headers: { Authorization: `Bearer ${mpToken}` },
      });

      if (!paymentResponse.ok) {
        await logStep(supabaseClient, "error", "webhook", "Failed to fetch payment", { status: paymentResponse.status });
        await supabaseClient.from("processed_webhooks").update({ status: 'provider_error' }).eq("provider_event_id", String(eventId));
        return new Response(JSON.stringify({ ok: true }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 200,
        });
      }

      const payment = await paymentResponse.json();
      await logStep(supabaseClient, "info", "webhook", "Payment details retrieved", {
        id: payment.id,
        status: payment.status,
        external_reference: payment.external_reference,
      });

      if (payment.status !== "approved") {
        await logStep(supabaseClient, "info", "webhook", "Payment not approved, ignoring", { status: payment.status });
        await supabaseClient.from("processed_webhooks").update({ status: 'not_approved' }).eq("provider_event_id", String(eventId));
        return new Response(JSON.stringify({ ok: true }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 200,
        });
      }

      // Parse external_reference to get user_id, plan_key, months
      let refData: { user_id?: string; plan_key?: string; months?: number; payment_type?: string; is_renewal?: boolean } = {};
      try {
        refData = JSON.parse(payment.external_reference || "{}");
      } catch {
        await logStep(supabaseClient, "warn", "webhook", "external_reference is not JSON, treating as user_id", { ref: payment.external_reference });
        refData = { user_id: payment.external_reference };
      }

      if (refData.payment_type !== "pix_onetime" || !refData.user_id || !refData.plan_key) {
        await logStep(supabaseClient, "info", "webhook", "Not a pix_onetime payment or missing data, skipping", refData);
        await supabaseClient.from("processed_webhooks").update({ status: 'skipped_not_pix_onetime' }).eq("provider_event_id", String(eventId));
        return new Response(JSON.stringify({ ok: true }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 200,
        });
      }

      const userId = refData.user_id;
      const planKey = refData.plan_key;
      const months = refData.months || 1;
      const isRenewal = refData.is_renewal || false;

      const { data: currentProfile } = await supabaseClient
        .from("profiles")
        .select("plan_type, status, subscription_override, plan_expires_at")
        .eq("id", userId)
        .single();

      // Calculate expiration date - additive for renewals
      let baseDate: Date;
      if (isRenewal && currentProfile?.plan_expires_at) {
        const currentExpiry = new Date(currentProfile.plan_expires_at);
        baseDate = currentExpiry > new Date() ? currentExpiry : new Date();
      } else {
        baseDate = new Date();
      }
      
      const previousExpiresAt = currentProfile?.plan_expires_at || null;
      const expiresAt = new Date(baseDate);
      expiresAt.setMonth(expiresAt.getMonth() + months);
      expiresAt.setUTCHours(12, 0, 0, 0);
      const expiresAtStr = expiresAt.toISOString();
      const providerState = buildProviderState(planKey, expiresAtStr, "approved_onetime");

      await logStep(supabaseClient, "info", "webhook", "Activating one-time plan", { userId, planKey, months, expiresAt: expiresAtStr, isRenewal });

      const { error: updateError } = await supabaseClient
        .from("profiles")
        .update({
          ...providerState,
          status: "aprovado",
          plan_type: planKey,
          plan_started_at: new Date().toISOString(),
          plan_expires_at: expiresAtStr,
          active: true,
          subscription_source: PROVIDER_SOURCE,
          subscription_override: false,
        })
        .eq("id", userId);

      if (updateError) {
        await logStep(supabaseClient, "error", "webhook", "ERROR updating profile", { error: updateError, userId });
        throw updateError;
      }

      // Record renewal history
      await supabaseClient
        .from("subscription_renewals")
        .insert({
          user_id: userId,
          plan_key: planKey,
          months_added: months,
          previous_expires_at: previousExpiresAt,
          new_expires_at: expiresAtStr,
          payment_id: String(payment.id),
          payment_method: "pix",
          amount_paid: payment.transaction_amount || 0,
        });

      // Auto-enroll in all courses
      const { data: publishedCourses } = await supabaseClient
        .from("courses")
        .select("id")
        .eq("published", true);

      if (publishedCourses && publishedCourses.length > 0) {
        for (const course of publishedCourses) {
          await supabaseClient
            .from("enrollments")
            .upsert({ user_id: userId, course_id: course.id }, { onConflict: "user_id,course_id", ignoreDuplicates: true });
        }
      }

      // Finalize idempotency
      await supabaseClient.from("processed_webhooks").update({ status: 'processed' }).eq("provider_event_id", String(eventId));

      return new Response(JSON.stringify({ ok: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    // Handle subscriptions (preapproval)
    const preapprovalId = notifData?.id;
    if (!preapprovalId) {
      await logStep(supabaseClient, "warn", "webhook", "No preapproval ID in notification");
      await supabaseClient.from("processed_webhooks").update({ status: 'missing_id' }).eq("provider_event_id", String(eventId));
      return new Response(JSON.stringify({ ok: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    let actualPreapprovalId = preapprovalId;

    if (type === "subscription_authorized_payment") {
      const paymentResponse = await fetch(`https://api.mercadopago.com/v1/payments/${preapprovalId}`, {
        headers: { Authorization: `Bearer ${mpToken}` },
      });

      if (paymentResponse.ok) {
        const paymentData = await paymentResponse.json();
        if (paymentData.preapproval_id) {
          actualPreapprovalId = paymentData.preapproval_id;
        } else if (paymentData.external_reference) {
          const searchResponse = await fetch(
            `https://api.mercadopago.com/preapproval/search?external_reference=${paymentData.external_reference}&status=authorized`,
            { headers: { Authorization: `Bearer ${mpToken}` } }
          );
          const searchResult = await searchResponse.json();
          if (searchResult.results?.length > 0) {
            actualPreapprovalId = searchResult.results[0].id;
          }
        }
      }
    }

    const mpResponse = await fetch(`https://api.mercadopago.com/preapproval/${actualPreapprovalId}`, {
      headers: { Authorization: `Bearer ${mpToken}` },
    });

    const sub = await mpResponse.json();
    if (!mpResponse.ok) {
      throw new Error(`MP API error: ${JSON.stringify(sub)}`);
    }

    let userId: string | null = null;
    if (sub.external_reference) {
      const { data: profile } = await supabaseClient
        .from("profiles")
        .select("id")
        .eq("id", sub.external_reference)
        .single();
      if (profile) userId = profile.id;
    }

    if (!userId && sub.payer_email) {
      const { data: profiles } = await supabaseClient
        .from("profiles")
        .select("id")
        .eq("email", sub.payer_email);
      if (profiles && profiles.length > 0) userId = profiles[0].id;
    }

    if (!userId) {
      await logStep(supabaseClient, "warn", "webhook", "No user found for subscription", { external_reference: sub.external_reference, email: sub.payer_email });
      await supabaseClient.from("processed_webhooks").update({ status: 'no_user_found' }).eq("provider_event_id", String(eventId));
      return new Response(JSON.stringify({ ok: true, message: "No matching user" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    const { data: currentProfile } = await supabaseClient
      .from("profiles")
      .select("plan_type, status, subscription_override")
      .eq("id", userId)
      .single();

    if (sub.status === "authorized") {
      const frequency = sub.auto_recurring?.frequency || 1;
      let newPlanType = "mensal";
      if (frequency === 6) newPlanType = "semestral";
      else if (frequency === 12) newPlanType = "anual";

      const subscriptionEnd = sub.next_payment_date || null;
      const providerState = buildProviderState(newPlanType, subscriptionEnd, "authorized");
      const currentRank = PLAN_RANK[currentProfile?.plan_type || "free"] || 0;
      const newRank = PLAN_RANK[newPlanType] || 0;

      if (newRank >= currentRank || currentProfile?.status === "bloqueado" || !currentProfile?.plan_type || currentProfile?.plan_type === "free") {
        await supabaseClient
          .from("profiles")
          .update({
            ...providerState,
            status: "aprovado",
            plan_type: newPlanType,
            plan_expires_at: subscriptionEnd,
            active: true,
            subscription_source: PROVIDER_SOURCE,
            subscription_override: false,
          })
          .eq("id", userId);

        // Auto-enroll
        const { data: publishedCourses } = await supabaseClient
          .from("courses")
          .select("id")
          .eq("published", true);

        if (publishedCourses && publishedCourses.length > 0) {
          for (const course of publishedCourses) {
            await supabaseClient
              .from("enrollments")
              .upsert({ user_id: userId, course_id: course.id }, { onConflict: "user_id,course_id", ignoreDuplicates: true });
          }
        }
      }
    } else if (sub.status === "cancelled" || sub.status === "paused") {
      if (!currentProfile?.subscription_override) {
        await supabaseClient
          .from("profiles")
          .update({
            provider_subscription_status: sub.status,
            status: "bloqueado",
            active: false,
            provider_synced_at: new Date().toISOString(),
          })
          .eq("id", userId);
      }
    }

    // Finalize idempotency
    await supabaseClient.from("processed_webhooks").update({ status: 'processed' }).eq("provider_event_id", String(eventId));

    return new Response(JSON.stringify({ ok: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });

  } catch (error) {
    console.error("Critical webhook error:", error);
    // Note: We don't mark as processed here, so MP will retry
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
