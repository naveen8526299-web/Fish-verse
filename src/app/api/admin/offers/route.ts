import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { ensureAdminSchema, getAdminSql } from "@/lib/admin-db";
import { requireAdmin, writeAuditLog } from "@/lib/admin-auth";

export async function GET(request: Request) {
  const auth = await requireAdmin(request, "offers", "view");
  if (!auth.ok) return auth.response;
  await ensureAdminSchema();
  const sql = getAdminSql();

  const [coupons, redemptions] = await Promise.all([
    sql`SELECT * FROM admin_coupons ORDER BY created_at DESC`,
    sql`SELECT * FROM admin_coupon_redemptions ORDER BY created_at DESC LIMIT 50`,
  ]);
  return NextResponse.json({ coupons, redemptions });
}

export async function POST(request: Request) {
  const body = (await request.json()) as {
    action?: "create" | "toggle" | "delete" | "redeem_atomic";
    id?: string;
    code?: string;
    discount_type?: "flat" | "percent";
    discount_value?: number;
    max_discount_inr?: number;
    min_order_inr?: number;
    usage_limit_total?: number;
    per_customer_limit?: number;
    eligible_areas?: string[];
    valid_until?: string;
    active?: boolean;
    orderId?: string;
    customerPhone10?: string;
    orderTotal?: number;
    area?: string;
  };

  const action = body.action || "create";
  const permAction = action === "delete" ? "delete" : action === "create" ? "create" : "update";
  const auth = await requireAdmin(request, "offers", permAction);
  if (!auth.ok) return auth.response;
  await ensureAdminSchema();
  const sql = getAdminSql();

  if (action === "create") {
    const code = String(body.code || "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
    if (!code) return NextResponse.json({ error: "Coupon code is required." }, { status: 400 });
    const id = `cpn_${crypto.randomUUID()}`;
    await sql`
      INSERT INTO admin_coupons (
        id, code, discount_type, discount_value, max_discount_inr, min_order_inr,
        usage_limit_total, per_customer_limit, eligible_areas, valid_until, active, is_demo
      ) VALUES (
        ${id}, ${code}, ${body.discount_type === "percent" ? "percent" : "flat"},
        ${Math.max(1, Number(body.discount_value || 50))},
        ${body.max_discount_inr ? Number(body.max_discount_inr) : null},
        ${Math.max(0, Number(body.min_order_inr || 0))},
        ${Math.max(1, Number(body.usage_limit_total || 500))},
        ${Math.max(1, Number(body.per_customer_limit || 1))},
        ${JSON.stringify(Array.isArray(body.eligible_areas) ? body.eligible_areas : [])}::jsonb,
        ${body.valid_until || new Date(Date.now() + 30 * 86400_000).toISOString()},
        TRUE, FALSE
      )
    `;
    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "coupon_create",
      resource: "offers",
      entityId: id,
      newValue: { code, discount_type: body.discount_type, discount_value: body.discount_value },
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
    return NextResponse.json({ ok: true, id });
  }

  if (action === "toggle" && body.id) {
    await sql`UPDATE admin_coupons SET active = ${Boolean(body.active)} WHERE id = ${body.id}`;
    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "coupon_toggle",
      resource: "offers",
      entityId: body.id,
      newValue: { active: Boolean(body.active) },
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
    return NextResponse.json({ ok: true });
  }

  if (action === "delete" && body.id) {
    await sql`DELETE FROM admin_coupons WHERE id = ${body.id}`;
    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "coupon_delete",
      resource: "offers",
      entityId: body.id,
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
    return NextResponse.json({ ok: true });
  }

  if (action === "redeem_atomic") {
    const code = String(body.code || "").trim().toUpperCase();
    const orderId = String(body.orderId || "").trim();
    const phone10 = String(body.customerPhone10 || "").replace(/\D/g, "").slice(-10);
    const orderTotal = Number(body.orderTotal || 0);
    if (!code || !orderId || phone10.length !== 10) {
      return NextResponse.json({ error: "code, orderId, and 10-digit phone required." }, { status: 400 });
    }

    const cpnRows = await sql`SELECT * FROM admin_coupons WHERE code = ${code} LIMIT 1`;
    if (cpnRows.length === 0) return NextResponse.json({ error: "Coupon not found." }, { status: 404 });
    const c = cpnRows[0];
    if (!c.active) return NextResponse.json({ error: "Coupon is inactive." }, { status: 409 });
    if (new Date(String(c.valid_until)).getTime() < Date.now()) {
      return NextResponse.json({ error: "Coupon has expired." }, { status: 409 });
    }
    if (orderTotal < Number(c.min_order_inr || 0)) {
      return NextResponse.json({ error: `Minimum order ₹${c.min_order_inr} required.` }, { status: 409 });
    }
    const eligibleAreas = Array.isArray(c.eligible_areas) ? (c.eligible_areas as string[]) : [];
    if (eligibleAreas.length > 0 && body.area && !eligibleAreas.includes(body.area)) {
      return NextResponse.json({ error: `Coupon not valid in ${body.area}.` }, { status: 409 });
    }
    const userUsesRows = await sql`
      SELECT COUNT(*)::int AS c FROM admin_coupon_redemptions
      WHERE coupon_id = ${String(c.id)} AND customer_phone_10 = ${phone10}
    `;
    if (Number(userUsesRows[0]?.c || 0) >= Number(c.per_customer_limit || 1)) {
      return NextResponse.json({ error: "Per-customer coupon limit reached." }, { status: 409 });
    }

    // Atomic conditional increment preventing race-condition oversubscription
    const updated = await sql`
      UPDATE admin_coupons
      SET usage_count = usage_count + 1
      WHERE id = ${String(c.id)} AND usage_count < usage_limit_total AND active = TRUE
      RETURNING *
    `;
    if (updated.length === 0) {
      return NextResponse.json({ error: "Coupon global usage cap reached." }, { status: 409 });
    }

    let discount =
      c.discount_type === "percent"
        ? (orderTotal * Number(c.discount_value)) / 100
        : Number(c.discount_value);
    if (c.max_discount_inr) discount = Math.min(discount, Number(c.max_discount_inr));
    discount = Math.round(Math.min(discount, orderTotal));

    const redId = `red_${crypto.randomUUID()}`;
    await sql`
      INSERT INTO admin_coupon_redemptions (id, coupon_id, code, order_id, customer_phone_10, discount_applied)
      VALUES (${redId}, ${String(c.id)}, ${code}, ${orderId}, ${phone10}, ${discount})
    `;

    return NextResponse.json({ ok: true, discountApplied: discount, redemptionId: redId });
  }

  return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
}
