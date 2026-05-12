
async function testHmac() {
  const webhookSecret = process.env.MP_WEBHOOK_SECRET;
  const manifest = "id:158030655113;request-id:78107468-6a38-4b1a-8ef6-549b56197f74;ts:1778609185;";
  const received = "4b780ff09abf7f4dfd1b32ef5b9b84d25136bfc91fee7da5ae90b4a034c7a48c";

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

  console.log(`Manifest: ${manifest}`);
  console.log(`Computed: ${computedHash}`);
  console.log(`Received: ${received}`);
  console.log(`Match: ${computedHash === received}`);
}

testHmac();
