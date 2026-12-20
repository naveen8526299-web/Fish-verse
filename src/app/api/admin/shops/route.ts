import { NextResponse } from "next/server";
import { ensureAdminSchema, getAdminSql } from "@/lib/admin-db";
import { requireAdmin, writeAuditLog } from "@/lib/admin-auth";
import { mutateMarketplace, readMarketplace } from "@/lib/marketplace";

async function syncRealShopsIntoOps() {
  const sql = getAdminSql();
  const mp = await readMarketplace();
  for (const s of mp.shops.filter((sh) => !sh.isDemo)) {
    const status = s.status === "rejected" ? "rejected" : s.status === "pending" ? "pending" : "active";
    await sql`
      INSERT INTO admin_ops_shops (
        id, slug, name, owner_name, owner_phone, area, city, pincode, address,
        lat, lng, status, subscription_status, rating, fssai_number, is_demo, is_online
      ) VALUES (
        ${s.id}, ${s.slug}, ${s.name}, ${s.name}, ${s.phone || ""},
        ${s.city || "Coimbatore"}, ${s.city || "Coimbatore"}, ${s.pincode || "641012"},
        ${s.address || ""}, ${Number(s.lat || 11.01827)}, ${Number(s.lng || 76.96777)},
        ${status}, 'active', ${Number(s.rating || 4.8)}, ${s.fssaiNumber || ""},
        FALSE, ${Boolean(s.isOpen)}
      )
      ON CONFLICT (id) DO UPDATE SET
        name = EXCLUDED.name,
        owner_phone = EXCLUDED.owner_phone,
        address = EXCLUDED.address,
        lat = EXCLUDED.lat,
        lng = EXCLUDED.lng,
        is_demo = FALSE,
        updated_at = NOW()
    `;
  }
}

export async function GET(request: Request) {
  const auth = await requireAdmin(request, "shops", "view");
  if (!auth.ok) return auth.response;

  await ensureAdminSchema();
  await syncRealShopsIntoOps().catch(() => {});
  const sql = getAdminSql();

  const url = new URL(request.url);
  const id = url.searchParams.get("id");

  if (id) {
    const rows = await sql`SELECT * FROM admin_ops_shops WHERE id = ${id} LIMIT 1`;
    if (rows.length === 0) return NextResponse.json({ error: "Shop not found." }, { status: 404 });
    return NextResponse.json({ shop: rows[0] });
  }

  const search = (url.searchParams.get("search") || "").trim().toLowerCase();
  const status = url.searchParams.get("status") || "all";
  const includeDemo = url.searchParams.get("includeDemo") !== "false";
  const sortBy = url.searchParams.get("sortBy") || "created_at";
  const sortDir = url.searchParams.get("sortDir") === "asc" ? "ASC" : "DESC";
  const page = Math.max(1, Number(url.searchParams.get("page") || 1));
  const limit = Math.max(1, Math.min(100, Number(url.searchParams.get("limit") || 20)));
  const offset = (page - 1) * limit;

  const pattern = `%${search}%`;
  const rows = await sql`
    SELECT * FROM admin_ops_shops
    WHERE (${includeDemo} OR is_demo = FALSE)
      AND (${status} = 'all' OR status = ${status})
      AND (${search} = '' OR LOWER(name) LIKE ${pattern} OR LOWER(area) LIKE ${pattern} OR pincode LIKE ${pattern})
    ORDER BY
      CASE WHEN ${sortBy} = 'name' AND ${sortDir} = 'ASC' THEN name END ASC,
      CASE WHEN ${sortBy} = 'name' AND ${sortDir} = 'DESC' THEN name END DESC,
      CASE WHEN ${sortBy} = 'revenue_inr' AND ${sortDir} = 'ASC' THEN revenue_inr END ASC,
      CASE WHEN ${sortBy} = 'revenue_inr' AND ${sortDir} = 'DESC' THEN revenue_inr END DESC,
      CASE WHEN ${sortBy} = 'rating' AND ${sortDir} = 'ASC' THEN rating END ASC,
      CASE WHEN ${sortBy} = 'rating' AND ${sortDir} = 'DESC' THEN rating END DESC,
      created_at DESC
    LIMIT ${limit} OFFSET ${offset}
  `;
  const countRows = await sql`
    SELECT COUNT(*)::int AS total FROM admin_ops_shops
    WHERE (${includeDemo} OR is_demo = FALSE)
      AND (${status} = 'all' OR status = ${status})
      AND (${search} = '' OR LOWER(name) LIKE ${pattern} OR LOWER(area) LIKE ${pattern} OR pincode LIKE ${pattern})
  `;

  return NextResponse.json({
    items: rows,
    total: Number(countRows[0]?.total || 0),
    page,
    limit,
  });
}

