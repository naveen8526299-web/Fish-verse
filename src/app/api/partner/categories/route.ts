import { NextResponse } from "next/server";
import {
  ensureCategoriesAndAdsSchema,
  listMarketplaceCategories,
  listShopEnabledCategorySlugs,
  setShopEnabledCategories,
} from "@/lib/categories-db";
import { getAdminSql } from "@/lib/admin-db";
import { mutateMarketplace, readMarketplace } from "@/lib/marketplace";
import { getAuthenticatedOwner } from "@/lib/owner-auth";
import { ITEM_CATEGORY_META, type ItemCategory } from "@/lib/marketplace-types";

export async function GET(request: Request) {
  const state = await readMarketplace();
  const owner = await getAuthenticatedOwner(state);
  if (!owner) {
    return NextResponse.json({ error: "Partner authentication required." }, { status: 401 });
  }

  const url = new URL(request.url);
  const requestedShopId = url.searchParams.get("shopId");
  if (requestedShopId && requestedShopId !== owner.shopId) {
    return NextResponse.json({ error: "Forbidden: cannot view another shop's categories." }, { status: 403 });
  }

  await ensureCategoriesAndAdsSchema();
  const sql = getAdminSql();
  const [globalCategories, enabledSlugs, approvalRows] = await Promise.all([
    listMarketplaceCategories({ includeDisabled: false, city: "coimbatore" }),
    listShopEnabledCategorySlugs(owner.shopId),
    sql`
      SELECT item_category, status, compliance_note
      FROM shop_category_approvals
      WHERE shop_id = ${owner.shopId}
    `,
  ]);

  const shop = state.shops.find((s) => s.id === owner.shopId);
  const fallbackSlugs =
    enabledSlugs.length > 0
      ? enabledSlugs
      : (shop?.shopCategories || ["fish"]).map((c) => (c === "eggs_marinades" ? "eggs" : c));

  return NextResponse.json({
    shopId: owner.shopId,
    categories: globalCategories,
    enabledSlugs: fallbackSlugs,
    approvals: approvalRows,
  });
}

export async function PUT(request: Request) {
  const state = await readMarketplace();
  const owner = await getAuthenticatedOwner(state);
  if (!owner) {
    return NextResponse.json({ error: "Partner authentication required." }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    shopId?: string;
    categorySlugs?: string[];
  };
  if (body.shopId && body.shopId !== owner.shopId) {
    return NextResponse.json({ error: "Forbidden: cannot modify another shop's categories." }, { status: 403 });
  }
  if (!Array.isArray(body.categorySlugs) || body.categorySlugs.length === 0) {
    return NextResponse.json(
      { error: "Select at least one category for your shop." },
      { status: 400 }
    );
  }

  await ensureCategoriesAndAdsSchema();
  const sql = getAdminSql();
  const [globalCats, approvalRows] = await Promise.all([
    listMarketplaceCategories({ includeDisabled: false, city: "coimbatore" }),
    sql`
      SELECT item_category, status FROM shop_category_approvals WHERE shop_id = ${owner.shopId}
    `,
  ]);

  const allowedGlobal = new Map(globalCats.map((c) => [c.slug, c]));
  const approvedSet = new Set(
    (approvalRows as Array<{ item_category: string; status: string }>)
      .filter((r) => r.status === "approved")
      .map((r) => r.item_category)
  );

  const acceptedSlugs: string[] = [];
  const blockedCompliance: string[] = [];
  for (const raw of body.categorySlugs) {
    const slug = String(raw).trim().toLowerCase();
    const cat = allowedGlobal.get(slug);
    if (!cat) continue;
    if (cat.requires_compliance_approval && !approvedSet.has(String(cat.item_category))) {
      blockedCompliance.push(cat.name_en);
      continue;
    }
    acceptedSlugs.push(cat.slug);
  }

  if (acceptedSlugs.length === 0) {
    return NextResponse.json(
      {
        error:
          blockedCompliance.length > 0
            ? `Admin compliance approval is required before enabling: ${blockedCompliance.join(", ")}.`
            : "No valid enabled categories selected.",
      },
      { status: 403 }
    );
  }

  const saved = await setShopEnabledCategories(owner.shopId, acceptedSlugs);

  // Sync legacy shop.shopCategories array atomically so existing filters & SEO stay aligned
  const mappedItemCats = Array.from(
    new Set(
      saved
        .map((s) => String(allowedGlobal.get(s)?.item_category || ""))
        .filter((k): k is ItemCategory => k in ITEM_CATEGORY_META)
    )
  );
  if (mappedItemCats.length > 0) {
    await mutateMarketplace((cur) => ({
      ...cur,
      shops: cur.shops.map((sh) =>
        sh.id === owner.shopId ? { ...sh, shopCategories: mappedItemCats } : sh
      ),
    }));
  }

  return NextResponse.json({
    ok: true,
    enabledSlugs: saved,
    blockedCompliance,
  });
}
