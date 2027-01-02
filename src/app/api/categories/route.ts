import { NextResponse } from "next/server";
import {
  createMarketplaceCategory,
  ensureCategoriesAndAdsSchema,
  listMarketplaceCategories,
  softDeleteMarketplaceCategory,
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

export async function POST(request: Request) {
  const auth = await requireAdmin(request, "settings", "create");
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => ({}))) as {
    slug?: string;
    name_en?: string;
    name_ta?: string;
    emoji?: string;
    tagline_en?: string;
    tagline_ta?: string;
    description_en?: string;
    image_url?: string;
    accent_color?: string;
    subcategories?: string[];
    default_cuts?: string[];
    prep_options?: string[];
    unit_modes?: string[];
    allowed_cities?: string[];
    sort_order?: number;
    enabled_global?: boolean;
    requires_compliance_approval?: boolean;
    compliance_note?: string | null;
    seo_title?: string | null;
    seo_description?: string | null;
  };

  if (!body.slug || !body.name_en || body.name_en.trim().length < 2) {
    return NextResponse.json(
      { error: "Category slug and English name (min 2 chars) are required." },
      { status: 400 }
    );
  }

  try {
    const created = await createMarketplaceCategory({
      slug: body.slug,
      name_en: body.name_en,
      name_ta: body.name_ta || body.name_en,
      emoji: body.emoji,
      tagline_en: body.tagline_en,
      tagline_ta: body.tagline_ta,
      description_en: body.description_en,
      image_url: body.image_url,
      accent_color: body.accent_color,
      subcategories: Array.isArray(body.subcategories) ? body.subcategories : [],
      default_cuts: Array.isArray(body.default_cuts) ? body.default_cuts : [],
      prep_options: Array.isArray(body.prep_options) ? body.prep_options : [],
      unit_modes: Array.isArray(body.unit_modes) ? body.unit_modes : ["weight"],
      allowed_cities: Array.isArray(body.allowed_cities) ? body.allowed_cities : ["coimbatore"],
      sort_order: body.sort_order,
      enabled_global: body.enabled_global,
      requires_compliance_approval: body.requires_compliance_approval,
      compliance_note: body.compliance_note,
      seo_title: body.seo_title,
      seo_description: body.seo_description,
      updated_by: auth.user.email,
    });
    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "category_create",
      resource: "settings",
      entityId: created.slug,
      newValue: { name_en: created.name_en, enabled_global: created.enabled_global },
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
    return NextResponse.json({ ok: true, category: created }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not create category." },
      { status: 400 }
    );
  }
}

export async function DELETE(request: Request) {
  const auth = await requireAdmin(request, "settings", "delete");
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const slug = String(url.searchParams.get("slug") || "").trim().toLowerCase();
  if (!slug) {
    return NextResponse.json({ error: "slug is required." }, { status: 400 });
  }
  const ok = await softDeleteMarketplaceCategory(slug, auth.user.email);
  if (!ok) {
    return NextResponse.json(
      { error: "Only custom categories can be deleted (built-in categories can be disabled)." },
      { status: 400 }
    );
  }
  await writeAuditLog({
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: "category_soft_delete",
    resource: "settings",
    entityId: slug,
    newValue: { deleted: true },
    ipAddress: auth.ip,
    userAgent: auth.userAgent,
  });
  return NextResponse.json({ ok: true, slug });
}

export async function PUT(request: Request) {
  const auth = await requireAdmin(request, "settings", "update");
  if (!auth.ok) return auth.response;

  await ensureCategoriesAndAdsSchema();
  const sql = getAdminSql();
  const body = (await request.json().catch(() => ({}))) as {
    slug?: string;
    name_en?: string;
    name_ta?: string;
    emoji?: string;
    tagline_en?: string;
    tagline_ta?: string;
    description_en?: string | null;
    image_url?: string;
    hero_banner_url?: string | null;
    theme_preset?: string | null;
    accent_color?: string;
    seo_title?: string | null;
    seo_description?: string | null;
    sort_order?: number;
    enabled_global?: boolean;
  };
  const slug = String(body.slug || "").trim().toLowerCase();
  if (!slug) {
    return NextResponse.json({ error: "slug is required." }, { status: 400 });
  }
  const safeAccent =
    body.accent_color && /^#[0-9A-Fa-f]{6}$/.test(body.accent_color)
      ? body.accent_color
      : null;
  const safeImg =
    body.image_url && (body.image_url.startsWith("/") || body.image_url.startsWith("https://"))
      ? body.image_url.trim()
      : null;
  const safeBanner =
    body.hero_banner_url && (body.hero_banner_url.startsWith("/") || body.hero_banner_url.startsWith("https://"))
      ? body.hero_banner_url.trim()
      : null;

  await sql`
    UPDATE marketplace_categories
    SET name_en = COALESCE(${body.name_en ? body.name_en.trim().slice(0, 60) : null}, name_en),
        name_ta = COALESCE(${body.name_ta ? body.name_ta.trim().slice(0, 80) : null}, name_ta),
        emoji = COALESCE(${body.emoji ? body.emoji.trim().slice(0, 8) : null}, emoji),
        tagline_en = COALESCE(${typeof body.tagline_en === "string" ? body.tagline_en.trim().slice(0, 160) : null}, tagline_en),
        tagline_ta = COALESCE(${typeof body.tagline_ta === "string" ? body.tagline_ta.trim().slice(0, 180) : null}, tagline_ta),
        description_en = COALESCE(${typeof body.description_en === "string" ? body.description_en.trim().slice(0, 500) : null}, description_en),
        image_url = COALESCE(${safeImg}, image_url),
        hero_banner_url = COALESCE(${safeBanner}, hero_banner_url),
        theme_preset = COALESCE(${body.theme_preset ? body.theme_preset.trim().slice(0, 32) : null}, theme_preset),
        accent_color = COALESCE(${safeAccent}, accent_color),
        seo_title = COALESCE(${typeof body.seo_title === "string" ? body.seo_title.trim().slice(0, 120) : null}, seo_title),
        seo_description = COALESCE(${typeof body.seo_description === "string" ? body.seo_description.trim().slice(0, 200) : null}, seo_description),
        sort_order = COALESCE(${typeof body.sort_order === "number" ? Math.max(1, Math.min(999, Math.round(body.sort_order))) : null}, sort_order),
        enabled_global = COALESCE(${typeof body.enabled_global === "boolean" ? body.enabled_global : null}, enabled_global),
        updated_at = NOW(),
        updated_by = ${auth.user.email}
    WHERE slug = ${slug} AND deleted_at IS NULL
  `;
  await writeAuditLog({
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: "category_update",
    resource: "settings",
    entityId: slug,
    newValue: body as Record<string, unknown>,
    ipAddress: auth.ip,
    userAgent: auth.userAgent,
  });
  return NextResponse.json({ ok: true, slug });
}
