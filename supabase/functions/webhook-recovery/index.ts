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
    // 1. Fetch webhooks that need recovery
    // - status = 'retrying' and next_retry_at <= now
    // - status = 'pending' and created_at < now - 10 minutes (stuck)
    // - status = 'processing' and updated_at < now - 20 minutes (stuck)
    
    const now = new Date().toISOString();
    const tenMinsAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    
    const { data: toRetry, error: fetchError } = await supabaseClient
      .from("processed_webhooks")
      .select("*")
      .or(`status.eq.retrying,and(status.eq.pending,created_at.lt.${tenMinsAgo})`)
      .lte("next_retry_at", now)
      .limit(20);

    if (fetchError) throw fetchError;

    console.log(`[WEBHOOK-RECOVERY] Found ${toRetry?.length || 0} webhooks to process.`);

    const results = [];
    for (const webhook of (toRetry || [])) {
      try {
        console.log(`[WEBHOOK-RECOVERY] Reprocessing event ${webhook.provider_event_id} (Attempt ${webhook.attempts + 1})`);
        
        await supabaseClient.from("processed_webhooks").update({ 
          status: 'processing', 
          attempts: webhook.attempts + 1 
        }).eq("id", webhook.id);

        const result = await processWebhookEvent(supabaseClient, webhook.provider_event_id, webhook.payload);
        results.push({ id: webhook.id, status: 'success', result });
        
      } catch (error: any) {
        console.error(`[WEBHOOK-RECOVERY] Failed to reprocess ${webhook.provider_event_id}:`, error);
        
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
        }
        results.push({ id: webhook.id, status: 'failed', error: error.message });
      }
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
