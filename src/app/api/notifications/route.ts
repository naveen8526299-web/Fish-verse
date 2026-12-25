import { NextResponse } from "next/server";
import { ensurePartnerOpsSchema } from "@/lib/partner-ops-db";
import { getAdminSql } from "@/lib/admin-db";
import { requireAdmin } from "@/lib/admin-auth";
import { getAuthenticatedOwner } from "@/lib/owner-auth";
import { readMarketplace } from "@/lib/marketplace";

export async function GET(request: Request) {
  await ensurePartnerOpsSchema();
  const sql = getAdminSql();
  const url = new URL(request.url);
  const role = url.searchParams.get("role");

  if (role === "super_admin") {
    const auth = await requireAdmin(request, "alerts", "view");
    if (!auth.ok) return auth.response;
    const rows = await sql`
      SELECT * FROM app_notifications
      WHERE recipient_role = 'super_admin'
      ORDER BY created_at DESC
      LIMIT 40
    `;
    const unreadCount = rows.filter((r) => !r.is_read).length;
    return NextResponse.json({ notifications: rows, unreadCount });
  }

  // Default: shop_owner authenticated via owner session cookie
  const state = await readMarketplace();
  const owner = await getAuthenticatedOwner(state);
  if (!owner) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const rows = await sql`
    SELECT * FROM app_notifications
    WHERE recipient_role = 'shop_owner' AND shop_id = ${owner.shopId}
    ORDER BY created_at DESC
    LIMIT 40
  `;
  const unreadCount = rows.filter((r) => !r.is_read).length;
  return NextResponse.json({ notifications: rows, unreadCount });
}

export async function POST(request: Request) {
  await ensurePartnerOpsSchema();
  const sql = getAdminSql();
  const body = (await request.json()) as {
    role?: "super_admin" | "shop_owner";
    action?: "mark_read" | "mark_all_read";
    id?: string;
  };

  if (body.role === "super_admin") {
    const auth = await requireAdmin(request, "alerts", "view");
    if (!auth.ok) return auth.response;
    if (body.action === "mark_all_read") {
      await sql`UPDATE app_notifications SET is_read = TRUE WHERE recipient_role = 'super_admin' AND is_read = FALSE`;
    } else if (body.id) {
      await sql`UPDATE app_notifications SET is_read = TRUE WHERE id = ${body.id} AND recipient_role = 'super_admin'`;
    }
    return NextResponse.json({ ok: true });
  }

  const state = await readMarketplace();
  const owner = await getAuthenticatedOwner(state);
  if (!owner) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  if (body.action === "mark_all_read") {
    await sql`UPDATE app_notifications SET is_read = TRUE WHERE recipient_role = 'shop_owner' AND shop_id = ${owner.shopId} AND is_read = FALSE`;
  } else if (body.id) {
    await sql`UPDATE app_notifications SET is_read = TRUE WHERE id = ${body.id} AND recipient_role = 'shop_owner' AND shop_id = ${owner.shopId}`;
  }
  return NextResponse.json({ ok: true });
}
