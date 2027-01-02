import crypto from "node:crypto";

export type AdFundingSource = "partner_funded" | "platform_funded";

export type AdPlacement =
  | "homepage_banner"
  | "featured_shop"
  | "sponsored_product"
  | "category_banner"
  | "shop_banner"
  | "offer_strip";

export type CampaignType =
  | "todays_deals"
  | "weekend_special"
  | "family_pack"
  | "biryani_special"
  | "seasonal"
  | "category_promo"
  | "shop_spotlight"
  | "daily_essential";

export interface AdTemplate {
  key: string;
  categorySlug: string;
  label: string;
  campaignType: CampaignType;
  headline: string;
  description: string;
  ctaLabel: string;
  defaultImage: string;
  defaultPlacement: AdPlacement;
}

export const FUNDING_SOURCE_META: Record<
  AdFundingSource,
  { label: string; shortLabel: string; badgeClass: string; payerNote: string }
> = {
  partner_funded: {
    label: "Partner Funded (Paid by Shop)",
    shortLabel: "Partner Funded",
    badgeClass: "bg-amber-100 text-amber-950 ring-1 ring-amber-300",
    payerNote: "Discount & ad costs are borne by the participating shop owner — NOT FissoFish.",
  },
  platform_funded: {
    label: "Platform Funded (Paid by FissoFish)",
    shortLabel: "Platform Funded",
    badgeClass: "bg-emerald-100 text-emerald-950 ring-1 ring-emerald-300",
    payerNote: "Campaign budget & discounts are funded centrally by FissoFish.",
  },
};

export const CAMPAIGN_TYPE_LABELS: Record<CampaignType, string> = {
  todays_deals: "Today's Deals",
  weekend_special: "Weekend Specials",
  family_pack: "Family Pack Offers",
  biryani_special: "Biryani Specials",
  seasonal: "Seasonal Campaign",
  category_promo: "Category Promotion",
  shop_spotlight: "Featured Shop",
  daily_essential: "Daily Essentials",
};

/**
 * Ready-made honest templates (zero fake percentages or false urgency baked in).
 */
