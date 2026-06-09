// Cancel the residual monthly preapproval found in the MP audit.
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";

Deno.test("cancel residual monthly preapproval 36ff0f472117421297e2d2215ec7a393", async () => {
  const mpToken = Deno.env.get("MERCADOPAGO_ACCESS_TOKEN");
  if (!mpToken) throw new Error("MERCADOPAGO_ACCESS_TOKEN missing");

  const preapprovalId = "36ff0f472117421297e2d2215ec7a393";

  // 1) Fetch current state
  const getR = await fetch(`https://api.mercadopago.com/preapproval/${preapprovalId}`, {
    headers: { Authorization: `Bearer ${mpToken}` },
  });
  const getJson = await getR.json();
  console.log("BEFORE:", JSON.stringify({
    id: getJson.id,
    status: getJson.status,
    payer_email: getJson.payer_email,
    external_reference: getJson.external_reference,
    frequency: getJson.auto_recurring?.frequency,
    amount: getJson.auto_recurring?.transaction_amount,
    next_payment_date: getJson.next_payment_date,
  }, null, 2));

  // 2) Cancel
  const cancelR = await fetch(`https://api.mercadopago.com/preapproval/${preapprovalId}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${mpToken}`,
    },
    body: JSON.stringify({ status: "cancelled" }),
  });
  const cancelJson = await cancelR.json();
  console.log("CANCEL response status:", cancelR.status);
  console.log("CANCEL body:", JSON.stringify({
    id: cancelJson.id,
    status: cancelJson.status,
    payer_email: cancelJson.payer_email,
  }, null, 2));

  // 3) Re-list monthly authorized
  const listR = await fetch(
    `https://api.mercadopago.com/preapproval/search?status=authorized&limit=100`,
    { headers: { Authorization: `Bearer ${mpToken}` } }
  );
  const listJson = await listR.json();
  const stillMonthly = (listJson.results || []).filter((p: any) =>
    p.auto_recurring?.frequency === 1 && p.auto_recurring?.frequency_type === "months"
  );
  console.log("AFTER: monthly authorized remaining:", stillMonthly.length);
  console.log(JSON.stringify(stillMonthly.map((p: any) => ({
    id: p.id, payer_email: p.payer_email, amount: p.auto_recurring?.transaction_amount,
  })), null, 2));

  assertEquals(cancelR.ok, true);
});
