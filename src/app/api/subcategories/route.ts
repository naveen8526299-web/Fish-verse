import { NextResponse } from "next/server";
import {
  deleteSubcategory,
  ensureCategoriesAndAdsSchema,
  listSubcategories,
  upsertSubcategory,
} from "@/lib/categories-db";
import { getAdminSql } from "@/lib/admin-db";
import { requireAdmin, writeAuditLog } from "@/lib/admin-auth";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const categorySlug = url.searchParams.get("category") || undefined;
  const wantAll = url.searchParams.get("all") === "1";

  if (wantAll) {
    const auth = await requireAdmin(request, "settings", "view");
    if (!auth.ok) return auth.response;
    const subcategories = await listSubcategories({ categorySlug, includeDisabled: true });
    return NextResponse.json({ subcategories });
  }

  const subcategories = await listSubcategories({ categorySlug, includeDisabled: false });
  return NextResponse.json(
    { subcategories },
    { headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60" } }
  );
}

export async function POST(request: Request) {
  const auth = await requireAdmin(request, "settings", "create");
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => ({}))) as {
    category_slug?: string;
    slug?: string;
    name_en?: string;
    name_ta?: string;
    image_url?: string | null;
    description?: string | null;
    sort_order?: number;
    enabled?: boolean;
  };

  if (!body.category_slug || !body.slug || !body.name_en || body.name_en.trim().length < 2) {
    return NextResponse.json(
      { error: "category_slug, slug, and name_en are required." },
      { status: 400 }
    );
  }

  try {
    const sub = await upsertSubcategory({
      category_slug: body.category_slug,
      slug: body.slug,
      name_en: body.name_en,
      name_ta: body.name_ta,
      image_url: body.image_url,
      description: body.description,
      sort_order: body.sort_order,
      enabled: body.enabled,
    });
    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "subcategory_upsert",
      resource: "settings",
      entityId: sub.id,
      newValue: sub as unknown as Record<string, unknown>,
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
    return NextResponse.json({ ok: true, subcategory: sub }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not save subcategory." },
      { status: 400 }
    );
  }
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin(request, "settings", "update");
  if (!auth.ok) return auth.response;

  await ensureCategoriesAndAdsSchema();
  const sql = getAdminSql();
  const body = (await request.json().catch(() => ({}))) as {
    id?: string;
    enabled?: boolean;
    sort_order?: number;
    name_en?: string;
    name_ta?: string;
  };
  if (!body.id) {
    return NextResponse.json({ error: "Subcategory id is required." }, { status: 400 });
  }
  await sql`
    UPDATE marketplace_subcategories
    SET enabled = COALESCE(${typeof body.enabled === "boolean" ? body.enabled : null}, enabled),
        sort_order = COALESCE(${typeof body.sort_order === "number" ? Math.max(1, Math.min(999, Math.round(body.sort_order))) : null}, sort_order),
        name_en = COALESCE(${body.name_en ? body.name_en.trim().slice(0, 60) : null}, name_en),
        name_ta = COALESCE(${body.name_ta ? body.name_ta.trim().slice(0, 80) : null}, name_ta),
        updated_at = NOW()
    WHERE id = ${body.id}
  `;
  await writeAuditLog({
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: "subcategory_update",
    resource: "settings",
    entityId: body.id,
    newValue: body as Record<string, unknown>,
    ipAddress: auth.ip,
    userAgent: auth.userAgent,
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const auth = await requireAdmin(request, "settings", "delete");
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const id = String(url.searchParams.get("id") || "").trim();
  if (!id) {
    return NextResponse.json({ error: "id is required." }, { status: 400 });
  }
  const ok = await deleteSubcategory(id);
  if (!ok) {
    return NextResponse.json({ error: "Subcategory not found." }, { status: 404 });
  }
  await writeAuditLog({
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: "subcategory_delete",
    resource: "settings",
    entityId: id,
    newValue: { deleted: true },
    ipAddress: auth.ip,
    userAgent: auth.userAgent,
  });
  return NextResponse.json({ ok: true });
}