export const AD_TEMPLATES: AdTemplate[] = [
  // Fish & Seafood
  {
    key: "fish_fresh_catch",
    categorySlug: "fish",
    label: "Today's Fresh Catch",
    campaignType: "todays_deals",
    headline: "Fresh Catch. Fresh Taste. Order Today.",
    description: "Cleaned dam & sea fish cut to your choice and packed fresh.",
    ctaLabel: "Shop Catch",
    defaultImage: "/images/hero-seer-editorial.webp",
    defaultPlacement: "category_banner",
  },
  {
    key: "fish_seafood_offers",
    categorySlug: "fish",
    label: "Premium Seafood Selection",
    campaignType: "category_promo",
    headline: "Fresh Seafood, Cut to Order.",
    description: "Explore Vanjaram, Sankara, Pomfret & local catch from Coimbatore shops.",
    ctaLabel: "View Seafood",
    defaultImage: "/images/seer-fish.webp",
    defaultPlacement: "homepage_banner",
  },
  {
    key: "fish_prawns_crab",
    categorySlug: "fish",
    label: "Prawns & Crabs Specials",
    campaignType: "weekend_special",
    headline: "Cleaned Prawns & Fresh Crab Specials",
    description: "Deveined prawns and cleaned crab ready for pepper fry or rasam.",
    ctaLabel: "Order Shellfish",
    defaultImage: "/images/counter-display.webp",
    defaultPlacement: "category_banner",
  },
  // Chicken
  {
    key: "chicken_fresh_specials",
    categorySlug: "chicken",
    label: "Fresh Chicken Specials",
    campaignType: "todays_deals",
    headline: "Fresh Chicken, Perfectly Prepared.",
    description: "Curry cut, skinless & country chicken cut fresh after your order.",
    ctaLabel: "Shop Chicken",
    defaultImage: "/images/cat-chicken.webp",
    defaultPlacement: "category_banner",
  },
  {
    key: "chicken_boneless",
    categorySlug: "chicken",
    label: "Boneless & Breast Cuts",
    campaignType: "category_promo",
    headline: "Tender Boneless Chicken Cubes & Breast",
    description: "Ideal for quick curries, grills & family starters.",
    ctaLabel: "Explore Cuts",
    defaultImage: "/images/cat-chicken.webp",
    defaultPlacement: "offer_strip",
  },
  {
    key: "chicken_biryani_family",
    categorySlug: "chicken",
    label: "Biryani & Family Packs",
    campaignType: "biryani_special",
    headline: "Weekend Chicken Biryani Cut Specials",
    description: "Order generous family packs & biryani cuts from trusted local stalls.",
    ctaLabel: "Order Pack",
    defaultImage: "/images/cat-chicken.webp",
    defaultPlacement: "homepage_banner",
  },
  // Mutton
  {
    key: "mutton_premium_specials",
    categorySlug: "mutton",
    label: "Premium Mutton Specials",
    campaignType: "todays_deals",
    headline: "Premium Mutton for Your Special Meals.",
    description: "Fresh goat curry cuts, chops & soup bones cut cleanly to order.",
    ctaLabel: "Shop Mutton",
    defaultImage: "/images/cat-mutton.webp",
    defaultPlacement: "category_banner",
  },
  {
    key: "mutton_biryani_cuts",
    categorySlug: "mutton",
    label: "Biryani Cut Collection",
    campaignType: "biryani_special",
    headline: "Sunday Mutton Biryani Cuts",
    description: "Reserve tender bone-in & shoulder cuts ahead for your weekend feast.",
    ctaLabel: "Pre-Order Now",
    defaultImage: "/images/cat-mutton.webp",
    defaultPlacement: "homepage_banner",
  },
  {
    key: "mutton_family_pack",
    categorySlug: "mutton",
    label: "Weekend Family Packs",
    campaignType: "family_pack",
    headline: "Fresh Family Mutton Packs",
    description: "Clean portioned packs with transparent gross & net cut options.",
    ctaLabel: "View Packs",
    defaultImage: "/images/cat-mutton.webp",
    defaultPlacement: "offer_strip",
  },
  // Eggs
  {
    key: "eggs_country_specials",
    categorySlug: "eggs",
    label: "Country Egg Specials",
    campaignType: "daily_essential",
    headline: "Farm Fresh Eggs for Everyday Essentials.",
    description: "Country eggs, white farm eggs & quail packs checked fresh.",
    ctaLabel: "Shop Eggs",
    defaultImage: "/images/cat-eggs.webp",
    defaultPlacement: "category_banner",
  },
  {
    key: "eggs_family_trays",
    categorySlug: "eggs",
    label: "Family Egg Packs & Trays",
    campaignType: "family_pack",
    headline: "Daily Protein Egg Packs & 30-Egg Trays",
    description: "Convenient 6, 12 & 30 egg packs delivered or ready for pickup.",
    ctaLabel: "Order Trays",
    defaultImage: "/images/cat-eggs.webp",
    defaultPlacement: "offer_strip",
  },
  // Multi-Category
  {
    key: "multi_local_store",
    categorySlug: "all",
    label: "Local Store Spotlight",
    campaignType: "shop_spotlight",
    headline: "Your Neighbourhood Fresh Food Store",
    description: "Order fish, chicken, mutton & eggs directly from our local counter.",
    ctaLabel: "Visit Store",
    defaultImage: "/images/counter-display.webp",
    defaultPlacement: "shop_banner",
  },
];

export interface AdLifecycleShape {
  status: string;
  is_active?: boolean;
  starts_at: string;
  ends_at: string;
}

export function isAdLive(ad: AdLifecycleShape, nowMs = Date.now()): boolean {
  if (ad.status !== "active") return false;
  if (ad.is_active === false) return false;
  const startMs = new Date(ad.starts_at).getTime();
  const endMs = new Date(ad.ends_at).getTime();
  if (Number.isFinite(startMs) && startMs > nowMs) return false;
  if (!Number.isFinite(endMs) || endMs <= nowMs) return false;
  return true;
}

export function computeCtrPct(impressions: number, clicks: number): number {
  if (!Number.isFinite(impressions) || impressions <= 0) return 0;
  return Math.round((Math.max(0, clicks) / impressions) * 1000) / 10;
}

export function computeAdEventKey(params: {
  adId: string;
  metric: "impression" | "click" | "product_view" | "cart_add" | "order_attributed";
  actorId: string;
  bucketKey?: string;
}): string {
  const bucket =
    params.bucketKey ||
    (params.metric === "order_attributed"
      ? params.actorId
      : new Date().toISOString().slice(0, 13)); // hourly dedup bucket
  return crypto
    .createHash("sha256")
    .update(`${params.adId}|${params.metric}|${params.actorId}|${bucket}`)
    .digest("hex")
    .slice(0, 48);
}

