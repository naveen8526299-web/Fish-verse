import { NextResponse } from "next/server";
import { mutateMarketplace, readMarketplace } from "@/lib/marketplace";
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

    const edge = await proxySupabaseEdgeFunction("verify-razorpay-payment", {
      order_id: orderId,
      razorpay_order_id: razorpayOrderId,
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

    const state = await readMarketplace();
    const order = state.orders.find((o) => o.id === orderId);
    if (!order) {
      return NextResponse.json({ verified: false, error: "Order not found." }, { status: 404 });
    }

    const expectedSig = hmacSha256Hex(keySecret, `${razorpayOrderId}|${razorpayPaymentId}`);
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
        orders: latest.orders.map((o) => (o.id === order.id ? failedOrder : o)),
        paymentEvents: [ev, ...latest.paymentEvents].slice(0, 500),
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

    await mutateMarketplace((latest) => ({
      ...latest,
      orders: latest.orders.map((o) => (o.id === order.id ? settled.order : o)),
      paymentEvents: [settled.event, ...latest.paymentEvents].slice(0, 500),
    }));

    return NextResponse.json(
      {
        verified: settled.ok,
        status: settled.status,
        order: settled.order,
        ...(settled.error ? { error: settled.error } : {}),
      },
      { status: settled.ok ? 200 : settled.status === "PARTIAL" ? 422 : 400 }
    );
  } catch {
    return NextResponse.json({ verified: false, error: "Invalid verification request." }, { status: 400 });
  }
}
