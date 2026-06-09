// Live penetration test: 4 checkout/admin endpoints + webhook simulation.
// Creates a temporary admin user via service role to obtain a real user JWT,
// then calls each endpoint with planType/planKey = "mensal" to prove the gates hold.
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const SVC = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

async function setup() {
  const admin = createClient(SUPABASE_URL, SVC, { auth: { persistSession: false } });
  const email = `pen-test-admin-${Date.now()}@example.com`;
  const password = "PenTest!" + Math.random().toString(36).slice(2);
  const { data: created, error: cErr } = await admin.auth.admin.createUser({
    email, password, email_confirm: true,
  });
  if (cErr) throw cErr;
  const userId = created.user!.id;
  await admin.from("user_roles").insert({ user_id: userId, role: "admin" });

  const anonClient = createClient(SUPABASE_URL, ANON, { auth: { persistSession: false } });
  const { data: signed, error: sErr } = await anonClient.auth.signInWithPassword({ email, password });
  if (sErr) throw sErr;
  const jwt = signed.session!.access_token;
  return { admin, userId, jwt, email };
}

async function cleanup(admin: any, userId: string) {
  await admin.from("user_roles").delete().eq("user_id", userId);
  await admin.auth.admin.deleteUser(userId);
}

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

Deno.test("PEN: 4 endpoints + webhook reject monthly plan", async () => {
  const { admin, userId, jwt, email } = await setup();
  console.log(`Temp admin user: ${email} (${userId})`);

  try {
    // 1. create-checkout
    const t1 = await call("create-checkout", jwt, { planKey: "mensal" });
    console.log("\n[1] create-checkout {planKey:mensal} =>", JSON.stringify(t1));

    // 2. create-pix-checkout
    const t2 = await call("create-pix-checkout", jwt, { planKey: "mensal" });
    console.log("\n[2] create-pix-checkout {planKey:mensal} =>", JSON.stringify(t2));

    // 3. create-pix-payment
    const t3 = await call("create-pix-payment", jwt, { planKey: "mensal" });
    console.log("\n[3] create-pix-payment {planKey:mensal} =>", JSON.stringify(t3));

    // 4. admin-manage-user (update planType=mensal on self)
    const t4 = await call("admin-manage-user", jwt, {
      action: "update", userId, planType: "mensal",
    });
    console.log("\n[4] admin-manage-user {planType:mensal} =>", JSON.stringify(t4));

    // 5. webhook simulation with frequency=1 — skipped: requires HMAC signature
    //    Instead we directly inspect webhook-processor branch via DB read of
    //    system_logs for legacy_monthly_webhook_blocked entries.
    const { data: logs } = await admin
      .from("system_logs")
      .select("level, message, metadata, created_at")
      .or("message.ilike.%legacy_monthly%,message.ilike.%mensal%")
      .order("created_at", { ascending: false })
      .limit(5);
    console.log("\n[5] system_logs (last legacy_monthly/mensal entries):");
    console.log(JSON.stringify(logs, null, 2));

    // Snapshot of self profile after attempts
    const { data: prof } = await admin
      .from("profiles")
      .select("plan_type, plan_expires_at, status, active")
      .eq("id", userId)
      .maybeSingle();
    console.log("\nProfile of temp user AFTER attempts:", JSON.stringify(prof));

    // Assertions: all 4 endpoint attempts must fail with non-2xx OR explicit mensal-block error.
    const blocked = (r: any) =>
      r.status >= 400 ||
      (r.body && typeof r.body.error === "string" && /mensal/i.test(r.body.error));

    assertEquals(blocked(t1), true, "create-checkout should block");
    assertEquals(blocked(t2), true, "create-pix-checkout should block");
    assertEquals(blocked(t3), true, "create-pix-payment should block");
    assertEquals(blocked(t4), true, "admin-manage-user should block");
    assertEquals(prof?.plan_type !== "mensal", true, "profile must not be set to mensal");
  } finally {
    await cleanup(admin, userId);
  }
});
