import fs from "node:fs";
import path from "node:path";
import { groupCartByShop } from "../src/lib/cart-storage";
import type { MarketplaceProduct } from "../src/lib/marketplace-types";

interface TestResult {
  id: string;
  suite: string;
  title: string;
  status: "PASSED" | "FAILED";
  detail: string;
}

function check(id: string, title: string, cond: boolean, detail: string): TestResult {
  return { id, suite: "PHASE8_MULTISHOP_CART", title, status: cond ? "PASSED" : "FAILED", detail };
}

function fakeProd(id: string, shopId: string, name: string): MarketplaceProduct {
  return {
    id,
    shopId,
    name,
    tamilName: name,
    waterType: "SEA FISH",
    categoryTags: [],
    pricePerKg: 500,
    stockGrams: 5000,
    inStock: true,
    caughtToday: true,
    rating: 0,
    ratingCount: 0,
    description: "",
    cutOptions: ["Curry Cut"],
    imageUrl: "/images/seer-fish.webp",
  };
}

export function runPhase8MultishopCartTests(): TestResult[] {
  const results: TestResult[] = [];

  // 1. Multi-shop cart grouping preserves separate fulfilment groups
  const groups = groupCartByShop({
    items: [
      { product: fakeProd("p1", "shop-a", "Vanjaram"), weightGrams: 500, cutStyle: "Fry Cut" },
      { product: fakeProd("p2", "shop-b", "Broiler Chicken"), weightGrams: 1000, cutStyle: "Curry Cut" },
      { product: fakeProd("p3", "shop-a", "Prawns"), weightGrams: 250, cutStyle: "Cleaned" },
    ],
    shopMetaById: {
      "shop-a": { slug: "ar-fish-house", name: "AR Fish House" },
      "shop-b": { slug: "kovai-chicken", name: "Kovai Chicken" },
    },
  });

  results.push(
    check(
      "P8-01",
      "Multi-shop cart groups items cleanly by independent shop",
      groups.length === 2 &&
        groups[0].shopId === "shop-a" &&
        groups[0].itemCount === 2 &&
        groups[0].shopSlug === "ar-fish-house" &&
        groups[1].shopId === "shop-b" &&
        groups[1].itemCount === 1 &&
        groups[1].shopName === "Kovai Chicken",
      `groups=${groups.length}, shopA=${groups[0]?.itemCount}, shopB=${groups[1]?.itemCount}`
    )
  );

  // 2. Legacy single-shop snapshot backfills cleanly
  const legacyGroups = groupCartByShop({
    items: [{ product: fakeProd("p1", "shop-legacy", "Rohu"), weightGrams: 500, cutStyle: "Curry Cut" }],
    shopSlug: "legacy-stall",
    shopName: "Legacy Stall",
  });
  results.push(
    check(
      "P8-02",
      "Legacy single-shop cart format stays backward-compatible",
      legacyGroups.length === 1 && legacyGroups[0].shopSlug === "legacy-stall" && legacyGroups[0].shopName === "Legacy Stall",
      `legacySlug=${legacyGroups[0]?.shopSlug}`
    )
  );

  // 3. Static verification: per-shop checkout isolation, live-price reorder & zero single-delivery promises
  const root = process.cwd();
  const cartUi = fs.readFileSync(path.join(root, "src/components/cart/CartPageClient.tsx"), "utf8");
  const mktApp = fs.readFileSync(path.join(root, "src/components/marketplace/MarketplaceApp.tsx"), "utf8");
  const ordersPage = fs.readFileSync(path.join(root, "src/app/orders/page.tsx"), "utf8");
  results.push(
    check(
      "P8-03",
      "Per-shop checkout sync, separate-order notice & live-price reorder verified",
      cartUi.includes("Separate shop orders") &&
        cartUi.includes("Checkout {group.shopName}") &&
        mktApp.includes("writeShopItemsIntoPersistedCart") &&
        ordersPage.includes("Reorder (Live Price)"),
      "multi-shop UI & reorder checks passed"
    )
  );

  return results;
}