export function buildAdDestinationUrl(ad: {
  id: string;
  shop_id: string;
  target_product_id?: string | null;
  target_category?: string | null;
  placement?: string;
}): string {
  const adParam = `ad=${encodeURIComponent(ad.id)}`;
  if (ad.target_product_id) {
    return `/product/${encodeURIComponent(ad.target_product_id)}?${adParam}`;
  }
  if (ad.target_category && ad.target_category !== "all") {
    return `/category/${encodeURIComponent(ad.target_category)}?${adParam}`;
  }
  if (ad.shop_id && ad.shop_id !== "platform") {
    return `/shop/${encodeURIComponent(ad.shop_id)}?${adParam}`;
  }
  return `/?${adParam}`;
}

export function matchesAdTargeting(
  ad: AdLifecycleShape & {
    target_category?: string | null;
    target_area?: string | null;
    shop_id: string;
  },
  ctx: {
    nowMs?: number;
    category?: string;
    area?: string;
    activeShopIds?: Set<string>;
  }
): boolean {
  if (!isAdLive(ad, ctx.nowMs)) return false;
  if (ctx.activeShopIds && ad.shop_id !== "platform" && !ctx.activeShopIds.has(ad.shop_id)) {
    return false;
  }
  if (ctx.category && ad.target_category && ad.target_category !== "all" && ad.target_category !== ctx.category) {
    return false;
  }
  if (ctx.area && ad.target_area) {
    const areaNorm = ctx.area.trim().toLowerCase();
    const targets = ad.target_area
      .toLowerCase()
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (targets.length > 0 && !targets.some((t) => areaNorm.includes(t) || t.includes(areaNorm))) {
      return false;
    }
  }
  return true;
}

export interface CouponValidationInput {
  code: string;
  shopId?: string | null;
  categorySlug?: string | null;
  productIds?: string[];
  subtotal: number;
  isFirstOrder?: boolean;
  hasExistingDiscount?: boolean;
  customerRedemptionCount?: number;
  nowMs?: number;
}

export interface CouponRuleRecord {
  code: string;
  shop_id?: string | null;
  funding_source?: AdFundingSource | string;
  discount_type: "flat" | "percent" | "free_delivery" | string;
  discount_value: number;
  max_discount?: number | null;
  min_order_value?: number;
  global_limit?: number | null;
  used_count?: number;
  per_customer_limit?: number;
  valid_from?: string | null;
  valid_until?: string | null;
  is_active?: boolean;
  category_slug?: string | null;
  applies_to_product_ids?: string[];
  first_order_only?: boolean;
  free_delivery?: boolean;
  stackable?: boolean;
}

export interface CouponValidationResult {
  valid: boolean;
  code?: string;
  error?: string;
  discountAmount: number;
  freeDelivery: boolean;
  finalSubtotal: number;
  fundingSource: AdFundingSource;
}

/**
 * Pure server-side coupon & offer calculation validator.
 * Prevents expired coupons, wrong shop/category, stacking conflicts, oversubscription & negative prices.
 */
