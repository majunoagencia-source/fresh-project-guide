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

// Plan hierarchy
const PLAN_RANK: Record<string, number> = {
  free: 0,
  mensal: 1,
  semestral: 2,
  anual: 3,
};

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

    // Use anon key client with user's token to get authenticated user
    const supabaseClient = createClient(supabaseUrl, supabaseAnonKey);
    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userError } = await supabaseClient.auth.getUser(token);
    if (userError) throw new Error(`Authentication error: ${userError.message}`);
    const user = userData.user;
    if (!user?.email) throw new Error("User not authenticated or email not available");
    logStep("User authenticated", { userId: user.id, email: user.email });

    // Use service role for DB operations
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, { auth: { persistSession: false } });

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

    // Also search for pending subscriptions (recently created, not yet authorized)
    if (!result.results || result.results.length === 0) {
      response = await fetch(
        `https://api.mercadopago.com/preapproval/search?external_reference=${user.id}&status=pending`,
        { headers: { "Authorization": `Bearer ${mpToken}` } }
      );
      result = await response.json();
      logStep("MP search pending by external_reference", { status: response.status, total: result.results?.length });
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
      // Pick the best plan (highest frequency = best plan)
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

      // Get current profile to handle upgrades correctly
      const { data: currentProfile } = await supabaseAdmin
        .from("profiles")
        .select("plan_type, status")
        .eq("id", user.id)
        .single();

      // NEVER override admin blocks
      if (currentProfile?.status === "bloqueado") {
        logStep("User is admin-blocked, skipping profile update", { userId: user.id });
      } else {
        const currentRank = PLAN_RANK[currentProfile?.plan_type || "free"] || 0;
        const newRank = PLAN_RANK[planType] || 0;

        logStep("Plan comparison", { currentPlan: currentProfile?.plan_type, newPlan: planType, currentRank, newRank });

        // Only update if MP plan is >= current (never downgrade admin manual changes)
        if (newRank >= currentRank) {
          const { error: updateError } = await supabaseAdmin
            .from("profiles")
            .update({
              status: "aprovado",
              plan_type: planType,
              plan_expires_at: subscriptionEnd,
              active: true,
            })
            .eq("id", user.id);

          if (updateError) {
            logStep("ERROR updating profile", { error: updateError });
          } else {
            logStep("Profile updated to plan", { planType, wasUpgrade: newRank > currentRank });
          }
        } else {
          logStep("Skipping downgrade - admin may have manually upgraded", { 
            currentPlan: currentProfile?.plan_type, mpPlan: planType 
          });
        }
      }

      // Auto-enroll user in all published courses
      const { data: publishedCourses } = await supabaseAdmin
        .from("courses")
        .select("id")
        .eq("published", true);

      if (publishedCourses && publishedCourses.length > 0) {
        for (const course of publishedCourses) {
          await supabaseAdmin
            .from("enrollments")
            .upsert(
              { user_id: user.id, course_id: course.id },
              { onConflict: "user_id,course_id", ignoreDuplicates: true }
            );
        }
        logStep("Auto-enrolled user in all courses", { userId: user.id, courseCount: publishedCourses.length });
      }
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
