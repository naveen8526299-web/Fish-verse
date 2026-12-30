import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  computeDaysRemaining,
  deriveSubStatus,
  ensurePartnerOpsSchema,
  pushAppNotification,
} from "@/lib/partner-ops-db";
import { getAdminSql } from "@/lib/admin-db";
import { requireAdmin, writeAuditLog } from "@/lib/admin-auth";
import { syncMarketplaceIntoAdminOps } from "@/lib/admin-sync";
import { readMarketplace } from "@/lib/marketplace";

export async function GET(request: Request) {
  const auth = await requireAdmin(request, "shops", "view");
  if (!auth.ok) return auth.response;

  await ensurePartnerOpsSchema();
  await syncMarketplaceIntoAdminOps().catch(() => {});
  const sql = getAdminSql();
  const mp = await readMarketplace();

  const url = new URL(request.url);
  const detailShopId = url.searchParams.get("shopId");

  if (detailShopId) {
    const [shopRows, payments, complaints, reviews] = await Promise.all([
      sql`SELECT * FROM admin_ops_shops WHERE id = ${detailShopId} LIMIT 1`,
      sql`SELECT * FROM subscription_payments WHERE shop_id = ${detailShopId} ORDER BY created_at DESC LIMIT 30`,
      sql`SELECT * FROM shop_complaints WHERE shop_id = ${detailShopId} ORDER BY created_at DESC LIMIT 50`,
      sql`SELECT * FROM shop_reviews WHERE shop_id = ${detailShopId} ORDER BY created_at DESC LIMIT 50`,
    ]);
    const liveShop = mp.shops.find((s) => s.id === detailShopId) || null;
    const liveProducts = (mp.products || []).filter((p) => p.shopId === detailShopId);
    const liveOrders = (mp.orders || []).filter((o) => o.shopId === detailShopId);
    return NextResponse.json({
      shop: shopRows[0] || null,
      liveShop,
      products: liveProducts,
      ordersCount: liveOrders.length,
      ordersRevenue: liveOrders.reduce((s, o) => s + (o.grandTotal || 0), 0),
      payments,
      complaints,
      reviews,
    });
  }

  const [shopRows, complaintCounts, reviewStats, pendingPayments] = await Promise.all([
    sql`SELECT * FROM admin_ops_shops WHERE is_demo = FALSE ORDER BY created_at DESC`,
    sql`SELECT shop_id, COUNT(*) FILTER (WHERE status IN ('open','in_progress'))::int AS open_cnt FROM shop_complaints GROUP BY shop_id`,
    sql`
      SELECT shop_id,
             ROUND(AVG(rating) FILTER (WHERE reviewer_type = 'customer'), 1)::float AS cust_avg,
             ROUND(AVG(rating) FILTER (WHERE reviewer_type = 'admin_quality_check'), 1)::float AS admin_avg
      FROM shop_reviews GROUP BY shop_id
    `,
    sql`SELECT COUNT(*)::int AS cnt FROM subscription_payments WHERE status = 'pending'`,
  ]);

  const complaintMap = new Map(complaintCounts.map((c) => [String(c.shop_id), Number(c.open_cnt || 0)]));
  const reviewMap = new Map(
    reviewStats.map((r) => [String(r.shop_id), { custAvg: r.cust_avg, adminAvg: r.admin_avg }])
  );

  const productsByShop = new Map<string, number>();
  const lastPriceUpdateByShop = new Map<string, string>();
  for (const p of mp.products || []) {
    productsByShop.set(p.shopId, (productsByShop.get(p.shopId) || 0) + 1);
    const ts = (p as unknown as { updatedAt?: string }).updatedAt || "";
    if (ts && (!lastPriceUpdateByShop.get(p.shopId) || ts > lastPriceUpdateByShop.get(p.shopId)!)) {
      lastPriceUpdateByShop.set(p.shopId, ts);
    }
  }

  const enriched = shopRows.map((s) => {
    const sid = String(s.id);
    const live = mp.shops.find((ms) => ms.id === sid);
    const effectiveSub = deriveSubStatus({
      is_lifetime_access: Boolean(s.is_lifetime_access),
      sub_status: String(s.sub_status || "trial"),
      current_period_end: s.current_period_end ? String(s.current_period_end) : null,
      grace_days: Number(s.grace_days ?? 2),
    });
    const daysLeft = computeDaysRemaining(
      s.current_period_end ? String(s.current_period_end) : null,
      Boolean(s.is_lifetime_access)
    );
    const itemCount = productsByShop.get(sid) || 0;
    const rev = reviewMap.get(sid);
    return {
      ...s,
      is_open: live ? Boolean(live.isOpen) : Boolean(s.is_online),
      shop_categories: live?.shopCategories && live.shopCategories.length > 0 ? live.shopCategories : ["fish"],
      halal_certified: Boolean(live?.halalCertified),
      item_count: itemCount,
      last_price_update: lastPriceUpdateByShop.get(sid) || s.last_price_update_at || null,
      effective_sub_status: effectiveSub,
      days_remaining: daysLeft,
      open_complaints: complaintMap.get(sid) || 0,
      customer_rating_avg: rev?.custAvg ?? Number(s.rating || 0),
      admin_quality_avg: rev?.adminAvg ?? null,
    };
  });

  const kpis = {
    total: enriched.length,
    openNow: enriched.filter((s) => s.is_open).length,
    closedNow: enriched.filter((s) => !s.is_open).length,
    noItems: enriched.filter((s) => s.item_count === 0).length,
    trialOrActive: enriched.filter((s) => s.effective_sub_status === "trial" || s.effective_sub_status === "active" || s.effective_sub_status === "lifetime").length,
    expiringSoon: enriched.filter((s) => s.effective_sub_status === "expiring_soon").length,
    expired: enriched.filter((s) => s.effective_sub_status === "expired" || s.effective_sub_status === "grace_period").length,
    pendingRenewals: Number(pendingPayments[0]?.cnt || 0),
    openComplaints: enriched.reduce((sum, s) => sum + s.open_complaints, 0),
  };

  return NextResponse.json({ shops: enriched, kpis });
}

