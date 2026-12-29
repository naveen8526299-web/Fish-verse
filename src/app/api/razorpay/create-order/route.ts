import { NextResponse } from "next/server";
import { doesOrderBelongToCustomer, getCustomerSession } from "@/lib/customer-session";
import { mutateMarketplace, readMarketplace } from "@/lib/marketplace";
import { getAuthenticatedOwner } from "@/lib/owner-auth";
import {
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

    const state = await readMarketplace();
    const order = state.orders.find((o) => o.id === orderId);
    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    // SECURITY: Require verified order ownership (customer session OR owning shop)
    const [custSession, owner] = await Promise.all([
      getCustomerSession(),
      getAuthenticatedOwner(state),
    ]);
    const isOwner = Boolean(owner && owner.shopId === order.shopId);
    const isCustomer = doesOrderBelongToCustomer(order, custSession);
    if (!isOwner && !isCustomer) {
      return NextResponse.json(
        { error: "Forbidden: you do not have access to pay for this order." },
        { status: 403 }
      );
    }

    if (order.paymentStatus === "PAID") {
      return NextResponse.json({ error: "Order is already PAID." }, { status: 400 });
    }

    // Optional proxy to deployed Supabase Edge Function when explicitly enabled
    const edge = await proxySupabaseEdgeFunction("create-razorpay-order", { order_id: orderId });
    if (edge.used && edge.status) {
      return NextResponse.json(edge.data, { status: edge.status });
    }

    const { keyId, keySecret } = getRazorpayServerSecrets();
    if (!keyId || !keySecret) {
      return NextResponse.json(
        {
          configured: false,
          error:
            "Razorpay server secrets (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are not configured yet. Please pay via Direct Shop UPI / Custom QR.",
        },
        { status: 503 }
      );
    }

    // Authoritative server-side paise calculation (never trust browser amount)
    const isTokenPayment =
      order.paymentPlan === "advance_token" &&
      (order.advanceTokenAmount ?? 0) > 0 &&
      (order.advancePaidAmount ?? 0) <= 0;
    const chargeInr = isTokenPayment ? Number(order.advanceTokenAmount) : Number(order.grandTotal);
    const expectedAmountPaise = Math.round(chargeInr * 100);
    if (expectedAmountPaise < 100) {
      return NextResponse.json({ error: "Order total must be at least ₹1." }, { status: 400 });
    }

    // IDEMPOTENCY: Reuse existing unpaid Razorpay order ID on double-click / refresh / multi-tab
    if (
      order.razorpayOrderId &&
      order.expectedAmountPaise === expectedAmountPaise &&
      order.paymentStatus === "UNPAID"
    ) {
      return NextResponse.json({
        configured: true,
        reused: true,
        key_id: keyId,
        razorpay_order_id: order.razorpayOrderId,
        amount: expectedAmountPaise,
        currency: "INR",
        customer_name: order.customerName,
        customer_phone: order.customerPhone,
        invoice_number: order.invoiceNumber,
      });
    }

    const rzpRes = await razorpayApiRequest<{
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
        receipt: isTokenPayment ? `${order.invoiceNumber}-TOK` : order.invoiceNumber,
        notes: {
          order_id: order.id,
          shop_id: order.shopId,
          customer_phone: order.customerPhone,
          payment_purpose: isTokenPayment ? "advance_token" : "full",
        },
      },
    });

    if (!rzpRes.ok || !rzpRes.data?.id) {
      const failEv = makePaymentEvent({
        orderId: order.id,
        shopId: order.shopId,
        invoiceNumber: order.invoiceNumber,
        eventType: "razorpay_order_create_failed",
        paymentMethod: "RAZORPAY",
        status: "FAILED",
        expectedAmountPaise,
        receivedAmountPaise: 0,
        mismatchFlag: false,
        actor: "create-razorpay-order",
        notes: rzpRes.data?.error?.description || "Razorpay API rejected order creation.",
      });
      await mutateMarketplace((latest) => ({
        ...latest,
        paymentEvents: [failEv, ...latest.paymentEvents].slice(0, 500),
      }));
      return NextResponse.json(
        { error: rzpRes.data?.error?.description || "Could not create Razorpay order." },
        { status: 502 }
      );
    }

    const updatedOrder = {
      ...order,
      paymentMethod: "RAZORPAY" as const,
      paymentStatus: "UNPAID" as const,
      expectedAmountPaise,
      razorpayOrderId: rzpRes.data.id,
    };
    const ev = makePaymentEvent({
      orderId: order.id,
      shopId: order.shopId,
      invoiceNumber: order.invoiceNumber,
      eventType: "razorpay_order_created",
      paymentMethod: "RAZORPAY",
      status: "UNPAID",
      expectedAmountPaise,
      receivedAmountPaise: 0,
      mismatchFlag: false,
      providerRef: rzpRes.data.id,
      actor: "create-razorpay-order",
      notes: `Created Razorpay order ${rzpRes.data.id} for ₹${order.grandTotal}`,
    });

    await mutateMarketplace((latest) => ({
      ...latest,
      orders: latest.orders.map((o) => (o.id === order.id ? updatedOrder : o)),
      paymentEvents: [ev, ...latest.paymentEvents].slice(0, 500),
    }));

    return NextResponse.json({
      configured: true,
      key_id: keyId,
      razorpay_order_id: rzpRes.data.id,
      amount: expectedAmountPaise,
      currency: "INR",
      customer_name: order.customerName,
      customer_phone: order.customerPhone,
      invoice_number: order.invoiceNumber,
    });
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }
}
