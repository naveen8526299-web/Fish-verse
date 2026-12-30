import crypto from "node:crypto";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import { resolveServerSecret } from "./server-secrets";
import type {
  CatchSubscription,
  CustomerSavedAddress,
  MarketplaceOrder,
} from "./marketplace-types";

export const CUSTOMER_COOKIE_NAME = "fv_customer";

export interface CustomerSessionPayload {
  customerId: string;
  accountKey?: string;
  orderIds: string[];
  addressIds: string[];
  subscriptionIds: string[];
  verifiedPhones: string[];
  verifiedEmails?: string[];
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  lang?: "en" | "ta";
  locationPrompted?: boolean;
  areaLabel?: string;
  lat?: number;
  lng?: number;
  pincode?: string;
}

function getSessionSecret(): string {
  return resolveServerSecret("customer-session", [
    process.env.CUSTOMER_SESSION_SECRET,
    process.env.DATABASE_URL,
  ]);
}

function digits10(phone: string): string {
  return phone.replace(/\D/g, "").slice(-10);
}

function signPayload(b64: string): string {
  return crypto
    .createHmac("sha256", getSessionSecret())
    .update(b64)
    .digest("base64url");
}

export function createEmptyCustomerSession(): CustomerSessionPayload {
  return {
    customerId: crypto.randomUUID(),
    orderIds: [],
    addressIds: [],
    subscriptionIds: [],
    verifiedPhones: [],
    lang: "en",
    locationPrompted: false,
  };
}

export function decodeCustomerSession(token: string | undefined): CustomerSessionPayload | null {
  if (!token) return null;
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const b64 = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!b64 || !sig) return null;

  const expected = signPayload(b64);
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(b64, "base64url").toString("utf8")) as Partial<CustomerSessionPayload>;
    return {
      customerId: typeof parsed.customerId === "string" ? parsed.customerId : crypto.randomUUID(),
      accountKey: typeof parsed.accountKey === "string" && parsed.accountKey.trim() ? parsed.accountKey.trim() : undefined,
      orderIds: Array.isArray(parsed.orderIds) ? parsed.orderIds.slice(0, 40) : [],
      addressIds: Array.isArray(parsed.addressIds) ? parsed.addressIds.slice(0, 20) : [],
      subscriptionIds: Array.isArray(parsed.subscriptionIds) ? parsed.subscriptionIds.slice(0, 20) : [],
      verifiedPhones: Array.isArray(parsed.verifiedPhones) ? parsed.verifiedPhones.slice(0, 10) : [],
      verifiedEmails: Array.isArray(parsed.verifiedEmails) ? parsed.verifiedEmails.slice(0, 10) : [],
      customerName: typeof parsed.customerName === "string" ? parsed.customerName : undefined,
      customerEmail: typeof parsed.customerEmail === "string" ? parsed.customerEmail : undefined,
      customerPhone: typeof parsed.customerPhone === "string" ? parsed.customerPhone : undefined,
      lang: parsed.lang === "ta" ? "ta" : "en",
      locationPrompted: Boolean(parsed.locationPrompted),
      areaLabel: typeof parsed.areaLabel === "string" ? parsed.areaLabel : undefined,
      lat: typeof parsed.lat === "number" ? parsed.lat : undefined,
      lng: typeof parsed.lng === "number" ? parsed.lng : undefined,
      pincode: typeof parsed.pincode === "string" ? parsed.pincode : undefined,
    };
  } catch {
    return null;
  }
}

export async function getCustomerSession(): Promise<CustomerSessionPayload> {
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get(CUSTOMER_COOKIE_NAME)?.value;
    return decodeCustomerSession(raw) ?? createEmptyCustomerSession();
  } catch {
    return createEmptyCustomerSession();
  }
}

