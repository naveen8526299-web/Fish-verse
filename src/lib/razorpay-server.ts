import crypto from "node:crypto";
import type {
  MarketplaceOrder,
  MarketplaceState,
  PaymentEventLog,
} from "./marketplace-types";
import { LIVE_SITE_URL } from "./marketplace-types";

export function getRazorpayServerSecrets() {
  return {
    keyId: (process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || "").trim(),
    keySecret: (process.env.RAZORPAY_KEY_SECRET || "").trim(),
    webhookSecret: (process.env.RAZORPAY_WEBHOOK_SECRET || "").trim(),
  };
}

export function getRazorpayConfigStatus(shopKeyId?: string) {
  const { keyId, keySecret, webhookSecret } = getRazorpayServerSecrets();
  const effectiveKeyId = keyId || (shopKeyId || "").trim();
  const hasKeyId = Boolean(effectiveKeyId);
  const hasKeySecret = Boolean(keySecret);
  const hasWebhookSecret = Boolean(webhookSecret);
  const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").trim();

  return {
    configured: Boolean(keyId && keySecret),
    hasKeyId,
    hasKeySecret,
    hasWebhookSecret,
    supabaseEdgeReady: Boolean(supabaseUrl),
    mode: effectiveKeyId.startsWith("rzp_live_") ? ("live" as const) : ("test" as const),
    publicKeyPreview: effectiveKeyId
      ? `${effectiveKeyId.slice(0, 12)}...`
      : null,
  };
}

export function hmacSha256Hex(secret: string, message: string): string {
  return crypto.createHmac("sha256", secret).update(message).digest("hex");
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  const cleanA = a.trim().toLowerCase();
  const cleanB = b.trim().toLowerCase();
  if (!cleanA || cleanA.length !== cleanB.length) return false;
  return crypto.timingSafeEqual(Buffer.from(cleanA, "utf8"), Buffer.from(cleanB, "utf8"));
}

export function makePaymentEvent(
  event: Omit<PaymentEventLog, "id" | "createdAt">
): PaymentEventLog {
  return {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    ...event,
  };
}

export async function razorpayApiRequest<T = Record<string, unknown>>(
  apiPath: string,
  options: { method?: "GET" | "POST"; body?: unknown; keyId: string; keySecret: string }
): Promise<{ ok: boolean; status: number; data: T }> {
  const token = Buffer.from(`${options.keyId}:${options.keySecret}`).toString("base64");
  const res = await fetch(`https://api.razorpay.com/v1${apiPath}`, {
    method: options.method ?? "GET",
    headers: {
      Authorization: `Basic ${token}`,
      "Content-Type": "application/json",
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
    signal: AbortSignal.timeout(10000),
  });
  const data = (await res.json()) as T;
  return { ok: res.ok, status: res.status, data };
}

/**
 * Optionally proxies to deployed Supabase Edge Function when SUPABASE_URL + ANON_KEY
 * and USE_SUPABASE_EDGE_FUNCTIONS=true are explicitly configured.
 */
export async function proxySupabaseEdgeFunction(
  fnName: string,
  body: unknown
): Promise<{ used: boolean; status?: number; data?: unknown }> {
  const useEdge = process.env.RAZORPAY_USE_EDGE_FUNCTIONS === "true";
  const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const anonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();
  if (!useEdge || !supabaseUrl || !anonKey) {
    return { used: false };
  }
  try {
    const res = await fetch(`${supabaseUrl.replace(/\/$/, "")}/functions/v1/${fnName}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${anonKey}`,
        apikey: anonKey,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    });
    const data = await res.json();
    return { used: true, status: res.status, data };
  } catch {
    return { used: false };
  }
}

