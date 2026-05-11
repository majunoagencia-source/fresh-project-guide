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
    await logStep(supabaseClient, "info", "webhook", "Webhook received", { method: req.method, url: req.url });

    const mpToken = Deno.env.get("MERCADOPAGO_ACCESS_TOKEN");
    if (!mpToken) throw new Error("MERCADOPAGO_ACCESS_TOKEN is not set");

    const webhookSecret = Deno.env.get("MP_WEBHOOK_SECRET");
    const xSignature = req.headers.get("x-signature");
    const xRequestId = req.headers.get("x-request-id");
    const url = new URL(req.url);
    const dataId = url.searchParams.get("data.id") || url.searchParams.get("id") || "";

    // 1. HARDENING: HMAC SHA256 VALIDATION (MANDATORY)
    if (webhookSecret) {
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
    } else {
      await logStep(supabaseClient, "warn", "webhook", "WARNING: Webhook secret NOT configured. Security disabled.");
    }

    const body = await req.json();
    
    // 2. IDEMPOTENCY: Deduplication logic
    const eventId = body.id || dataId || `fallback_${Date.now()}`;
    const { data: existingWebhook } = await supabaseClient
      .from("processed_webhooks")
      .select("id, status")
      .eq("provider_event_id", String(eventId))
      .maybeSingle();

    if (existingWebhook && existingWebhook.status === 'processed') {
      await logStep(supabaseClient, "info", "webhook", "Webhook already processed, skipping", { eventId });
      return new Response(JSON.stringify({ ok: true, duplicated: true }), { headers: corsHeaders });
    }

    // Rate Limiting (100 req per minute per ID)
    const { data: allowed } = await supabaseClient.rpc("check_rate_limit", {
      _identifier: "mp_webhook",
      _endpoint: "webhook_process",
      _limit: 100,
      _window_seconds: 60
    });
    
    if (!allowed) {
      await logStep(supabaseClient, "warn", "webhook", "Rate limit exceeded for webhook processing");
      return new Response(JSON.stringify({ error: "Rate limit exceeded" }), { status: 429, headers: corsHeaders });
    }

    await logStep(supabaseClient, "info", "webhook", "Processing webhook body", { body });

    const { type, data: notifData, action } = body;
    const acceptedTypes = ["subscription_preapproval", "preapproval", "subscription_authorized_payment", "payment"];
    if (!acceptedTypes.includes(type)) {
      logStep("Ignoring notification type", { type, action });
      return new Response(JSON.stringify({ ok: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    // Handle one-time payments (Pix/Checkout Pro)
    if (type === "payment") {
      const paymentId = notifData?.id;
      if (!paymentId) {
        return new Response(JSON.stringify({ ok: true }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 200,
        });
      }

      logStep("Fetching payment details for one-time payment", { paymentId });
      const paymentResponse = await fetch(`https://api.mercadopago.com/v1/payments/${paymentId}`, {
        headers: { Authorization: `Bearer ${mpToken}` },
      });

      if (!paymentResponse.ok) {
        logStep("Failed to fetch payment", { status: paymentResponse.status });
        return new Response(JSON.stringify({ ok: true }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 200,
        });
      }

      const payment = await paymentResponse.json();
      logStep("Payment details", {
        id: payment.id,
        status: payment.status,
        external_reference: payment.external_reference,
        payment_type: payment.payment_type_id,
      });

      if (payment.status !== "approved") {
        logStep("Payment not approved, ignoring", { status: payment.status });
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
        logStep("external_reference is not JSON, treating as user_id", { ref: payment.external_reference });
        refData = { user_id: payment.external_reference };
      }

      if (refData.payment_type !== "pix_onetime" || !refData.user_id || !refData.plan_key) {
        logStep("Not a pix_onetime payment or missing data, skipping", refData);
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
        // If current expiry is in the future, add from there; otherwise add from now
        baseDate = currentExpiry > new Date() ? currentExpiry : new Date();
      } else {
        baseDate = new Date();
      }
      
      const previousExpiresAt = currentProfile?.plan_expires_at || null;
      const expiresAt = new Date(baseDate);
      expiresAt.setMonth(expiresAt.getMonth() + months);
      // Normalize to noon UTC to avoid timezone shifts
      expiresAt.setUTCHours(12, 0, 0, 0);
      const expiresAtStr = expiresAt.toISOString();
      const providerState = buildProviderState(planKey, expiresAtStr, "approved_onetime");

      logStep("Activating one-time plan", { userId, planKey, months, expiresAt: expiresAtStr, isRenewal, baseDate: baseDate.toISOString() });

      // ALWAYS activate on approved payment
      {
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
          logStep("ERROR updating profile for one-time payment", { error: updateError, userId });
        } else {
          logStep("Profile activated via one-time Pix payment", { userId, planKey, expiresAt: expiresAtStr, isRenewal });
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
        logStep("Renewal history recorded", { userId, planKey, isRenewal });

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
          logStep("Auto-enrolled in courses", { userId, count: publishedCourses.length });
        }
      }

      // Mark as processed BEFORE final response (Idempotency Save)
      await supabaseClient.from("processed_webhooks").upsert({
        provider_event_id: String(eventId),
        status: "processed",
        payload: body
      });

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

    let actualPreapprovalId = preapprovalId;

    if (type === "subscription_authorized_payment") {
      logStep("Payment notification - fetching payment details to get preapproval_id", { paymentId: preapprovalId });
      const paymentResponse = await fetch(`https://api.mercadopago.com/v1/payments/${preapprovalId}`, {
        headers: { Authorization: `Bearer ${mpToken}` },
      });

      if (paymentResponse.ok) {
        const paymentData = await paymentResponse.json();
        logStep("Payment details", {
          paymentId: paymentData.id,
          status: paymentData.status,
          preapprovalId: paymentData.preapproval_id,
          externalReference: paymentData.external_reference,
        });

        if (paymentData.preapproval_id) {
          actualPreapprovalId = paymentData.preapproval_id;
        } else if (paymentData.external_reference) {
          logStep("Searching preapproval by external_reference from payment", { ref: paymentData.external_reference });
          const searchResponse = await fetch(
            `https://api.mercadopago.com/preapproval/search?external_reference=${paymentData.external_reference}&status=authorized`,
            { headers: { Authorization: `Bearer ${mpToken}` } }
          );
          const searchResult = await searchResponse.json();
          if (searchResult.results?.length > 0) {
            actualPreapprovalId = searchResult.results[0].id;
            logStep("Found preapproval via search", { preapprovalId: actualPreapprovalId });
          }
        }
      } else {
        const paymentBody = await paymentResponse.text();
        logStep("Failed to fetch payment details", { status: paymentResponse.status, body: paymentBody });
      }
    }

    logStep("Fetching preapproval", { id: actualPreapprovalId });
    const mpResponse = await fetch(`https://api.mercadopago.com/preapproval/${actualPreapprovalId}`, {
      headers: { Authorization: `Bearer ${mpToken}` },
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

    let userId: string | null = null;

    if (sub.external_reference) {
      const { data: profile } = await supabaseClient
        .from("profiles")
        .select("id, plan_type, status, subscription_override")
        .eq("id", sub.external_reference)
        .single();

      if (profile) {
        userId = profile.id;
        logStep("User found by external_reference", {
          userId,
          currentPlan: profile.plan_type,
          currentStatus: profile.status,
          override: profile.subscription_override,
        });
      }
    }

    if (!userId && sub.payer_email) {
      const { data: profiles } = await supabaseClient
        .from("profiles")
        .select("id, plan_type, status, subscription_override")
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

    const { data: currentProfile, error: currentProfileError } = await supabaseClient
      .from("profiles")
      .select("plan_type, status, subscription_override")
      .eq("id", userId)
      .single();

    if (currentProfileError) {
      throw new Error(currentProfileError.message);
    }

    if (sub.status === "authorized") {
      const frequency = sub.auto_recurring?.frequency || 1;
      let newPlanType = "mensal";
      if (frequency === 6) newPlanType = "semestral";
      else if (frequency === 12) newPlanType = "anual";

      const subscriptionEnd = sub.next_payment_date || null;
      const providerState = buildProviderState(newPlanType, subscriptionEnd, "authorized");
      const currentRank = PLAN_RANK[currentProfile?.plan_type || "free"] || 0;
      const newRank = PLAN_RANK[newPlanType] || 0;

      logStep("Plan comparison", {
        currentPlan: currentProfile?.plan_type,
        newPlan: newPlanType,
        currentRank,
        newRank,
        override: currentProfile?.subscription_override,
        isUpgrade: newRank >= currentRank,
      });

      // For authorized subscriptions: ALWAYS activate if it's an upgrade or equal plan
      // Override only protects against downgrades and cancellations, not new payments
      if (newRank >= currentRank || currentProfile?.status === "bloqueado" || !currentProfile?.plan_type || currentProfile?.plan_type === "free") {
        const { error: updateError } = await supabaseClient
          .from("profiles")
          .update({
            ...providerState,
            status: "aprovado",
            plan_type: newPlanType,
            plan_expires_at: subscriptionEnd,
            plan_started_at: new Date().toISOString(),
            active: true,
            subscription_source: PROVIDER_SOURCE,
            subscription_override: false, // Reset override so future provider updates work
          })
          .eq("id", userId);

        if (updateError) {
          logStep("ERROR updating profile", { error: updateError });
        } else {
          logStep("Profile upgraded/reactivated successfully", {
            userId,
            from: currentProfile?.plan_type,
            to: newPlanType,
            subscriptionEnd,
            wasBlocked: currentProfile?.status === "bloqueado",
            wasOverridden: currentProfile?.subscription_override,
          });
        }

        const { data: publishedCourses } = await supabaseClient
          .from("courses")
          .select("id")
          .eq("published", true);

        if (publishedCourses && publishedCourses.length > 0) {
          for (const course of publishedCourses) {
            const { error: enrollError } = await supabaseClient
              .from("enrollments")
              .upsert({ user_id: userId, course_id: course.id }, { onConflict: "user_id,course_id", ignoreDuplicates: true });
            if (enrollError) {
              logStep("Enrollment insert error (may already exist)", { courseId: course.id, error: enrollError.message });
            }
          }
          logStep("Auto-enrolled user in all courses", { userId, courseCount: publishedCourses.length });
        }
      } else {
        // True downgrade — only store provider state
        const { error: providerOnlyError } = await supabaseClient
          .from("profiles")
          .update(providerState)
          .eq("id", userId);

        if (providerOnlyError) {
          logStep("ERROR storing provider state during downgrade skip", { error: providerOnlyError });
        } else {
          logStep("Skipping downgrade; provider state stored only", { current: currentProfile?.plan_type, new: newPlanType });
        }
      }
    } else if (sub.status === "cancelled" || sub.status === "paused") {
      logStep("Subscription cancelled/paused", { status: sub.status, userId, override: currentProfile?.subscription_override });

      const providerState = buildProviderState(currentProfile?.plan_type || null, sub.next_payment_date || null, sub.status);
      const { error: providerStateError } = await supabaseClient.from("profiles").update(providerState).eq("id", userId);
      if (providerStateError) {
        logStep("ERROR storing provider cancellation state", { error: providerStateError });
      }

      if (currentProfile?.status === "bloqueado" || currentProfile?.subscription_override) {
        logStep("Manual state preserved after cancellation/paused notification", { userId });
      } else {
        const searchRes = await fetch(
          `https://api.mercadopago.com/preapproval/search?external_reference=${userId}&status=authorized`,
          { headers: { Authorization: `Bearer ${mpToken}` } }
        );
        const searchData = await searchRes.json();
        const otherActive = (searchData.results || []).filter((s: any) => s.id !== sub.id && s.status === "authorized");

        if (otherActive.length === 0) {
          const { error: revokeError } = await supabaseClient
            .from("profiles")
            .update({
              active: false,
              plan_type: "free",
              subscription_source: PROVIDER_SOURCE,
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