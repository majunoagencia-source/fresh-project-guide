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
  console.log(`[WEBHOOK-PROCESSOR] [${level.toUpperCase()}] ${message}${detailsStr}`);
  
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
 * Shared between the main receiver and the recovery job.
 */
export async function processWebhookEvent(supabaseClient: any, eventId: string, payload: any) {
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

    // STRONG IDEMPOTENCY: bail out if this payment was already processed (any prior webhook event)
    const { data: existingRenewal } = await supabaseClient
      .from("subscription_renewals")
      .select("id")
      .eq("payment_id", String(payment.id))
      .maybeSingle();

    if (existingRenewal) {
      await logStep(supabaseClient, "info", "webhook", "Payment already processed, skipping (idempotent)", { paymentId: payment.id });
      await supabaseClient.from("processed_webhooks").update({ status: 'duplicated_payment', processed_at: new Date().toISOString() }).eq("provider_event_id", String(eventId));
      return { ok: true, duplicated: true };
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

    // Finalize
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
  let resolvedFromPayment = false;
  let orphanPaymentMeta: any = null;

  if (type === "subscription_authorized_payment") {
    const paymentResponse = await fetch(`https://api.mercadopago.com/v1/payments/${preapprovalId}`, {
      headers: { Authorization: `Bearer ${mpToken}` },
    });

    if (paymentResponse.ok) {
      const paymentData = await paymentResponse.json();
      orphanPaymentMeta = {
        payment_id: paymentData.id,
        external_reference: paymentData.external_reference,
        status: paymentData.status,
      };
      if (paymentData.preapproval_id) {
        actualPreapprovalId = paymentData.preapproval_id;
        resolvedFromPayment = true;
      } else if (paymentData.external_reference) {
        const searchResponse = await fetch(
          `https://api.mercadopago.com/preapproval/search?external_reference=${paymentData.external_reference}&status=authorized`,
          { headers: { Authorization: `Bearer ${mpToken}` } }
        );
        const searchResult = await searchResponse.json();
        if (searchResult.results?.length > 0) {
          actualPreapprovalId = searchResult.results[0].id;
          resolvedFromPayment = true;
        }
      }
    }

    // ORPHAN GUARD: if we couldn't resolve a real preapproval_id, the payment
    // belongs to a cancelled/missing subscription. Mark as ignored to prevent
    // infinite retry against /preapproval/{paymentId} (which returns 400).
    if (!resolvedFromPayment) {
      await logStep(supabaseClient, "warn", "webhook", "orphan_subscription_payment_ignored", {
        payment_id: preapprovalId,
        preapproval_id: null,
        external_reference: orphanPaymentMeta?.external_reference ?? null,
        reason: "no_linked_preapproval_found",
        timestamp: new Date().toISOString(),
      });
      await supabaseClient.from("processed_webhooks").update({
        status: 'ignored',
        last_error: 'orphan_subscription_payment_ignored',
        processed_at: new Date().toISOString(),
      }).eq("provider_event_id", String(eventId));
      return { ok: true, ignored: true, reason: "orphan_subscription_payment" };
    }
  }

  const mpResponse = await fetch(`https://api.mercadopago.com/preapproval/${actualPreapprovalId}`, {
    headers: { Authorization: `Bearer ${mpToken}` },
  });

  const sub = await mpResponse.json();
  if (!mpResponse.ok) {
    // Preapproval no longer exists or is malformed — do not retry forever.
    if (mpResponse.status === 404 || mpResponse.status === 400) {
      await logStep(supabaseClient, "warn", "webhook", "orphan_subscription_payment_ignored", {
        payment_id: type === "subscription_authorized_payment" ? preapprovalId : null,
        preapproval_id: actualPreapprovalId,
        external_reference: orphanPaymentMeta?.external_reference ?? null,
        reason: `preapproval_lookup_${mpResponse.status}`,
        mp_response: sub,
        timestamp: new Date().toISOString(),
      });
      await supabaseClient.from("processed_webhooks").update({
        status: 'ignored',
        last_error: `preapproval_${mpResponse.status}: ${JSON.stringify(sub).slice(0, 200)}`,
        processed_at: new Date().toISOString(),
      }).eq("provider_event_id", String(eventId));
      return { ok: true, ignored: true, reason: "preapproval_not_found" };
    }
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
    const frequency = sub.auto_recurring?.frequency;
    let newPlanType: string | null = null;
    if (frequency === 6) newPlanType = "semestral";
    else if (frequency === 12) newPlanType = "anual";

    if (!newPlanType) {
      await logStep(supabaseClient, "warn", "webhook", "legacy_monthly_webhook_blocked", {
        userId,
        frequency,
        preapprovalId: actualPreapprovalId,
      });
      await supabaseClient
        .from("profiles")
        .update({
          provider_subscription_status: "cancelled",
          provider_synced_at: new Date().toISOString(),
        })
        .eq("id", userId);
      try {
        await fetch(`https://api.mercadopago.com/preapproval/${actualPreapprovalId}`, {
          method: "PUT",
          headers: { Authorization: `Bearer ${mpToken}`, "Content-Type": "application/json" },
          body: JSON.stringify({ status: "cancelled" }),
        });
      } catch (e) {
        await logStep(supabaseClient, "error", "webhook", "Failed to cancel legacy preapproval at MP", { error: String(e) });
      }
      await supabaseClient.from("processed_webhooks").update({
        status: 'blocked_legacy_monthly',
        processed_at: new Date().toISOString()
      }).eq("provider_event_id", String(eventId));
      return { ok: true, blocked: true };
    }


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

  // Finalize
  await supabaseClient.from("processed_webhooks").update({ 
    status: 'processed', 
    processed_at: new Date().toISOString(),
    last_error: null 
  }).eq("provider_event_id", String(eventId));

  return { ok: true };
}