export async function POST(request: Request) {
  const auth = await requireAdmin(request, "shops", "update");
  if (!auth.ok) return auth.response;
  await ensurePartnerOpsSchema();
  const sql = getAdminSql();

  const body = (await request.json()) as {
    action?:
      | "extend_sub"
      | "set_exact_days"
      | "set_lifetime"
      | "update_sub"
      | "record_offline_payment"
      | "topup_credits"
      | "send_items_reminder"
      | "add_quality_rating"
      | "delete_review"
      | "save_private_note"
      | "reply_review";
    shopId?: string;
    days?: number;
    planType?: string;
    subStatus?: string;
    nextPaymentAmount?: number;
    graceDays?: number;
    amount?: number;
    utrRef?: string;
    creditsDelta?: number;
    rating?: number;
    comment?: string;
    isPublic?: boolean;
    reviewId?: string;
    reply?: string;
    note?: string;
  };

  const shopId = String(body.shopId || "").trim();
  if (!shopId && body.action !== "delete_review" && body.action !== "reply_review") {
    return NextResponse.json({ error: "shopId required." }, { status: 400 });
  }

  if (body.action === "extend_sub") {
    const days = Math.max(1, Math.round(Number(body.days || 30)));
    const rows = await sql`SELECT current_period_end, name FROM admin_ops_shops WHERE id = ${shopId} LIMIT 1`;
    const cur = rows[0]?.current_period_end ? new Date(String(rows[0].current_period_end)).getTime() : Date.now();
    const nextEnd = new Date((cur > Date.now() ? cur : Date.now()) + days * 86_400_000).toISOString();
    await sql`
      UPDATE admin_ops_shops
      SET current_period_end = ${nextEnd}::timestamptz,
          sub_status = 'active',
          is_lifetime_access = FALSE,
          updated_at = NOW()
      WHERE id = ${shopId}
    `;
    await pushAppNotification({
      recipientRole: "shop_owner",
      shopId,
      title: `Plan Extended +${days} Days!`,
      body: `Your FissoFish subscription is now valid until ${new Date(nextEnd).toLocaleDateString("en-IN")}.`,
      type: "subscription",
      priority: "urgent",
      actionUrl: "/partner",
    });
    await writeAuditLog({
      actorUserId: auth.user.id, actorEmail: auth.user.email, actorRole: auth.user.role,
      action: "sub_extend", resource: "shops", entityId: shopId,
      newValue: { days, nextEnd }, ipAddress: auth.ip, userAgent: auth.userAgent,
    });
    return NextResponse.json({ ok: true, nextEnd });
  }

  if (body.action === "set_exact_days") {
    const days = Math.max(0, Math.round(Number(body.days ?? 0)));
    const nextEnd = new Date(Date.now() + days * 86_400_000).toISOString();
    const nextStatus =
      days === 0
        ? "expired"
        : days <= 3
        ? "expiring_soon"
        : body.subStatus === "trial"
        ? "trial"
        : "active";
    await sql`
      UPDATE admin_ops_shops
      SET current_period_end = ${nextEnd}::timestamptz,
          sub_status = ${nextStatus},
          plan_type = COALESCE(${body.planType || null}, plan_type),
          next_payment_amount = COALESCE(${body.nextPaymentAmount ?? null}, next_payment_amount),
          grace_days = COALESCE(${body.graceDays ?? null}, grace_days),
          is_lifetime_access = FALSE,
          updated_at = NOW()
      WHERE id = ${shopId}
    `;
    await pushAppNotification({
      recipientRole: "shop_owner",
      shopId,
      title: days === 0 ? "Subscription Expired — Please Renew" : `Subscription Updated (${days} Days Left)`,
      body:
        days === 0
          ? "Your plan period has ended. Open Fisso Partner to renew and keep receiving orders."
          : `Your plan now has ${days} day(s) remaining (valid until ${new Date(nextEnd).toLocaleDateString("en-IN")}).`,
      type: "subscription",
      priority: days <= 3 ? "urgent" : "normal",
      actionUrl: "/partner",
    });
    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "sub_set_exact_days",
      resource: "shops",
      entityId: shopId,
      newValue: { days, nextEnd, nextStatus, nextPaymentAmount: body.nextPaymentAmount, planType: body.planType },
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
    return NextResponse.json({ ok: true, nextEnd, nextStatus, days });
  }

  if (body.action === "set_lifetime") {
    await sql`
      UPDATE admin_ops_shops
      SET plan_type = 'christmas_lifetime', sub_status = 'lifetime',
          is_lifetime_access = TRUE, next_payment_amount = 0,
          current_period_end = '2099-12-31T23:59:59Z'::timestamptz, updated_at = NOW()
      WHERE id = ${shopId}
    `;
    await pushAppNotification({
      recipientRole: "shop_owner",
      shopId,
      title: "🎉 Lifetime Core Access Enabled!",
      body: "Your shop now has Lifetime Core Access (₹0/month).",
      type: "subscription",
      priority: "urgent",
      actionUrl: "/partner",
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "update_sub") {
    await sql`
      UPDATE admin_ops_shops
      SET plan_type = COALESCE(${body.planType || null}, plan_type),
          sub_status = COALESCE(${body.subStatus || null}, sub_status),
          next_payment_amount = COALESCE(${body.nextPaymentAmount ?? null}, next_payment_amount),
          grace_days = COALESCE(${body.graceDays ?? null}, grace_days),
          is_lifetime_access = CASE WHEN ${body.subStatus === "lifetime"} THEN TRUE WHEN ${body.subStatus === "active" || body.subStatus === "expired" || body.subStatus === "trial"} THEN FALSE ELSE is_lifetime_access END,
          updated_at = NOW()
      WHERE id = ${shopId}
    `;
    return NextResponse.json({ ok: true });
  }

  if (body.action === "record_offline_payment") {
    const amt = Math.max(0, Number(body.amount || 0));
    const days = Math.max(1, Math.round(Number(body.days || 30)));
    const id = `spay_${crypto.randomUUID()}`;
    const sRows = await sql`SELECT name, current_period_end FROM admin_ops_shops WHERE id = ${shopId} LIMIT 1`;
    const cur = sRows[0]?.current_period_end ? new Date(String(sRows[0].current_period_end)).getTime() : Date.now();
    const nextEnd = new Date((cur > Date.now() ? cur : Date.now()) + days * 86_400_000).toISOString();
    await sql`
      INSERT INTO subscription_payments (id, shop_id, shop_name, plan_type, amount, period_days, utr_number, status, admin_note, verified_at, verified_by)
      VALUES (${id}, ${shopId}, ${String(sRows[0]?.name || "")}, ${body.planType || "monthly"}, ${amt}, ${days}, ${body.utrRef || `CASH-${Date.now().toString(36).toUpperCase()}`}, 'approved', 'Offline payment recorded by admin', NOW(), ${auth.user.email})
    `;
    await sql`
      UPDATE admin_ops_shops
      SET sub_status = 'active', current_period_end = ${nextEnd}::timestamptz,
          deposit_amount_paid = COALESCE(deposit_amount_paid, 0) + ${amt},
          last_payment_at = NOW(), updated_at = NOW()
      WHERE id = ${shopId}
    `;
    await pushAppNotification({
      recipientRole: "shop_owner",
      shopId,
      title: `Payment Recorded — ₹${amt}`,
      body: `Offline payment verified by FissoFish Ops. Valid until ${new Date(nextEnd).toLocaleDateString("en-IN")}.`,
      type: "payment",
      priority: "urgent",
      actionUrl: "/partner",
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "topup_credits") {
    const delta = Math.round(Number(body.creditsDelta || 0));
    if (!delta) return NextResponse.json({ error: "Enter credit amount." }, { status: 400 });
    await sql`
      UPDATE admin_ops_shops
      SET notification_credits = GREATEST(0, COALESCE(notification_credits, 0) + ${delta}), updated_at = NOW()
      WHERE id = ${shopId}
    `;
    await pushAppNotification({
      recipientRole: "shop_owner",
      shopId,
      title: `Notification Credits +${delta}`,
      body: `FissoFish Ops added ${delta} SMS/WhatsApp alert credits to your shop account.`,
      type: "subscription",
      priority: "normal",
      actionUrl: "/partner",
    });
    await writeAuditLog({
      actorUserId: auth.user.id, actorEmail: auth.user.email, actorRole: auth.user.role,
      action: "credits_topup", resource: "shops", entityId: shopId,
      newValue: { delta }, ipAddress: auth.ip, userAgent: auth.userAgent,
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "send_items_reminder") {
    await pushAppNotification({
      recipientRole: "shop_owner",
      shopId,
      title: "Add Your Fish Items & Today's Prices!",
      body: "Customers nearby are searching for fresh fish. Add your items and rates now to start receiving orders.",
      type: "no_items",
      priority: "urgent",
      actionUrl: "/partner",
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "add_quality_rating") {
    const id = `rev_${crypto.randomUUID()}`;
    const rating = Math.min(5, Math.max(1, Math.round(Number(body.rating || 5))));
    await sql`
      INSERT INTO shop_reviews (id, shop_id, reviewer_type, reviewer_name, rating, comment, is_public)
      VALUES (${id}, ${shopId}, 'admin_quality_check', 'FissoFish Team Check', ${rating}, ${body.comment?.trim() || null}, ${body.isPublic !== false})
    `;
    return NextResponse.json({ ok: true, id });
  }

  if (body.action === "delete_review" && body.reviewId) {
    await sql`DELETE FROM shop_reviews WHERE id = ${body.reviewId}`;
    return NextResponse.json({ ok: true });
  }

  if (body.action === "reply_review" && body.reviewId) {
    await sql`UPDATE shop_reviews SET admin_reply = ${body.reply?.trim() || null} WHERE id = ${body.reviewId}`;
    return NextResponse.json({ ok: true });
  }

  if (body.action === "save_private_note") {
    await sql`UPDATE admin_ops_shops SET admin_private_notes = ${body.note || ""}, updated_at = NOW() WHERE id = ${shopId}`;
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unsupported shop-ops action." }, { status: 400 });
}