export async function POST(request: Request) {
  const auth = await requireAdmin(request, "shops", "update");
  if (!auth.ok) return auth.response;

  await ensureAdminSchema();
  const sql = getAdminSql();

  const body = (await request.json()) as {
    shopId?: string;
    action?: "approve" | "reject" | "request_info" | "suspend" | "reactivate" | "add_note" | "pause" | "mark_demo" | "mark_real";
    reason?: string;
    note?: string;
  };

  const shopId = String(body.shopId || "").trim();
  const action = body.action;
  const reason = String(body.reason || "").trim();

  if (!shopId || !action) {
    return NextResponse.json({ error: "shopId and action are required." }, { status: 400 });
  }

  const prevRows = await sql`SELECT * FROM admin_ops_shops WHERE id = ${shopId} LIMIT 1`;
  const prev = prevRows[0] || null;
  if (!prev) return NextResponse.json({ error: "Shop not found." }, { status: 404 });

  if (action === "add_note") {
    const noteText = String(body.note || reason).trim();
    if (!noteText) return NextResponse.json({ error: "Note text required." }, { status: 400 });
    const nextNotes = [
      { at: new Date().toISOString(), by: auth.user.email, text: noteText },
      ...(Array.isArray(prev.notes) ? prev.notes : []),
    ];
    await sql`UPDATE admin_ops_shops SET notes = ${JSON.stringify(nextNotes)}::jsonb, updated_at = NOW() WHERE id = ${shopId}`;
    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "shop_add_note",
      resource: "shops",
      entityId: shopId,
      newValue: { note: noteText },
      reason: noteText,
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
    const updated = await sql`SELECT * FROM admin_ops_shops WHERE id = ${shopId} LIMIT 1`;
    return NextResponse.json({ ok: true, shop: updated[0] });
  }

  let nextStatus = String(prev.status);
  let nextDemo = Boolean(prev.is_demo);
  if (action === "approve" || action === "reactivate") nextStatus = "active";
  else if (action === "reject") nextStatus = "rejected";
  else if (action === "suspend") nextStatus = "suspended";
  else if (action === "request_info") nextStatus = "info_requested";
  else if (action === "pause") nextStatus = "pending";
  else if (action === "mark_demo") nextDemo = true;
  else if (action === "mark_real") nextDemo = false;

  const nextNotes = reason
    ? [{ at: new Date().toISOString(), by: auth.user.email, text: `[${action.toUpperCase()}] ${reason}` }, ...(Array.isArray(prev.notes) ? prev.notes : [])]
    : prev.notes;

  await sql`
    UPDATE admin_ops_shops
    SET status = ${nextStatus},
        is_demo = ${nextDemo},
        is_online = ${nextStatus === "active" ? true : false},
        notes = ${JSON.stringify(nextNotes)}::jsonb,
        updated_at = NOW()
    WHERE id = ${shopId}
  `;

  // Sync status change to real marketplace storefront state if it's a real shop
  if (!nextDemo) {
    await mutateMarketplace((latest) => ({
      ...latest,
      shops: latest.shops.map((s) => {
        if (s.id !== shopId) return s;
        return {
          ...s,
          status: nextStatus === "active" ? "active" : nextStatus === "rejected" ? "rejected" : "pending",
          isVerified: nextStatus === "active",
          isOpen: nextStatus === "active",
          isDemo: nextDemo,
        };
      }),
    })).catch(() => {});
  }

  await writeAuditLog({
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: `shop_${action}`,
    resource: "shops",
    entityId: shopId,
    oldValue: { status: prev.status, is_demo: prev.is_demo },
    newValue: { status: nextStatus, is_demo: nextDemo },
    reason: reason || null,
    ipAddress: auth.ip,
    userAgent: auth.userAgent,
  });

  const updated = await sql`SELECT * FROM admin_ops_shops WHERE id = ${shopId} LIMIT 1`;
  return NextResponse.json({ ok: true, shop: updated[0] });
}