export function attachCustomerSessionCookie(
  response: NextResponse,
  current: CustomerSessionPayload,
  additions: {
    accountKey?: string;
    orderId?: string;
    addressId?: string;
    subscriptionId?: string;
    phone?: string;
    email?: string;
    displayPhone?: string;
    displayEmail?: string;
    customerName?: string;
    lang?: "en" | "ta";
    locationPrompted?: boolean;
    areaLabel?: string;
    lat?: number;
    lng?: number;
    pincode?: string;
  }
): CustomerSessionPayload {
  const uniq = (list: string[], next?: string, limit = 40) => {
    if (!next) return list.slice(0, limit);
    return [next, ...list.filter((x) => x !== next)].slice(0, limit);
  };

  const phoneDigits = additions.phone ? digits10(additions.phone) : "";
  const displayPhoneDigits = additions.displayPhone ? digits10(additions.displayPhone) : "";
  const cleanEmail = additions.email ? additions.email.trim().toLowerCase() : "";
  const cleanDisplayEmail = additions.displayEmail ? additions.displayEmail.trim().toLowerCase() : "";
  const updated: CustomerSessionPayload = {
    customerId: current.customerId || crypto.randomUUID(),
    accountKey: additions.accountKey ?? current.accountKey,
    orderIds: uniq(current.orderIds, additions.orderId, 40),
    addressIds: uniq(current.addressIds, additions.addressId, 20),
    subscriptionIds: uniq(current.subscriptionIds, additions.subscriptionId, 20),
    verifiedPhones: uniq(
      current.verifiedPhones,
      phoneDigits.length === 10 ? phoneDigits : undefined,
      10
    ),
    verifiedEmails: uniq(
      current.verifiedEmails || [],
      cleanEmail.includes("@") ? cleanEmail : undefined,
      10
    ),
    customerName: additions.customerName ?? current.customerName,
    customerEmail: cleanEmail || cleanDisplayEmail || current.customerEmail,
    customerPhone:
      (phoneDigits.length === 10 ? phoneDigits : "") ||
      (displayPhoneDigits.length === 10 ? displayPhoneDigits : "") ||
      current.customerPhone,
    lang: additions.lang ?? current.lang ?? "en",
    locationPrompted: additions.locationPrompted ?? current.locationPrompted ?? false,
    areaLabel: additions.areaLabel ?? current.areaLabel,
    lat: typeof additions.lat === "number" ? additions.lat : current.lat,
    lng: typeof additions.lng === "number" ? additions.lng : current.lng,
    pincode: additions.pincode ?? current.pincode,
  };

  const b64 = Buffer.from(JSON.stringify(updated), "utf8").toString("base64url");
  const token = `${b64}.${signPayload(b64)}`;

  response.cookies.set(CUSTOMER_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });

  return updated;
}

export function doesOrderBelongToCustomer(
  order: MarketplaceOrder,
  session: CustomerSessionPayload
): boolean {
  if (session.orderIds.includes(order.id)) return true;
  if (session.accountKey && order.customerAccountKey && order.customerAccountKey === session.accountKey) {
    return true;
  }
  const d = digits10(order.customerPhone);
  return d.length === 10 && session.verifiedPhones.includes(d);
}

export function filterOrdersForCustomer(
  orders: MarketplaceOrder[],
  session: CustomerSessionPayload
): MarketplaceOrder[] {
  return orders.filter((o) => doesOrderBelongToCustomer(o, session));
}

export function filterAddressesForCustomer(
  addresses: CustomerSavedAddress[],
  session: CustomerSessionPayload
): CustomerSavedAddress[] {
  return addresses.filter((a) => {
    if (session.addressIds.includes(a.id)) return true;
    const d = digits10(a.customerPhone);
    return d.length === 10 && session.verifiedPhones.includes(d);
  });
}

export function filterSubscriptionsForCustomer(
  subscriptions: CatchSubscription[],
  session: CustomerSessionPayload
): CatchSubscription[] {
  return subscriptions.filter((s) => {
    if (session.subscriptionIds.includes(s.id)) return true;
    const d = digits10(s.customerPhone);
    return d.length === 10 && session.verifiedPhones.includes(d);
  });
}

export function maskOrderPiiForPublicTracking(
  order: MarketplaceOrder,
  session: CustomerSessionPayload
): MarketplaceOrder {
  if (doesOrderBelongToCustomer(order, session)) {
    return order;
  }
  const d = digits10(order.customerPhone);
  const maskedPhone = d.length === 10 ? `+91 ••••••${d.slice(-4)}` : "Verified Buyer";
  const firstWord = order.customerName.trim().split(/\s+/)[0] || "Customer";
  return {
    ...order,
    customerName: firstWord,
    customerPhone: maskedPhone,
    customerAltWhatsapp: undefined,
    customerHouseNo: undefined,
    customerStreet: undefined,
    deliveryAddress: order.customerLandmark
      ? `Delivery near ${order.customerLandmark}`
      : "Verified Local Delivery Address",
    customerMapsUrl: undefined,
  };
}
