import { NextResponse } from "next/server";
import { mutateMarketplace, readMarketplace } from "@/lib/marketplace";
import { ensureAdminSchema, getAdminSql } from "@/lib/admin-db";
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
    const eventIdHeader = request.headers.get("x-razorpay-event-id") || "";
    const { keyId, keySecret, webhookSecret } = getRazorpayServerSecrets();

    if (!webhookSecret) {
      return NextResponse.json({ error: "RAZORPAY_WEBHOOK_SECRET not configured." }, { status: 503 });
    }

    const expectedSig = hmacSha256Hex(webhookSecret, rawBody);
    const sigValid = timingSafeEqualHex(expectedSig, signature);
    if (!sigValid) {
      // Log invalid signature attempt in payment_webhook_events for security auditing
      try {
        await ensureAdminSchema();
        const sql = getAdminSql();
        await sql`
          INSERT INTO payment_webhook_events (webhook_event_id, provider, event_type, signature_valid, status, payload)
          VALUES (${`invalid_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`}, 'razorpay', 'invalid_signature', FALSE, 'rejected', '{}'::jsonb)
        `;
      } catch {
        // non-blocking
      }
      return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
    }

    const event = JSON.parse(rawBody) as {
      id?: string;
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
    const webhookEventId =
      eventIdHeader ||
      event.id ||
      `rzp_${eventName}_${paymentEntity?.id || linkEntity?.id || Date.now()}`;

    // Idempotency check in Postgres
    await ensureAdminSchema();
    const sql = getAdminSql();
    const existing = await sql`
      SELECT webhook_event_id FROM payment_webhook_events WHERE webhook_event_id = ${webhookEventId} LIMIT 1
    `;
    if (existing.length > 0) {
      return NextResponse.json({ received: true, duplicate: true, webhookEventId });
    }
    await sql`
      INSERT INTO payment_webhook_events (webhook_event_id, provider, event_type, signature_valid, order_id, amount_paise, status, payload)
      VALUES (
        ${webhookEventId}, 'razorpay', ${eventName || 'unknown'}, TRUE,
        ${notes.order_id || paymentEntity?.order_id || null},
        ${Number(paymentEntity?.amount || linkEntity?.amount_paid || 0)},
        'processed',
        ${JSON.stringify({ event: eventName, paymentId: paymentEntity?.id || null })}::jsonb
      )
    `;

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
        await mutateMarketplace((latest) => ({
          ...latest,
          orders: latest.orders.map((o) => (o.id === order.id ? settled.order : o)),
          paymentEvents: [settled.event, ...latest.paymentEvents].slice(0, 500),
        }));
        return NextResponse.json({ received: true, matched: true, status: settled.status });
      }

      const paidPaise = Number(paymentEntity?.amount || linkEntity?.amount_paid || 0);
      const isTokenPurpose =
        notes.payment_purpose === "advance_token" ||
        (order.paymentPlan === "advance_token" &&
          (order.advanceTokenAmount ?? 0) > 0 &&
          paidPaise === Math.round(Number(order.advanceTokenAmount) * 100));
      const paidInr = Math.round(paidPaise / 100);
      const isPartial = !isTokenPurpose && paidPaise < expectedPaise;
      const nextStatus = isTokenPurpose
        ? ("PARTIAL" as const)
        : isPartial
        ? ("PARTIAL" as const)
        : ("PAID" as const);
      const updatedOrder = {
        ...order,
        paymentStatus: nextStatus,
        paidAmountPaise: paidPaise,
        ...(isTokenPurpose
          ? {
              paymentStage: "token_paid" as const,
              advancePaidAmount: paidInr,
              balanceDueAmount: Math.max(0, order.grandTotal - paidInr),
              tokenHoldExpiresAt: null,
            }
          : !isPartial
          ? {
              paymentStage: "fully_paid" as const,
              balanceDueAmount: 0,
              tokenHoldExpiresAt: null,
            }
          : {}),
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

      await mutateMarketplace((latest) => ({
        ...latest,
        orders: latest.orders.map((o) => (o.id === order.id ? updatedOrder : o)),
        paymentEvents: [ev, ...latest.paymentEvents].slice(0, 500),
      }));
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
      await mutateMarketplace((latest) => ({
        ...latest,
        orders: latest.orders.map((o) => (o.id === order.id ? failedOrder : o)),
        paymentEvents: [ev, ...latest.paymentEvents].slice(0, 500),
      }));
    }

    return NextResponse.json({ received: true, matched: true, event: eventName });
  } catch {
    return NextResponse.json({ error: "Webhook processing failed." }, { status: 400 });
  }
}