export function validateOfferCalculation(
  coupon: CouponRuleRecord | null | undefined,
  input: CouponValidationInput
): CouponValidationResult {
  const safeSubtotal = Math.max(0, Number(input.subtotal || 0));
  const fundingSource: AdFundingSource =
    coupon?.funding_source === "platform_funded" ? "platform_funded" : "partner_funded";

  if (!coupon) {
    return {
      valid: false,
      error: "Invalid coupon code.",
      discountAmount: 0,
      freeDelivery: false,
      finalSubtotal: safeSubtotal,
      fundingSource,
    };
  }
  if (coupon.is_active === false) {
    return {
      valid: false,
      error: "This offer is currently inactive.",
      discountAmount: 0,
      freeDelivery: false,
      finalSubtotal: safeSubtotal,
      fundingSource,
    };
  }
  const nowMs = input.nowMs ?? Date.now();
  if (coupon.valid_from && new Date(coupon.valid_from).getTime() > nowMs) {
    return {
      valid: false,
      error: "This offer has not started yet.",
      discountAmount: 0,
      freeDelivery: false,
      finalSubtotal: safeSubtotal,
      fundingSource,
    };
  }
  if (coupon.valid_until && new Date(coupon.valid_until).getTime() <= nowMs) {
    return {
      valid: false,
      error: "This coupon has expired.",
      discountAmount: 0,
      freeDelivery: false,
      finalSubtotal: safeSubtotal,
      fundingSource,
    };
  }
  if (coupon.shop_id && input.shopId && coupon.shop_id !== input.shopId) {
    return {
      valid: false,
      error: "This coupon is not valid for this shop.",
      discountAmount: 0,
      freeDelivery: false,
      finalSubtotal: safeSubtotal,
      fundingSource,
    };
  }
  if (coupon.category_slug && coupon.category_slug !== "all") {
    if (input.categorySlug && input.categorySlug !== coupon.category_slug) {
      return {
        valid: false,
        error: `This offer applies only to ${coupon.category_slug} orders.`,
        discountAmount: 0,
        freeDelivery: false,
        finalSubtotal: safeSubtotal,
        fundingSource,
      };
    }
  }
  if (
    Array.isArray(coupon.applies_to_product_ids) &&
    coupon.applies_to_product_ids.length > 0 &&
    Array.isArray(input.productIds) &&
    input.productIds.length > 0
  ) {
    const allowed = new Set(coupon.applies_to_product_ids);
    if (!input.productIds.some((pid) => allowed.has(pid))) {
      return {
        valid: false,
        error: "This coupon does not apply to the items in your cart.",
        discountAmount: 0,
        freeDelivery: false,
        finalSubtotal: safeSubtotal,
        fundingSource,
      };
    }
  }
  if (coupon.first_order_only && input.isFirstOrder === false) {
    return {
      valid: false,
      error: "This offer is valid on first orders only.",
      discountAmount: 0,
      freeDelivery: false,
      finalSubtotal: safeSubtotal,
      fundingSource,
    };
  }
  if (input.hasExistingDiscount && !coupon.stackable) {
    return {
      valid: false,
      error: "This coupon cannot be combined with another promotion.",
      discountAmount: 0,
      freeDelivery: false,
      finalSubtotal: safeSubtotal,
      fundingSource,
    };
  }
  const minOrder = Math.max(0, Number(coupon.min_order_value || 0));
  if (safeSubtotal < minOrder) {
    return {
      valid: false,
      error: `Minimum order ₹${minOrder} required.`,
      discountAmount: 0,
      freeDelivery: false,
      finalSubtotal: safeSubtotal,
      fundingSource,
    };
  }
  if (
    coupon.global_limit !== null &&
    coupon.global_limit !== undefined &&
    Number(coupon.used_count || 0) >= Number(coupon.global_limit)
  ) {
    return {
      valid: false,
      error: "Coupon usage limit reached.",
      discountAmount: 0,
      freeDelivery: false,
      finalSubtotal: safeSubtotal,
      fundingSource,
    };
  }
  const perCustLimit = Math.max(1, Number(coupon.per_customer_limit || 1));
  if ((input.customerRedemptionCount || 0) >= perCustLimit) {
    return {
      valid: false,
      error: "You have already used this coupon.",
      discountAmount: 0,
      freeDelivery: false,
      finalSubtotal: safeSubtotal,
      fundingSource,
    };
  }

  let discount = 0;
  const freeDelivery = Boolean(coupon.free_delivery || coupon.discount_type === "free_delivery");
  if (coupon.discount_type === "percent") {
    const pct = Math.min(100, Math.max(0, Number(coupon.discount_value || 0)));
    discount = Math.round((safeSubtotal * pct) / 100);
  } else if (coupon.discount_type === "flat") {
    discount = Math.max(0, Math.round(Number(coupon.discount_value || 0)));
  }
  if (coupon.max_discount !== null && coupon.max_discount !== undefined && coupon.max_discount > 0) {
    discount = Math.min(discount, Math.round(Number(coupon.max_discount)));
  }
  // Never allow negative selling prices
  discount = Math.max(0, Math.min(discount, safeSubtotal));

  return {
    valid: true,
    code: String(coupon.code).toUpperCase(),
    discountAmount: discount,
    freeDelivery,
    finalSubtotal: Math.max(0, safeSubtotal - discount),
    fundingSource,
  };
}
