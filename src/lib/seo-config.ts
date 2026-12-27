import { getProductDisplayPrice } from "./cart-utils";
import {
  getShopCategoriesList,
  hasValidCoords,
  LIVE_SITE_URL,
  type ItemCategory,
  type MarketplaceProduct,
  type MarketplaceReview,
  type MarketplaceShop,
} from "./marketplace-types";

export interface SeoCategoryDef {
  slug: "fish" | "seafood" | "chicken" | "mutton" | "pork" | "pigeon" | "duck" | "quail" | "turkey" | "eggs";
  itemCategory: ItemCategory;
  nameEn: string;
  nameTa: string;
  emoji: string;
  imageUrl: string;
  accentColor: string;
  headline: string;
  description: string;
  keywords: string[];
}

export const SEO_CATEGORIES: SeoCategoryDef[] = [
  {
    slug: "fish",
    itemCategory: "fish",
    nameEn: "Fish & Seafood",
    nameTa: "மீன் & கடல் உணவு",
    emoji: "🐟",
    imageUrl: "/images/seer-fish.webp",
    accentColor: "#0284C7",
    headline: "Fresh Dam & Sea Fish Delivery in Coimbatore",
    description:
      "Order fresh Vanjaram, Sankara, Rohu, Catla, Viral, and Pomfret from verified local fish shops across Coimbatore with custom cuts and transparent gross-to-net weights.",
    keywords: [
      "fish shop near me Coimbatore",
      "fresh fish delivery Coimbatore",
      "dam fish Coimbatore",
      "Vanjaram online Coimbatore",
    ],
  },
  {
    slug: "seafood",
    itemCategory: "fish",
    nameEn: "Prawns, Crab & Squid",
    nameTa: "இறால், நண்டு & கணவாய்",
    emoji: "🦐",
    imageUrl: "/images/prawns-snapper.webp",
    accentColor: "#0369A1",
    headline: "Fresh Seafood, Prawns, Crab & Squid in Coimbatore",
    description:
      "Discover cleaned Tiger Prawns, White Prawns, Blue Swimmer Crab (Nandu), and Squid (Kanava) from trusted Coimbatore seafood partners with ice-packed delivery.",
    keywords: [
      "seafood delivery Coimbatore",
      "fresh prawns Coimbatore",
      "crab shop near me Coimbatore",
      "squid kanava online Coimbatore",
    ],
  },
  {
    slug: "chicken",
    itemCategory: "chicken",
    nameEn: "Chicken & Naatu Kozhi",
    nameTa: "சிக்கன் & நாட்டுக்கோழி",
    emoji: "🍗",
    imageUrl: "/images/cat-chicken.webp",
    accentColor: "#D97706",
    headline: "Fresh Chicken & Naatu Kozhi Delivery in Coimbatore",
    description:
      "Shop fresh Broiler Chicken, Naatu Kozhi (Country Chicken), Boneless cubes, Drumsticks, and Wings cut to order by local Coimbatore shops.",
    keywords: [
      "chicken shop near me Coimbatore",
      "naatu kozhi Coimbatore",
      "fresh chicken delivery Coimbatore",
      "country chicken Coimbatore",
    ],
  },
  {
    slug: "mutton",
    itemCategory: "mutton",
    nameEn: "Goat & Mutton",
    nameTa: "ஆட்டுக்கறி / மட்டன்",
    emoji: "🥩",
    imageUrl: "/images/cat-mutton.webp",
    accentColor: "#BE123C",
    headline: "Fresh Goat Mutton & Keema Shops in Coimbatore",
    description:
      "Order tender Goat Mutton curry cut, Boneless, Keema (Mince), Nalli soup bones, and Liver from approved local meat shops in Coimbatore.",
    keywords: [
      "mutton shop near me Coimbatore",
      "fresh goat mutton Coimbatore",
      "aatu kari Coimbatore",
      "keema delivery Coimbatore",
    ],
  },
  {
    slug: "pork",
    itemCategory: "pork",
    nameEn: "Pork",
    nameTa: "பன்றி இறைச்சி",
    emoji: "🥓",
    imageUrl: "/images/cat-pork.webp",
    accentColor: "#9F1239",
    headline: "Fresh Pork, Ribs, Chops & Belly Cuts in Coimbatore",
    description:
      "Browse approved local pork shops in Coimbatore offering fresh boneless pork, ribs, chops, and belly cuts prepared hygienically to order.",
    keywords: ["fresh pork Coimbatore", "pork shop near me Coimbatore", "pork ribs belly Coimbatore"],
  },
  {
    slug: "pigeon",
    itemCategory: "pigeon",
    nameEn: "Pigeon",
    nameTa: "புறா இறைச்சி",
    emoji: "🕊️",
    imageUrl: "/images/cat-pigeon.webp",
    accentColor: "#475569",
    headline: "Specialty Pigeon Poultry — Admin Approved Only",
    description:
      "Regulated specialty poultry available exclusively from administrator-approved local shops where legally permitted in Coimbatore.",
    keywords: ["pigeon meat Coimbatore", "pura kari Coimbatore"],
  },
  {
    slug: "duck",
    itemCategory: "duck",
    nameEn: "Duck",
    nameTa: "வாத்து இறைச்சி",
    emoji: "🦆",
    imageUrl: "/images/cat-duck.webp",
    accentColor: "#0F766E",
    headline: "Fresh Farm Duck & Custom Cuts in Coimbatore",
    description:
      "Order whole dressed farm duck and tender duck curry cuts from verified specialty poultry shops in Coimbatore.",
    keywords: ["duck meat Coimbatore", "vathu kari Coimbatore"],
  },
  {
    slug: "quail",
    itemCategory: "quail",
    nameEn: "Quail (Kaadai)",
    nameTa: "காடை இறைச்சி",
    emoji: "🐦",
    imageUrl: "/images/cat-quail.webp",
    accentColor: "#7C3AED",
    headline: "Fresh Farm Quail (Kaadai) & Quail Eggs in Coimbatore",
    description:
      "Shop cleaned whole quail, split fry cuts, and farm quail eggs from local Coimbatore shops.",
    keywords: ["kaadai meat Coimbatore", "fresh quail Coimbatore", "quail eggs Coimbatore"],
  },
  {
    slug: "turkey",
    itemCategory: "turkey",
    nameEn: "Turkey",
    nameTa: "வான்கோழி இறைச்சி",
    emoji: "🦃",
    imageUrl: "/images/cat-turkey.webp",
    accentColor: "#B45309",
    headline: "Fresh Turkey Breast & Meat Cuts in Coimbatore",
    description:
      "Order lean whole turkey, boneless breast, and drumsticks from specialty poultry shops in Coimbatore.",
    keywords: ["turkey meat Coimbatore", "vaankozhi kari Coimbatore"],
  },
  {
    slug: "eggs",
    itemCategory: "eggs_marinades",
    nameEn: "Eggs & Marinades",
    nameTa: "முட்டை & மசாலா",
    emoji: "🥚",
    imageUrl: "/images/cat-eggs.webp",
    accentColor: "#15803D",
    headline: "Country Eggs, White Eggs, Duck Eggs & Quail Eggs in Coimbatore",
    description:
      "Buy fresh farm white eggs, country eggs (Naatu Kozhi Muttai), duck eggs, quail eggs, and ready-to-fry marinated packs across Coimbatore.",
    keywords: [
      "egg shop near me Coimbatore",
      "country eggs Coimbatore",
      "naatu kozhi muttai Coimbatore",
      "fish fry masala pack Coimbatore",
    ],
  },
];

