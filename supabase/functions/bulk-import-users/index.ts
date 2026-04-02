import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[BULK-IMPORT] ${step}${detailsStr}`);
};

const MANUAL_SUBSCRIPTION_SOURCE = "admin_manual";

const buildManualProfileUpdates = (updates: Record<string, unknown>) => {
  const normalizedUpdates = { ...updates };
  const touchesSubscription = ["plan_type", "plan_expires_at", "status", "active"].some((field) => field in normalizedUpdates);

  if (touchesSubscription) {
    normalizedUpdates.subscription_override = true;
    normalizedUpdates.subscription_source = MANUAL_SUBSCRIPTION_SOURCE;
  }

  return normalizedUpdates;
};

const calcExpiration = (planType: string): string | null => {
  const now = new Date();
  if (planType === "mensal") now.setMonth(now.getMonth() + 1);
  else if (planType === "semestral") now.setMonth(now.getMonth() + 6);
  else if (planType === "anual") now.setFullYear(now.getFullYear() + 1);
  else return null;
  return now.toISOString();
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseAdmin = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } }
  );

  const supabaseAnon = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_ANON_KEY") ?? ""
  );

  try {
    logStep("Function started");

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("No authorization header");

    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userError } = await supabaseAnon.auth.getUser(token);
    if (userError || !userData.user) throw new Error("Not authenticated");

    const { data: isAdmin } = await supabaseAdmin.rpc("has_role", {
      _user_id: userData.user.id,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Admin access required");
    logStep("Admin verified");

    const { users, defaultPassword, enrollCourseIds } = await req.json();
    if (!users || !Array.isArray(users) || users.length === 0) {
      throw new Error("users array is required");
    }
    logStep("Processing users", { count: users.length });

    const results = {
      created: 0,
      updated: 0,
      errors: [] as string[],
    };

    for (const entry of users) {
      const email = entry.email?.trim()?.toLowerCase();
      if (!email || !email.includes("@")) {
        results.errors.push(`Email inválido: ${entry.email}`);
        continue;
      }

      const planType = entry.planType || "mensal";
      const name = entry.name || email.split("@")[0];
      const password = entry.password || defaultPassword || Math.random().toString(36).slice(-10) + "A1!";
      const status = entry.status || "aprovado";
      const expiresAt = entry.expiresAt || calcExpiration(planType);

      try {
        const { data: existingProfile } = await supabaseAdmin
          .from("profiles")
          .select("id")
          .eq("email", email)
          .maybeSingle();

        if (existingProfile) {
          const { error: updateError } = await supabaseAdmin
            .from("profiles")
            .update(buildManualProfileUpdates({
              email,
              plan_type: planType,
              plan_expires_at: expiresAt,
              status,
              active: status === "aprovado",
              ...(entry.name ? { name } : {}),
            }))
            .eq("id", existingProfile.id);

          if (updateError) {
            results.errors.push(`${email}: ${updateError.message}`);
            continue;
          }

          if (enrollCourseIds && enrollCourseIds.length > 0) {
            for (const courseId of enrollCourseIds) {
              await supabaseAdmin
                .from("enrollments")
                .upsert({ user_id: existingProfile.id, course_id: courseId }, { onConflict: "user_id,course_id", ignoreDuplicates: true });
            }
          }

          results.updated++;
          logStep("Updated", { email, planType, status });
        } else {
          const { data: newUser, error: createError } = await supabaseAdmin.auth.admin.createUser({
            email,
            password,
            email_confirm: true,
            user_metadata: { name },
          });

          if (createError) {
            results.errors.push(`${email}: ${createError.message}`);
            continue;
          }

          if (newUser.user) {
            const { error: upsertError } = await supabaseAdmin
              .from("profiles")
              .upsert({
                id: newUser.user.id,
                ...buildManualProfileUpdates({
                  email,
                  name,
                  plan_type: planType,
                  plan_expires_at: expiresAt,
                  status,
                  active: status === "aprovado",
                }),
              }, { onConflict: "id" });

            if (upsertError) {
              results.errors.push(`${email}: ${upsertError.message}`);
              continue;
            }

            if (enrollCourseIds && enrollCourseIds.length > 0) {
              for (const courseId of enrollCourseIds) {
                await supabaseAdmin
                  .from("enrollments")
                  .upsert({ user_id: newUser.user.id, course_id: courseId }, { onConflict: "user_id,course_id", ignoreDuplicates: true });
              }
            }

            results.created++;
            logStep("Created", { email, planType, status });
          }
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        results.errors.push(`${email}: ${msg}`);
      }
    }

    logStep("Complete", results);

    return new Response(JSON.stringify(results), {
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
