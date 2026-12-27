import { NextResponse } from "next/server";
import {
  ensureCategoriesAndAdsSchema,
  listMarketplaceCategories,
} from "@/lib/categories-db";
import { getAdminSql } from "@/lib/admin-db";
import { requireAdmin, writeAuditLog } from "@/lib/admin-auth";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const wantAll = url.searchParams.get("all") === "1";
  const city = url.searchParams.get("city") || "coimbatore";

  if (wantAll) {
    const auth = await requireAdmin(request, "settings", "view");
    if (!auth.ok) return auth.response;
    const categories = await listMarketplaceCategories({ includeDisabled: true });
    const sql = getAdminSql();
    const approvals = await sql`
      SELECT * FROM shop_category_approvals ORDER BY created_at DESC LIMIT 200
    `;
    return NextResponse.json({ categories, approvals });
  }

  const categories = await listMarketplaceCategories({ includeDisabled: false, city });
  return NextResponse.json(
    { categories, city },
    { headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60" } }
  );
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin(request, "settings", "update");
  if (!auth.ok) return auth.response;

  await ensureCategoriesAndAdsSchema();
  const sql = getAdminSql();
  const body = (await request.json()) as {
    action?: "toggle_category" | "update_cities" | "review_approval";
    slug?: string;
    enabled?: boolean;
    allowedCities?: string[];
    approvalId?: string;
    status?: "approved" | "rejected";
    note?: string;
  };

  if (body.action === "toggle_category" && body.slug) {
    const enabled = Boolean(body.enabled);
    await sql`
      UPDATE marketplace_categories
      SET enabled_global = ${enabled}, updated_at = NOW(), updated_by = ${auth.user.email}
      WHERE slug = ${body.slug}
    `;
    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "category_toggle",
      resource: "settings",
      entityId: body.slug,
      newValue: { enabled_global: enabled },
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
    return NextResponse.json({ ok: true, slug: body.slug, enabled });
  }

  if (body.action === "update_cities" && body.slug && Array.isArray(body.allowedCities)) {
    const cleanCities = body.allowedCities
      .map((c) => String(c).trim().toLowerCase())
      .filter((c) => /^[a-z0-9-]{2,40}$/.test(c));
    await sql`
      UPDATE marketplace_categories
      SET allowed_cities_json = ${JSON.stringify(cleanCities)}::jsonb,
          updated_at = NOW(),
          updated_by = ${auth.user.email}
      WHERE slug = ${body.slug}
    `;
    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "category_cities_update",
      resource: "settings",
      entityId: body.slug,
      newValue: { allowed_cities: cleanCities },
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
    return NextResponse.json({ ok: true, slug: body.slug, allowedCities: cleanCities });
  }

  if (body.action === "review_approval" && body.approvalId && (body.status === "approved" || body.status === "rejected")) {
    await sql`
      UPDATE shop_category_approvals
      SET status = ${body.status},
          compliance_note = COALESCE(${body.note || null}, compliance_note),
          reviewed_by = ${auth.user.email},
          reviewed_at = NOW()
      WHERE id = ${body.approvalId}
    `;
    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: `category_approval_${body.status}`,
      resource: "settings",
      entityId: body.approvalId,
      newValue: { status: body.status, note: body.note || null },
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Invalid action." }, { status: 400 });
}