export interface SeoLocalityDef {
  slug: string;
  name: string;
  nameTa: string;
  summary: string;
}

export const COIMBATORE_LOCALITIES: SeoLocalityDef[] = [
  { slug: "gandhipuram", name: "Gandhipuram", nameTa: "காந்திபுரம்", summary: "Central Coimbatore hub for fresh sea fish, dam catch, chicken, and mutton delivery or self-pickup." },
  { slug: "ganapathy", name: "Ganapathy", nameTa: "கணபதி", summary: "Trusted neighborhood fish stalls, poultry shops, and mutton counters serving Ganapathy families." },
  { slug: "peelamedu", name: "Peelamedu", nameTa: "பீளமேடு", summary: "Compare morning fresh seafood, country chicken, and goat mutton rates in Peelamedu." },
  { slug: "rs-puram", name: "RS Puram", nameTa: "ஆர்.எஸ்.புரம்", summary: "Browse hygienic local fish, seafood, chicken, and egg shops delivering around RS Puram." },
  { slug: "saravanampatti", name: "Saravanampatti", nameTa: "சரவணம்பட்டி", summary: "Fresh cleaned fish, boneless chicken, and Sunday mutton pre-orders for Saravanampatti homes." },
  { slug: "saibaba-colony", name: "Saibaba Colony", nameTa: "சாய்பாபா காலனி", summary: "Local fish, crab, prawns, and meat partners offering custom cuts near Saibaba Colony." },
  { slug: "singanallur", name: "Singanallur", nameTa: "சிங்காநல்லூர்", summary: "Morning dam & sea fish rates and pickup slots across Singanallur, Coimbatore." },
  { slug: "vadavalli", name: "Vadavalli", nameTa: "வடவள்ளி", summary: "Verified fresh meat and seafood shops with transparent weights around Vadavalli." },
  { slug: "ukkadam", name: "Ukkadam", nameTa: "உக்கடம்", summary: "Well-known Coimbatore market hub for fresh fish, prawns, crab, chicken, and mutton." },
  { slug: "ramanathapuram", name: "Ramanathapuram", nameTa: "ராமநாதபுரம்", summary: "Order cleaned curry cuts, fry slices, and fresh eggs from local Ramanathapuram shops." },
  { slug: "thudiyalur", name: "Thudiyalur", nameTa: "துடியலூர்", summary: "Fresh seafood, country chicken, and goat meat delivery and pickup near Thudiyalur." },
  { slug: "kovaipudur", name: "Kovaipudur", nameTa: "கோவைப்புதூர்", summary: "Weekend fish, chicken, and mutton pre-orders for families across Kovaipudur." },
];

