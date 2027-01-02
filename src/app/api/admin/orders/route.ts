import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { ensureAdminSchema, getAdminSql } from "@/lib/admin-db";
import { requireAdmin, writeAuditLog } from "@/lib/admin-auth";
import { syncMarketplaceIntoAdminOps } from "@/lib/admin-sync";
import { hasPerm, maskPhoneNumber, maskStreetAddress } from "@/lib/admin-types";
import { mutateMarketplace } from "@/lib/marketplace";
import { reverseOrderRewardsIdempotent } from "@/lib/loyalty-db";
import { isOrderLateIst } from "@/lib/time-slots";

function formatOrder(r: Record<string, unknown>, revealPii: boolean) {
  const scheduledDate = r.scheduled_date ? String(r.scheduled_date) : undefined;
  const slotEndTime = r.slot_end_time ? String(r.slot_end_time) : undefined;
  const isPreorder = Boolean(r.is_preorder);
  const lateComputed =
    scheduledDate || isPreorder
      ? isOrderLateIst({
          orderStatus: String(r.order_status || ""),
          isPreorder,
          scheduledDate,
          slotEndTime,
          createdAt: String(r.created_at || new Date().toISOString()),
        })
      : Boolean(r.is_late);

  return {
    ...r,
    is_late: lateComputed,
    customer_phone: revealPii
      ? `+91${String(r.customer_phone_10 || "")}`
      : maskPhoneNumber(String(r.customer_phone_10 || "")),
    customer_phone_10: revealPii ? r.customer_phone_10 : undefined,
    street_address: revealPii
      ? String(r.street_address || "")
      : maskStreetAddress(String(r.street_address || ""), String(r.area || ""), String(r.pincode || "")),
    pii_masked: !revealPii,
  };
}

export async function GET(request: Request) {
  const auth = await requireAdmin(request, "orders", "view");
  if (!auth.ok) return auth.response;

  await ensureAdminSchema();
  await syncMarketplaceIntoAdminOps().catch(() => {});
  const sql = getAdminSql();
  const url = new URL(request.url);
  const id = url.searchParams.get("id");
  const canUnmask = hasPerm(auth.user.permissions, "orders", "unmask_pii");

  if (id) {
    const rows = await sql`SELECT * FROM admin_ops_orders WHERE id = ${id} LIMIT 1`;
    if (rows.length === 0) return NextResponse.json({ error: "Order not found." }, { status: 404 });
    return NextResponse.json({ order: formatOrder(rows[0], false), canUnmask });
  }

  const search = (url.searchParams.get("search") || "").trim().toLowerCase();
  const status = url.searchParams.get("status") || "all";
  const paymentStatus = url.searchParams.get("paymentStatus") || "all";
  const area = url.searchParams.get("area") || "all";
  const flaggedOnly = url.searchParams.get("flaggedOnly") === "true";
  const includeDemo = url.searchParams.get("includeDemo") === "true";
  const page = Math.max(1, Number(url.searchParams.get("page") || 1));
  const limit = Math.max(1, Math.min(100, Number(url.searchParams.get("limit") || 20)));
  const offset = (page - 1) * limit;
  const pattern = `%${search}%`;

  const rows = await sql`
    SELECT * FROM admin_ops_orders
    WHERE (${includeDemo} OR is_demo = FALSE)
      AND (${status} = 'all' OR order_status = ${status})
      AND (${paymentStatus} = 'all' OR payment_status = ${paymentStatus})
      AND (${area} = 'all' OR area = ${area})
      AND (${!flaggedOnly} OR flagged = TRUE OR is_late = TRUE OR is_stuck = TRUE OR is_disputed = TRUE)
      AND (${search} = '' OR LOWER(invoice_number) LIKE ${pattern} OR LOWER(customer_name) LIKE ${pattern} OR LOWER(shop_name) LIKE ${pattern})
    ORDER BY created_at DESC
    LIMIT ${limit} OFFSET ${offset}
  `;

  const countRows = await sql`
    SELECT COUNT(*)::int AS total FROM admin_ops_orders
    WHERE (${includeDemo} OR is_demo = FALSE)
      AND (${status} = 'all' OR order_status = ${status})
      AND (${paymentStatus} = 'all' OR payment_status = ${paymentStatus})
      AND (${area} = 'all' OR area = ${area})
      AND (${!flaggedOnly} OR flagged = TRUE OR is_late = TRUE OR is_stuck = TRUE OR is_disputed = TRUE)
      AND (${search} = '' OR LOWER(invoice_number) LIKE ${pattern} OR LOWER(customer_name) LIKE ${pattern} OR LOWER(shop_name) LIKE ${pattern})
  `;

  return NextResponse.json({
    items: rows.map((r) => formatOrder(r, false)),
    total: Number(countRows[0]?.total || 0),
    page,
    limit,
    canUnmask,
  });
}

