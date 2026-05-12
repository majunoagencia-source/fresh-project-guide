import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const PROVIDER_SOURCE = "mercado_pago";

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

/**
 * Core processing logic for a single webhook event.
 * Separated to allow re-processing from the recovery job.
 */
export async function processWebhookEvent(supabaseClient: any, eventId: string, payload: any, headers: any) {
  const { type, data: notifData, action } = payload;
  const acceptedTypes = ["subscription_preapproval", "preapproval", "subscription_authorized_payment", "payment"];
  
  if (!acceptedTypes.includes(type)) {
    await logStep(supabaseClient, "info", "webhook", "Ignoring notification type", { type, action });
    await supabaseClient.from("processed_webhooks").update({ status: 'ignored', processed_at: new Date().toISOString() }).eq("provider_event_id", String(eventId));
    return { ok: true, ignored: true };
  }

  const mpToken = Deno.env.get("MERCADOPAGO_ACCESS_TOKEN");
  if (!mpToken) throw new Error("MERCADOPAGO_ACCESS_TOKEN is not set");

  // Handle one-time payments (Pix/Checkout Pro)
  if (type === "payment") {
    const paymentId = notifData?.id;
    if (!paymentId) {
      await supabaseClient.from("processed_webhooks").update({ status: 'invalid_data', processed_at: new Date().toISOString() }).eq("provider_event_id", String(eventId));
      return { ok: true };
    }

    await logStep(supabaseClient, "info", "webhook", "Fetching payment details for one-time payment", { paymentId });
    const paymentResponse = await fetch(`https://api.mercadopago.com/v1/payments/${paymentId}`, {
      headers: { Authorization: `Bearer ${mpToken}` },
    });

    if (!paymentResponse.ok) {
      const errorText = await paymentResponse.text();
      await logStep(supabaseClient, "error", "webhook", "Failed to fetch payment", { status: paymentResponse.status, error: errorText });
      throw new Error(`MP API error fetching payment: ${paymentResponse.status}`);
    }

    const payment = await paymentResponse.json();
    await logStep(supabaseClient, "info", "webhook", "Payment details retrieved", {
      id: payment.id,
      status: payment.status,
      external_reference: payment.external_reference,
    });

    if (payment.status !== "approved") {
      await logStep(supabaseClient, "info", "webhook", "Payment not approved, ignoring", { status: payment.status });
      await supabaseClient.from("processed_webhooks").update({ status: 'not_approved', processed_at: new Date().toISOString() }).eq("provider_event_id", String(eventId));
      return { ok: true };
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
      await supabaseClient.from("processed_webhooks").update({ status: 'skipped_not_pix_onetime', processed_at: new Date().toISOString() }).eq("provider_event_id", String(eventId));
      return { ok: true };
    }

    const userId = refData.user_id;
    const planKey = refData.plan_key;
    const months = refData.months || 1;
    const isRenewal = refData.is_renewal || false;

    const { data: currentProfile, error: profileError } = await supabaseClient
      .from("profiles")
      .select("plan_type, status, subscription_override, plan_expires_at")
      .eq("id", userId)
      .single();

    if (profileError && profileError.code !== 'PGRST116') throw profileError;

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
      const enrollments = publishedCourses.map(course => ({
        user_id: userId,
        course_id: course.id
      }));
      await supabaseClient
        .from("enrollments")
        .upsert(enrollments, { onConflict: "user_id,course_id", ignoreDuplicates: true });
    }

    // Finalize idempotency
    await supabaseClient.from("processed_webhooks").update({ 
      status: 'processed', 
      processed_at: new Date().toISOString(),
      last_error: null 
    }).eq("provider_event_id", String(eventId));

    return { ok: true };
  }

  // Handle subscriptions (preapproval)
  const preapprovalId = notifData?.id;
  if (!preapprovalId) {
    await logStep(supabaseClient, "warn", "webhook", "No preapproval ID in notification");
    await supabaseClient.from("processed_webhooks").update({ status: 'missing_id', processed_at: new Date().toISOString() }).eq("provider_event_id", String(eventId));
    return { ok: true };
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
    await supabaseClient.from("processed_webhooks").update({ status: 'no_user_found', processed_at: new Date().toISOString() }).eq("provider_event_id", String(eventId));
    return { ok: true, message: "No matching user" };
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
        const enrollments = publishedCourses.map(course => ({
          user_id: userId,
          course_id: course.id
        }));
        await supabaseClient
          .from("enrollments")
          .upsert(enrollments, { onConflict: "user_id,course_id", ignoreDuplicates: true });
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
  await supabaseClient.from("processed_webhooks").update({ 
    status: 'processed', 
    processed_at: new Date().toISOString(),
    last_error: null 
  }).eq("provider_event_id", String(eventId));

  return { ok: true };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } }
  );

  let eventId = "unknown";
  let body: any = null;

  try {
    const webhookSecret = Deno.env.get("MP_WEBHOOK_SECRET");
    const xSignature = req.headers.get("x-signature");
    const xRequestId = req.headers.get("x-request-id");
    const url = new URL(req.url);
    const dataId = url.searchParams.get("data.id") || url.searchParams.get("id") || "";

    // 1. Initial Data Capture (Resilience Level 1)
    try {
      body = await req.json();
      eventId = body.id || dataId || `fallback_${Date.now()}`;
    } catch (e) {
      console.error("Failed to parse body:", e);
      return new Response(JSON.stringify({ error: "Invalid body" }), { status: 400, headers: corsHeaders });
    }

    // Collect headers for debugging
    const headers: Record<string, string> = {};
    req.headers.forEach((v, k) => { headers[k] = v; });

    // 2. ATOMIC RECORDING: Create or get the record immediately
    const { data: existing, error: idempotencyError } = await supabaseClient
      .from("processed_webhooks")
      .upsert({
        provider_event_id: String(eventId),
        provider: PROVIDER_SOURCE,
        status: "pending",
        payload: body,
        headers: headers,
        request_id: xRequestId
      }, { onConflict: 'provider_event_id' })
      .select('status, attempts')
      .single();

    if (idempotencyError) {
      await logStep(supabaseClient, "error", "webhook", "Failed to record entry", { error: idempotencyError });
      return new Response(JSON.stringify({ error: "DB Error" }), { status: 500, headers: corsHeaders });
    }

    // If already processed, short circuit
    if (existing?.status === 'processed') {
      return new Response(JSON.stringify({ ok: true, duplicated: true }), { headers: corsHeaders });
    }

    // 3. SECURITY CHECK
    if (!webhookSecret) {
      await logStep(supabaseClient, "critical", "security", "ABORTED: Webhook secret NOT configured.");
      await supabaseClient.from("processed_webhooks").update({ status: 'security_failed', last_error: 'Secret missing' }).eq("provider_event_id", String(eventId));
      return new Response(JSON.stringify({ error: "Service unavailable" }), { status: 503, headers: corsHeaders });
    }

    if (!xSignature || !xRequestId) {
      await logStep(supabaseClient, "security", "webhook", "REJECTED: Missing signature headers", { eventId });
      await supabaseClient.from("processed_webhooks").update({ status: 'security_failed', last_error: 'Missing headers' }).eq("provider_event_id", String(eventId));
      return new Response(JSON.stringify({ error: "Missing signature" }), { status: 401, headers: corsHeaders });
    }

    const parts = Object.fromEntries(
      xSignature.split(",").map((p: string) => {
        const [k, ...vParts] = p.split("=");
        return [k.trim(), vParts.join("=").trim()];
      })
    );

    const timestamp = parseInt(parts.ts);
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
      await supabaseClient.from("processed_webhooks").update({ status: 'security_failed', last_error: 'Signature mismatch' }).eq("provider_event_id", String(eventId));
      return new Response(JSON.stringify({ error: "Signature mismatch" }), { status: 401, headers: corsHeaders });
    }

    // 4. Update to processing
    await supabaseClient.from("processed_webhooks").update({ status: 'processing', attempts: (existing?.attempts || 0) + 1 }).eq("provider_event_id", String(eventId));

    // 5. CORE PROCESSING
    const result = await processWebhookEvent(supabaseClient, eventId, body, headers);
    return new Response(JSON.stringify(result), { headers: corsHeaders });

  } catch (error: any) {
    console.error("Critical webhook error:", error);
    
    // Recovery Logic: Decide if we should retry
    const maxAttempts = 5;
    const { data: current } = await supabaseClient.from("processed_webhooks").select('attempts').eq("provider_event_id", String(eventId)).single();
    const attempts = current?.attempts || 1;

    if (attempts < maxAttempts) {
      // Exponential backoff: 1min, 5min, 30min, 2h, 6h
      const backoffMinutes = [1, 5, 30, 120, 360];
      const nextRetry = new Date();
      nextRetry.setMinutes(nextRetry.getMinutes() + (backoffMinutes[attempts - 1] || 60));

      await supabaseClient.from("processed_webhooks").update({ 
        status: 'retrying', 
        last_error: error.message,
        next_retry_at: nextRetry.toISOString()
      }).eq("provider_event_id", String(eventId));
    } else {
      await supabaseClient.from("processed_webhooks").update({ 
        status: 'failed', 
        last_error: `Max attempts reached: ${error.message}` 
      }).eq("provider_event_id", String(eventId));
    }

    return new Response(JSON.stringify({ error: error.message, retry: attempts < maxAttempts }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
