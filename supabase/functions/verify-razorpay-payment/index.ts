// Supabase Edge Function: verify-razorpay-payment
// Verifies HMAC-SHA256 signature and cross-checks GET /v1/payments/{id} amount & status.
// @ts-nocheck

import {
  CORS_HEADERS,
  fetchAndSettleRazorpayPayment,
  getRazorpaySecrets,
  getServiceSupabase,
  hmacSha256Hex,
  jsonResponse,
  logPaymentEvent,
  timingSafeEqualHex,
} from "../_shared/razorpay.ts";

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  try {
    const { order_id, razorpay_order_id, razorpay_payment_id, razorpay_signature } =
      await req.json();

    if (!order_id || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return jsonResponse({ error: "Missing required Razorpay verification fields." }, 400);
    }

    const { keyId, keySecret } = getRazorpaySecrets();
    if (!keyId || !keySecret) {
      return jsonResponse({ error: "Razorpay secrets are not configured on Edge Function." }, 503);
    }

    const supabase = getServiceSupabase();
    const { data: order, error: orderErr } = await supabase
      .from("orders")
      .select("*")
      .eq("id", order_id)
      .single();

    if (orderErr || !order) {
      return jsonResponse({ error: "Order not found." }, 404);
    }

    const expectedSig = await hmacSha256Hex(
      keySecret,
      `${razorpay_order_id}|${razorpay_payment_id}`
    );

    if (!timingSafeEqualHex(expectedSig, String(razorpay_signature))) {
      await supabase
        .from("orders")
        .update({ payment_status: "FAILED", razorpay_payment_id })
        .eq("id", order.id);

      await logPaymentEvent(supabase, {
        order_id: order.id,
        shop_id: order.shop_id,
        event_type: "signature_failed",
        payment_method: "RAZORPAY",
        status: "FAILED",
        expected_amount_paise:
          Number(order.expected_amount_paise) || Math.round(Number(order.grand_total) * 100),
        received_amount_paise: 0,
        mismatch_flag: true,
        provider_ref: razorpay_payment_id,
        actor: "verify-razorpay-payment",
        notes: "HMAC-SHA256 signature verification failed.",
      });

      return jsonResponse({ verified: false, status: "FAILED", error: "Invalid payment signature." }, 400);
    }

    const result = await fetchAndSettleRazorpayPayment({
      supabase,
      order,
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature,
      keyId,
      keySecret,
      actor: "verify-razorpay-payment",
    });

    if (!result.ok) {
      return jsonResponse({ verified: false, ...result }, result.status === "PARTIAL" ? 422 : 400);
    }

    return jsonResponse({ verified: true, ...result });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : "Payment verification failed." },
      500
    );
  }
});
