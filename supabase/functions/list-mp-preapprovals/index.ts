import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const mpToken = Deno.env.get("MERCADOPAGO_ACCESS_TOKEN");
    if (!mpToken) throw new Error("MERCADOPAGO_ACCESS_TOKEN missing");

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } }
    );

    // Admin gate
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("No auth header");
    const supabaseAnon = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? ""
    );
    const { data: userData, error: userError } = await supabaseAnon.auth.getUser(
      authHeader.replace("Bearer ", "")
    );
    if (userError || !userData.user) throw new Error("Not authenticated");
    const { data: isAdmin } = await supabaseAdmin.rpc("has_role", {
      _user_id: userData.user.id,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Admin access required");

    // Paginate through MP preapproval search
    const all: any[] = [];
    let offset = 0;
    const limit = 100;
    for (let i = 0; i < 50; i++) {
      const url = `https://api.mercadopago.com/preapproval/search?status=authorized&limit=${limit}&offset=${offset}`;
      const r = await fetch(url, { headers: { Authorization: `Bearer ${mpToken}` } });
      if (!r.ok) {
        const txt = await r.text();
        throw new Error(`MP error ${r.status}: ${txt}`);
      }
      const json = await r.json();
      const results = json.results || [];
      all.push(...results);
      if (results.length < limit) break;
      offset += limit;
    }

    const summarized = all.map((p: any) => ({
      id: p.id,
      status: p.status,
      payer_email: p.payer_email,
      external_reference: p.external_reference,
      frequency: p.auto_recurring?.frequency,
      frequency_type: p.auto_recurring?.frequency_type,
      amount: p.auto_recurring?.transaction_amount,
      next_payment_date: p.next_payment_date,
      date_created: p.date_created,
    }));

    const monthly = summarized.filter((p) => p.frequency === 1);
    const semestral = summarized.filter((p) => p.frequency === 6);
    const anual = summarized.filter((p) => p.frequency === 12);
    const other = summarized.filter(
      (p) => ![1, 6, 12].includes(p.frequency as number)
    );

    return new Response(
      JSON.stringify(
        {
          total_authorized: summarized.length,
          counts: {
            monthly: monthly.length,
            semestral: semestral.length,
            anual: anual.length,
            other: other.length,
          },
          monthly_preapprovals: monthly,
          other_preapprovals: other,
          all: summarized,
        },
        null,
        2
      ),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 }
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return new Response(JSON.stringify({ error: msg }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 400,
    });
  }
});