export async function POST(request: Request) {
  const body = (await request.json()) as {
    orderId?: string;
    action?: "cancel" | "refund_request" | "reassign_support" | "reveal_pii" | "add_note";
    reason?: string;
    amountInr?: number;
    assignTo?: string;
  };

  if (body.action === "reveal_pii") {
    const auth = await requireAdmin(request, "orders", "unmask_pii");
    if (!auth.ok) return auth.response;
    await ensureAdminSchema();
    const sql = getAdminSql();
    const rows = await sql`SELECT * FROM admin_ops_orders WHERE id = ${String(body.orderId || "")} LIMIT 1`;
    if (rows.length === 0) return NextResponse.json({ error: "Order not found." }, { status: 404 });
    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "pii_reveal_order",
      resource: "orders",
      entityId: String(body.orderId),
      reason: "Explicit Reveal Contact click",
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
    return NextResponse.json({ ok: true, order: formatOrder(rows[0], true) });
  }

  const auth = await requireAdmin(request, "orders", "update");
  if (!auth.ok) return auth.response;
  await ensureAdminSchema();
  await syncMarketplaceIntoAdminOps().catch(() => {});
  const sql = getAdminSql();

  const orderId = String(body.orderId || "").trim();
  const reason = String(body.reason || "").trim();
  const rows = await sql`SELECT * FROM admin_ops_orders WHERE id = ${orderId} LIMIT 1`;
  if (rows.length === 0) return NextResponse.json({ error: "Order not found." }, { status: 404 });
  const prev = rows[0];

  if (body.action === "cancel") {
    const timeline = [
      ...(Array.isArray(prev.timeline) ? prev.timeline : []),
      { status: "cancelled", at: new Date().toISOString(), by: auth.user.email, reason },
    ];
    let cancelledOrderPhone = "";
    await mutateMarketplace((latest) => {
      const target = latest.orders.find((o) => o.id === orderId);
      if (!target || target.orderStatus === "Cancelled" || target.orderStatus === "Rejected") {
        return latest;
      }
      cancelledOrderPhone = target.customerPhone;
      // Restore inventory atomically when cancelling a non-completed order
      const shouldRestore =
        target.orderStatus !== "Delivered" && target.orderStatus !== "Picked Up";
      const restoreMap = new Map<string, number>();
      if (shouldRestore) {
        for (const it of target.items || []) {
          restoreMap.set(it.productId, (restoreMap.get(it.productId) || 0) + Number(it.weightGrams || 0));
        }
      }
      return {
        ...latest,
        orders: latest.orders.map((o) =>
          o.id === orderId ? { ...o, orderStatus: "Cancelled" as const } : o
        ),
        products: shouldRestore
          ? latest.products.map((p) => {
              const back = restoreMap.get(p.id);
              if (!back) return p;
              const nextStock = Math.round(Number(p.stockGrams || 0) + back);
              return { ...p, stockGrams: nextStock, inStock: nextStock > 0 };
            })
          : latest.products,
      };
    });
    if (cancelledOrderPhone) {
      await reverseOrderRewardsIdempotent({
        orderId,
        customerPhone: cancelledOrderPhone,
        reason: reason || "Cancelled by admin",
        refundRatio: 1,
        actorUserId: auth.user.id,
      }).catch(() => {});
    }
    await sql`
      UPDATE admin_ops_orders
      SET order_status = 'cancelled', cancel_reason = ${reason || "Cancelled by admin"},
          timeline = ${JSON.stringify(timeline)}::jsonb, updated_at = NOW()
      WHERE id = ${orderId}
    `;
    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "order_cancel",
      resource: "orders",
      entityId: orderId,
      oldValue: { order_status: prev.order_status },
      newValue: { order_status: "cancelled" },
      reason,
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
  } else if (body.action === "refund_request") {
    const grandTotal = Number(prev.grand_total || 0);
    const amount = Math.min(grandTotal, Math.max(1, Number(body.amountInr || grandTotal || 0)));
    const existingRefs = await sql`
      SELECT COALESCE(SUM(amount_inr), 0)::float AS total_requested
      FROM admin_refund_requests
      WHERE order_id = ${orderId} AND status IN ('pending', 'approved', 'processed')
    `;
    const alreadyRequested = Number(existingRefs[0]?.total_requested || 0);
    if (alreadyRequested + amount > grandTotal + 0.01) {
      return NextResponse.json(
        {
          error: `Duplicate/excess refund blocked: ₹${alreadyRequested} already requested or refunded against ₹${grandTotal} order total.`,
        },
        { status: 409 }
      );
    }
    const refId = `ref_${crypto.randomUUID()}`;
    await sql`
      INSERT INTO admin_refund_requests (id, order_id, invoice_number, shop_id, shop_name, customer_name, amount_inr, reason, status, requested_by, is_demo)
      VALUES (${refId}, ${orderId}, ${String(prev.invoice_number)}, ${prev.shop_id ? String(prev.shop_id) : null}, ${String(prev.shop_name)}, ${String(prev.customer_name)}, ${amount}, ${reason || "Admin refund request"}, 'pending', ${auth.user.email}, ${Boolean(prev.is_demo)})
    `;
    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "order_refund_request",
      resource: "orders",
      entityId: orderId,
      newValue: { refundId: refId, amountInr: amount },
      reason,
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
  } else if (body.action === "reassign_support") {
    await sql`UPDATE admin_ops_orders SET assigned_support_to = ${body.assignTo || "customer_care"}, updated_at = NOW() WHERE id = ${orderId}`;
    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "order_reassign_support",
      resource: "orders",
      entityId: orderId,
      newValue: { assigned_support_to: body.assignTo || "customer_care" },
      reason,
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
  } else if (body.action === "add_note") {
    const notes = [
      { at: new Date().toISOString(), by: auth.user.email, text: reason },
      ...(Array.isArray(prev.notes) ? prev.notes : []),
    ];
    await sql`UPDATE admin_ops_orders SET notes = ${JSON.stringify(notes)}::jsonb, updated_at = NOW() WHERE id = ${orderId}`;
    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "order_note",
      resource: "orders",
      entityId: orderId,
      newValue: { note: reason },
      reason,
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
  }

  const updated = await sql`SELECT * FROM admin_ops_orders WHERE id = ${orderId} LIMIT 1`;
  return NextResponse.json({ ok: true, order: formatOrder(updated[0], false) });
}
