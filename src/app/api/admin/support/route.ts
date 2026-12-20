import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { ensureAdminSchema, getAdminSql } from "@/lib/admin-db";
import { requireAdmin, writeAuditLog } from "@/lib/admin-auth";
import { hasPerm, maskPhoneNumber } from "@/lib/admin-types";

export async function GET(request: Request) {
  const auth = await requireAdmin(request, "support", "view");
  if (!auth.ok) return auth.response;
  await ensureAdminSchema();
  const sql = getAdminSql();
  const canUnmask = hasPerm(auth.user.permissions, "support", "unmask_pii");

  const [tickets, cannedReplies] = await Promise.all([
    sql`SELECT * FROM admin_support_tickets ORDER BY CASE WHEN status = 'open' THEN 0 WHEN status = 'in_progress' THEN 1 ELSE 2 END, sla_due_at ASC`,
    sql`SELECT * FROM admin_canned_replies ORDER BY language ASC, title ASC`,
  ]);

  return NextResponse.json({
    tickets: tickets.map((t) => ({
      ...t,
      customer_phone: t.customer_phone_10 ? maskPhoneNumber(String(t.customer_phone_10)) : null,
      customer_phone_10: undefined,
      sla_breached:
        t.status !== "resolved" && new Date(String(t.sla_due_at)).getTime() < Date.now(),
    })),
    cannedReplies,
    canUnmask,
  });
}

export async function POST(request: Request) {
  const body = (await request.json()) as {
    action?: "update_status" | "add_note" | "save_canned" | "delete_canned";
    ticketId?: string;
    status?: "open" | "in_progress" | "resolved";
    note?: string;
    csatScore?: number;
    cannedId?: string;
    title?: string;
    language?: "en" | "ta";
    body?: string;
  };
  const auth = await requireAdmin(request, "support", body.action === "delete_canned" ? "delete" : "update");
  if (!auth.ok) return auth.response;
  await ensureAdminSchema();
  const sql = getAdminSql();

  if (body.action === "update_status" && body.ticketId && body.status) {
    await sql`
      UPDATE admin_support_tickets
      SET status = ${body.status},
          csat_score = COALESCE(${body.csatScore ?? null}, csat_score),
          updated_at = NOW()
      WHERE id = ${body.ticketId}
    `;
    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "ticket_status_update",
      resource: "support",
      entityId: body.ticketId,
      newValue: { status: body.status },
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
  } else if (body.action === "add_note" && body.ticketId && body.note) {
    const rows = await sql`SELECT notes FROM admin_support_tickets WHERE id = ${body.ticketId} LIMIT 1`;
    const nextNotes = [
      { by: auth.user.email, at: new Date().toISOString(), text: body.note },
      ...(Array.isArray(rows[0]?.notes) ? rows[0].notes : []),
    ];
    await sql`
      UPDATE admin_support_tickets SET notes = ${JSON.stringify(nextNotes)}::jsonb, updated_at = NOW()
      WHERE id = ${body.ticketId}
    `;
  } else if (body.action === "save_canned") {
    const id = body.cannedId || `cr_${crypto.randomUUID()}`;
    await sql`
      INSERT INTO admin_canned_replies (id, title, language, body, updated_at)
      VALUES (${id}, ${String(body.title || "")}, ${body.language === "ta" ? "ta" : "en"}, ${String(body.body || "")}, NOW())
      ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, language = EXCLUDED.language, body = EXCLUDED.body, updated_at = NOW()
    `;
  } else if (body.action === "delete_canned" && body.cannedId) {
    await sql`DELETE FROM admin_canned_replies WHERE id = ${body.cannedId}`;
  }

  return NextResponse.json({ ok: true });
}
