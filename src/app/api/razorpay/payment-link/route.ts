import { NextResponse } from "next/server";
import { extractIndian10Digits, mutateMarketplace, readMarketplace } from "@/lib/marketplace";
import { requireOwnerForShop } from "@/lib/owner-auth";
import {
  buildPaymentLinkCallbackUrl,
  getRazorpayServerSecrets,
  makePaymentEvent,
  proxySupabaseEdgeFunction,
  razorpayApiRequest,
} from "@/lib/razorpay-server";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { order_id?: string; orderId?: string };
    const orderId = String(body.order_id || body.orderId || "").trim();
    if (!orderId) {
      return NextResponse.json({ error: "order_id is required." }, { status: 400 });
    }

    const edge = await proxySupabaseEdgeFunction("create-razorpay-payment-link", {
      order_id: orderId,
    });
    if (edge.used && edge.status) {
      return NextResponse.json(edge.data, { status: edge.status });
    }

    const { keyId, keySecret } = getRazorpayServerSecrets();
    if (!keyId || !keySecret) {
      return NextResponse.json(
        {
          configured: false,
          error:
            "Razorpay server secrets (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are not configured yet. Use Direct Shop UPI / Custom QR Reminder meanwhile.",
        },
        { status: 503 }
      );
    }

    const state = await readMarketplace();
    const order = state.orders.find((o) => o.id === orderId);
    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    const auth = await requireOwnerForShop(state, order.shopId);
    if (!auth.ok) return auth.response;
    if (order.paymentStatus === "PAID") {
      return NextResponse.json({ error: "Order is already PAID." }, { status: 400 });
    }

    const chargeInr =
      order.paymentPlan === "advance_token" && (order.advancePaidAmount ?? 0) <= 0
        ? Number(order.advanceTokenAmount || order.grandTotal)
        : (order.balanceDueAmount ?? 0) > 0
        ? Number(order.balanceDueAmount)
        : Number(order.grandTotal);
    const expectedAmountPaise = Math.round(chargeInr * 100);
    const digits = extractIndian10Digits(order.customerPhone);
    const contact = digits ? `+91${digits}` : undefined;

    const rzpRes = await razorpayApiRequest<{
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
        reference_id: order.invoiceNumber,
        description: `${order.shopName} — Invoice ${order.invoiceNumber}`,
        customer: {
          name: order.customerName,
          ...(contact ? { contact } : {}),
        },
        notify: { sms: Boolean(contact), email: false },
        callback_url: buildPaymentLinkCallbackUrl(order.invoiceNumber),
        callback_method: "get",
        notes: {
          order_id: order.id,
          shop_id: order.shopId,
          invoice_number: order.invoiceNumber,
        },
      },
    });

    if (!rzpRes.ok || !rzpRes.data?.short_url) {
      return NextResponse.json(
        { error: rzpRes.data?.error?.description || "Could not create Razorpay payment link." },
        { status: 502 }
      );
    }

    const updatedOrder = {
      ...order,
      paymentMethod: "RAZORPAY_LINK" as const,
      expectedAmountPaise,
      razorpayPaymentLinkId: rzpRes.data.id,
      razorpayShortUrl: rzpRes.data.short_url,
    };

    const ev = makePaymentEvent({
      orderId: order.id,
      shopId: order.shopId,
      invoiceNumber: order.invoiceNumber,
      eventType: "payment_link_created",
      paymentMethod: "RAZORPAY_LINK",
      status: order.paymentStatus,
      expectedAmountPaise,
      receivedAmountPaise: 0,
      mismatchFlag: false,
      providerRef: rzpRes.data.id,
      actor: auth.owner.name,
      notes: `Generated Razorpay Payment Link ${rzpRes.data.short_url}`,
    });

    const saved = await mutateMarketplace((latest) => ({
      ...latest,
      orders: latest.orders.map((o) => (o.id === order.id ? updatedOrder : o)),
      paymentEvents: [ev, ...latest.paymentEvents],
    }));

    return NextResponse.json({
      short_url: rzpRes.data.short_url,
      razorpay_payment_link_id: rzpRes.data.id,
      order: saved.orders.find((o) => o.id === order.id) || updatedOrder,
      orders: saved.orders.filter((o) => o.shopId === auth.owner.shopId),
    });
  } catch {
    return NextResponse.json({ error: "Could not create payment link." }, { status: 400 });
  }
}
