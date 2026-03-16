import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[SEED-USERS] ${step}${detailsStr}`);
};

const calcExpiration = (planType: string): string | null => {
  if (planType === "free" || planType === "vitalicio") return null;
  const now = new Date();
  if (planType === "mensal") now.setMonth(now.getMonth() + 1);
  if (planType === "semestral") now.setMonth(now.getMonth() + 6);
  if (planType === "anual") now.setFullYear(now.getFullYear() + 1);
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

  try {
    logStep("Function started");

    const { users, defaultPassword } = await req.json();
    if (!users || !Array.isArray(users)) throw new Error("users array required");
    logStep("Processing", { count: users.length });

    const results = { created: 0, updated: 0, errors: [] as string[] };

    for (const entry of users) {
      const email = entry.email?.trim()?.toLowerCase();
      if (!email || !email.includes("@")) {
        results.errors.push(`Invalid: ${entry.email}`);
        continue;
      }

      const planType = entry.planType || "mensal";
      const name = entry.name || email.split("@")[0];
      const password = entry.password || defaultPassword || "CriArte2024!";
      const status = entry.status || "aprovado";
      const expiresAt = entry.expiresAt || calcExpiration(planType);

      try {
        const { data: existing } = await supabaseAdmin
          .from("profiles")
          .select("id")
          .eq("email", email)
          .maybeSingle();

        if (existing) {
          await supabaseAdmin.from("profiles").update({
            plan_type: planType,
            plan_expires_at: expiresAt,
            status,
            active: status === "aprovado",
          }).eq("id", existing.id);
          results.updated++;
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
            await new Promise((r) => setTimeout(r, 100));
            await supabaseAdmin.from("profiles").update({
              name,
              plan_type: planType,
              plan_expires_at: expiresAt,
              status,
              active: status === "aprovado",
            }).eq("id", newUser.user.id);
            results.created++;
          }
        }
        logStep("Processed", { email, status: existing ? "updated" : "created" });
      } catch (err) {
        results.errors.push(`${email}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    logStep("Complete", results);
    return new Response(JSON.stringify(results), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    logStep("ERROR", { message: msg });
    return new Response(JSON.stringify({ error: msg }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
