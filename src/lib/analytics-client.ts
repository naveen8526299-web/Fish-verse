"use client";

import { CONSENT_CHANGED_EVENT, hasConsent } from "./legal-consent";

type ClientSeoEventType =
  | "storefront_visit"
  | "product_click"
  | "whatsapp_click"
  | "phone_click"
  | "maps_click"
  | "add_to_cart"
  | "checkout_start"
  | "order_complete"
  | "category_view"
  | "search_query";

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
  }
}

/**
 * Syncs Google Analytics 4 Consent Mode v2 state with the user's DPDP cookie choice.
 */
export function syncGtagConsent(): void {
  if (typeof window === "undefined" || typeof window.gtag !== "function") return;
  const analyticsGranted = hasConsent("analytics");
  const marketingGranted = hasConsent("marketing");
  window.gtag("consent", "update", {
    analytics_storage: analyticsGranted ? "granted" : "denied",
    ad_storage: marketingGranted ? "granted" : "denied",
    ad_user_data: marketingGranted ? "granted" : "denied",
    ad_personalization: marketingGranted ? "granted" : "denied",
  });
}

let consentListenerAttached = false;
export function attachGtagConsentListener(): void {
  if (typeof window === "undefined" || consentListenerAttached) return;
  consentListenerAttached = true;
  syncGtagConsent();
  window.addEventListener(CONSENT_CHANGED_EVENT, () => syncGtagConsent());
}

/**
 * Sends a zero-PII first-party marketplace funnel event via sendBeacon/keepalive fetch.
 * Never transmits customer phone numbers, emails, addresses, or GPS coordinates.
 */
export function trackSeoEvent(
  eventType: ClientSeoEventType,
  meta?: {
    shopId?: string;
    productId?: string;
    categorySlug?: string;
    searchTerm?: string;
  }
): void {
  if (typeof window === "undefined") return;
  if (!hasConsent("analytics") && eventType !== "storefront_visit" && eventType !== "category_view") {
    // Allow non-PII aggregate storefront/category counts only, gate behavioral tracking on consent
    if (eventType !== "order_complete") return;
  }
  const payload = JSON.stringify({
    eventType,
    shopId: meta?.shopId,
    productId: meta?.productId,
    categorySlug: meta?.categorySlug,
    searchTerm: meta?.searchTerm ? meta.searchTerm.trim().slice(0, 60) : undefined,
  });

  try {
    if (navigator.sendBeacon) {
      const blob = new Blob([payload], { type: "application/json" });
      navigator.sendBeacon("/api/analytics/track", blob);
      return;
    }
  } catch {
    // Fallback to fetch below
  }

  void fetch("/api/analytics/track", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: payload,
    keepalive: true,
  }).catch(() => {});
}

export function trackGa4Ecommerce(
  eventName: "view_item" | "add_to_cart" | "begin_checkout" | "purchase" | "search",
  params: Record<string, unknown>
): void {
  if (typeof window === "undefined") return;
  if (!hasConsent("analytics") || typeof window.gtag !== "function") return;
  try {
    window.gtag("event", eventName, params);
  } catch {
    // Never block UX for analytics
  }
}

export function trackProductView(item: {
  productId: string;
  shopId: string;
  name: string;
  category: string;
  price: number;
  shopName?: string;
}): void {
  trackSeoEvent("product_click", {
    productId: item.productId,
    shopId: item.shopId,
  });
  trackGa4Ecommerce("view_item", {
    currency: "INR",
    value: item.price,
    items: [
      {
        item_id: item.productId,
        item_name: item.name,
        item_category: item.category,
        item_brand: item.shopName,
        price: item.price,
        quantity: 1,
      },
    ],
  });
}

export function trackAddToCart(item: {
  productId: string;
  shopId: string;
  name: string;
  category: string;
  price: number;
  weightGrams: number;
  shopName?: string;
}): void {
  trackSeoEvent("add_to_cart", {
    productId: item.productId,
    shopId: item.shopId,
  });
  trackGa4Ecommerce("add_to_cart", {
    currency: "INR",
    value: item.price,
    items: [
      {
        item_id: item.productId,
        item_name: item.name,
        item_category: item.category,
        item_brand: item.shopName,
        item_variant: item.weightGrams >= 1000 ? `${item.weightGrams / 1000}kg` : `${item.weightGrams}g`,
        price: item.price,
        quantity: 1,
      },
    ],
  });
}

export function trackBeginCheckout(params: {
  shopId: string;
  value: number;
  items: Array<{ id: string; name: string; category?: string; price: number }>;
}): void {
  trackSeoEvent("checkout_start", { shopId: params.shopId });
  trackGa4Ecommerce("begin_checkout", {
    currency: "INR",
    value: params.value,
    items: params.items.map((i) => ({
      item_id: i.id,
      item_name: i.name,
      item_category: i.category || "fish",
      price: i.price,
      quantity: 1,
    })),
  });
}

export function trackPurchaseComplete(params: {
  transactionId: string;
  shopId: string;
  value: number;
  shipping?: number;
  items: Array<{ id: string; name: string; price: number; weightGrams?: number }>;
}): void {
  trackSeoEvent("order_complete", { shopId: params.shopId });
  trackGa4Ecommerce("purchase", {
    transaction_id: params.transactionId,
    currency: "INR",
    value: params.value,
    shipping: params.shipping ?? 0,
    items: params.items.map((i) => ({
      item_id: i.id,
      item_name: i.name,
      price: i.price,
      quantity: 1,
    })),
  });
}
