import { NextResponse } from "next/server";
import { ensureAdminSchema, getAdminSql } from "@/lib/admin-db";
import { requireAdmin, writeAuditLog } from "@/lib/admin-auth";

export async function GET(request: Request) {
  const auth = await requireAdmin(request, "finance", "view");
  if (!auth.ok) return auth.response;
  await ensureAdminSchema();
  const sql = getAdminSql();

  const [plans, subscriptions, webhooks, refunds, payouts] = await Promise.all([
    sql`SELECT * FROM admin_plans ORDER BY price_inr ASC`,
    sql`SELECT * FROM admin_subscriptions ORDER BY created_at DESC`,
    sql`SELECT * FROM payment_webhook_events ORDER BY created_at DESC LIMIT 100`,
    sql`SELECT * FROM admin_refund_requests ORDER BY created_at DESC`,
    sql`SELECT * FROM admin_payouts ORDER BY created_at DESC`,
  ]);

  return NextResponse.json({ plans, subscriptions, webhooks, refunds, payouts });
}

export async function POST(request: Request) {
  const auth = await requireAdmin(request, "finance", "update");
  if (!auth.ok) return auth.response;
  await ensureAdminSchema();
  const sql = getAdminSql();

  const body = (await request.json()) as {
    action?: "update_plan" | "refund_decision" | "payout_status";
    planId?: string;
    priceInr?: number;
    trialDays?: number;
    refundId?: string;
    decision?: "approved" | "rejected" | "processed";
    decisionNote?: string;
    payoutId?: string;
    status?: "scheduled" | "approved" | "paid" | "hold";
    utrRef?: string;
  };

  if (body.action === "update_plan" && body.planId) {
    await sql`
      UPDATE admin_plans
      SET price_inr = ${Math.max(0, Number(body.priceInr || 0))},
          trial_days = ${Math.max(0, Number(body.trialDays || 0))},
          updated_at = NOW()
      WHERE id = ${body.planId}
    `;
    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "plan_update",
      resource: "finance",
      entityId: body.planId,
      newValue: { priceInr: body.priceInr, trialDays: body.trialDays },
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
  } else if (body.action === "refund_decision" && body.refundId && body.decision) {
    await sql`
      UPDATE admin_refund_requests
      SET status = ${body.decision}, decided_by = ${auth.user.email},
          decision_note = ${body.decisionNote || null}, updated_at = NOW()
      WHERE id = ${body.refundId}
    `;
    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: `refund_${body.decision}`,
      resource: "finance",
      entityId: body.refundId,
      reason: body.decisionNote || null,
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
  } else if (body.action === "payout_status" && body.payoutId && body.status) {
    await sql`
      UPDATE admin_payouts
      SET status = ${body.status}, utr_ref = COALESCE(${body.utrRef ?? null}, utr_ref)
      WHERE id = ${body.payoutId}
    `;
    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: `payout_${body.status}`,
      resource: "finance",
      entityId: body.payoutId,
      newValue: { status: body.status, utrRef: body.utrRef },
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
  }

  return NextResponse.json({ ok: true });
}
