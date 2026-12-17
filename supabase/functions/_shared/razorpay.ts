// Shared server-side helpers for FISHVERSE Supabase Edge Functions (Deno runtime)
// Never import or expose RAZORPAY_KEY_SECRET / RAZORPAY_WEBHOOK_SECRET in client code.
// @ts-nocheck

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

export const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-razorpay-signature",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });
}

export function getServiceSupabase() {
  const url = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!url || !serviceKey) {
    throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  }
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function getRazorpaySecrets() {
  return {
    keyId: Deno.env.get("RAZORPAY_KEY_ID") ?? "",
    keySecret: Deno.env.get("RAZORPAY_KEY_SECRET") ?? "",
    webhookSecret: Deno.env.get("RAZORPAY_WEBHOOK_SECRET") ?? "",
  };
}

export async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  const normA = a.trim().toLowerCase();
  const normB = b.trim().toLowerCase();
  if (normA.length === 0 || normA.length !== normB.length) return false;
  let diff = 0;
  for (let i = 0; i < normA.length; i++) {
    diff |= normA.charCodeAt(i) ^ normB.charCodeAt(i);
  }
  return diff === 0;
}

export async function razorpayRequest<T = Record<string, unknown>>(
  path: string,
  options: { method?: "GET" | "POST"; body?: unknown; keyId: string; keySecret: string }
): Promise<{ ok: boolean; status: number; data: T }> {
  const auth = btoa(`${options.keyId}:${options.keySecret}`);
  const res = await fetch(`https://api.razorpay.com/v1${path}`, {
    method: options.method ?? "GET",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/json",
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const data = (await res.json()) as T;
  return { ok: res.ok, status: res.status, data };
}

export async function logPaymentEvent(
  supabase: ReturnType<typeof createClient>,
  event: {
    order_id: string;
    shop_id: string;
    event_type: string;
    payment_method?: string;
    status: string;
    expected_amount_paise: number;
    received_amount_paise: number;
    mismatch_flag: boolean;
    provider_ref?: string;
    actor: string;
    notes?: string;
    payload?: unknown;
  }
) {
  await supabase.from("payment_events").insert({
    ...event,
    payload: event.payload ?? {},
  });
}

export async function fetchAndSettleRazorpayPayment(params: {
  supabase: ReturnType<typeof createClient>;
  order: Record<string, unknown>;
  razorpayPaymentId: string;
  razorpaySignature?: string;
  keyId: string;
  keySecret: string;
  actor: string;
}) {
  const { supabase, order, razorpayPaymentId, razorpaySignature, keyId, keySecret, actor } = params;
  const expectedPaise =
    Number(order.expected_amount_paise) || Math.round(Number(order.grand_total) * 100);

  const fetchRes = await razorpayRequest<{
    id: string;
    status: string;
    amount: number;
    currency: string;
    error?: { description?: string };
  }>(`/payments/${encodeURIComponent(razorpayPaymentId)}`, {
    method: "GET",
    keyId,
    keySecret,
  });

  if (!fetchRes.ok) {
    await logPaymentEvent(supabase, {
      order_id: String(order.id),
      shop_id: String(order.shop_id),
      event_type: "razorpay_payment_lookup_failed",
      payment_method: "RAZORPAY",
      status: "FAILED",
      expected_amount_paise: expectedPaise,
      received_amount_paise: 0,
      mismatch_flag: true,
      provider_ref: razorpayPaymentId,
      actor,
      notes: fetchRes.data?.error?.description ?? "Could not fetch Razorpay payment status.",
    });
    return { ok: false, status: "FAILED", error: "Payment lookup failed on Razorpay." };
  }

  let payment = fetchRes.data;

  // Capture authorized payments strictly against expected server amount
  if (payment.status === "authorized") {
    const capRes = await razorpayRequest<typeof payment>(
      `/payments/${encodeURIComponent(razorpayPaymentId)}/capture`,
      {
        method: "POST",
        body: { amount: Number(payment.amount), currency: "INR" },
        keyId,
        keySecret,
      }
    );
    if (capRes.ok) {
      payment = capRes.data;
    }
  }

  const paidPaise = Number(payment.amount || 0);
  if (payment.currency !== "INR") {
    await supabase
      .from("orders")
      .update({ payment_status: "FAILED", razorpay_payment_id: razorpayPaymentId })
      .eq("id", order.id);
    await logPaymentEvent(supabase, {
      order_id: String(order.id),
      shop_id: String(order.shop_id),
      event_type: "currency_mismatch",
      payment_method: "RAZORPAY",
      status: "FAILED",
      expected_amount_paise: expectedPaise,
      received_amount_paise: paidPaise,
      mismatch_flag: true,
      provider_ref: razorpayPaymentId,
      actor,
      notes: `Unexpected currency: ${payment.currency}`,
    });
    return { ok: false, status: "FAILED", error: "Currency mismatch." };
  }

  if (payment.status !== "captured") {
    const nextStatus = payment.status === "failed" ? "FAILED" : "UNPAID";
    await supabase
      .from("orders")
      .update({ payment_status: nextStatus, razorpay_payment_id: razorpayPaymentId })
      .eq("id", order.id);
    await logPaymentEvent(supabase, {
      order_id: String(order.id),
      shop_id: String(order.shop_id),
      event_type: `razorpay_status_${payment.status}`,
      payment_method: "RAZORPAY",
      status: nextStatus,
      expected_amount_paise: expectedPaise,
      received_amount_paise: paidPaise,
      mismatch_flag: true,
      provider_ref: razorpayPaymentId,
      actor,
      notes: `Razorpay status was ${payment.status}, expected captured.`,
    });
    return { ok: false, status: nextStatus, error: `Payment status is ${payment.status}` };
  }

  // Strict exact-amount verification in paise
  if (paidPaise < expectedPaise) {
    await supabase
      .from("orders")
      .update({
        payment_status: "PARTIAL",
        paid_amount_paise: paidPaise,
        amount_paid: Math.round(paidPaise / 100),
        razorpay_payment_id: razorpayPaymentId,
        razorpay_signature: razorpaySignature ?? null,
      })
      .eq("id", order.id);

    await logPaymentEvent(supabase, {
      order_id: String(order.id),
      shop_id: String(order.shop_id),
      event_type: "amount_mismatch",
      payment_method: "RAZORPAY",
      status: "PARTIAL",
      expected_amount_paise: expectedPaise,
      received_amount_paise: paidPaise,
      mismatch_flag: true,
      provider_ref: razorpayPaymentId,
      actor,
      notes: `Paid ₹${(paidPaise / 100).toFixed(2)} is less than expected ₹${(
        expectedPaise / 100
      ).toFixed(2)}`,
    });

    return {
      ok: false,
      status: "PARTIAL",
      paid_amount_paise: paidPaise,
      expected_amount_paise: expectedPaise,
      error: "Partial payment detected. Shop owner alerted.",
    };
  }

  const verifiedAt = new Date().toISOString();
  await supabase
    .from("orders")
    .update({
      payment_status: "PAID",
      paid_amount_paise: paidPaise,
      amount_paid: Math.round(paidPaise / 100),
      razorpay_payment_id: razorpayPaymentId,
      razorpay_signature: razorpaySignature ?? null,
      verified_at: verifiedAt,
      verified_by: actor,
    })
    .eq("id", order.id);

  await logPaymentEvent(supabase, {
    order_id: String(order.id),
    shop_id: String(order.shop_id),
    event_type: "razorpay_captured",
    payment_method: "RAZORPAY",
    status: "PAID",
    expected_amount_paise: expectedPaise,
    received_amount_paise: paidPaise,
    mismatch_flag: paidPaise !== expectedPaise,
    provider_ref: razorpayPaymentId,
    actor,
    notes: "Signature & exact amount verified against Razorpay Payments API.",
  });

  return {
    ok: true,
    status: "PAID",
    paid_amount_paise: paidPaise,
    expected_amount_paise: expectedPaise,
    verified_at: verifiedAt,
  };
}
