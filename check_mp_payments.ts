
import { createClient } from "npm:@supabase/supabase-js@2";

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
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
  webhooks.forEach(w => {
    const id = w.payload?.data?.id || w.payload?.id;
    if (id && w.payload?.type === 'payment') paymentIds.add(id);
  });

  console.log(`Found ${paymentIds.size} unique payment IDs that were rate limited.`);

  for (const id of paymentIds) {
    console.log(`Checking payment ${id}...`);
    try {
      const resp = await fetch(`https://api.mercadopago.com/v1/payments/${id}`, {
        headers: { Authorization: `Bearer ${mpToken}` }
      });
      if (resp.ok) {
        const payment = await resp.json();
        console.log(`- ID: ${id}, Status: ${payment.status}, Email: ${payment.payer?.email}, Ref: ${payment.external_reference}`);
        if (payment.payer?.email === 'veronicabborges@gmail.com' || payment.external_reference?.includes('8871dc4c')) {
          console.log(`>>> MATCH FOUND for Veronica!`);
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
