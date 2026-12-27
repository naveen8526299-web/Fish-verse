import { getProductDisplayPrice } from "./cart-utils";
import { LIVE_SITE_URL, type MarketplaceProduct, type MarketplaceShop } from "./marketplace-types";
import {
  buildCanonicalProductUrl,
  buildCanonicalShopUrl,
  isShopPubliclyIndexable,
} from "./seo-config";

export interface MerchantFeedItem {
  id: string;
  title: string;
  description: string;
  link: string;
  imageLink: string;
  availability: "in_stock" | "out_of_stock";
  priceFormatted: string;
  numericPrice: number;
  unitLabel: string;
  brand: string;
  googleProductCategory: string;
  productType: string;
  shippingPriceFormatted: string;
  shippingService: string;
  locality: string;
  shopName: string;
  shopUrl: string;
}

export interface MerchantFeedSummary {
  feedUrl: string;
  jsonCheckUrl: string;
  generatedAt: string;
  eligibleCount: number;
  excludedCount: number;
  exclusionReasons: Record<string, number>;
  eligible: MerchantFeedItem[];
  xml: string;
}

function escapeXml(value: string): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function toAbsoluteHttpsImageUrl(raw?: string): string | null {
  const s = String(raw || "").trim();
  if (!s || s.startsWith("data:") || /\.svg(\?|$)/i.test(s)) return null;
  if (s.startsWith("https://")) return s;
  if (s.startsWith("/")) return `${LIVE_SITE_URL}${s}`;
  return null;
}

function mapGoogleProductCategory(product: MarketplaceProduct): {
  googleCategory: string;
  productType: string;
} {
  const cat = product.itemCategory || "fish";
  if (cat === "chicken" || cat === "duck" || cat === "quail" || cat === "turkey" || cat === "pigeon") {
    const label =
      cat === "duck"
        ? "Duck"
        : cat === "quail"
        ? "Quail (Kaadai)"
        : cat === "turkey"
        ? "Turkey"
        : cat === "pigeon"
        ? "Pigeon"
        : "Chicken & Poultry";
    return {
      googleCategory: "Food, Beverages & Tobacco > Food Items > Meat, Seafood & Eggs > Meat",
      productType: `Fresh Meat > ${label}`,
    };
  }
  if (cat === "mutton") {
    return {
      googleCategory: "Food, Beverages & Tobacco > Food Items > Meat, Seafood & Eggs > Meat",
      productType: "Fresh Meat > Goat Mutton",
    };
  }
  if (cat === "pork") {
    return {
      googleCategory: "Food, Beverages & Tobacco > Food Items > Meat, Seafood & Eggs > Meat",
      productType: "Fresh Meat > Pork",
    };
  }
  if (cat === "eggs_marinades") {
    const isEgg = /egg|muttai/i.test(`${product.name} ${product.tamilName}`);
    return {
      googleCategory: isEgg
        ? "Food, Beverages & Tobacco > Food Items > Meat, Seafood & Eggs > Eggs"
        : "Food, Beverages & Tobacco > Food Items > Cooking & Baking Ingredients",
      productType: isEgg ? "Farm Eggs" : "Ready-to-Cook Marinades",
    };
  }
  return {
    googleCategory: "Food, Beverages & Tobacco > Food Items > Meat, Seafood & Eggs > Seafood",
    productType:
      product.waterType === "DAM FISH" ? "Fresh Fish > Dam Fish" : "Fresh Fish > Sea Fish & Seafood",
  };
}

/**
 * Generates an honest, policy-checked Google Merchant Center RSS 2.0 XML feed
 * strictly from live active non-demo shops and in-stock products with valid HTTPS images & prices.
 */
