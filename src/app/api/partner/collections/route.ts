import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { ensureCategoriesAndAdsSchema } from "@/lib/categories-db";
import { getAdminSql } from "@/lib/admin-db";
import { getAdminSession } from "@/lib/admin-auth";
import { readMarketplace } from "@/lib/marketplace";
import { getAuthenticatedOwner } from "@/lib/owner-auth";
import { sanitizeHttpsUrl } from "@/lib/sanitize";
import { slugifyCollectionTitle } from "@/lib/partner-dashboard-utils";

export async function GET(request: Request) {
  await ensureCategoriesAndAdsSchema();
  const sql = getAdminSql();
  const url = new URL(request.url);
  const publicShopId = url.searchParams.get("shopId")?.trim();

  const [state, adminSess] = await Promise.all([
    readMarketplace(),
    getAdminSession().catch(() => null),
  ]);
  const owner = await getAuthenticatedOwner(state);
  const isAdmin = Boolean(adminSess && adminSess.user.aal === "aal2");

  // Public storefront can read enabled collections for a specific shopId
  if (!owner && !isAdmin) {
    if (!publicShopId) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    const rows = await sql`
      SELECT id, shop_id, title, slug, description, image_url, product_ids_json, featured, sort_order, enabled
      FROM shop_collections
      WHERE shop_id = ${publicShopId} AND enabled = TRUE
      ORDER BY sort_order ASC, created_at DESC
    `;
    return NextResponse.json({ collections: rows });
  }

  const effectiveShopId = isAdmin && publicShopId ? publicShopId : owner!.shopId;
  const rows = await sql`
    SELECT * FROM shop_collections
    WHERE shop_id = ${effectiveShopId}
    ORDER BY sort_order ASC, created_at DESC
  `;
  return NextResponse.json({ collections: rows });
}

export async function POST(request: Request) {
  const state = await readMarketplace();
  const [owner, adminSess] = await Promise.all([
    getAuthenticatedOwner(state),
    getAdminSession().catch(() => null),
  ]);
  const isAdmin = Boolean(adminSess && adminSess.user.aal === "aal2");
  if (!owner && !isAdmin) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    id?: string;
    shopId?: string;
    title?: string;
    description?: string;
    imageUrl?: string;
    productIds?: string[];
    featured?: boolean;
    enabled?: boolean;
    sortOrder?: number;
  };

  const shopId = isAdmin && body.shopId ? String(body.shopId) : owner!.shopId;
  const title = String(body.title || "").trim().slice(0, 60);
  if (title.length < 2) {
    return NextResponse.json({ error: "Collection title must be at least 2 characters." }, { status: 400 });
  }
  const slug = slugifyCollectionTitle(title);
  if (!slug) {
    return NextResponse.json({ error: "Invalid collection title." }, { status: 400 });
  }

  // Strictly keep only products belonging to this shop
  const validProductIds = new Set(
    state.products.filter((p) => p.shopId === shopId).map((p) => p.id)
  );
  const productIds = Array.isArray(body.productIds)
    ? Array.from(new Set(body.productIds.map(String).filter((id) => validProductIds.has(id)))).slice(0, 40)
    : [];

  const rawImg = body.imageUrl ? String(body.imageUrl).trim() : "";
  const safeImg = rawImg
    ? rawImg.startsWith("/") && !rawImg.startsWith("//")
      ? rawImg.slice(0, 400)
      : sanitizeHttpsUrl(rawImg) || null
    : null;

  await ensureCategoriesAndAdsSchema();
  const sql = getAdminSql();
  const id = body.id ? String(body.id) : `col_${crypto.randomUUID()}`;

  await sql`
    INSERT INTO shop_collections (
      id, shop_id, title, slug, description, image_url,
      product_ids_json, featured, sort_order, enabled, updated_at
    ) VALUES (
      ${id}, ${shopId}, ${title}, ${slug},
      ${String(body.description || "").trim().slice(0, 180) || null},
      ${safeImg},
      ${JSON.stringify(productIds)}::jsonb,
      ${body.featured !== false},
      ${Math.max(1, Math.min(999, Math.round(Number(body.sortOrder ?? 10))))},
      ${body.enabled !== false},
      NOW()
    )
    ON CONFLICT (shop_id, slug) DO UPDATE SET
      title = EXCLUDED.title,
      description = EXCLUDED.description,
      image_url = COALESCE(EXCLUDED.image_url, shop_collections.image_url),
      product_ids_json = EXCLUDED.product_ids_json,
      featured = EXCLUDED.featured,
      sort_order = EXCLUDED.sort_order,
      enabled = EXCLUDED.enabled,
      updated_at = NOW()
  `;

  return NextResponse.json({ ok: true, id, slug, productCount: productIds.length });
}

export async function DELETE(request: Request) {
  const url = new URL(request.url);
  const id = url.searchParams.get("id")?.trim();
  if (!id) return NextResponse.json({ error: "id is required." }, { status: 400 });

  const state = await readMarketplace();
  const [owner, adminSess] = await Promise.all([
    getAuthenticatedOwner(state),
    getAdminSession().catch(() => null),
  ]);
  const isAdmin = Boolean(adminSess && adminSess.user.aal === "aal2");
  if (!owner && !isAdmin) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  await ensureCategoriesAndAdsSchema();
  const sql = getAdminSql();
  const rows = isAdmin
    ? await sql`DELETE FROM shop_collections WHERE id = ${id} RETURNING id`
    : await sql`DELETE FROM shop_collections WHERE id = ${id} AND shop_id = ${owner!.shopId} RETURNING id`;
  if (rows.length === 0) {
    return NextResponse.json({ error: "Collection not found or forbidden." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
