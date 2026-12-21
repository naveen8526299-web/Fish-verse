import type { MarketplaceOffer, MarketplaceProduct } from "./marketplace-types";

export interface CartEntry {
  product: MarketplaceProduct;
  cutStyle: string;
  cleaningNote?: string;
  weightGrams: number;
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
