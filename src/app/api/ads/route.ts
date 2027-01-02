import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  ensureCategoriesAndAdsSchema,
  listShopAds,
  listShopAdsWithMetrics,
  type AdFundingSource,
} from "@/lib/categories-db";
import { getAdminSql } from "@/lib/admin-db";
import { getAdminSession, requireAdmin, writeAuditLog } from "@/lib/admin-auth";
import { readMarketplace } from "@/lib/marketplace";
import { getAuthenticatedOwner } from "@/lib/owner-auth";
import { sanitizeHttpsUrl } from "@/lib/sanitize";
import { checkSharedRateLimit } from "@/lib/rate-limit";
import { rateLimitExceededResponse } from "@/lib/security";

const ALLOWED_PLACEMENTS = new Set([
  "homepage_banner",
  "featured_shop",
  "sponsored_product",
  "category_banner",
  "shop_banner",
  "offer_strip",
]);

function sanitizeImage(raw?: string | null): string | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed.slice(0, 400);
  return sanitizeHttpsUrl(trimmed) || null;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const scope = url.searchParams.get("scope") || "public";
  const placement = url.searchParams.get("placement") || undefined;
  const category = url.searchParams.get("category") || undefined;
  const area = url.searchParams.get("area") || undefined;
  const shopIdFilter = url.searchParams.get("shopId") || undefined;
  const campaignType = url.searchParams.get("campaignType") || undefined;
  const rawFunding = url.searchParams.get("fundingSource");
  const fundingSource: AdFundingSource | undefined =
    rawFunding === "platform_funded" || rawFunding === "partner_funded"
      ? rawFunding
      : undefined;

  if (scope === "admin") {
    const auth = await requireAdmin(request, "offers", "view");
    if (!auth.ok) return auth.response;
    const ads = await listShopAdsWithMetrics({ fundingSource });
    return NextResponse.json({ ads });
  }

  if (scope === "owner") {
    const state = await readMarketplace();
    const owner = await getAuthenticatedOwner(state);
    if (!owner) {
      return NextResponse.json({ error: "Owner authentication required." }, { status: 401 });
    }
    const ads = await listShopAdsWithMetrics({ shopId: owner.shopId });
    return NextResponse.json({ ads });
  }

  try {
    const ads = await listShopAds({
      activeOnly: true,
      placement,
      category,
      area,
      shopId: shopIdFilter,
      campaignType,
      fundingSource,
    });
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
  const body = (await request.json().catch(() => ({}))) as {
    shopId?: string;
    title?: string;
    subtitle?: string;
    bannerImage?: string;
    placement?: string;
    targetCategory?: string;
    targetProductId?: string;
    targetArea?: string;
    ctaLabel?: string;
    couponCode?: string;
    templateKey?: string;
    campaignType?: string;
    discountText?: string;
    startsAt?: string;
    endsAt?: string;
    durationDays?: number;
    priceInr?: number;
    budgetInr?: number;
    priority?: number;
    fundingSource?: string;
  };

  // Strict funding-source enforcement: Partners can ONLY create partner_funded ads!
  const fundingSource: AdFundingSource =
    isAdmin && body.fundingSource === "platform_funded"
      ? "platform_funded"
      : "partner_funded";

  const isPlatformCampaign = isAdmin && fundingSource === "platform_funded" && (!body.shopId || body.shopId === "platform");
  const shopId = isPlatformCampaign
    ? "platform"
    : isAdmin && body.shopId
    ? String(body.shopId)
    : owner?.shopId || "";

  if (!isPlatformCampaign) {
    const shopCheck = state.shops.find((s) => s.id === shopId);
    if (!shopCheck) {
      return NextResponse.json({ error: "Shop not found." }, { status: 404 });
    }
    // Verify partner cannot advertise another shop's product
    if (body.targetProductId) {
      const prod = state.products.find((p) => p.id === body.targetProductId);
      if (!prod || prod.shopId !== shopId) {
        return NextResponse.json(
          { error: "Selected product does not belong to this shop." },
          { status: 403 }
        );
      }
    }
  }

  if (!isAdmin) {
    const rlAds = await checkSharedRateLimit({
      scope: "ads_create",
      identifier: shopId,
      maxHits: 12,
      windowSeconds: 3600,
    });
    if (!rlAds.allowed) return rateLimitExceededResponse(rlAds.retryAfterSec);
  }

  const shop = isPlatformCampaign ? null : state.shops.find((s) => s.id === shopId) || null;
  const shopName = isPlatformCampaign ? "FissoFish Marketplace" : shop?.name || "";

  const title = String(body.title || "").trim().slice(0, 100);
  if (title.length < 3) {
    return NextResponse.json({ error: "Ad headline must be at least 3 characters." }, { status: 400 });
  }

  const placement = ALLOWED_PLACEMENTS.has(String(body.placement))
    ? String(body.placement)
    : "featured_shop";

  // Strict campaign date validation
  const nowMs = Date.now();
  const startsDate = body.startsAt ? new Date(body.startsAt) : new Date(nowMs);
  if (!Number.isFinite(startsDate.getTime())) {
    return NextResponse.json({ error: "Invalid start date." }, { status: 400 });
  }
  const days = Math.max(1, Math.min(180, Math.round(Number(body.durationDays || 7))));
  const endsDate = body.endsAt
    ? new Date(body.endsAt)
    : new Date(startsDate.getTime() + days * 86_400_000);
  if (!Number.isFinite(endsDate.getTime()) || endsDate.getTime() <= startsDate.getTime()) {
    return NextResponse.json({ error: "End date must be after start date." }, { status: 400 });
  }
  const maxWindowMs = 185 * 86_400_000;
  if (endsDate.getTime() - startsDate.getTime() > maxWindowMs) {
    return NextResponse.json({ error: "Campaign duration cannot exceed 180 days." }, { status: 400 });
  }

  const safeImg = sanitizeImage(body.bannerImage) || shop?.coverImage || null;
  const initialStatus = isAdmin ? "active" : "pending";
  const priceInr = isAdmin ? Math.max(0, Number(body.priceInr || 0)) : 0;
  const budgetInr = isAdmin ? Math.max(0, Number(body.budgetInr || 0)) : 0;
  const priority = isAdmin ? Math.max(1, Math.min(100, Math.round(Number(body.priority || 20)))) : 10;
  const id = `ad_${crypto.randomUUID()}`;

  await sql`
    INSERT INTO shop_advertisements (
      id, shop_id, shop_name, title, subtitle, banner_image, placement,
      target_category, target_product_id, target_area, cta_label, coupon_code,
      price_inr, budget_inr, priority, funding_source, template_key, campaign_type,
      discount_text, is_active, status, starts_at, ends_at, approved_by, approved_at
    ) VALUES (
      ${id}, ${shopId}, ${shopName}, ${title},
      ${String(body.subtitle || "").trim().slice(0, 200)},
      ${safeImg}, ${placement},
      ${body.targetCategory && body.targetCategory !== "all" ? String(body.targetCategory).slice(0, 40) : null},
      ${body.targetProductId ? String(body.targetProductId).slice(0, 80) : null},
      ${body.targetArea ? String(body.targetArea).trim().slice(0, 120) : null},
      ${String(body.ctaLabel || "Shop Now").trim().slice(0, 28)},
      ${body.couponCode ? String(body.couponCode).trim().toUpperCase().slice(0, 24) : null},
      ${priceInr}, ${budgetInr}, ${priority}, ${fundingSource},
      ${body.templateKey ? String(body.templateKey).slice(0, 60) : null},
      ${body.campaignType ? String(body.campaignType).slice(0, 40) : null},
      ${body.discountText ? String(body.discountText).trim().slice(0, 40) : null},
      TRUE, ${initialStatus}, ${startsDate.toISOString()}, ${endsDate.toISOString()},
      ${isAdmin ? adminSess!.user.email : null},
      ${isAdmin ? new Date().toISOString() : null}
    )
  `;

  if (isAdmin && adminSess) {
    await writeAuditLog({
      actorUserId: adminSess.user.id,
      actorEmail: adminSess.user.email,
      actorRole: adminSess.user.role,
      action: "ad_create_platform",
      resource: "offers",
      entityId: id,
      newValue: { fundingSource, placement, title, shopId, budgetInr, priority },
      ipAddress: "",
      userAgent: "",
    });
  }

  return NextResponse.json({ ok: true, id, status: initialStatus, fundingSource });
}

