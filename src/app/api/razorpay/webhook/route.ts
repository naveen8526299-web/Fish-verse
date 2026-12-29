import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { mutateMarketplace, readMarketplace } from "@/lib/marketplace";
import { ensureAdminSchema, getAdminSql } from "@/lib/admin-db";
import { reverseOrderRewardsIdempotent } from "@/lib/loyalty-db";
import {
  getRazorpayServerSecrets,
  hmacSha256Hex,
  makePaymentEvent,
  settleRazorpayPaymentOnState,
  timingSafeEqualHex,
} from "@/lib/razorpay-server";

export async function POST(request: Request) {
  let webhookEventId: string | null = null;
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
      try {
        await ensureAdminSchema();
        const sql = getAdminSql();
        await sql`
          INSERT INTO payment_webhook_events (webhook_event_id, provider, event_type, signature_valid, status, payload)
          VALUES (${`invalid_${crypto.randomUUID()}`}, 'razorpay', 'invalid_signature', FALSE, 'rejected', '{}'::jsonb)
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
        refund?: {
          entity?: {
            id?: string;
            payment_id?: string;
            amount?: number;
            status?: string;
            notes?: Record<string, string>;
          };
        };
      };
    };

    const eventName = String(event.event || "");
    const paymentEntity = event.payload?.payment?.entity;
    const linkEntity = event.payload?.payment_link?.entity;
    const refundEntity = event.payload?.refund?.entity;
    const notes = paymentEntity?.notes || linkEntity?.notes || refundEntity?.notes || {};
    const bodyHash = crypto.createHash("sha256").update(rawBody, "utf8").digest("hex").slice(0, 24);
    webhookEventId = eventIdHeader || event.id || `rzp_${eventName}_${bodyHash}`;

    // ATOMIC idempotency lock: insert as 'processing' FIRST, flip to 'processed' ONLY AFTER order write commits!
    await ensureAdminSchema();
    const sql = getAdminSql();
    const inserted = await sql`
      INSERT INTO payment_webhook_events (webhook_event_id, provider, event_type, signature_valid, order_id, amount_paise, status, payload)
      VALUES (
        ${webhookEventId}, 'razorpay', ${eventName || "unknown"}, TRUE,
        ${notes.order_id || paymentEntity?.order_id || null},
        ${Number(paymentEntity?.amount || linkEntity?.amount_paid || refundEntity?.amount || 0)},
        'processing',
        ${JSON.stringify({ event: eventName, paymentId: paymentEntity?.id || refundEntity?.payment_id || null, refundId: refundEntity?.id || null })}::jsonb
      )
      ON CONFLICT (webhook_event_id) DO NOTHING
      RETURNING webhook_event_id
    `;

    if (inserted.length === 0) {
      const existing = await sql`
        SELECT status FROM payment_webhook_events WHERE webhook_event_id = ${webhookEventId} LIMIT 1
      `;
      const prevStatus = String(existing[0]?.status || "");
      if (prevStatus === "processed") {
        return NextResponse.json({ received: true, duplicate: true, webhookEventId });
      }
      if (prevStatus === "processing") {
        return NextResponse.json({ received: true, inFlight: true, webhookEventId }, { status: 202 });
      }
      // Previous attempt failed — reclaim lock for safe retry
      await sql`
        UPDATE payment_webhook_events SET status = 'processing' WHERE webhook_event_id = ${webhookEventId}
      `;
    }

    const markProcessed = async () => {
      await sql`
        UPDATE payment_webhook_events SET status = 'processed' WHERE webhook_event_id = ${webhookEventId}
      `;
    };

    const state = await readMarketplace();
    const order = state.orders.find(
      (o) =>
        (notes.order_id && o.id === notes.order_id) ||
        (paymentEntity?.order_id && o.razorpayOrderId === paymentEntity.order_id) ||
        (linkEntity?.id && o.razorpayPaymentLinkId === linkEntity.id) ||
        (refundEntity?.payment_id && o.razorpayPaymentId === refundEntity.payment_id)
    );

    if (!order) {
      await markProcessed();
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
        await mutateMarketplace((latest) => {
          const live = latest.orders.find((o) => o.id === order.id);
          if (live && live.paymentStatus === "PAID") return latest;
          return {
            ...latest,
            orders: latest.orders.map((o) => (o.id === order.id ? settled.order : o)),
            paymentEvents: [settled.event, ...latest.paymentEvents],
          };
        });
        await markProcessed();
        return NextResponse.json({ received: true, matched: true, status: settled.status });
      }

      const paidPaise = Number(paymentEntity?.amount || linkEntity?.amount_paid || 0);
      const grandTotalPaise = Math.round(Number(order.grandTotal) * 100);
      const isTokenPurpose =
        order.paymentPlan === "advance_token" &&
        (order.advanceTokenAmount ?? 0) > 0 &&
        (order.advancePaidAmount ?? 0) <= 0 &&
        paidPaise < grandTotalPaise;
      const paidInr = Math.round(paidPaise / 100);
      const isPartial = !isTokenPurpose && paidPaise < expectedPaise;
      const nextStatus = isTokenPurpose || isPartial ? ("PARTIAL" as const) : ("PAID" as const);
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

      await mutateMarketplace((latest) => {
        const live = latest.orders.find((o) => o.id === order.id);
        if (live && live.paymentStatus === "PAID") return latest;
        return {
          ...latest,
          orders: latest.orders.map((o) =>
            o.id !== order.id
              ? o
              : {
                  ...o,
                  paymentStatus: nextStatus,
                  paidAmountPaise: paidPaise,
                  ...(isTokenPurpose
                    ? {
                        paymentStage: "token_paid" as const,
                        advancePaidAmount: paidInr,
                        balanceDueAmount: Math.max(0, o.grandTotal - paidInr),
                        tokenHoldExpiresAt: null,
                      }
                    : !isPartial
                    ? {
                        paymentStage: "fully_paid" as const,
                        balanceDueAmount: 0,
                        tokenHoldExpiresAt: null,
                      }
                    : {}),
                  amountPaid: paidInr,
                  razorpayPaymentId: paymentEntity?.id || o.razorpayPaymentId,
                  verifiedAt: new Date().toISOString(),
                  verifiedBy: `razorpay-webhook:${eventName}`,
                }
          ),
          paymentEvents: [ev, ...latest.paymentEvents],
        };
      });
      await markProcessed();
      return NextResponse.json({ received: true, matched: true, status: nextStatus });
    }

    if (eventName === "payment.failed") {
      // Never downgrade an already PAID or PARTIAL (token_paid) order from a late failure webhook!
      if (order.paymentStatus === "PAID" || order.paymentStatus === "PARTIAL") {
        await markProcessed();
        return NextResponse.json({ received: true, matched: true, ignored: "already_settled" });
      }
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
        notes: paymentEntity?.error_description || "Razorpay payment failed",
      });
      await mutateMarketplace((latest) => ({
        ...latest,
        orders: latest.orders.map((o) =>
          o.id === order.id && o.paymentStatus !== "PAID" && o.paymentStatus !== "PARTIAL"
            ? {
                ...o,
                paymentStatus: "FAILED" as const,
                razorpayPaymentId: paymentEntity?.id || o.razorpayPaymentId,
                rejectionReason: paymentEntity?.error_description || "Razorpay payment failed",
              }
            : o
        ),
        paymentEvents: [ev, ...latest.paymentEvents],
      }));
      await markProcessed();
      return NextResponse.json({ received: true, matched: true, status: "FAILED" });
    }

    if (
      eventName === "refund.created" ||
      eventName === "refund.processed" ||
      eventName === "refund.failed"
    ) {
      const refPaise = Number(refundEntity?.amount || 0);
      const totalPaidPaise = order.paidAmountPaise || Math.round(order.grandTotal * 100);
      const isFull = refPaise <= 0 || refPaise >= totalPaidPaise;
      const nextStatus =
        eventName === "refund.created"
          ? ("REFUND_PENDING" as const)
          : eventName === "refund.processed"
          ? isFull
            ? ("REFUNDED" as const)
            : ("PARTIALLY_REFUNDED" as const)
          : order.paymentStatus;

      const ev = makePaymentEvent({
        orderId: order.id,
        shopId: order.shopId,
        invoiceNumber: order.invoiceNumber,
        eventType: `webhook_${eventName}`,
        paymentMethod: "RAZORPAY",
        status: nextStatus,
        expectedAmountPaise: totalPaidPaise,
        receivedAmountPaise: refPaise,
        mismatchFlag: eventName === "refund.failed",
        providerRef: refundEntity?.id || refundEntity?.payment_id,
        actor: "razorpay-webhook",
        notes: `Refund ${eventName} (${refundEntity?.id || "n/a"})`,
      });

      await mutateMarketplace((latest) => ({
        ...latest,
        orders: latest.orders.map((o) =>
          o.id !== order.id
            ? o
            : {
                ...o,
                paymentStatus: nextStatus,
                ...(eventName === "refund.processed" && isFull
                  ? { paymentStage: "fully_refunded" as const }
                  : {}),
              }
        ),
        paymentEvents: [ev, ...latest.paymentEvents],
      }));

      if (eventName === "refund.processed") {
        const ratio = totalPaidPaise > 0 ? Math.min(1, refPaise / totalPaidPaise || 1) : 1;
        await reverseOrderRewardsIdempotent({
          orderId: order.id,
          customerPhone: order.customerPhone,
          reason: `Razorpay refund processed (${refundEntity?.id || webhookEventId})`,
          refundRatio: ratio,
          actorUserId: "razorpay-webhook",
        }).catch(() => {});
        if (refundEntity?.id) {
          await sql`
            UPDATE admin_refund_requests
            SET status = 'processed', decision_note = COALESCE(decision_note, ${`Gateway refund ${refundEntity.id}`}), updated_at = NOW()
            WHERE order_id = ${order.id} AND status IN ('pending', 'approved')
          `.catch(() => {});
        }
      }
      await markProcessed();
      return NextResponse.json({ received: true, matched: true, event: eventName, status: nextStatus });
    }

    await markProcessed();
    return NextResponse.json({ received: true, matched: true, event: eventName });
  } catch (err) {
    console.error("[razorpay-webhook] error", err instanceof Error ? err.message : "unknown");
    if (webhookEventId) {
      try {
        const sql = getAdminSql();
        await sql`UPDATE payment_webhook_events SET status = 'failed' WHERE webhook_event_id = ${webhookEventId}`;
      } catch {
        // non-blocking
      }
    }
    return NextResponse.json({ error: "Webhook processing failed." }, { status: 500 });
  }
}
