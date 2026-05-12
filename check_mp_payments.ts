
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.SUPABASE_URL || "",
  process.env.SUPABASE_SERVICE_ROLE_KEY || ""
);

const mpToken = process.env.MERCADOPAGO_ACCESS_TOKEN;

async function checkPayments() {
  const { data: webhooks, error } = await supabase
    .from("processed_webhooks")
    .select("payload")
    .eq("status", "rate_limited")
    .gte("created_at", "2026-05-12T00:00:00Z");

  if (error) {
    console.error("Supabase error:", error);
    return;
  }

  const paymentIds = new Set();
  if (webhooks) {
    webhooks.forEach(w => {
      // payload might be a string or object depending on how it's stored
      const payload = typeof w.payload === 'string' ? JSON.parse(w.payload) : w.payload;
      const id = payload?.data?.id || payload?.id;
      if (id && (payload?.type === 'payment' || payload?.action?.includes('payment'))) {
        paymentIds.add(String(id));
      }
    });
  }

  console.log(`Found ${paymentIds.size} unique payment IDs that were rate limited today.`);

  for (const id of paymentIds) {
    console.log(`Checking payment ${id}...`);
    try {
      const resp = await fetch(`https://api.mercadopago.com/v1/payments/${id}`, {
        headers: { Authorization: `Bearer ${mpToken}` }
      });
      if (resp.ok) {
        const payment = await resp.json();
        console.log(`- ID: ${id}, Status: ${payment.status}, Email: ${payment.payer?.email}, Ref: ${payment.external_reference}`);
        if (payment.payer?.email === 'veronicabborges@gmail.com' || (payment.external_reference && payment.external_reference.includes('8871dc4c'))) {
          console.log(`>>> MATCH FOUND for Veronica!`);
          console.log(`Full Payment Data:`, JSON.stringify(payment, null, 2));
        }
      } else {
        console.log(`- Failed to fetch ${id}: ${resp.status}`);
      }
    } catch (e) {
      console.error(`- Error fetching ${id}:`, e);
    }
  }
}

checkPayments();
