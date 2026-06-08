// Cancela preapprovals MENSAIS legados no Mercado Pago.
// Uso (admin): POST sem body -> cancela a lista predefinida abaixo.
//              POST { emails: ["x@y.com", ...] } -> cancela esses emails.

import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const DEFAULT_EMAILS = [
  "malu.pepe.oliveira@gmail.com",
  "elidamarcos@gmail.com",
  "pinavanusa1@gmail.com",
  "mara.favacho@hotmail.com",
];

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const mpToken = Deno.env.get("MERCADOPAGO_ACCESS_TOKEN");
    if (!mpToken) {
      return new Response(JSON.stringify({ error: "MP token not configured" }), { status: 500, headers: corsHeaders });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } }
    );

    // Admin gate
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });
    }
    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userErr } = await supabase.auth.getUser(token);
    if (userErr || !userData.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });
    }
    const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: userData.user.id, _role: "admin" });
    if (!isAdmin) {
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403, headers: corsHeaders });
    }

    let emails: string[] = DEFAULT_EMAILS;
    try {
      const body = await req.json();
      if (Array.isArray(body?.emails) && body.emails.length > 0) emails = body.emails;
    } catch { /* keep default */ }

    const results: any[] = [];

    for (const email of emails) {
      const entry: any = { email, preapprovals: [] };
      try {
        // Find authorized preapprovals for this email
        const searchRes = await fetch(
          `https://api.mercadopago.com/preapproval/search?payer_email=${encodeURIComponent(email)}&status=authorized`,
          { headers: { Authorization: `Bearer ${mpToken}` } }
        );
        const searchJson = await searchRes.json();
        const items = Array.isArray(searchJson?.results) ? searchJson.results : [];

        if (items.length === 0) {
          entry.note = "No authorized preapprovals found";
        }

        for (const sub of items) {
          const sid = sub.id;
          const cancelRes = await fetch(`https://api.mercadopago.com/preapproval/${sid}`, {
            method: "PUT",
            headers: { Authorization: `Bearer ${mpToken}`, "Content-Type": "application/json" },
            body: JSON.stringify({ status: "cancelled" }),
          });
          const cancelJson = await cancelRes.json();
          entry.preapprovals.push({
            id: sid,
            ok: cancelRes.ok,
            status: cancelJson?.status,
            reason: cancelRes.ok ? null : cancelJson,
          });
        }

        // Mirror cancellation to local profile only if not admin_manual override
        const { data: profile } = await supabase
          .from("profiles")
          .select("id, subscription_override")
          .eq("email", email)
          .maybeSingle();
        if (profile && !profile.subscription_override) {
          await supabase.from("profiles").update({
            provider_subscription_status: "cancelled",
            provider_synced_at: new Date().toISOString(),
          }).eq("id", profile.id);
        }
      } catch (e: any) {
        entry.error = e?.message || String(e);
      }
      results.push(entry);
    }

    await supabase.from("system_logs").insert({
      level: "info",
      category: "admin",
      message: "Legacy monthly preapprovals cancellation run",
      metadata: { admin_user_id: userData.user.id, results },
    });

    return new Response(JSON.stringify({ ok: true, results }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e: any) {
    return new Response(JSON.stringify({ error: e?.message || "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
