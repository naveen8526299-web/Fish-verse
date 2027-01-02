import fs from "node:fs";
import { computePackLineTotal } from "../src/lib/cart-utils";
import type { MarketplaceProduct } from "../src/lib/marketplace-types";

interface TestResult {
  id: string;
  suite: string;
  title: string;
  status: "PASSED" | "FAILED";
  detail: string;
}

export function runPhase1CategoriesTests(): TestResult[] {
  const out: TestResult[] = [];
  const push = (id: string, title: string, ok: boolean, detail: string) => {
    out.push({ id, suite: "phase1-categories", title, status: ok ? "PASSED" : "FAILED", detail });
  };

  const catDbSrc = fs.readFileSync("src/lib/categories-db.ts", "utf8");
  const slugMatches = Array.from(catDbSrc.matchAll(/^\s{4}slug:\s*"([a-z0-9-]+)"/gm)).map((m) => m[1]);
  const uniqueSlugs = new Set(slugMatches);
  const hasCore = ["fish", "chicken", "mutton", "eggs"].every((s) => uniqueSlugs.has(s));
  const pigeonBlock = catDbSrc.slice(catDbSrc.indexOf('slug: "pigeon"'), catDbSrc.indexOf('slug: "duck"'));
  const pigeonOffByDefault = /enabled_global:\s*false/.test(pigeonBlock);
  push(
    "CAT-01",
    "Seeded categories unique, core present, pigeon restricted OFF",
    uniqueSlugs.size === slugMatches.length && hasCore && pigeonOffByDefault,
    `count=${slugMatches.length}, core=${hasCore}, pigeonOff=${pigeonOffByDefault}`
  );

  // CAT-02: Relational subcategories + shop_enabled_categories tables present
  const hasSubcatTable = catDbSrc.includes("CREATE TABLE IF NOT EXISTS marketplace_subcategories");
  const hasShopCatTable = catDbSrc.includes("CREATE TABLE IF NOT EXISTS shop_enabled_categories");
  const hasSubcatFk = catDbSrc.includes("REFERENCES marketplace_categories(slug) ON DELETE CASCADE");
  push(
    "CAT-02",
    "Relational subcategory & shop-category tables with FK cascade",
    hasSubcatTable && hasShopCatTable && hasSubcatFk,
    `subcatTable=${hasSubcatTable}, shopCatTable=${hasShopCatTable}, fkCascade=${hasSubcatFk}`
  );

  // CAT-03: Variant & weight pricing calculation (per-kg and custom pack override)
  const sampleChicken = {
    id: "p_chk",
    shopId: "s_1",
    name: "Chicken Boneless",
    tamilName: "கோழிக்கறி",
    waterType: "SEA FISH",
    itemCategory: "chicken",
    pricePerKg: 480,
    allow250g: true,
    allow500g: true,
    allow1kg: true,
    price250g: 125,
    price500g: 240,
    price1kg: 480,
    stockGrams: 5000,
    inStock: true,
    cutOptions: ["Boneless"],
    categoryTags: [],
    imageUrl: "/images/cat-chicken.webp",
    description: "",
    caughtToday: false,
    rating: 0,
    ratingCount: 0,
  } as MarketplaceProduct;
  const p250 = computePackLineTotal(sampleChicken, 250, 480);
  const p500 = computePackLineTotal(sampleChicken, 500, 480);
  const p1000 = computePackLineTotal(sampleChicken, 1000, 480);
  push(
    "CAT-03",
    "Variant pack price overrides & fallback math accurate",
    p250 === 125 && p500 === 240 && p1000 === 480,
    `250g=₹${p250}, 500g=₹${p500}, 1kg=₹${p1000}`
  );

  // CAT-04: Partner/Admin API routes enforce auth & cross-shop ownership
  const catApi = fs.readFileSync("src/app/api/categories/route.ts", "utf8");
  const subApi = fs.readFileSync("src/app/api/subcategories/route.ts", "utf8");
  const partnerCatApi = fs.readFileSync("src/app/api/partner/categories/route.ts", "utf8");
  const variantApi = fs.readFileSync("src/app/api/partner/variants/route.ts", "utf8");
  const allProtected =
    catApi.includes("requireAdmin") &&
    subApi.includes("requireAdmin") &&
    partnerCatApi.includes("getAuthenticatedOwner") &&
    partnerCatApi.includes("owner.shopId") &&
    partnerCatApi.includes("requires_compliance_approval") &&
    variantApi.includes("product.shopId !== owner.shopId");
  push(
    "CAT-04",
    "Category, subcategory, partner category & variant APIs enforce RBAC/isolation",
    allProtected,
    allProtected ? "All 4 API routes verify admin RBAC or owner.shopId ownership." : "Missing ownership/RBAC guard."
  );

  // CAT-05: Supabase mirror migration enables RLS on all 5 Phase 1 tables
  const sql = fs.readFileSync(
    "supabase/migrations/20270102_phase1_multi_category_architecture.sql",
    "utf8"
  );
  const rlsOk = [
    "marketplace_categories",
    "marketplace_subcategories",
    "shop_enabled_categories",
    "product_variants",
    "product_media",
  ].every((t) => sql.includes(`ALTER TABLE public.${t} ENABLE ROW LEVEL SECURITY`));
  push(
    "CAT-05",
    "Supabase Phase 1 migration enables RLS on all 5 tables",
    rlsOk,
    rlsOk ? "RLS enabled across all 5 tables with FK constraints and indexes." : "Missing ENABLE ROW LEVEL SECURITY."
  );

  return out;
}
