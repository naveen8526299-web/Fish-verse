import { NextResponse } from "next/server";
import { readMarketplace, writeMarketplace } from "@/lib/marketplace";
import {
  getRazorpayServerSecrets,
  hmacSha256Hex,
  makePaymentEvent,
  settleRazorpayPaymentOnState,
  timingSafeEqualHex,
} from "@/lib/razorpay-server";

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get("x-razorpay-signature") || "";
    const { keyId, keySecret, webhookSecret } = getRazorpayServerSecrets();

    if (!webhookSecret) {
      return NextResponse.json({ error: "RAZORPAY_WEBHOOK_SECRET not configured." }, { status: 503 });
    }

    const expectedSig = hmacSha256Hex(webhookSecret, rawBody);
    if (!timingSafeEqualHex(expectedSig, signature)) {
      return NextResponse.json({ error: "Invalid webhook signature." }, { status: 400 });
    }

    const event = JSON.parse(rawBody) as {
      event?: string;
      payload?: {
        payment?: {
          entity?: {
            id?: string;
            order_id?: string;
            amount?: number;
            error_description?: string;
            notes?: Record<string, string>;
          };
        };
        payment_link?: {
          entity?: {
            id?: string;
            amount_paid?: number;
            notes?: Record<string, string>;
          };
        };
      };
    };

    const eventName = String(event.event || "");
    const paymentEntity = event.payload?.payment?.entity;
    const linkEntity = event.payload?.payment_link?.entity;
    const notes = paymentEntity?.notes || linkEntity?.notes || {};

    const state = await readMarketplace();
    const order = state.orders.find(
      (o) =>
        (notes.order_id && o.id === notes.order_id) ||
        (paymentEntity?.order_id && o.razorpayOrderId === paymentEntity.order_id) ||
        (linkEntity?.id && o.razorpayPaymentLinkId === linkEntity.id)
    );

    if (!order) {
      return NextResponse.json({ received: true, matched: false });
    }

    const expectedPaise = order.expectedAmountPaise || Math.round(order.grandTotal * 100);

    if (eventName === "payment.captured" || eventName === "payment_link.paid") {
      if (keyId && keySecret && paymentEntity?.id) {
        const settled = await settleRazorpayPaymentOnState({
          state,
          order,
          razorpayPaymentId: paymentEntity.id,
          keyId,
          keySecret,
          actor: `razorpay-webhook:${eventName}`,
        });
        await writeMarketplace({
          ...state,
          orders: state.orders.map((o) => (o.id === order.id ? settled.order : o)),
          paymentEvents: [settled.event, ...state.paymentEvents].slice(0, 200),
        });
        return NextResponse.json({ received: true, matched: true, status: settled.status });
      }

      const paidPaise = Number(paymentEntity?.amount || linkEntity?.amount_paid || 0);
      const isPartial = paidPaise < expectedPaise;
      const nextStatus = isPartial ? ("PARTIAL" as const) : ("PAID" as const);
      const updatedOrder = {
        ...order,
        paymentStatus: nextStatus,
        paidAmountPaise: paidPaise,
        amountPaid: Math.round(paidPaise / 100),
        razorpayPaymentId: paymentEntity?.id,
        verifiedAt: new Date().toISOString(),
        verifiedBy: `razorpay-webhook:${eventName}`,
      };
      const ev = makePaymentEvent({
        orderId: order.id,
        shopId: order.shopId,
        invoiceNumber: order.invoiceNumber,
        eventType: `webhook_${eventName}`,
        paymentMethod: eventName === "payment_link.paid" ? "RAZORPAY_LINK" : "RAZORPAY",
        status: nextStatus,
        expectedAmountPaise: expectedPaise,
        receivedAmountPaise: paidPaise,
        mismatchFlag: isPartial,
        providerRef: paymentEntity?.id || linkEntity?.id,
        actor: "razorpay-webhook",
      });

      await writeMarketplace({
        ...state,
        orders: state.orders.map((o) => (o.id === order.id ? updatedOrder : o)),
        paymentEvents: [ev, ...state.paymentEvents].slice(0, 200),
      });
      return NextResponse.json({ received: true, matched: true, status: nextStatus });
    }

    if (eventName === "payment.failed") {
      const failedOrder = {
        ...order,
        paymentStatus: "FAILED" as const,
        razorpayPaymentId: paymentEntity?.id,
        rejectionReason: paymentEntity?.error_description || "Razorpay payment failed",
      };
      const ev = makePaymentEvent({
        orderId: order.id,
        shopId: order.shopId,
        invoiceNumber: order.invoiceNumber,
        eventType: "webhook_payment.failed",
        paymentMethod: "RAZORPAY",
        status: "FAILED",
        expectedAmountPaise: expectedPaise,
        receivedAmountPaise: 0,
        mismatchFlag: true,
        providerRef: paymentEntity?.id,
        actor: "razorpay-webhook",
        notes: failedOrder.rejectionReason,
      });
      await writeMarketplace({
        ...state,
        orders: state.orders.map((o) => (o.id === order.id ? failedOrder : o)),
        paymentEvents: [ev, ...state.paymentEvents].slice(0, 200),
      });
    }

    return NextResponse.json({ received: true, matched: true, event: eventName });
  } catch {
    return NextResponse.json({ error: "Webhook processing failed." }, { status: 400 });
  }
}
