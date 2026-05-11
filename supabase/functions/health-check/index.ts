import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } }
  );

  const results: Record<string, any> = {
    timestamp: new Date().toISOString(),
    status: "healthy",
    checks: {}
  };

  try {
    // 1. Database Check
    const startTime = Date.now();
    const { data: dbCheck, error: dbError } = await supabase.from("profiles").select("id").limit(1);
    results.checks.database = {
      status: dbError ? "unhealthy" : "healthy",
      latency_ms: Date.now() - startTime,
      error: dbError?.message
    };

    // 2. Storage Check
    const { data: buckets, error: storageError } = await supabase.storage.listBuckets();
    results.checks.storage = {
      status: storageError ? "unhealthy" : "healthy",
      buckets_count: buckets?.length || 0,
      error: storageError?.message
    };

    // 3. Auth Check (Health check function itself tests this implicitly, but checking if roles exist)
    const { count: rolesCount, error: rolesError } = await supabase.from("user_roles").select("*", { count: 'exact', head: true });
    results.checks.auth_config = {
      status: rolesError ? "unhealthy" : "healthy",
      roles_initialized: (rolesCount ?? 0) > 0
    };

    // 4. Cron & Automation Check
    const { data: lastLogs, error: logsError } = await supabase
      .from("system_logs")
      .select("created_at")
      .order("created_at", { ascending: false })
      .limit(1);
    
    results.checks.automation = {
      status: logsError ? "unhealthy" : "healthy",
      last_activity: lastLogs?.[0]?.created_at || "no_recent_activity"
    };

    if (Object.values(results.checks).some((c: any) => c.status === "unhealthy")) {
      results.status = "degraded";
    }

    return new Response(JSON.stringify(results), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: results.status === "healthy" ? 200 : 500,
    });
  } catch (error) {
    return new Response(JSON.stringify({ status: "error", error: String(error) }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
