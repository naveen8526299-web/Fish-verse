import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { ensureAdminSchema, getAdminSql } from "@/lib/admin-db";
import { requireAdmin, writeAuditLog } from "@/lib/admin-auth";

export async function GET(request: Request) {
  const auth = await requireAdmin(request, "catalogue", "view");
  if (!auth.ok) return auth.response;
  await ensureAdminSchema();
  const sql = getAdminSql();

  const url = new URL(request.url);
  const status = url.searchParams.get("status") || "all";
  const search = (url.searchParams.get("search") || "").trim().toLowerCase();
  const pattern = `%${search}%`;

  const rows = await sql`
    SELECT * FROM admin_catalogue_items
    WHERE (${status} = 'all' OR approval_status = ${status})
      AND (${search} = '' OR LOWER(name_en) LIKE ${pattern} OR LOWER(name_ta) LIKE ${pattern} OR LOWER(category) LIKE ${pattern})
    ORDER BY
      CASE WHEN approval_status = 'pending' THEN 0 ELSE 1 END,
      created_at DESC
  `;
  return NextResponse.json({ items: rows, total: rows.length });
}

export async function POST(request: Request) {
  const body = (await request.json()) as {
    action?: "create" | "approve" | "reject" | "update";
    id?: string;
    name_en?: string;
    name_ta?: string;
    category?: string;
    photo_url?: string;
    net_yield_pct?: number;
    protein_g?: number;
    calories?: number;
    omega3_g?: number;
    nutrition_source?: string;
    nutrition_verified_date?: string;
    reason?: string;
  };

  const action = body.action || "create";
  const auth = await requireAdmin(request, "catalogue", action === "create" ? "create" : "update");
  if (!auth.ok) return auth.response;
  await ensureAdminSchema();
  const sql = getAdminSql();

  if (action === "create") {
    const id = `cat_${crypto.randomUUID()}`;
    await sql`
      INSERT INTO admin_catalogue_items (
        id, name_en, name_ta, category, photo_url, net_yield_pct,
        protein_g, calories, omega3_g, nutrition_source, nutrition_verified_date,
        approval_status, is_demo
      ) VALUES (
        ${id}, ${String(body.name_en || "").trim()}, ${String(body.name_ta || "").trim()},
        ${body.category || "Sea"}, ${body.photo_url || "/images/sea-fish.webp"},
        ${Number(body.net_yield_pct || 72)}, ${Number(body.protein_g || 20)},
        ${Number(body.calories || 120)}, ${Number(body.omega3_g || 1.1)},
        ${body.nutrition_source || "IFCT 2017 (NIN Hyderabad)"},
        ${body.nutrition_verified_date || new Date().toISOString().slice(0, 10)},
        'approved', FALSE
      )
    `;
    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "catalogue_create",
      resource: "catalogue",
      entityId: id,
      newValue: { name_en: body.name_en, name_ta: body.name_ta, category: body.category },
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
    return NextResponse.json({ ok: true, id });
  }

  const id = String(body.id || "");
  if (!id) return NextResponse.json({ error: "id is required." }, { status: 400 });

  if (action === "approve") {
    await sql`UPDATE admin_catalogue_items SET approval_status = 'approved', reject_reason = NULL WHERE id = ${id}`;
  } else if (action === "reject") {
    await sql`UPDATE admin_catalogue_items SET approval_status = 'rejected', reject_reason = ${body.reason || "Rejected by admin"} WHERE id = ${id}`;
  } else if (action === "update") {
    await sql`
      UPDATE admin_catalogue_items
      SET name_en = COALESCE(${body.name_en ?? null}, name_en),
          name_ta = COALESCE(${body.name_ta ?? null}, name_ta),
          net_yield_pct = COALESCE(${body.net_yield_pct ?? null}, net_yield_pct),
          protein_g = COALESCE(${body.protein_g ?? null}, protein_g),
          calories = COALESCE(${body.calories ?? null}, calories),
          nutrition_source = COALESCE(${body.nutrition_source ?? null}, nutrition_source),
          approval_status = 'approved'
      WHERE id = ${id}
    `;
  }

  await writeAuditLog({
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: `catalogue_${action}`,
    resource: "catalogue",
    entityId: id,
    reason: body.reason || null,
    ipAddress: auth.ip,
    userAgent: auth.userAgent,
  });
  return NextResponse.json({ ok: true });
}
