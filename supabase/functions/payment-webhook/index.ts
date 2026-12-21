// Supabase Edge Function: payment-webhook
// Verifies cryptographic HMAC-SHA256 signature (x-razorpay-signature) & checks webhook_event_id idempotency.
// NEVER trusts frontend callbacks to mark online payments as paid.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

function toHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const secret = Deno.env.get("RAZORPAY_WEBHOOK_SECRET") ?? "";
  if (!secret) {
    return Response.json({ error: "RAZORPAY_WEBHOOK_SECRET not configured" }, { status: 503 });
  }

  const rawBody = await req.text();
  const sig = req.headers.get("x-razorpay-signature") ?? "";
  const eventIdHeader = req.headers.get("x-razorpay-event-id") ?? "";

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(rawBody));
  const expected = toHex(mac);

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
  );

  if (!timingSafeEqual(expected, sig)) {
    await supabase.from("payment_webhooks").insert({
      provider: "razorpay",
      webhook_event_id: `invalid_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`,
      event_type: "invalid_signature",
      signature_verified: false,
      payload_json: {},
    });
    return Response.json({ error: "Invalid HMAC signature" }, { status: 401 });
  }

  const body = JSON.parse(rawBody);
  const eventType = String(body.event ?? "unknown");
  const payment = body.payload?.payment?.entity;
  const eventId = eventIdHeader || body.id || `${eventType}_${payment?.id ?? Date.now()}`;

  // Idempotency check
  const { data: existing } = await supabase
    .from("payment_webhooks")
    .select("id")
    .eq("webhook_event_id", eventId)
    .maybeSingle();

  if (existing) {
    return Response.json({ received: true, duplicate: true, webhook_event_id: eventId });
  }

  await supabase.from("payment_webhooks").insert({
    provider: "razorpay",
    webhook_event_id: eventId,
    event_type: eventType,
    signature_verified: true,
    payload_json: body,
  });

  const orderId = payment?.notes?.order_id;
  if (orderId) {
    if (eventType === "payment.captured" || eventType === "payment_link.paid") {
      await supabase
        .from("orders")
        .update({ payment_status: "paid" })
        .eq("id", orderId);
    } else if (eventType === "payment.failed") {
      await supabase
        .from("orders")
        .update({ payment_status: "failed" })
        .eq("id", orderId);
    }
  }

  return Response.json({ received: true, webhook_event_id: eventId, eventType });
});
