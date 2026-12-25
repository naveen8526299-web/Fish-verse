import type {
  CustomPackPrice,
  MarketplaceOffer,
  MarketplaceProduct,
} from "./marketplace-types";

export interface CartEntry {
  product: MarketplaceProduct;
  cutStyle: string;
  cleaningNote?: string;
  weightGrams: number;
}

export function sanitizeCustomPacks(raw: unknown): CustomPackPrice[] {
  if (!Array.isArray(raw)) return [];
  const out: CustomPackPrice[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const grams = Math.round(Number(obj.grams || 0));
    const price = Math.round(Number(obj.price || 0));
    if (!Number.isFinite(grams) || grams < 50 || grams > 10000) continue;
    if (!Number.isFinite(price) || price <= 0) continue;
    const labelRaw = String(obj.label || "").trim();
    const label = labelRaw || (grams >= 1000 ? `${grams / 1000} kg` : `${grams} g`);
    out.push({
      grams,
      label: label.slice(0, 24),
      price,
      enabled: obj.enabled !== false,
    });
  }
  return out.slice(0, 8);
}

export function formatWeightLabel(grams: number): string {
  if (grams >= 1000) {
    const kg = grams / 1000;
    return Number.isInteger(kg) ? `${kg} kg` : `${kg.toFixed(2).replace(/0+$/, "").replace(/\.$/, "")} kg`;
  }
  return `${grams} g`;
}

/**
 * Single source of truth for pack price calculation (used on cards, weight picker,
 * cart drawer, AND server-side checkout total verification).
 */
export function computePackLineTotal(
  product: MarketplaceProduct,
  weightGrams: number,
  fallbackRatePerKg?: number
): number {
  const g = Math.round(weightGrams);
  const baseKgRate =
    product.price1kg && product.price1kg > 0
      ? product.price1kg
      : fallbackRatePerKg ?? product.pricePerKg;

  // 1) Check exact custom extra pack match first (e.g. 200g, 750g, 1.5kg)
  const customMatch = (product.customPacks || []).find(
    (p) => p.enabled !== false && Math.round(p.grams) === g && p.price > 0
  );
  if (customMatch) return Math.round(customMatch.price);

  // 2) Standard customizable pack overrides (250g / 500g / 1kg)
  if (g === 250 && product.allow250g !== false && product.price250g && product.price250g > 0) {
    return Math.round(product.price250g);
  }
  if (g === 500 && product.allow500g !== false && product.price500g && product.price500g > 0) {
    return Math.round(product.price500g);
  }
  if (g === 1000 && product.allow1kg !== false && product.price1kg && product.price1kg > 0) {
    return Math.round(product.price1kg);
  }

  // 3) Proportional fallback from per-kg rate
  return Math.round((baseKgRate * g) / 1000);
}

export function getProductDisplayPrice(product: MarketplaceProduct): {
  price: number;
  unitEn: string;
  unitTa: string;
  grams: number;
} {
  const unit = product.displayUnit || "1kg";
  if (unit === "250g" && product.allow250g !== false) {
    return {
      price: computePackLineTotal(product, 250),
      unitEn: "250 g",
      unitTa: "250 கி",
      grams: 250,
    };
  }
  if (unit === "500g" && product.allow500g !== false) {
    return {
      price: computePackLineTotal(product, 500),
      unitEn: "500 g",
      unitTa: "500 கி",
      grams: 500,
    };
  }
  return {
    price: computePackLineTotal(product, 1000),
    unitEn: "1 kg",
    unitTa: "1 கிலோ",
    grams: 1000,
  };
}

export function getProductEnabledPacks(
  product: MarketplaceProduct
): Array<{ grams: number; label: string; price: number }> {
  const byGrams = new Map<number, { grams: number; label: string; price: number }>();

  if (product.allow250g !== false) {
    byGrams.set(250, { grams: 250, label: "250g", price: computePackLineTotal(product, 250) });
  }
  if (product.allow500g !== false) {
    byGrams.set(500, { grams: 500, label: "500g", price: computePackLineTotal(product, 500) });
  }
  if (product.allow1kg !== false) {
    byGrams.set(1000, { grams: 1000, label: "1kg", price: computePackLineTotal(product, 1000) });
  }
  for (const cp of product.customPacks || []) {
    if (cp.enabled !== false && cp.grams >= 50 && cp.price > 0) {
      byGrams.set(cp.grams, {
        grams: cp.grams,
        label: cp.label || formatWeightLabel(cp.grams),
        price: Math.round(cp.price),
      });
    }
  }
  return Array.from(byGrams.values()).sort((a, b) => a.grams - b.grams);
}

export function computeOfferDiscount(
  offer: MarketplaceOffer | undefined,
  subtotal: number,
  deliveryFee: number
): number {
  if (!offer || !offer.active || subtotal < offer.minBillAmount) return 0;
  if (offer.discountType === "percent") {
    const raw = Math.round((subtotal * offer.discountValue) / 100);
    return offer.maxDiscount ? Math.min(offer.maxDiscount, raw) : raw;
  }
  if (offer.discountType === "flat") {
    return Math.min(subtotal, offer.discountValue);
  }
  if (offer.discountType === "free_delivery") {
    return deliveryFee;
  }
  return 0;
}