export function slugifyText(input: string): string {
  return String(input || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function isShopPubliclyIndexable(shop: MarketplaceShop): boolean {
  return shop.status === "active" && !shop.isDemo;
}

export function buildCanonicalShopUrl(shop: Pick<MarketplaceShop, "slug">): string {
  return `${LIVE_SITE_URL}/shop/${encodeURIComponent(shop.slug)}`;
}

export function buildCanonicalProductUrl(product: Pick<MarketplaceProduct, "id">): string {
  return `${LIVE_SITE_URL}/product/${encodeURIComponent(product.id)}`;
}

/**
 * Builds honest LocalBusiness JSON-LD strictly from REAL shop data.
 * Never fabricates addresses, ratings, or reviews.
 */
export function buildShopJsonLd(
  shop: MarketplaceShop,
  realReviews: MarketplaceReview[]
): Record<string, unknown> {
  const canonicalUrl = buildCanonicalShopUrl(shop);
  const categories = getShopCategoriesList(shop);
  const hasRealRatings = realReviews.length > 0;
  const avgRating = hasRealRatings
    ? Math.round(
        (realReviews.reduce((s, r) => s + Number(r.rating || 0), 0) / realReviews.length) * 10
      ) / 10
    : undefined;

  return {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: shop.name,
    url: canonicalUrl,
    image: shop.coverImage?.startsWith("http")
      ? shop.coverImage
      : `${LIVE_SITE_URL}${shop.coverImage || "/icons/customer-logo.png"}`,
    description:
      shop.tagline ||
      `${shop.name} — fresh ${categories.join(", ")} shop on FissoFish in ${shop.area || "Coimbatore"}.`,
    ...(shop.customerCarePhone || shop.phone
      ? { telephone: `+91${(shop.customerCarePhone || shop.phone).replace(/\D/g, "").slice(-10)}` }
      : {}),
    address: {
      "@type": "PostalAddress",
      streetAddress: shop.address || undefined,
      addressLocality: shop.area || shop.city || "Coimbatore",
      addressRegion: "Tamil Nadu",
      postalCode: shop.pincode || undefined,
      addressCountry: "IN",
    },
    ...(hasValidCoords(shop.lat, shop.lng)
      ? {
          geo: {
            "@type": "GeoCoordinates",
            latitude: Number(shop.lat),
            longitude: Number(shop.lng),
          },
        }
      : {}),
    ...(shop.hours ? { openingHours: shop.hours } : {}),
    ...(hasRealRatings && avgRating
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: avgRating,
            reviewCount: realReviews.length,
          },
        }
      : {}),
  };
}

