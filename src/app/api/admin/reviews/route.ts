import { NextResponse } from "next/server";
import { ensureAdminSchema, getAdminSql } from "@/lib/admin-db";
import { requireAdmin, writeAuditLog } from "@/lib/admin-auth";

export async function GET(request: Request) {
  const auth = await requireAdmin(request, "reviews", "view");
  if (!auth.ok) return auth.response;
  await ensureAdminSchema();
  const sql = getAdminSql();

  // Compute Verified Delivered Order badge STRICTLY server-side via FK join to delivered orders!
  const rows = await sql`
    SELECT
      r.*,
      (o.id IS NOT NULL AND o.order_status = 'delivered') AS verified_delivered_order
    FROM admin_reviews r
    LEFT JOIN admin_ops_orders o ON o.id = r.order_id AND o.order_status = 'delivered'
    ORDER BY r.flagged DESC, r.created_at DESC
  `;
  return NextResponse.json({ items: rows });
}

export async function POST(request: Request) {
  const auth = await requireAdmin(request, "reviews", "update");
  if (!auth.ok) return auth.response;
  await ensureAdminSchema();
  const sql = getAdminSql();

  const body = (await request.json()) as {
    reviewId?: string;
    action?: "hide" | "restore";
    reason?: string;
  };
  if (!body.reviewId || !body.action) {
    return NextResponse.json({ error: "reviewId and action required." }, { status: 400 });
  }

  const hidden = body.action === "hide";
  await sql`
    UPDATE admin_reviews
    SET hidden = ${hidden}, hide_reason = ${hidden ? body.reason || "Abusive or spam content" : null}
    WHERE id = ${body.reviewId}
  `;

  await writeAuditLog({
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: hidden ? "review_hide" : "review_restore",
    resource: "reviews",
    entityId: body.reviewId,
    reason: body.reason || null,
    ipAddress: auth.ip,
    userAgent: auth.userAgent,
  });

  return NextResponse.json({ ok: true });
}
