import fs from "node:fs";
import path from "node:path";
import {
  AD_TEMPLATES,
  FUNDING_SOURCE_META,
  buildAdDestinationUrl,
  computeAdEventKey,
  computeCtrPct,
  isAdLive,
  matchesAdTargeting,
  validateOfferCalculation,
} from "../src/lib/ads-templates";

interface TestResult {
  id: string;
  suite: string;
  title: string;
  status: "PASSED" | "FAILED";
  detail: string;
}

function check(id: string, title: string, cond: boolean, detail: string): TestResult {
  return { id, suite: "PHASE5_ADS_OFFERS", title, status: cond ? "PASSED" : "FAILED", detail };
}

export function runPhase5AdsOffersTests(): TestResult[] {
  const results: TestResult[] = [];
  const now = Date.parse("2027-01-02T10:00:00Z");
  const past = "2027-01-01T00:00:00Z";
  const future = "2027-01-10T00:00:00Z";
  const farFuture = "2027-01-20T00:00:00Z";

  // 1. Templates cover all core categories without fake discount promises
  const cats = new Set(AD_TEMPLATES.map((t) => t.categorySlug));
  const hasFakePct = AD_TEMPLATES.some((t) => /\d+%\s*off/i.test(t.headline));
  results.push(
    check(
      "P5-01",
      "Templates cover fish, chicken, mutton, eggs & multi-category without fake %",
      cats.has("fish") && cats.has("chicken") && cats.has("mutton") && cats.has("eggs") && cats.has("all") && !hasFakePct,
      `categories=${Array.from(cats).join(",")}, count=${AD_TEMPLATES.length}, fakePct=${hasFakePct}`
    )
  );

  // 2. Funding-source metadata separation
  results.push(
    check(
      "P5-02",
      "Funding-source metadata distinguishes partner_funded vs platform_funded",
      FUNDING_SOURCE_META.partner_funded.shortLabel !== FUNDING_SOURCE_META.platform_funded.shortLabel &&
        /shop/i.test(FUNDING_SOURCE_META.partner_funded.label) &&
        /fissofish/i.test(FUNDING_SOURCE_META.platform_funded.label),
      `${FUNDING_SOURCE_META.partner_funded.label} | ${FUNDING_SOURCE_META.platform_funded.label}`
    )
  );

  // 3. Ad lifecycle gating
  const liveAd = { status: "active", is_active: true, starts_at: past, ends_at: future };
  const expiredAd = { status: "active", is_active: true, starts_at: past, ends_at: "2027-01-01T12:00:00Z" };
  const scheduledAd = { status: "active", is_active: true, starts_at: future, ends_at: farFuture };
  const pendingAd = { status: "pending", is_active: true, starts_at: past, ends_at: future };
  const pausedAd = { status: "active", is_active: false, starts_at: past, ends_at: future };
  results.push(
    check(
      "P5-03",
      "isAdLive accepts active live ads and rejects expired/scheduled/pending/paused",
      isAdLive(liveAd, now) &&
        !isAdLive(expiredAd, now) &&
        !isAdLive(scheduledAd, now) &&
        !isAdLive(pendingAd, now) &&
        !isAdLive(pausedAd, now),
      "all 5 lifecycle states verified"
    )
  );

  // 4. Targeting logic (non-sensitive location, category, active shop)
  const targetAd = {
    ...liveAd,
    shop_id: "shop-a",
    target_category: "mutton",
    target_area: "Podanur, Peelamedu",
  };
  results.push(
    check(
      "P5-04",
      "matchesAdTargeting respects category, area & active shops",
      matchesAdTargeting(targetAd, { nowMs: now, category: "mutton", area: "podanur", activeShopIds: new Set(["shop-a"]) }) &&
        !matchesAdTargeting(targetAd, { nowMs: now, category: "fish", area: "podanur" }) &&
        !matchesAdTargeting(targetAd, { nowMs: now, category: "mutton", area: "rs puram" }) &&
        !matchesAdTargeting(targetAd, { nowMs: now, activeShopIds: new Set(["shop-b"]) }),
      "category/area/shop filters verified"
    )
  );

  // 5. Destination URLs & metric helpers
  const prodUrl = buildAdDestinationUrl({ id: "ad_1", shop_id: "s1", target_product_id: "p9" });
  const catUrl = buildAdDestinationUrl({ id: "ad_2", shop_id: "platform", target_category: "chicken" });
  const k1 = computeAdEventKey({ adId: "ad_1", metric: "click", actorId: "u1", bucketKey: "2027-01-02T10" });
  const k2 = computeAdEventKey({ adId: "ad_1", metric: "click", actorId: "u1", bucketKey: "2027-01-02T10" });
  const k3 = computeAdEventKey({ adId: "ad_1", metric: "impression", actorId: "u1", bucketKey: "2027-01-02T10" });
  results.push(
    check(
      "P5-05",
      "Destination URLs, CTR math & dedup event keys",
      prodUrl === "/product/p9?ad=ad_1" &&
        catUrl === "/category/chicken?ad=ad_2" &&
        computeCtrPct(0, 5) === 0 &&
        computeCtrPct(200, 15) === 7.5 &&
        k1 === k2 &&
        k1 !== k3,
      `prod=${prodUrl}, ctr=${computeCtrPct(200, 15)}%`
    )
  );

  // 6. Coupon validator: percent cap, non-negative flat, funding attribution
  const pctRes = validateOfferCalculation(
    {
      code: "FISH10",
      funding_source: "partner_funded",
      discount_type: "percent",
      discount_value: 10,
      max_discount: 75,
      min_order_value: 400,
      valid_from: past,
      valid_until: future,
      is_active: true,
    },
    { code: "FISH10", subtotal: 1000, nowMs: now }
  );
  const flatCapRes = validateOfferCalculation(
    {
      code: "FLAT500",
      funding_source: "platform_funded",
      discount_type: "flat",
      discount_value: 500,
      min_order_value: 0,
      valid_from: past,
      valid_until: future,
      is_active: true,
    },
    { code: "FLAT500", subtotal: 220, nowMs: now }
  );
  results.push(
    check(
      "P5-06",
      "Offer math caps percent discounts, prevents negative totals & tracks funding",
      pctRes.valid &&
        pctRes.discountAmount === 75 &&
        pctRes.finalSubtotal === 925 &&
        pctRes.fundingSource === "partner_funded" &&
        flatCapRes.valid &&
        flatCapRes.discountAmount === 220 &&
        flatCapRes.finalSubtotal === 0 &&
        flatCapRes.fundingSource === "platform_funded",
      `pct=${pctRes.discountAmount}, flatCapFinal=${flatCapRes.finalSubtotal}`
    )
  );

  // 7. Coupon validator rejects expired, wrong shop, wrong category, duplicate & stacking
  const expiredCpn = validateOfferCalculation(
    { code: "OLD", discount_type: "flat", discount_value: 50, valid_until: past, is_active: true },
    { code: "OLD", subtotal: 500, nowMs: now }
  );
  const wrongShopCpn = validateOfferCalculation(
    { code: "SHOPA", shop_id: "shop-a", discount_type: "flat", discount_value: 50, is_active: true },
    { code: "SHOPA", shopId: "shop-b", subtotal: 500, nowMs: now }
  );
  const stackBlocked = validateOfferCalculation(
    { code: "NOSTACK", discount_type: "flat", discount_value: 50, stackable: false, is_active: true },
    { code: "NOSTACK", subtotal: 500, hasExistingDiscount: true, nowMs: now }
  );
  const dupBlocked = validateOfferCalculation(
    { code: "ONCE", discount_type: "flat", discount_value: 50, per_customer_limit: 1, is_active: true },
    { code: "ONCE", subtotal: 500, customerRedemptionCount: 1, nowMs: now }
  );
  const firstOnlyBlocked = validateOfferCalculation(
    { code: "FIRST", discount_type: "flat", discount_value: 50, first_order_only: true, is_active: true },
    { code: "FIRST", subtotal: 500, isFirstOrder: false, nowMs: now }
  );
  results.push(
    check(
      "P5-07",
      "Coupon validator blocks expired, wrong-shop, stacking, duplicate & repeat-first-order",
      !expiredCpn.valid && !wrongShopCpn.valid && !stackBlocked.valid && !dupBlocked.valid && !firstOnlyBlocked.valid,
      "all 5 negative rules rejected"
    )
  );

  // 8. Static security checks across APIs & RLS mirror SQL
  const root = process.cwd();
  const adsApi = fs.readFileSync(path.join(root, "src/app/api/ads/route.ts"), "utf8");
  const trackApi = fs.readFileSync(path.join(root, "src/app/api/ads/track/route.ts"), "utf8");
  const analyticsApi = fs.readFileSync(path.join(root, "src/app/api/ads/analytics/route.ts"), "utf8");
  const sqlFile = fs.readFileSync(path.join(root, "supabase/migrations/20270102_phase5_ads_offers_analytics.sql"), "utf8");
  results.push(
    check(
      "P5-08",
      "API ownership, funding separation, server-only order attribution & RLS mirror SQL",
      adsApi.includes('body.fundingSource === "platform_funded"') &&
        adsApi.includes("Only administrators can approve") &&
        !trackApi.includes('"order_attributed"') &&
        analyticsApi.includes("owner?.shopId") &&
        sqlFile.includes("ENABLE ROW LEVEL SECURITY") &&
        sqlFile.includes("funding_source"),
      "security guards and RLS migration verified"
    )
  );

  return results;
}