export function buildProductJsonLd(
  product: MarketplaceProduct,
  shop: MarketplaceShop
): Record<string, unknown> {
  const canonicalUrl = buildCanonicalProductUrl(product);
  const display = getProductDisplayPrice(product);
  const numericPrice = Number(display.price || 0);
  const deliveryEnabled = shop.deliveryEnabled !== false;
  const baseFee = deliveryEnabled ? Math.max(0, Number(shop.deliveryBaseFee || 0)) : 0;
  const priceValidUntil = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);

  return {
    "@context": "https://schema.org",
    "@type": "Product",
    sku: product.id,
    name: `${product.name}${product.tamilName ? ` (${product.tamilName})` : ""}`,
    url: canonicalUrl,
    image: product.imageUrl?.startsWith("http")
      ? product.imageUrl
      : `${LIVE_SITE_URL}${product.imageUrl || "/icons/customer-logo.png"}`,
    description:
      product.description ||
      `${product.name} sold fresh by ${shop.name} in ${shop.area || "Coimbatore"}.`,
    category: product.itemCategory || "fish",
    brand: {
      "@type": "Brand",
      name: shop.name,
    },
    offers: {
      "@type": "Offer",
      url: canonicalUrl,
      itemCondition: "https://schema.org/NewCondition",
      priceCurrency: "INR",
      price: Number(numericPrice.toFixed(2)),
      priceValidUntil,
      priceSpecification: {
        "@type": "UnitPriceSpecification",
        price: Number(numericPrice.toFixed(2)),
        priceCurrency: "INR",
        referenceQuantity: {
          "@type": "QuantitativeValue",
          value: display.grams,
          unitCode: "GRM",
          unitText: display.unitEn,
        },
      },
      availability: product.inStock
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
      seller: {
        "@type": "LocalBusiness",
        name: shop.name,
        url: buildCanonicalShopUrl(shop),
      },
      shippingDetails: {
        "@type": "OfferShippingDetails",
        shippingRate: {
          "@type": "MonetaryAmount",
          value: Number(baseFee.toFixed(2)),
          currency: "INR",
        },
        shippingDestination: {
          "@type": "DefinedRegion",
          addressCountry: "IN",
          addressRegion: "TN",
        },
        deliveryTime: {
          "@type": "ShippingDeliveryTime",
          handlingTime: {
            "@type": "QuantitativeValue",
            minValue: 0,
            maxValue: 1,
            unitCode: "DAY",
          },
          transitTime: {
            "@type": "QuantitativeValue",
            minValue: 0,
            maxValue: 1,
            unitCode: "DAY",
          },
        },
      },
      hasMerchantReturnPolicy: {
        "@type": "MerchantReturnPolicy",
        applicableCountry: "IN",
        returnPolicyCategory: "https://schema.org/MerchantReturnNotPermitted",
        merchantReturnLink: `${LIVE_SITE_URL}/refund-policy`,
      },
    },
  };
}

export function buildBreadcrumbJsonLd(
  crumbs: Array<{ name: string; url: string }>
): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((c, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: c.name,
      item: c.url,
    })),
  };
}

export interface ShopSeoAuditResult {
  shopId: string;
  shopName: string;
  slug: string;
  canonicalUrl: string;
  status: string;
  isIndexable: boolean;
  scorePct: number;
  productCount: number;
  missingFields: string[];
}

export function computeShopSeoAudit(
  shop: MarketplaceShop,
  shopProducts: MarketplaceProduct[]
): ShopSeoAuditResult {
  const missing: string[] = [];
  let checksPassed = 0;
  const totalChecks = 8;

  if (shop.name?.trim().length >= 2) checksPassed += 1;
  else missing.push("Shop name");

  if (shop.tagline?.trim().length >= 10) checksPassed += 1;
  else missing.push("Shop description / tagline");

  if (shop.coverImage?.trim()) checksPassed += 1;
  else missing.push("Cover image");

  if (shop.address?.trim() && shop.area?.trim()) checksPassed += 1;
  else missing.push("Real address & locality");

  if (hasValidCoords(shop.lat, shop.lng)) checksPassed += 1;
  else missing.push("Verified GPS coordinates");

  if (shop.phone?.trim() || shop.customerCarePhone?.trim()) checksPassed += 1;
  else missing.push("Contact phone / WhatsApp");

  if (shop.hours?.trim()) checksPassed += 1;
  else missing.push("Opening hours");

  if (shopProducts.length > 0 && shopProducts.every((p) => Boolean(p.imageUrl))) {
    checksPassed += 1;
  } else {
    missing.push(shopProducts.length === 0 ? "No published products" : "Missing product image(s)");
  }

  return {
    shopId: shop.id,
    shopName: shop.name,
    slug: shop.slug,
    canonicalUrl: buildCanonicalShopUrl(shop),
    status: shop.status || "pending",
    isIndexable: isShopPubliclyIndexable(shop),
    scorePct: Math.round((checksPassed / totalChecks) * 100),
    productCount: shopProducts.length,
    missingFields: missing,
  };
}
