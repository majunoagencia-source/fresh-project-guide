import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const PROVIDER_SOURCE = "mercado_pago";

const logStep = (step: string, details?: unknown) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : "";
  console.log(`[CHECK-SUBSCRIPTION] ${step}${detailsStr}`);
};

const PLAN_RANK: Record<string, number> = {
  free: 0,
  mensal: 1,
  semestral: 2,
  anual: 3,
};

// Evita gravar no banco quando o estado do provedor não mudou (só provider_synced_at mudaria).
const sameTs = (a: string | null | undefined, b: string | null | undefined) =>
  (a ? new Date(a).getTime() : null) === (b ? new Date(b).getTime() : null);
const providerUnchanged = (current: any, next: { provider_plan_type: string | null; provider_plan_expires_at: string | null; provider_subscription_status: string }) =>
  !!current &&
  (current.provider_plan_type ?? null) === next.provider_plan_type &&
  sameTs(current.provider_plan_expires_at, next.provider_plan_expires_at) &&
  (current.provider_subscription_status ?? null) === next.provider_subscription_status;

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

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";

  try {
    logStep("Function started");

    const mpToken = Deno.env.get("MERCADOPAGO_ACCESS_TOKEN");
    if (!mpToken) throw new Error("MERCADOPAGO_ACCESS_TOKEN is not set");

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("No authorization header provided");

    const supabaseClient = createClient(supabaseUrl, supabaseAnonKey);
    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userError } = await supabaseClient.auth.getUser(token);
    if (userError) throw new Error(`Authentication error: ${userError.message}`);
    const user = userData.user;
    if (!user?.email) throw new Error("User not authenticated or email not available");
    logStep("User authenticated", { userId: user.id, email: user.email });

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, { auth: { persistSession: false } });

    let response = await fetch(
      `https://api.mercadopago.com/preapproval/search?external_reference=${user.id}&status=authorized`,
      { headers: { Authorization: `Bearer ${mpToken}` } }
    );
    let result = await response.json();
    logStep("MP search by external_reference", { status: response.status, total: result.results?.length });

    if (!result.results || result.results.length === 0) {
      response = await fetch(
        `https://api.mercadopago.com/preapproval/search?payer_email=${encodeURIComponent(user.email)}&status=authorized`,
        { headers: { Authorization: `Bearer ${mpToken}` } }
      );
      result = await response.json();
      // CRITICAL: filter by external_reference to avoid cross-pollination between
      // platform users that happen to share the same Mercado Pago payer email/account.
      if (Array.isArray(result.results)) {
        const before = result.results.length;
        result.results = result.results.filter((sub: any) => sub.external_reference === user.id);
        logStep("MP search by email fallback (filtered by external_reference)", {
          status: response.status, total_before: before, total_after: result.results.length,
        });
      } else {
        logStep("MP search by email fallback", { status: response.status, total: 0 });
      }
    }

    if (!result.results || result.results.length === 0) {
      response = await fetch(
        `https://api.mercadopago.com/preapproval/search?external_reference=${user.id}&status=pending`,
        { headers: { Authorization: `Bearer ${mpToken}` } }
      );
      result = await response.json();
      logStep("MP search pending by external_reference", { status: response.status, total: result.results?.length });
    }


    if (!response.ok) {
      throw new Error(`Mercado Pago error [${response.status}]: ${JSON.stringify(result)}`);
    }

    const { data: currentProfile, error: currentProfileError } = await supabaseAdmin
      .from("profiles")
      .select("plan_type, status, subscription_override, plan_expires_at, active, subscription_source, provider_plan_type, provider_plan_expires_at, provider_subscription_status")
      .eq("id", user.id)
      .single();

    if (currentProfileError) {
      throw new Error(`Profile lookup error: ${currentProfileError.message}`);
    }

    const activeSubscriptions = result.results?.filter((sub: any) => sub.status === "authorized") || [];
    const hasActiveSub = activeSubscriptions.length > 0;
    let planType: string | null = null;
    let subscriptionEnd: string | null = null;

    if (hasActiveSub) {
      const sub = activeSubscriptions.sort(
        (a: any, b: any) => (b.auto_recurring?.frequency || 1) - (a.auto_recurring?.frequency || 1)
      )[0];

      const frequency = sub.auto_recurring?.frequency;
      if (frequency === 6) planType = "semestral";
      else if (frequency === 12) planType = "anual";
      else {
        logStep("legacy_monthly_blocked_in_check_subscription", { frequency, subId: sub.id });
        planType = null;
      }


      subscriptionEnd = sub.next_payment_date || null;

      logStep("Active subscription found", { id: sub.id, planType, frequency, subscriptionEnd });
    }

    if (planType && subscriptionEnd) {


      const providerState = buildProviderState(planType, subscriptionEnd, "authorized");
      const currentRank = PLAN_RANK[currentProfile?.plan_type || "free"] || 0;
      const newRank = PLAN_RANK[planType] || 0;

      logStep("Plan comparison", {
        currentPlan: currentProfile?.plan_type,
        newPlan: planType,
        currentRank,
        newRank,
        override: currentProfile?.subscription_override,
      });

      const providerSame = providerUnchanged(currentProfile, providerState);
      const officialSame =
        providerSame &&
        currentProfile?.status === "aprovado" &&
        currentProfile?.active === true &&
        currentProfile?.plan_type === planType &&
        currentProfile?.subscription_source === PROVIDER_SOURCE &&
        sameTs(currentProfile?.plan_expires_at, subscriptionEnd);

      if (currentProfile?.status !== "bloqueado" && !currentProfile?.subscription_override && newRank >= currentRank && officialSame) {
        logStep("Profile already in sync, skipped write");
      } else if (providerSame && (currentProfile?.status === "bloqueado" || currentProfile?.subscription_override || newRank < currentRank)) {
        logStep("Provider state unchanged, skipped write");
      } else if (currentProfile?.status === "bloqueado") {
        const { error: providerOnlyError } = await supabaseAdmin
          .from("profiles")
          .update(providerState)
          .eq("id", user.id);

        if (providerOnlyError) {
          logStep("ERROR storing provider state for blocked user", { error: providerOnlyError });
        } else {
          logStep("User is admin-blocked, stored provider state only", { userId: user.id });
        }
      } else if (currentProfile?.subscription_override) {
        const { error: providerOnlyError } = await supabaseAdmin
          .from("profiles")
          .update(providerState)
          .eq("id", user.id);

        if (providerOnlyError) {
          logStep("ERROR storing provider state for overridden profile", { error: providerOnlyError });
        } else {
          logStep("Manual override active, skipped official profile update", { userId: user.id, planType });
        }
      } else if (newRank >= currentRank) {
        const { error: updateError } = await supabaseAdmin
          .from("profiles")
          .update({
            ...providerState,
            status: "aprovado",
            plan_type: planType,
            plan_expires_at: subscriptionEnd,
            active: true,
            subscription_source: PROVIDER_SOURCE,
          })
          .eq("id", user.id);

        if (updateError) {
          logStep("ERROR updating profile", { error: updateError });
        } else {
          logStep("Profile updated from provider", { planType, wasUpgrade: newRank > currentRank });
        }
      } else {
        const { error: providerOnlyError } = await supabaseAdmin
          .from("profiles")
          .update(providerState)
          .eq("id", user.id);

        if (providerOnlyError) {
          logStep("ERROR storing provider state during downgrade skip", { error: providerOnlyError });
        } else {
          logStep("Skipping official downgrade, provider state stored only", {
            currentPlan: currentProfile?.plan_type,
            mpPlan: planType,
          });
        }
      }

      const { data: publishedCourses } = await supabaseAdmin
        .from("courses")
        .select("id")
        .eq("published", true);

      if (publishedCourses && publishedCourses.length > 0) {
        // Uma única gravação em lote em vez de uma por curso.
        await supabaseAdmin.from("enrollments").upsert(
          publishedCourses.map((course) => ({ user_id: user.id, course_id: course.id })),
          { onConflict: "user_id,course_id", ignoreDuplicates: true }
        );
        logStep("Auto-enrolled user in all courses", { userId: user.id, courseCount: publishedCourses.length });
      }
    } else if (providerUnchanged(currentProfile, buildProviderState(null, null, "none"))) {
      logStep("No active subscription found (provider state unchanged, skipped write)");
    } else {
      const { error: providerStateError } = await supabaseAdmin
        .from("profiles")
        .update(buildProviderState(null, null, "none"))
        .eq("id", user.id);

      if (providerStateError) {
        logStep("ERROR clearing provider state", { error: providerStateError });
      } else {
        logStep("No active subscription found");
      }
    }

    return new Response(
      JSON.stringify({
        subscribed: hasActiveSub,
        plan_type: planType,
        subscription_end: subscriptionEnd,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      }
    );
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logStep("ERROR", { message: errorMessage });
    return new Response(JSON.stringify({ error: errorMessage }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});