export function buildMerchantFeedData(
  shops: MarketplaceShop[],
  products: MarketplaceProduct[]
): MerchantFeedSummary {
  const shopMap = new Map(shops.map((s) => [s.id, s]));
  const exclusionReasons: Record<string, number> = {};
  const bump = (reason: string) => {
    exclusionReasons[reason] = (exclusionReasons[reason] || 0) + 1;
  };

  const eligible: MerchantFeedItem[] = [];
  let excludedCount = 0;

  for (const product of products) {
    const shop = shopMap.get(product.shopId);
    if (!shop || !isShopPubliclyIndexable(shop)) {
      excludedCount += 1;
      bump("Unpublished / non-active / demo shop");
      continue;
    }
    if (shop.subscriptionExpired) {
      excludedCount += 1;
      bump("Shop subscription paused");
      continue;
    }
    if (!product.inStock) {
      excludedCount += 1;
      bump("Out of stock");
      continue;
    }
    const name = String(product.name || "").trim();
    if (name.length < 2) {
      excludedCount += 1;
      bump("Missing product title");
      continue;
    }
    const display = getProductDisplayPrice(product);
    const numericPrice = Number(display.price || 0);
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      excludedCount += 1;
      bump("Missing or zero price");
      continue;
    }
    const imageLink = toAbsoluteHttpsImageUrl(product.imageUrl);
    if (!imageLink) {
      excludedCount += 1;
      bump("Missing valid HTTPS raster image");
      continue;
    }

    const { googleCategory, productType } = mapGoogleProductCategory(product);
    const locality = shop.area?.trim() || shop.city?.trim() || "Coimbatore";
    const title = `${name}${product.tamilName ? ` (${product.tamilName})` : ""} - ${display.unitEn} | ${shop.name}`.slice(
      0,
      150
    );
    const description = (
      product.description?.trim() ||
      `Fresh ${name}${product.tamilName ? ` (${product.tamilName})` : ""} sold by ${shop.name} in ${locality}, Coimbatore. Custom cleaned & cut to order with transparent pack pricing.`
    ).slice(0, 5000);
    const deliveryEnabled = shop.deliveryEnabled !== false;
    const baseFee = deliveryEnabled ? Math.max(0, Number(shop.deliveryBaseFee || 0)) : 0;

    eligible.push({
      id: product.id,
      title,
      description,
      link: buildCanonicalProductUrl(product),
      imageLink,
      availability: "in_stock",
      priceFormatted: `${numericPrice.toFixed(2)} INR`,
      numericPrice,
      unitLabel: display.unitEn,
      brand: shop.name,
      googleProductCategory: googleCategory,
      productType,
      shippingPriceFormatted: `${baseFee.toFixed(2)} INR`,
      shippingService: deliveryEnabled
        ? "Local Same-Day / Slot Delivery (Coimbatore)"
        : "Shop Self-Pickup Only",
      locality,
      shopName: shop.name,
      shopUrl: buildCanonicalShopUrl(shop),
    });
  }

  const itemsXml = eligible
    .map(
      (item) => `    <item>
      <g:id>${escapeXml(item.id)}</g:id>
      <g:title>${escapeXml(item.title)}</g:title>
      <g:description>${escapeXml(item.description)}</g:description>
      <g:link>${escapeXml(item.link)}</g:link>
      <g:image_link>${escapeXml(item.imageLink)}</g:image_link>
      <g:condition>new</g:condition>
      <g:availability>${item.availability}</g:availability>
      <g:price>${escapeXml(item.priceFormatted)}</g:price>
      <g:brand>${escapeXml(item.brand)}</g:brand>
      <g:google_product_category>${escapeXml(item.googleProductCategory)}</g:google_product_category>
      <g:product_type>${escapeXml(item.productType)}</g:product_type>
      <g:identifier_exists>no</g:identifier_exists>
      <g:shipping>
        <g:country>IN</g:country>
        <g:service>${escapeXml(item.shippingService)}</g:service>
        <g:price>${escapeXml(item.shippingPriceFormatted)}</g:price>
      </g:shipping>
      <g:custom_label_0>${escapeXml(item.locality)}</g:custom_label_0>
      <g:custom_label_1>${escapeXml(item.shopName)}</g:custom_label_1>
      <g:custom_label_2>${escapeXml(item.unitLabel)}</g:custom_label_2>
    </item>`
    )
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>FissoFish — Fresh Fish, Seafood, Chicken, Mutton &amp; Eggs (Coimbatore)</title>
    <link>${escapeXml(LIVE_SITE_URL)}</link>
    <description>Eligible in-stock products from approved local FissoFish partner shops in Coimbatore, Tamil Nadu.</description>
${itemsXml}
  </channel>
</rss>`;

  return {
    feedUrl: `${LIVE_SITE_URL}/merchant-feed.xml`,
    jsonCheckUrl: `${LIVE_SITE_URL}/merchant-feed.xml?format=json`,
    generatedAt: new Date().toISOString(),
    eligibleCount: eligible.length,
    excludedCount,
    exclusionReasons,
    eligible,
    xml,
  };
}
