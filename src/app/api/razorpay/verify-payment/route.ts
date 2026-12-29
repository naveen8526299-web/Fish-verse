import { NextResponse } from "next/server";
import { doesOrderBelongToCustomer, getCustomerSession } from "@/lib/customer-session";
import { mutateMarketplace, readMarketplace } from "@/lib/marketplace";
import { getAuthenticatedOwner } from "@/lib/owner-auth";
import {
  getRazorpayServerSecrets,
  hmacSha256Hex,
  makePaymentEvent,
  proxySupabaseEdgeFunction,
  settleRazorpayPaymentOnState,
  timingSafeEqualHex,
} from "@/lib/razorpay-server";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      order_id?: string;
      razorpay_order_id?: string;
      razorpay_payment_id?: string;
      razorpay_signature?: string;
    };

    const orderId = String(body.order_id || "").trim();
    const razorpayOrderId = String(body.razorpay_order_id || "").trim();
    const razorpayPaymentId = String(body.razorpay_payment_id || "").trim();
    const razorpaySignature = String(body.razorpay_signature || "").trim();

    if (!orderId || !razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      return NextResponse.json(
        { verified: false, error: "Missing required Razorpay verification fields." },
        { status: 400 }
      );
    }

    const state = await readMarketplace();
    const order = state.orders.find((o) => o.id === orderId);
    if (!order) {
      return NextResponse.json({ verified: false, error: "Order not found." }, { status: 404 });
    }

    // SECURITY: Verify caller owns this order before executing verification
    const [custSession, owner] = await Promise.all([
      getCustomerSession(),
      getAuthenticatedOwner(state),
    ]);
    const isOwner = Boolean(owner && owner.shopId === order.shopId);
    const isCustomer = doesOrderBelongToCustomer(order, custSession);
    if (!isOwner && !isCustomer) {
      return NextResponse.json(
        { verified: false, error: "Forbidden: you do not have access to this order." },
        { status: 403 }
      );
    }

    // IDEMPOTENCY: Return existing verified state on repeat verification call
    if (
      order.paymentStatus === "PAID" ||
      (order.paymentStage === "token_paid" && order.razorpayPaymentId === razorpayPaymentId)
    ) {
      return NextResponse.json({
        verified: true,
        duplicate: true,
        status: order.paymentStatus,
        order,
      });
    }

    // SECURITY: Reject cross-order payment replay by checking DB-stored razorpayOrderId
    if (!order.razorpayOrderId || razorpayOrderId !== order.razorpayOrderId) {
      const ev = makePaymentEvent({
        orderId: order.id,
        shopId: order.shopId,
        invoiceNumber: order.invoiceNumber,
        eventType: "order_id_replay_rejected",
        paymentMethod: "RAZORPAY",
        status: "FAILED",
        expectedAmountPaise: order.expectedAmountPaise || Math.round(order.grandTotal * 100),
        receivedAmountPaise: 0,
        mismatchFlag: true,
        providerRef: razorpayPaymentId,
        actor: "verify-razorpay-payment",
        notes: "Client razorpay_order_id did not match DB order.razorpayOrderId.",
      });
      await mutateMarketplace((latest) => ({
        ...latest,
        paymentEvents: [ev, ...latest.paymentEvents],
      }));
      return NextResponse.json(
        { verified: false, status: "FAILED", error: "Payment order mismatch." },
        { status: 400 }
      );
    }

    const edge = await proxySupabaseEdgeFunction("verify-razorpay-payment", {
      order_id: orderId,
      razorpay_order_id: order.razorpayOrderId,
      razorpay_payment_id: razorpayPaymentId,
      razorpay_signature: razorpaySignature,
    });
    if (edge.used && edge.status) {
      return NextResponse.json(edge.data, { status: edge.status });
    }

    const { keyId, keySecret } = getRazorpayServerSecrets();
    if (!keyId || !keySecret) {
      return NextResponse.json(
        { verified: false, error: "Razorpay server secrets are not configured." },
        { status: 503 }
      );
    }

    // Sign strictly with DB-stored order.razorpayOrderId (never trust client value)
    const expectedSig = hmacSha256Hex(keySecret, `${order.razorpayOrderId}|${razorpayPaymentId}`);
    if (!timingSafeEqualHex(expectedSig, razorpaySignature)) {
      const failedOrder = {
        ...order,
        paymentStatus: "FAILED" as const,
        razorpayPaymentId,
        rejectionReason: "Invalid Razorpay HMAC signature.",
      };
      const ev = makePaymentEvent({
        orderId: order.id,
        shopId: order.shopId,
        invoiceNumber: order.invoiceNumber,
        eventType: "signature_failed",
        paymentMethod: "RAZORPAY",
        status: "FAILED",
        expectedAmountPaise: order.expectedAmountPaise || Math.round(order.grandTotal * 100),
        receivedAmountPaise: 0,
        mismatchFlag: true,
        providerRef: razorpayPaymentId,
        actor: "verify-razorpay-payment",
        notes: "HMAC-SHA256 signature mismatch; payment rejected.",
      });
      await mutateMarketplace((latest) => ({
        ...latest,
        orders: latest.orders.map((o) =>
          o.id === order.id && o.paymentStatus !== "PAID" ? failedOrder : o
        ),
        paymentEvents: [ev, ...latest.paymentEvents],
      }));
      return NextResponse.json(
        { verified: false, status: "FAILED", order: failedOrder, error: "Invalid payment signature." },
        { status: 400 }
      );
    }

    const settled = await settleRazorpayPaymentOnState({
      state,
      order,
      razorpayPaymentId,
      razorpaySignature,
      keyId,
      keySecret,
      actor: "verify-razorpay-payment",
    });

    const saved = await mutateMarketplace((latest) => {
      const live = latest.orders.find((o) => o.id === order.id);
      if (live && live.paymentStatus === "PAID") {
        return latest;
      }
      return {
        ...latest,
        orders: latest.orders.map((o) => (o.id === order.id ? settled.order : o)),
        paymentEvents: [settled.event, ...latest.paymentEvents],
      };
    });
    const finalOrder = saved.orders.find((o) => o.id === order.id) || settled.order;

    return NextResponse.json(
      {
        verified: settled.ok,
        status: finalOrder.paymentStatus,
        order: finalOrder,
        ...(settled.error ? { error: settled.error } : {}),
      },
      { status: settled.ok ? 200 : settled.status === "PARTIAL" ? 422 : 400 }
    );
  } catch (err) {
    console.error("[razorpay-verify] failed", err instanceof Error ? err.message : "unknown");
    return NextResponse.json({ verified: false, error: "Invalid verification request." }, { status: 400 });
  }
}
