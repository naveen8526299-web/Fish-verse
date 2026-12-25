import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { ensurePartnerOpsSchema, pushAppNotification } from "@/lib/partner-ops-db";
import { getAdminSql } from "@/lib/admin-db";
import { requireAdmin, writeAuditLog } from "@/lib/admin-auth";

export async function GET(request: Request) {
  const auth = await requireAdmin(request, "support", "view");
  if (!auth.ok) return auth.response;
  await ensurePartnerOpsSchema();
  const sql = getAdminSql();

  const url = new URL(request.url);
  const shopId = url.searchParams.get("shopId");
  const status = url.searchParams.get("status") || "all";

  const rows = await sql`
    SELECT * FROM shop_complaints
    WHERE (${shopId || ""} = '' OR shop_id = ${shopId || ""})
      AND (${status} = 'all' OR status = ${status})
    ORDER BY
      CASE WHEN status = 'open' THEN 0 WHEN status = 'in_progress' THEN 1 ELSE 2 END,
      created_at DESC
    LIMIT 150
  `;
  return NextResponse.json({ complaints: rows });
}

export async function POST(request: Request) {
  const auth = await requireAdmin(request, "support", "update");
  if (!auth.ok) return auth.response;
  await ensurePartnerOpsSchema();
  const sql = getAdminSql();

  const body = (await request.json()) as {
    action?: "create" | "update";
    id?: string;
    shopId?: string;
    shopName?: string;
    orderId?: string;
    customerName?: string;
    customerPhone?: string;
    category?: string;
    description?: string;
    status?: "open" | "in_progress" | "resolved" | "closed";
    resolutionNote?: string;
    adminInternalNote?: string;
    notifyShop?: boolean;
  };

  if (body.action === "create") {
    if (!body.shopId || !body.description?.trim()) {
      return NextResponse.json({ error: "Shop and complaint description are required." }, { status: 400 });
    }
    const id = `cmp_${crypto.randomUUID()}`;
    await sql`
      INSERT INTO shop_complaints (
        id, shop_id, shop_name, order_id, customer_name, customer_phone,
        category, description, status, admin_internal_note
      ) VALUES (
        ${id}, ${body.shopId}, ${body.shopName || ""}, ${body.orderId || null},
        ${body.customerName?.trim() || "Customer"}, ${body.customerPhone?.trim() || null},
        ${body.category || "other"}, ${body.description.trim()}, 'open',
        ${body.adminInternalNote?.trim() || null}
      )
    `;
    await pushAppNotification({
      recipientRole: "shop_owner",
      shopId: body.shopId,
      title: `Complaint Logged — ${body.category || "Issue"}`,
      body: body.description.trim(),
      type: "complaint",
      priority: "urgent",
      actionUrl: "/partner",
    });
    return NextResponse.json({ ok: true, id });
  }

  if (!body.id) return NextResponse.json({ error: "Complaint id required." }, { status: 400 });
  const prevRows = await sql`SELECT * FROM shop_complaints WHERE id = ${body.id} LIMIT 1`;
  if (prevRows.length === 0) return NextResponse.json({ error: "Complaint not found." }, { status: 404 });
  const prev = prevRows[0];

  const nextStatus = body.status || String(prev.status);
  const resolvedAt = nextStatus === "resolved" || nextStatus === "closed" ? new Date().toISOString() : null;

  await sql`
    UPDATE shop_complaints
    SET status = ${nextStatus},
        resolution_note = COALESCE(${body.resolutionNote ?? null}, resolution_note),
        admin_internal_note = COALESCE(${body.adminInternalNote ?? null}, admin_internal_note),
        resolved_at = COALESCE(${resolvedAt}::timestamptz, resolved_at)
    WHERE id = ${body.id}
  `;

  if (body.notifyShop && body.resolutionNote?.trim()) {
    await pushAppNotification({
      recipientRole: "shop_owner",
      shopId: String(prev.shop_id),
      title: `Complaint Update: ${nextStatus.replace("_", " ").toUpperCase()}`,
      body: body.resolutionNote.trim(),
      type: "complaint",
      priority: "normal",
      actionUrl: "/partner",
    });
  }

  await writeAuditLog({
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: "complaint_update",
    resource: "support",
    entityId: body.id,
    oldValue: { status: prev.status },
    newValue: { status: nextStatus, resolutionNote: body.resolutionNote },
    ipAddress: auth.ip,
    userAgent: auth.userAgent,
  });

  return NextResponse.json({ ok: true });
}
