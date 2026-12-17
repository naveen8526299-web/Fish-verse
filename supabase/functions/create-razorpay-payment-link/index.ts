// Supabase Edge Function: create-razorpay-payment-link
// Generates a hosted Razorpay Payment Link with server-verified amount for owner WhatsApp sharing.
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
            "Razorpay server secrets are not configured yet. Use Direct Shop UPI / Custom QR Reminder meanwhile.",
        },
        503
      );
    }

    const supabase = getServiceSupabase();
    const { data: order, error: orderErr } = await supabase
      .from("orders")
      .select("id, shop_id, shop_name, invoice_number, grand_total, customer_name, customer_phone, payment_status")
      .eq("id", order_id)
      .single();

    if (orderErr || !order) {
      return jsonResponse({ error: "Order not found." }, 404);
    }
    if (order.payment_status === "PAID") {
      return jsonResponse({ error: "Order is already PAID." }, 400);
    }

    const expectedAmountPaise = Math.round(Number(order.grand_total) * 100);
    const digits = String(order.customer_phone || "").replace(/\D/g, "").slice(-10);
    const contact = digits.length === 10 ? `+91${digits}` : undefined;

    const rzpRes = await razorpayRequest<{
      id: string;
      short_url: string;
      error?: { description?: string };
    }>("/payment_links", {
      method: "POST",
      keyId,
      keySecret,
      body: {
        amount: expectedAmountPaise,
        currency: "INR",
        accept_partial: false,
        reference_id: order.invoice_number,
        description: `${order.shop_name} — Invoice ${order.invoice_number}`,
        customer: {
          name: order.customer_name,
          ...(contact ? { contact } : {}),
        },
        notify: { sms: Boolean(contact), email: false },
        callback_url: `https://fishverse-aqua-marketplace.vercel.app/?invoice=${encodeURIComponent(
          order.invoice_number
        )}`,
        callback_method: "get",
        notes: {
          order_id: order.id,
          shop_id: order.shop_id,
          invoice_number: order.invoice_number,
        },
      },
    });

    if (!rzpRes.ok || !rzpRes.data?.short_url) {
      return jsonResponse(
        { error: rzpRes.data?.error?.description ?? "Could not create Razorpay payment link." },
        502
      );
    }

    await supabase
      .from("orders")
      .update({
        payment_method: "RAZORPAY_LINK",
        expected_amount_paise: expectedAmountPaise,
        razorpay_payment_link_id: rzpRes.data.id,
        razorpay_short_url: rzpRes.data.short_url,
      })
      .eq("id", order.id);

    await logPaymentEvent(supabase, {
      order_id: order.id,
      shop_id: order.shop_id,
      event_type: "payment_link_created",
      payment_method: "RAZORPAY_LINK",
      status: String(order.payment_status),
      expected_amount_paise: expectedAmountPaise,
      received_amount_paise: 0,
      mismatch_flag: false,
      provider_ref: rzpRes.data.id,
      actor: "create-razorpay-payment-link",
      notes: `Generated short URL ${rzpRes.data.short_url}`,
    });

    return jsonResponse({
      short_url: rzpRes.data.short_url,
      razorpay_payment_link_id: rzpRes.data.id,
      expected_amount_paise: expectedAmountPaise,
      invoice_number: order.invoice_number,
    });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : "Failed to create Razorpay payment link." },
      500
    );
  }
});
