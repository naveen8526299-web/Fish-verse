import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { ensureCategoriesAndAdsSchema, listShopAds } from "@/lib/categories-db";
import { getAdminSql } from "@/lib/admin-db";
import { getAdminSession, requireAdmin, writeAuditLog } from "@/lib/admin-auth";
import { readMarketplace } from "@/lib/marketplace";
import { getAuthenticatedOwner } from "@/lib/owner-auth";
import { sanitizeHttpsUrl } from "@/lib/sanitize";
import { checkSharedRateLimit } from "@/lib/rate-limit";
import { rateLimitExceededResponse } from "@/lib/security";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const scope = url.searchParams.get("scope") || "public";
  const placement = url.searchParams.get("placement") || undefined;
  const category = url.searchParams.get("category") || undefined;

  if (scope === "admin") {
    const auth = await requireAdmin(request, "offers", "view");
    if (!auth.ok) return auth.response;
    const ads = await listShopAds({});
    return NextResponse.json({ ads });
  }

  if (scope === "owner") {
    const state = await readMarketplace();
    const owner = await getAuthenticatedOwner(state);
    if (!owner) return NextResponse.json({ error: "Owner authentication required." }, { status: 401 });
    const ads = await listShopAds({ shopId: owner.shopId });
    return NextResponse.json({ ads });
  }

  try {
    const ads = await listShopAds({ activeOnly: true, placement, category });
    return NextResponse.json(
      { ads },
      { headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60" } }
    );
  } catch {
    return NextResponse.json({ ads: [] });
  }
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

  await ensureCategoriesAndAdsSchema();
  const sql = getAdminSql();
  const body = (await request.json()) as {
    shopId?: string;
    title?: string;
    subtitle?: string;
    bannerImage?: string;
    placement?: "homepage_banner" | "featured_shop" | "sponsored_product" | "category_banner";
    targetCategory?: string;
    targetProductId?: string;
    ctaLabel?: string;
    couponCode?: string;
    durationDays?: number;
    priceInr?: number;
  };

  const shopId = isAdmin && body.shopId ? String(body.shopId) : owner!.shopId;
  if (!isAdmin) {
    const rlAds = await checkSharedRateLimit({
      scope: "ads_create",
      identifier: shopId,
      maxHits: 10,
      windowSeconds: 3600,
    });
    if (!rlAds.allowed) return rateLimitExceededResponse(rlAds.retryAfterSec);
  }
  const shop = state.shops.find((s) => s.id === shopId);
  if (!shop) return NextResponse.json({ error: "Shop not found." }, { status: 404 });

  const title = String(body.title || "").trim().slice(0, 100);
  if (title.length < 3) {
    return NextResponse.json({ error: "Ad title must be at least 3 characters." }, { status: 400 });
  }

  const allowedPlacements = new Set([
    "homepage_banner",
    "featured_shop",
    "sponsored_product",
    "category_banner",
  ]);
  const placement = allowedPlacements.has(String(body.placement))
    ? String(body.placement)
    : "featured_shop";
  const days = Math.max(1, Math.min(90, Math.round(Number(body.durationDays || 7))));
  const safeImg = body.bannerImage
    ? body.bannerImage.startsWith("/")
      ? body.bannerImage
      : sanitizeHttpsUrl(body.bannerImage)
    : shop.coverImage || null;
  const initialStatus = isAdmin ? "active" : "pending";
  const priceInr = isAdmin ? Math.max(0, Number(body.priceInr || 0)) : 0;
  const id = `ad_${crypto.randomUUID()}`;

  await sql`
    INSERT INTO shop_advertisements (
      id, shop_id, shop_name, title, subtitle, banner_image, placement,
      target_category, target_product_id, cta_label, coupon_code,
      price_inr, status, starts_at, ends_at
    ) VALUES (
      ${id}, ${shop.id}, ${shop.name}, ${title}, ${String(body.subtitle || "").trim().slice(0, 180)},
      ${safeImg || null}, ${placement}, ${body.targetCategory || null}, ${body.targetProductId || null},
      ${String(body.ctaLabel || "Shop Now").trim().slice(0, 28)},
      ${body.couponCode ? String(body.couponCode).trim().toUpperCase().slice(0, 24) : null},
      ${priceInr}, ${initialStatus}, NOW(), NOW() + (${days} || ' days')::interval
    )
  `;

  return NextResponse.json({ ok: true, id, status: initialStatus });
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin(request, "offers", "update");
  if (!auth.ok) return auth.response;

  await ensureCategoriesAndAdsSchema();
  const sql = getAdminSql();
  const body = (await request.json()) as {
    id?: string;
    status?: "active" | "paused" | "rejected" | "expired";
    priceInr?: number;
    adminNote?: string;
  };
  if (!body.id || !body.status) {
    return NextResponse.json({ error: "id and status are required." }, { status: 400 });
  }
  const allowedStatuses = new Set(["active", "paused", "rejected", "expired"]);
  if (!allowedStatuses.has(body.status)) {
    return NextResponse.json({ error: "Invalid status." }, { status: 400 });
  }

  await sql`
    UPDATE shop_advertisements
    SET status = ${body.status},
        price_inr = COALESCE(${typeof body.priceInr === "number" ? Math.max(0, body.priceInr) : null}, price_inr),
        admin_note = COALESCE(${body.adminNote || null}, admin_note),
        updated_at = NOW()
    WHERE id = ${body.id}
  `;

  await writeAuditLog({
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: `ad_${body.status}`,
    resource: "offers",
    entityId: body.id,
    newValue: { status: body.status, priceInr: body.priceInr },
    ipAddress: auth.ip,
    userAgent: auth.userAgent,
  });

  return NextResponse.json({ ok: true });
}