export async function PATCH(request: Request) {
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
  const body = (await request.json().catch(() => ({}))) as {
    id?: string;
    status?: "active" | "paused" | "rejected" | "expired";
    isActive?: boolean;
    priceInr?: number;
    budgetInr?: number;
    priority?: number;
    adminNote?: string;
    startsAt?: string;
    endsAt?: string;
  };
  if (!body.id) {
    return NextResponse.json({ error: "id is required." }, { status: 400 });
  }

  const existingRows = await sql`
    SELECT * FROM shop_advertisements WHERE id = ${body.id} LIMIT 1
  `;
  if (existingRows.length === 0) {
    return NextResponse.json({ error: "Advertisement not found." }, { status: 404 });
  }
  const existing = existingRows[0] as Record<string, unknown>;

  // Partner ownership check: Partners can ONLY toggle is_active / pause their own campaign — NEVER self-approve!
  if (!isAdmin) {
    if (!owner || String(existing.shop_id) !== owner.shopId) {
      return NextResponse.json({ error: "Forbidden: cannot modify another shop's ad." }, { status: 403 });
    }
    if (body.status && body.status !== "paused") {
      return NextResponse.json(
        { error: "Only administrators can approve, reject, or activate pending ads." },
        { status: 403 }
      );
    }
    const nextIsActive =
      typeof body.isActive === "boolean" ? body.isActive : body.status === "paused" ? false : Boolean(existing.is_active);
    await sql`
      UPDATE shop_advertisements
      SET is_active = ${nextIsActive}, updated_at = NOW()
      WHERE id = ${body.id} AND shop_id = ${owner.shopId}
    `;
    return NextResponse.json({ ok: true, isActive: nextIsActive });
  }

  const auth = await requireAdmin(request, "offers", "update");
  if (!auth.ok) return auth.response;

  const allowedStatuses = new Set(["active", "paused", "rejected", "expired"]);
  if (body.status && !allowedStatuses.has(body.status)) {
    return NextResponse.json({ error: "Invalid status." }, { status: 400 });
  }

  const nextStart = body.startsAt ? new Date(body.startsAt).toISOString() : null;
  const nextEnd = body.endsAt ? new Date(body.endsAt).toISOString() : null;
  if (nextStart && nextEnd && new Date(nextEnd).getTime() <= new Date(nextStart).getTime()) {
    return NextResponse.json({ error: "End date must be after start date." }, { status: 400 });
  }

  await sql`
    UPDATE shop_advertisements
    SET status = COALESCE(${body.status || null}, status),
        is_active = COALESCE(${typeof body.isActive === "boolean" ? body.isActive : null}, is_active),
        price_inr = COALESCE(${typeof body.priceInr === "number" ? Math.max(0, body.priceInr) : null}, price_inr),
        budget_inr = COALESCE(${typeof body.budgetInr === "number" ? Math.max(0, body.budgetInr) : null}, budget_inr),
        priority = COALESCE(${typeof body.priority === "number" ? Math.max(1, Math.min(100, Math.round(body.priority))) : null}, priority),
        admin_note = COALESCE(${body.adminNote !== undefined ? String(body.adminNote).slice(0, 240) : null}, admin_note),
        starts_at = COALESCE(${nextStart}, starts_at),
        ends_at = COALESCE(${nextEnd}, ends_at),
        approved_by = CASE WHEN ${body.status === "active"} THEN ${auth.user.email} ELSE approved_by END,
        approved_at = CASE WHEN ${body.status === "active"} THEN NOW() ELSE approved_at END,
        updated_at = NOW()
    WHERE id = ${body.id}
  `;

  await writeAuditLog({
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: `ad_${body.status || "update"}`,
    resource: "offers",
    entityId: body.id,
    newValue: {
      status: body.status,
      isActive: body.isActive,
      priceInr: body.priceInr,
      budgetInr: body.budgetInr,
      priority: body.priority,
    },
    ipAddress: auth.ip,
    userAgent: auth.userAgent,
  });

  return NextResponse.json({ ok: true });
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

  if (!isAdmin) {
    const rows = await sql`
      DELETE FROM shop_advertisements
      WHERE id = ${id} AND shop_id = ${owner!.shopId} AND status IN ('pending','paused','rejected')
      RETURNING id
    `;
    if (rows.length === 0) {
      return NextResponse.json({ error: "Cannot delete this advertisement." }, { status: 403 });
    }
    return NextResponse.json({ ok: true });
  }

  const auth = await requireAdmin(request, "offers", "delete");
  if (!auth.ok) return auth.response;
  await sql`DELETE FROM shop_advertisements WHERE id = ${id}`;
  await writeAuditLog({
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: "ad_delete",
    resource: "offers",
    entityId: id,
    ipAddress: auth.ip,
    userAgent: auth.userAgent,
  });
  return NextResponse.json({ ok: true });
}
