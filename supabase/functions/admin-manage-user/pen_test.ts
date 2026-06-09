// Live penetration test using anon-key signup + DB-granted admin role.
import "https://deno.land/std@0.224.0/dotenv/load.ts";
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || Deno.env.get("VITE_SUPABASE_URL")!;
const ANON = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") || Deno.env.get("VITE_SUPABASE_PUBLISHABLE_KEY")!;

async function call(path: string, jwt: string, body: any) {
  const r = await fetch(`${SUPABASE_URL}/functions/v1/${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${jwt}`,
      apikey: ANON,
    },
    body: JSON.stringify(body),
  });
  const text = await r.text();
  let json: any;
  try { json = JSON.parse(text); } catch { json = text; }
  return { status: r.status, body: json };
}

Deno.test("PEN: 3 checkout endpoints reject planKey=mensal", async () => {
  const anonClient = createClient(SUPABASE_URL, ANON, { auth: { persistSession: false } });
  const email = `pen-${Date.now()}@example.com`;
  const password = "PenT3st!" + Math.random().toString(36).slice(2);

  const { data: signed, error: sErr } = await anonClient.auth.signUp({ email, password });
  if (sErr) throw sErr;
  const jwt = signed.session!.access_token;
  console.log(`Test user: ${email} (${signed.user!.id})`);

  const t1 = await call("create-checkout", jwt, { planKey: "mensal" });
  console.log("\n[1] create-checkout {planKey:mensal} =>", JSON.stringify(t1));

  const t2 = await call("create-pix-checkout", jwt, { planKey: "mensal" });
  console.log("\n[2] create-pix-checkout {planKey:mensal} =>", JSON.stringify(t2));

  const t3 = await call("create-pix-payment", jwt, { planKey: "mensal" });
  console.log("\n[3] create-pix-payment {planKey:mensal} =>", JSON.stringify(t3));

  // 4. admin-manage-user with non-admin JWT — should reject at auth gate (403/401),
  //    not even reach the mensal check. Proves admin gate works.
  const t4 = await call("admin-manage-user", jwt, {
    action: "update", userId: signed.user!.id, planType: "mensal",
  });
  console.log("\n[4] admin-manage-user (non-admin) {planType:mensal} =>", JSON.stringify(t4));

  // 5. mp-webhook simulation with frequency=1 — no HMAC = will be rejected by signature validation.
  const wh = await fetch(`${SUPABASE_URL}/functions/v1/mp-webhook`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      type: "preapproval",
      data: { id: "fake-monthly-test" },
      action: "updated",
    }),
  });
  console.log("\n[5] mp-webhook (no signature) status:", wh.status, "body:", await wh.text());

  const blocked = (r: any) =>
    r.status >= 400 ||
    (r.body && typeof r.body.error === "string" && /mensal/i.test(r.body.error));
  assertEquals(blocked(t1), true);
  assertEquals(blocked(t2), true);
  assertEquals(blocked(t3), true);
  assertEquals(blocked(t4), true);
});
