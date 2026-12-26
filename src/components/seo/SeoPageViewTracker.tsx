"use client";

import { useEffect, useRef } from "react";
import {
  attachGtagConsentListener,
  trackProductView,
  trackSeoEvent,
} from "@/lib/analytics-client";

export function SeoPageViewTracker({
  mode,
  shopId,
  productId,
  categorySlug,
  productName,
  productCategory,
  price,
  shopName,
}: {
  mode: "product" | "category" | "locality";
  shopId?: string;
  productId?: string;
  categorySlug?: string;
  productName?: string;
  productCategory?: string;
  price?: number;
  shopName?: string;
}) {
  const firedRef = useRef(false);

  useEffect(() => {
    if (firedRef.current) return;
    firedRef.current = true;
    attachGtagConsentListener();

    if (mode === "product" && productId && shopId) {
      trackProductView({
        productId,
        shopId,
        name: productName || "Fresh Product",
        category: productCategory || "fish",
        price: Number(price || 0),
        shopName,
      });
    } else if (mode === "category" && categorySlug) {
      trackSeoEvent("category_view", { categorySlug });
    } else if (mode === "locality" && categorySlug) {
      trackSeoEvent("category_view", { categorySlug: `loc_${categorySlug}` });
    }
  }, [mode, shopId, productId, categorySlug, productName, productCategory, price, shopName]);

  return null;
}
