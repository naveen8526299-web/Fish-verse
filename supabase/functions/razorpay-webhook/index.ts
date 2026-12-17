// Supabase Edge Function: razorpay-webhook
// Verifies X-Razorpay-Signature using RAZORPAY_WEBHOOK_SECRET and settles payment.captured,
// payment_link.paid, and payment.failed events reliably in background.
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
    const rawBody = await req.text();
    const signature = req.headers.get("x-razorpay-signature") ?? "";
    const { keyId, keySecret, webhookSecret } = getRazorpaySecrets();

    if (!webhookSecret) {
      return jsonResponse({ error: "RAZORPAY_WEBHOOK_SECRET not configured." }, 503);
    }

    const expectedSig = await hmacSha256Hex(webhookSecret, rawBody);
    if (!timingSafeEqualHex(expectedSig, signature)) {
      return jsonResponse({ error: "Invalid webhook signature." }, 400);
    }

    const event = JSON.parse(rawBody);
    const eventName = String(event?.event || "");
    const paymentEntity = event?.payload?.payment?.entity;
    const linkEntity = event?.payload?.payment_link?.entity;
    const notes = paymentEntity?.notes || linkEntity?.notes || {};

    const supabase = getServiceSupabase();
    let order: Record<string, unknown> | null = null;

    if (notes?.order_id) {
      const { data } = await supabase.from("orders").select("*").eq("id", notes.order_id).maybeSingle();
      order = data;
    } else if (paymentEntity?.order_id) {
      const { data } = await supabase
        .from("orders")
        .select("*")
        .eq("razorpay_order_id", paymentEntity.order_id)
        .maybeSingle();
      order = data;
    } else if (linkEntity?.id) {
      const { data } = await supabase
        .from("orders")
        .select("*")
        .eq("razorpay_payment_link_id", linkEntity.id)
        .maybeSingle();
      order = data;
    }

    if (!order) {
      return jsonResponse({ received: true, matched: false });
    }

    const expectedPaise =
      Number(order.expected_amount_paise) || Math.round(Number(order.grand_total) * 100);

    if (eventName === "payment.captured" || eventName === "payment_link.paid") {
      if (keyId && keySecret && paymentEntity?.id) {
        const res = await fetchAndSettleRazorpayPayment({
          supabase,
          order,
          razorpayPaymentId: paymentEntity.id,
          keyId,
          keySecret,
          actor: `razorpay-webhook:${eventName}`,
        });
        return jsonResponse({ received: true, matched: true, result: res });
      }

      const paidPaise = Number(paymentEntity?.amount || linkEntity?.amount_paid || 0);
      const isPartial = paidPaise < expectedPaise;
      const nextStatus = isPartial ? "PARTIAL" : "PAID";

      await supabase
        .from("orders")
        .update({
          payment_status: nextStatus,
          paid_amount_paise: paidPaise,
          amount_paid: Math.round(paidPaise / 100),
          razorpay_payment_id: paymentEntity?.id ?? null,
          verified_at: new Date().toISOString(),
          verified_by: `razorpay-webhook:${eventName}`,
        })
        .eq("id", order.id);

      await logPaymentEvent(supabase, {
        order_id: String(order.id),
        shop_id: String(order.shop_id),
        event_type: `webhook_${eventName}`,
        payment_method: eventName === "payment_link.paid" ? "RAZORPAY_LINK" : "RAZORPAY",
        status: nextStatus,
        expected_amount_paise: expectedPaise,
        received_amount_paise: paidPaise,
        mismatch_flag: isPartial,
        provider_ref: paymentEntity?.id || linkEntity?.id,
        actor: "razorpay-webhook",
        payload: { event: eventName },
      });

      return jsonResponse({ received: true, matched: true, status: nextStatus });
    }

    if (eventName === "payment.failed") {
      await supabase
        .from("orders")
        .update({
          payment_status: "FAILED",
          razorpay_payment_id: paymentEntity?.id ?? null,
          rejection_reason: paymentEntity?.error_description ?? "Razorpay payment failed",
        })
        .eq("id", order.id);

      await logPaymentEvent(supabase, {
        order_id: String(order.id),
        shop_id: String(order.shop_id),
        event_type: "webhook_payment.failed",
        payment_method: "RAZORPAY",
        status: "FAILED",
        expected_amount_paise: expectedPaise,
        received_amount_paise: 0,
        mismatch_flag: true,
        provider_ref: paymentEntity?.id,
        actor: "razorpay-webhook",
        notes: paymentEntity?.error_description ?? "Payment failed",
      });
    }

    return jsonResponse({ received: true, matched: true, event: eventName });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : "Webhook processing error." },
      500
    );
  }
});
