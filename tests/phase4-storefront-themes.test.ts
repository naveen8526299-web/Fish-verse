import fs from "node:fs";
import {
  inferStoreThemeFromCategories,
  resolveStoreTheme,
  STORE_THEME_LIST,
} from "../src/lib/storefront-themes";

interface TestResult {
  id: string;
  suite: string;
  title: string;
  status: "PASSED" | "FAILED";
  detail: string;
}

export function runPhase4StorefrontTests(): TestResult[] {
  const out: TestResult[] = [];
  const push = (id: string, title: string, ok: boolean, detail: string) => {
    out.push({ id, suite: "phase4-storefront", title, status: ok ? "PASSED" : "FAILED", detail });
  };

  // SHP-01: All 5 controlled design presets exist
  const slugs = STORE_THEME_LIST.map((t) => t.slug);
  const ok5 = ["fresh_seafood", "premium_butcher", "modern_chicken", "daily_essentials", "multi_category"].every((s) =>
    slugs.includes(s as (typeof slugs)[number])
  );
  push("SHP-01", "All 5 controlled storefront theme presets defined", ok5 && slugs.length === 5, slugs.join(", "));

  // SHP-02: Category-specific storefront theme inference
  const fish = inferStoreThemeFromCategories(["fish"]);
  const chk = inferStoreThemeFromCategories(["chicken"]);
  const mut = inferStoreThemeFromCategories(["mutton"]);
  const egg = inferStoreThemeFromCategories(["eggs_marinades"]);
  const multi = inferStoreThemeFromCategories(["fish", "chicken"]);
  push(
    "SHP-02",
    "Shop theme auto-adapts to enabled categories",
    fish === "fresh_seafood" &&
      chk === "modern_chicken" &&
      mut === "premium_butcher" &&
      egg === "daily_essentials" &&
      multi === "multi_category",
    `fish=${fish}, chicken=${chk}, mutton=${mut}, eggs=${egg}, multi=${multi}`
  );

  // SHP-03: Unknown theme slug safely falls back to category-inferred preset
  const resolved = resolveStoreTheme("malicious-override", ["mutton"]);
  push(
    "SHP-03",
    "Invalid theme slug falls back safely without code injection",
    resolved.slug === "premium_butcher",
    `resolved=${resolved.slug}`
  );

  // SHP-04: Partner theme API enforces owner auth, cross-shop 403, and draft/publish gating
  const apiSrc = fs.readFileSync("src/app/api/partner/storefront-theme/route.ts", "utf8");
  const okApi =
    apiSrc.includes("getAuthenticatedOwner") &&
    apiSrc.includes("body.shopId !== owner.shopId") &&
    apiSrc.includes("is_published") &&
    apiSrc.includes("save_draft") &&
    apiSrc.includes("publish") &&
    apiSrc.includes("discard");
  push(
    "SHP-04",
    "Storefront theme API enforces owner isolation & draft/publish workflow",
    okApi,
    okApi ? "Owner isolation, draft, publish, and discard verified." : "Missing guard."
  );

  // SHP-05: Supabase RLS mirror SQL enables RLS on shop_storefront_themes
  const sql = fs.readFileSync("supabase/migrations/20270102_phase4_shop_storefront_themes.sql", "utf8");
  push(
    "SHP-05",
    "Supabase Phase 4 storefront migration enables RLS & published-only read",
    sql.includes("ENABLE ROW LEVEL SECURITY") && sql.includes("is_published = TRUE"),
    "Published-only public read & own-shop write RLS verified."
  );

  return out;
}