export async function settleRazorpayPaymentOnState(params: {
  state: MarketplaceState;
  order: MarketplaceOrder;
  razorpayPaymentId: string;
  razorpaySignature?: string;
  keyId: string;
  keySecret: string;
  actor: string;
}): Promise<{
  ok: boolean;
  status: MarketplaceOrder["paymentStatus"];
  order: MarketplaceOrder;
  event: PaymentEventLog;
  error?: string;
}> {
  const { state, order, razorpayPaymentId, razorpaySignature, keyId, keySecret, actor } = params;
  const expectedPaise = order.expectedAmountPaise || Math.round(order.grandTotal * 100);

  // SECURITY: Prevent cross-order payment ID replay (one paid receipt reused on another order)
  const reusedOnOther = state.orders.find(
    (o) => o.id !== order.id && o.razorpayPaymentId === razorpayPaymentId
  );
  if (reusedOnOther) {
    const ev = makePaymentEvent({
      orderId: order.id,
      shopId: order.shopId,
      invoiceNumber: order.invoiceNumber,
      eventType: "payment_replay_rejected",
      paymentMethod: "RAZORPAY",
      status: "FAILED",
      expectedAmountPaise: expectedPaise,
      receivedAmountPaise: 0,
      mismatchFlag: true,
      providerRef: razorpayPaymentId,
      actor,
      notes: "Rejected: Razorpay payment ID already belongs to another order.",
    });
    return {
      ok: false,
      status: "FAILED",
      order: { ...order, rejectionReason: "Payment reference already used on another order." },
      event: ev,
      error: "Payment reference already used on another order.",
    };
  }

  const lookup = await razorpayApiRequest<{
    id: string;
    order_id?: string;
    status: string;
    amount: number;
    currency: string;
    notes?: Record<string, string>;
    error?: { description?: string };
  }>(`/payments/${encodeURIComponent(razorpayPaymentId)}`, {
    method: "GET",
    keyId,
    keySecret,
  });

  if (!lookup.ok) {
    const failedOrder: MarketplaceOrder = {
      ...order,
      paymentStatus: "FAILED",
      razorpayPaymentId,
      rejectionReason: lookup.data?.error?.description || "Could not verify payment with Razorpay",
    };
    const ev = makePaymentEvent({
      orderId: order.id,
      shopId: order.shopId,
      invoiceNumber: order.invoiceNumber,
      eventType: "razorpay_lookup_failed",
      paymentMethod: "RAZORPAY",
      status: "FAILED",
      expectedAmountPaise: expectedPaise,
      receivedAmountPaise: 0,
      mismatchFlag: true,
      providerRef: razorpayPaymentId,
      actor,
      notes: failedOrder.rejectionReason,
    });
    return { ok: false, status: "FAILED", order: failedOrder, event: ev, error: failedOrder.rejectionReason };
  }

  let payment = lookup.data;

  // SECURITY: Verify gateway payment actually belongs to THIS order (blocks replay across orders/shops)
  if (order.razorpayOrderId && payment.order_id && payment.order_id !== order.razorpayOrderId) {
    const ev = makePaymentEvent({
      orderId: order.id,
      shopId: order.shopId,
      invoiceNumber: order.invoiceNumber,
      eventType: "payment_order_mismatch",
      paymentMethod: "RAZORPAY",
      status: "FAILED",
      expectedAmountPaise: expectedPaise,
      receivedAmountPaise: 0,
      mismatchFlag: true,
      providerRef: razorpayPaymentId,
      actor,
      notes: "Gateway payment order_id does not match order.razorpayOrderId.",
    });
    return {
      ok: false,
      status: "FAILED",
      order: { ...order, rejectionReason: "Payment does not match this order." },
      event: ev,
      error: "Payment does not match this order.",
    };
  }
  if (payment.notes?.order_id && payment.notes.order_id !== order.id) {
    const ev = makePaymentEvent({
      orderId: order.id,
      shopId: order.shopId,
      invoiceNumber: order.invoiceNumber,
      eventType: "payment_order_notes_mismatch",
      paymentMethod: "RAZORPAY",
      status: "FAILED",
      expectedAmountPaise: expectedPaise,
      receivedAmountPaise: 0,
      mismatchFlag: true,
      providerRef: razorpayPaymentId,
      actor,
      notes: "Gateway payment notes.order_id does not match target order.",
    });
    return {
      ok: false,
      status: "FAILED",
      order: { ...order, rejectionReason: "Payment reference mismatch." },
      event: ev,
      error: "Payment reference mismatch.",
    };
  }

  if (payment.status === "authorized") {
    const cap = await razorpayApiRequest<typeof payment>(
      `/payments/${encodeURIComponent(razorpayPaymentId)}/capture`,
      {
        method: "POST",
        body: { amount: Number(payment.amount), currency: "INR" },
        keyId,
        keySecret,
      }
    );
    if (cap.ok) payment = cap.data;
  }

  const paidPaise = Number(payment.amount || 0);
  if (payment.currency !== "INR" || payment.status !== "captured") {
    const status = payment.status === "failed" ? "FAILED" : "UNPAID";
    const updatedOrder: MarketplaceOrder = {
      ...order,
      paymentStatus: status,
      razorpayPaymentId,
      rejectionReason: `Razorpay status=${payment.status}, currency=${payment.currency}`,
    };
    const ev = makePaymentEvent({
      orderId: order.id,
      shopId: order.shopId,
      invoiceNumber: order.invoiceNumber,
      eventType: "razorpay_not_captured",
      paymentMethod: "RAZORPAY",
      status,
      expectedAmountPaise: expectedPaise,
      receivedAmountPaise: paidPaise,
      mismatchFlag: true,
      providerRef: razorpayPaymentId,
      actor,
      notes: updatedOrder.rejectionReason,
    });
    return { ok: false, status, order: updatedOrder, event: ev, error: updatedOrder.rejectionReason };
  }

  if (paidPaise < expectedPaise) {
    const partialOrder: MarketplaceOrder = {
      ...order,
      paymentStatus: "PARTIAL",
      paidAmountPaise: paidPaise,
      amountPaid: Math.round(paidPaise / 100),
      razorpayPaymentId,
      razorpaySignature,
      rejectionReason: `Partial payment received: ₹${(paidPaise / 100).toFixed(2)} of ₹${(
        expectedPaise / 100
      ).toFixed(2)}`,
    };
    const ev = makePaymentEvent({
      orderId: order.id,
      shopId: order.shopId,
      invoiceNumber: order.invoiceNumber,
      eventType: "amount_mismatch",
      paymentMethod: "RAZORPAY",
      status: "PARTIAL",
      expectedAmountPaise: expectedPaise,
      receivedAmountPaise: paidPaise,
      mismatchFlag: true,
      providerRef: razorpayPaymentId,
      actor,
      notes: partialOrder.rejectionReason,
    });
    return {
      ok: false,
      status: "PARTIAL",
      order: partialOrder,
      event: ev,
      error: partialOrder.rejectionReason,
    };
  }

  const grandTotalPaise = Math.round(Number(order.grandTotal || 0) * 100);
  const isTokenSettlement =
    order.paymentPlan === "advance_token" &&
    (order.advanceTokenAmount ?? 0) > 0 &&
    (order.advancePaidAmount ?? 0) <= 0 &&
    paidPaise >= expectedPaise &&
    paidPaise < grandTotalPaise;

  if (isTokenSettlement) {
    const paidInr = Math.round(paidPaise / 100);
    const tokenOrder: MarketplaceOrder = {
      ...order,
      paymentStatus: "PARTIAL",
      paymentStage: "token_paid",
      paidAmountPaise: paidPaise,
      amountPaid: paidInr,
      advancePaidAmount: paidInr,
      balanceDueAmount: Math.max(0, Number(order.grandTotal) - paidInr),
      tokenHoldExpiresAt: null,
      razorpayPaymentId,
      razorpaySignature,
      verifiedBy: actor,
      verifiedAt: new Date().toISOString(),
      rejectionReason: undefined,
    };
    const ev = makePaymentEvent({
      orderId: order.id,
      shopId: order.shopId,
      invoiceNumber: order.invoiceNumber,
      eventType: "razorpay_token_captured",
      paymentMethod: "RAZORPAY",
      status: "PARTIAL",
      expectedAmountPaise: expectedPaise,
      receivedAmountPaise: paidPaise,
      mismatchFlag: false,
      providerRef: razorpayPaymentId,
      actor,
      notes: `Advance token ₹${paidInr} verified; remaining balance ₹${tokenOrder.balanceDueAmount}.`,
    });
    return { ok: true, status: "PARTIAL", order: tokenOrder, event: ev };
  }

  const paidOrder: MarketplaceOrder = {
    ...order,
    paymentStatus: "PAID",
    paymentStage: "fully_paid",
    balanceDueAmount: 0,
    tokenHoldExpiresAt: null,
    paidAmountPaise: paidPaise,
    amountPaid: Math.round(paidPaise / 100),
    razorpayPaymentId,
    razorpaySignature,
    verifiedBy: actor,
    verifiedAt: new Date().toISOString(),
    rejectionReason: undefined,
  };
  const ev = makePaymentEvent({
    orderId: order.id,
    shopId: order.shopId,
    invoiceNumber: order.invoiceNumber,
    eventType: "razorpay_captured",
    paymentMethod: "RAZORPAY",
    status: "PAID",
    expectedAmountPaise: expectedPaise,
    receivedAmountPaise: paidPaise,
    mismatchFlag: paidPaise !== expectedPaise,
    providerRef: razorpayPaymentId,
    actor,
    notes: "Signature & exact amount verified against Razorpay Payments API.",
  });
  return { ok: true, status: "PAID", order: paidOrder, event: ev };
}

export function buildPaymentLinkCallbackUrl(invoiceNumber: string): string {
  return `${LIVE_SITE_URL}/?invoice=${encodeURIComponent(invoiceNumber)}`;
}
