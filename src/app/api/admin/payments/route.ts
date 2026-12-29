import { NextResponse } from "next/server";
import { ensurePartnerOpsSchema, pushAppNotification } from "@/lib/partner-ops-db";
import { getAdminSql } from "@/lib/admin-db";
import { requireAdmin, writeAuditLog } from "@/lib/admin-auth";

export async function GET(request: Request) {
  const auth = await requireAdmin(request, "finance", "view");
  if (!auth.ok) return auth.response;
  await ensurePartnerOpsSchema();
  const sql = getAdminSql();

  const url = new URL(request.url);
  const status = url.searchParams.get("status") || "all";

  const rows = await sql`
    SELECT * FROM subscription_payments
    WHERE (${status} = 'all' OR status = ${status})
    ORDER BY CASE WHEN status = 'pending' THEN 0 ELSE 1 END, created_at DESC
    LIMIT 150
  `;
  return NextResponse.json({ payments: rows });
}

export async function POST(request: Request) {
  const auth = await requireAdmin(request, "finance", "update");
  if (!auth.ok) return auth.response;
  await ensurePartnerOpsSchema();
  const sql = getAdminSql();

  const body = (await request.json()) as {
    id?: string;
    decision?: "approved" | "rejected";
    adminNote?: string;
  };
  if (!body.id || (body.decision !== "approved" && body.decision !== "rejected")) {
    return NextResponse.json({ error: "Payment id and decision required." }, { status: 400 });
  }

  // ATOMIC IDEMPOTENCY GUARD: only transition rows currently in 'pending' status (blocks double-extension!)
  const updatedRows = await sql`
    UPDATE subscription_payments
    SET status = ${body.decision},
        admin_note = ${body.adminNote?.trim() || null},
        verified_at = NOW(),
        verified_by = ${auth.user.email}
    WHERE id = ${body.id} AND status = 'pending'
    RETURNING *
  `;
  if (updatedRows.length === 0) {
    return NextResponse.json(
      { error: "This payment proof was already processed.", duplicate: true },
      { status: 409 }
    );
  }
  const pay = updatedRows[0];

  if (body.decision === "approved") {
    const shopRows = await sql`SELECT current_period_end, deposit_amount_paid FROM admin_ops_shops WHERE id = ${String(pay.shop_id)} LIMIT 1`;
    const curEndMs = shopRows[0]?.current_period_end
      ? new Date(String(shopRows[0].current_period_end)).getTime()
      : Date.now();
    const baseMs = curEndMs > Date.now() ? curEndMs : Date.now();
    const isLifetime = String(pay.plan_type) === "christmas_lifetime" || Number(pay.period_days) >= 3650;
    const nextEnd = isLifetime
      ? new Date("2099-12-31T23:59:59.000Z").toISOString()
      : new Date(baseMs + Math.max(1, Number(pay.period_days || 30)) * 86_400_000).toISOString();

    await sql`
      UPDATE admin_ops_shops
      SET plan_type = ${String(pay.plan_type)},
          sub_status = ${isLifetime ? "lifetime" : "active"},
          subscription_status = 'active',
          is_lifetime_access = ${isLifetime},
          current_period_start = NOW(),
          current_period_end = ${nextEnd}::timestamptz,
          next_payment_amount = ${isLifetime ? 0 : Number(pay.amount || 499)},
          deposit_amount_paid = COALESCE(deposit_amount_paid, 0) + ${Number(pay.amount || 0)},
          last_payment_at = NOW(),
          updated_at = NOW()
      WHERE id = ${String(pay.shop_id)}
    `;

    await pushAppNotification({
      recipientRole: "shop_owner",
      shopId: String(pay.shop_id),
      title: isLifetime ? "🎉 Lifetime Access Activated!" : "✅ Payment Approved — Plan Renewed!",
      body: isLifetime
        ? `UTR ${pay.utr_number} verified! Lifetime core access is now active.`
        : `UTR ${pay.utr_number} (₹${pay.amount}) verified! Valid until ${new Date(nextEnd).toLocaleDateString("en-IN")}.`,
      type: "payment",
      priority: "urgent",
      actionUrl: "/partner",
    });
  } else {
    await pushAppNotification({
      recipientRole: "shop_owner",
      shopId: String(pay.shop_id),
      title: "Renewal Payment Needs Attention",
      body: `UTR ${pay.utr_number} was rejected: ${body.adminNote?.trim() || "Could not verify receipt. Please resubmit or contact support."}`,
      type: "payment",
      priority: "urgent",
      actionUrl: "/partner",
    });
  }

  await writeAuditLog({
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: `subscription_payment_${body.decision}`,
    resource: "finance",
    entityId: body.id,
    newValue: { shopId: pay.shop_id, amount: pay.amount, utr: pay.utr_number, decision: body.decision },
    ipAddress: auth.ip,
    userAgent: auth.userAgent,
  });

  return NextResponse.json({ ok: true });
}
