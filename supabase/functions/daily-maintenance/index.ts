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

  const startedAt = new Date().toISOString();

  try {
    // 1. Snapshot critical metrics
    const { data: metrics, error: metricsError } = await supabase.rpc("get_business_health_metrics");

    if (metricsError || metrics == null) {
      // Never write a null snapshot — record the failure explicitly
      const errMsg = metricsError?.message ?? "RPC returned null";
      console.error("[daily-maintenance] get_business_health_metrics failed:", errMsg);

      await supabase.from("system_logs").insert({
        level: "error",
        category: "daily_snapshot_error",
        message: "Failed to capture daily business health snapshot",
        metadata: {
          error: errMsg,
          rpc: "get_business_health_metrics",
          started_at: startedAt,
          metrics_was_null: metrics == null,
        },
      });

      return new Response(
        JSON.stringify({ ok: false, stage: "metrics", error: errMsg }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500 }
      );
    }

    // 2. Persist the snapshot
    const { error: insertError } = await supabase.from("system_logs").insert({
      level: "info",
      category: "daily_snapshot",
      message: "Daily business health snapshot",
      metadata: metrics,
    });

    if (insertError) {
      console.error("[daily-maintenance] snapshot insert failed:", insertError.message);
      await supabase.from("system_logs").insert({
        level: "error",
        category: "daily_snapshot_error",
        message: "Snapshot computed but insert failed",
        metadata: { error: insertError.message, started_at: startedAt, metrics_preview: metrics },
      });
      return new Response(
        JSON.stringify({ ok: false, stage: "insert", error: insertError.message, metrics }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500 }
      );
    }

    // 3. Clean up old logs (retention: 30 days)
    const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const { error: cleanupError, count: cleanupCount } = await supabase
      .from("system_logs")
      .delete({ count: "exact" })
      .lt("created_at", cutoff);

    if (cleanupError) {
      console.error("[daily-maintenance] cleanup failed:", cleanupError.message);
      await supabase.from("system_logs").insert({
        level: "warn",
        category: "daily_snapshot_error",
        message: "Snapshot OK but log cleanup failed",
        metadata: { error: cleanupError.message, cutoff, started_at: startedAt },
      });
    }

    // 4. Check for security_failed webhook spikes (HMAC failures) — alert only, never reprocess
    const { data: securityCheck, error: securityCheckError } = await supabase
      .rpc("check_security_failed_webhooks", { _threshold: 5 });

    if (securityCheckError) {
      console.error("[daily-maintenance] security_failed check failed:", securityCheckError.message);
    }

    return new Response(
      JSON.stringify({
        ok: true,
        metrics,
        cleanup: { deleted: cleanupCount ?? 0, cutoff, error: cleanupError?.message ?? null },
        security_check: securityCheck ?? { error: securityCheckError?.message },
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 }
    );
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error("[daily-maintenance] uncaught:", msg);
    try {
      await supabase.from("system_logs").insert({
        level: "error",
        category: "daily_snapshot_error",
        message: "Uncaught exception in daily-maintenance",
        metadata: { error: msg, started_at: startedAt },
      });
    } catch (_) { /* swallow */ }
    return new Response(JSON.stringify({ ok: false, error: msg }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
