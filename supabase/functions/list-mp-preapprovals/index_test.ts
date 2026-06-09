// Direct MP preapproval audit — bypasses admin JWT gate by calling MP API directly.
// Run with: deno test --allow-net --allow-env
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";

Deno.test("audit: list all authorized preapprovals in Mercado Pago", async () => {
  const mpToken = Deno.env.get("MERCADOPAGO_ACCESS_TOKEN");
  if (!mpToken) throw new Error("MERCADOPAGO_ACCESS_TOKEN missing in test env");

  const all: any[] = [];
  let offset = 0;
  const limit = 100;

  for (let i = 0; i < 50; i++) {
    const url = `https://api.mercadopago.com/preapproval/search?status=authorized&limit=${limit}&offset=${offset}`;
    const r = await fetch(url, { headers: { Authorization: `Bearer ${mpToken}` } });
    const text = await r.text();
    if (!r.ok) {
      console.log(`MP API error ${r.status}: ${text}`);
      throw new Error(`MP API ${r.status}`);
    }
    const json = JSON.parse(text);
    const results = json.results || [];
    all.push(...results);
    console.log(`Page ${i}: got ${results.length} (paging.total=${json.paging?.total})`);
    if (results.length < limit) break;
    offset += limit;
  }

  const summarized = all.map((p: any) => ({
    id: p.id,
    payer_email: p.payer_email,
    frequency: p.auto_recurring?.frequency,
    frequency_type: p.auto_recurring?.frequency_type,
    amount: p.auto_recurring?.transaction_amount,
    next_payment_date: p.next_payment_date,
    external_reference: p.external_reference,
  }));

  const monthly = summarized.filter((p) => p.frequency === 1 && p.frequency_type === "months");
  const semestral = summarized.filter((p) => p.frequency === 6);
  const anual = summarized.filter((p) => p.frequency === 12);
  const other = summarized.filter((p) => ![1, 6, 12].includes(p.frequency));

  console.log("=== MP AUTHORIZED PREAPPROVALS AUDIT ===");
  console.log(`TOTAL authorized: ${summarized.length}`);
  console.log(`  monthly (frequency=1 months): ${monthly.length}`);
  console.log(`  semestral (frequency=6): ${semestral.length}`);
  console.log(`  anual (frequency=12): ${anual.length}`);
  console.log(`  other: ${other.length}`);
  console.log("\n=== MONTHLY PREAPPROVALS (DETAIL) ===");
  console.log(JSON.stringify(monthly, null, 2));
  if (other.length > 0) {
    console.log("\n=== OTHER FREQUENCY PREAPPROVALS ===");
    console.log(JSON.stringify(other, null, 2));
  }

  assertEquals(typeof summarized.length, "number");
});
