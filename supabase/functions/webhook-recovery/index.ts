import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import { processWebhookEvent } from "../_shared/webhook-processor.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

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
    // 1. Health Update
    await supabaseClient
      .from("system_health")
      .upsert({ id: 'webhook_recovery', last_run: new Date().toISOString(), status: 'ok' });

    // 2. Fetch webhooks that need recovery
    const now = new Date().toISOString();
    const tenMinsAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    
    // Recovery Logic:
    // - retrying: next_retry_at <= now
    // - pending/processing: older than 15 mins (stuck)
    const fifteenMinsAgo = new Date(Date.now() - 15 * 60 * 1000).toISOString();

    // Passo leve: só busca os IDs. A leitura completa (com payload) só acontece se houver algo a reprocessar.
    const { data: candidates, error: probeError } = await supabaseClient
      .from("processed_webhooks")
      .select("id")
      .or(`status.eq.retrying,and(status.in.(pending,processing),created_at.lt.${fifteenMinsAgo})`)
      .lte("next_retry_at", now)
      .limit(20);
    if (probeError) throw probeError;

    const { data: toRetry, error: fetchError } = (candidates?.length ?? 0) === 0
      ? { data: [] as any[], error: null }
      : await supabaseClient
      .from("processed_webhooks")
      .select("*")
      .in("id", candidates!.map((c: any) => c.id));

    if (fetchError) throw fetchError;

    console.log(`[WEBHOOK-RECOVERY] Found ${toRetry?.length || 0} webhooks to process.`);

    const results = [];
    for (const webhook of (toRetry || [])) {
      try {
        await supabaseClient.from("processed_webhooks").update({ 
          status: 'processing', 
          attempts: webhook.attempts + 1 
        }).eq("id", webhook.id);

        const result = await processWebhookEvent(supabaseClient, webhook.provider_event_id, webhook.payload);
        results.push({ id: webhook.id, status: 'success', result });
        
      } catch (error: any) {
        const maxAttempts = 10;
        const attempts = webhook.attempts + 1;

        if (attempts < maxAttempts) {
          const backoffMinutes = [1, 5, 15, 30, 60, 120, 240, 480, 720, 1440];
          const nextRetry = new Date();
          nextRetry.setMinutes(nextRetry.getMinutes() + (backoffMinutes[attempts - 1] || 60));

          await supabaseClient.from("processed_webhooks").update({ 
            status: 'retrying', 
            last_error: error.message,
            next_retry_at: nextRetry.toISOString()
          }).eq("id", webhook.id);
        } else {
          await supabaseClient.from("processed_webhooks").update({ 
            status: 'failed', 
            last_error: `Max attempts reached: ${error.message}` 
          }).eq("id", webhook.id);
          
          // CRITICAL ALERT: Max attempts reached
          await supabaseClient.from("system_alerts").insert({
            type: 'max_retries_reached',
            severity: 'critical',
            message: `Webhook ${webhook.provider_event_id} falhou definitivamente após ${maxAttempts} tentativas.`,
            metadata: { event_id: webhook.provider_event_id, last_error: error.message }
          });
        }
        results.push({ id: webhook.id, status: 'failed', error: error.message });
      }
    }

    // 3. Anomaly Detection
    const oneHourAgo = new Date(Date.now() - 3600 * 1000).toISOString();
    const { count: failCount } = await supabaseClient
      .from("processed_webhooks")
      .select('id', { count: 'exact', head: true })
      .in('status', ['failed', 'retrying'])
      .gt('created_at', oneHourAgo);

    if ((failCount || 0) > 10) {
      await supabaseClient.from("system_alerts").insert({
        type: 'high_error_rate',
        severity: 'warning',
        message: `Alta taxa de erro em webhooks: ${failCount} falhas na última hora.`,
        metadata: { count: failCount }
      });
    }

    return new Response(JSON.stringify({ processed: results.length, results }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });

  } catch (error: any) {
    console.error("[WEBHOOK-RECOVERY] Critical error:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
