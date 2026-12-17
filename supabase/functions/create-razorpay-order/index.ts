// Supabase Edge Function: create-razorpay-order
// Authoritatively loads grand_total from Postgres orders table (never trusts client amount).
// @ts-nocheck

import {
  CORS_HEADERS,
  getRazorpaySecrets,
  getServiceSupabase,
  jsonResponse,
  logPaymentEvent,
  razorpayRequest,
} from "../_shared/razorpay.ts";

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  try {
    const { order_id } = await req.json();
    if (!order_id) {
      return jsonResponse({ error: "order_id is required" }, 400);
    }

    const { keyId, keySecret } = getRazorpaySecrets();
    if (!keyId || !keySecret) {
      return jsonResponse(
        {
          configured: false,
          error:
            "Razorpay server secrets (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are not configured yet. Please pay via Direct Shop UPI / Custom QR.",
        },
        503
      );
    }

    const supabase = getServiceSupabase();
    const { data: order, error: orderErr } = await supabase
      .from("orders")
      .select("id, shop_id, invoice_number, grand_total, customer_name, customer_phone, payment_status")
      .eq("id", order_id)
      .single();

    if (orderErr || !order) {
      return jsonResponse({ error: "Order not found." }, 404);
    }
    if (order.payment_status === "PAID") {
      return jsonResponse({ error: "Order is already PAID." }, 400);
    }

    const expectedAmountPaise = Math.round(Number(order.grand_total) * 100);
    if (expectedAmountPaise < 100) {
      return jsonResponse({ error: "Order grand total must be at least ₹1." }, 400);
    }

    const rzpRes = await razorpayRequest<{
      id: string;
      amount: number;
      currency: string;
      error?: { description?: string };
    }>("/orders", {
      method: "POST",
      keyId,
      keySecret,
      body: {
        amount: expectedAmountPaise,
        currency: "INR",
        receipt: order.invoice_number,
        notes: {
          order_id: order.id,
          shop_id: order.shop_id,
          customer_phone: order.customer_phone,
        },
      },
    });

    if (!rzpRes.ok || !rzpRes.data?.id) {
      await logPaymentEvent(supabase, {
        order_id: order.id,
        shop_id: order.shop_id,
        event_type: "razorpay_order_create_failed",
        payment_method: "RAZORPAY",
        status: "FAILED",
        expected_amount_paise: expectedAmountPaise,
        received_amount_paise: 0,
        mismatch_flag: false,
        actor: "create-razorpay-order",
        notes: rzpRes.data?.error?.description ?? "Razorpay order creation failed",
      });
      return jsonResponse(
        { error: rzpRes.data?.error?.description ?? "Razorpay order creation failed." },
        502
      );
    }

    await supabase
      .from("orders")
      .update({
        payment_method: "RAZORPAY",
        payment_status: "UNPAID",
        expected_amount_paise: expectedAmountPaise,
        razorpay_order_id: rzpRes.data.id,
      })
      .eq("id", order.id);

    await logPaymentEvent(supabase, {
      order_id: order.id,
      shop_id: order.shop_id,
      event_type: "razorpay_order_created",
      payment_method: "RAZORPAY",
      status: "UNPAID",
      expected_amount_paise: expectedAmountPaise,
      received_amount_paise: 0,
      mismatch_flag: false,
      provider_ref: rzpRes.data.id,
      actor: "create-razorpay-order",
      notes: `Created Razorpay order ${rzpRes.data.id} for ₹${order.grand_total}`,
    });

    return jsonResponse({
      key_id: keyId,
      razorpay_order_id: rzpRes.data.id,
      amount: expectedAmountPaise,
      currency: "INR",
      customer_name: order.customer_name,
      customer_phone: order.customer_phone,
      invoice_number: order.invoice_number,
    });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : "Failed to initialize Razorpay order." },
      500
    );
  }
});
