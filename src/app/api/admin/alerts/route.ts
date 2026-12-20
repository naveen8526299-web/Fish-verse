import { NextResponse } from "next/server";
import { ensureAdminSchema, getAdminSql } from "@/lib/admin-db";
import { requireAdmin, writeAuditLog } from "@/lib/admin-auth";

export async function GET(request: Request) {
  const auth = await requireAdmin(request, "alerts", "view");
  if (!auth.ok) return auth.response;
  await ensureAdminSchema();
  const sql = getAdminSql();

  const [alerts, threshRows] = await Promise.all([
    sql`SELECT * FROM admin_alerts ORDER BY CASE WHEN status = 'open' THEN 0 WHEN status = 'acknowledged' THEN 1 ELSE 2 END, created_at DESC LIMIT 100`,
    sql`SELECT value FROM admin_settings WHERE key = 'alert_thresholds' LIMIT 1`,
  ]);

  return NextResponse.json({
    items: alerts,
    thresholds: threshRows[0]?.value || {},
    openCount: alerts.filter((a) => a.status === "open").length,
  });
}

export async function POST(request: Request) {
  const auth = await requireAdmin(request, "alerts", "update");
  if (!auth.ok) return auth.response;
  await ensureAdminSchema();
  const sql = getAdminSql();

  const body = (await request.json()) as {
    alertId?: string;
    action?: "acknowledge" | "resolve" | "assign" | "save_thresholds";
    assignTo?: string;
    thresholds?: Record<string, number>;
  };

  if (body.action === "save_thresholds" && body.thresholds) {
    await sql`
      INSERT INTO admin_settings (key, value, updated_by, updated_at)
      VALUES ('alert_thresholds', ${JSON.stringify(body.thresholds)}::jsonb, ${auth.user.email}, NOW())
      ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = NOW()
    `;
    return NextResponse.json({ ok: true });
  }

  if (!body.alertId) return NextResponse.json({ error: "alertId required." }, { status: 400 });
  if (body.action === "acknowledge") {
    await sql`UPDATE admin_alerts SET status = 'acknowledged', updated_at = NOW() WHERE id = ${body.alertId}`;
  } else if (body.action === "resolve") {
    await sql`UPDATE admin_alerts SET status = 'resolved', updated_at = NOW() WHERE id = ${body.alertId}`;
  } else if (body.action === "assign") {
    await sql`UPDATE admin_alerts SET assigned_to = ${body.assignTo || auth.user.email}, updated_at = NOW() WHERE id = ${body.alertId}`;
  }

  await writeAuditLog({
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: `alert_${body.action}`,
    resource: "alerts",
    entityId: body.alertId,
    newValue: { action: body.action, assignTo: body.assignTo },
    ipAddress: auth.ip,
    userAgent: auth.userAgent,
  });

  return NextResponse.json({ ok: true });
}
