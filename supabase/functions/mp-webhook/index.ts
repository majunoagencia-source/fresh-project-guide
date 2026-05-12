import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import { processWebhookEvent } from "../_shared/webhook-processor.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const PROVIDER_SOURCE = "mercado_pago";

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } }
  );

  let eventId = "unknown";
  let body: any = null;

  try {
    const webhookSecret = Deno.env.get("MP_WEBHOOK_SECRET");
    const xSignature = req.headers.get("x-signature");
    const xRequestId = req.headers.get("x-request-id");
    const url = new URL(req.url);
    const dataId = url.searchParams.get("data.id") || url.searchParams.get("id") || "";

    // 1. Initial Data Capture
    try {
      body = await req.json();
      eventId = body.id || dataId || `fallback_${Date.now()}`;
    } catch (e) {
      return new Response(JSON.stringify({ error: "Invalid body" }), { status: 400, headers: corsHeaders });
    }

    const headers: Record<string, string> = {};
    req.headers.forEach((v, k) => { headers[k] = v; });

    // 2. IDEMPOTENCY RECORDING (Level 1 Resilience)
    const { data: existing, error: idempotencyError } = await supabaseClient
      .from("processed_webhooks")
      .upsert({
        provider_event_id: String(eventId),
        provider: PROVIDER_SOURCE,
        status: "pending",
        payload: body,
        headers: headers,
        request_id: xRequestId
      }, { onConflict: 'provider_event_id' })
      .select('status, attempts')
      .single();

    if (idempotencyError) {
      console.error("DB Error:", idempotencyError);
      return new Response(JSON.stringify({ error: "DB Error" }), { status: 500, headers: corsHeaders });
    }

    if (existing?.status === 'processed') {
      return new Response(JSON.stringify({ ok: true, duplicated: true }), { headers: corsHeaders });
    }

    // 3. SECURITY CHECK
    if (!webhookSecret) {
      await supabaseClient.from("processed_webhooks").update({ status: 'security_failed', last_error: 'Secret missing' }).eq("provider_event_id", String(eventId));
      return new Response(JSON.stringify({ error: "Service unavailable" }), { status: 503, headers: corsHeaders });
    }

    if (!xSignature || !xRequestId) {
      await supabaseClient.from("processed_webhooks").update({ status: 'security_failed', last_error: 'Missing headers' }).eq("provider_event_id", String(eventId));
      return new Response(JSON.stringify({ error: "Missing signature" }), { status: 401, headers: corsHeaders });
    }

    const parts = Object.fromEntries(
      xSignature.split(",").map((p: string) => {
        const [k, ...vParts] = p.split("=");
        return [k.trim(), vParts.join("=").trim()];
      })
    );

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
      await supabaseClient.from("processed_webhooks").update({ status: 'security_failed', last_error: 'Signature mismatch' }).eq("provider_event_id", String(eventId));
      return new Response(JSON.stringify({ error: "Signature mismatch" }), { status: 401, headers: corsHeaders });
    }

    // 4. CORE PROCESSING
    await supabaseClient.from("processed_webhooks").update({ status: 'processing', attempts: (existing?.attempts || 0) + 1 }).eq("provider_event_id", String(eventId));
    
    const result = await processWebhookEvent(supabaseClient, eventId, body);
    return new Response(JSON.stringify(result), { headers: corsHeaders });

  } catch (error: any) {
    console.error("Critical webhook error:", error);
    
    const maxAttempts = 10;
    const { data: current } = await supabaseClient.from("processed_webhooks").select('attempts').eq("provider_event_id", String(eventId)).single();
    const attempts = current?.attempts || 1;

    if (attempts < maxAttempts) {
      const backoffMinutes = [1, 5, 15, 30, 60, 120, 240, 480, 720, 1440];
      const nextRetry = new Date();
      nextRetry.setMinutes(nextRetry.getMinutes() + (backoffMinutes[attempts - 1] || 60));

      await supabaseClient.from("processed_webhooks").update({ 
        status: 'retrying', 
        last_error: error.message,
        next_retry_at: nextRetry.toISOString()
      }).eq("provider_event_id", String(eventId));
    } else {
      await supabaseClient.from("processed_webhooks").update({ 
        status: 'failed', 
        last_error: `Max attempts reached: ${error.message}` 
      }).eq("provider_event_id", String(eventId));
    }

    return new Response(JSON.stringify({ error: error.message, retry: attempts < maxAttempts }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
