import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  computeDaysRemaining,
  deriveSubStatus,
  ensurePartnerOpsSchema,
  pushAppNotification,
  suspendShopForUnpaidSubscription,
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
      | "set_end_date"
      | "cancel_sub"
      | "send_trial_over_alert"
      | "suspend_unpaid"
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
    endDate?: string;
    reason?: string;
    suspendImmediately?: boolean;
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

  if (body.action === "set_end_date") {
    const rawDate = String(body.endDate || "").trim();
    const parsed = new Date(rawDate.length === 10 ? `${rawDate}T23:59:59+05:30` : rawDate);
    if (!Number.isFinite(parsed.getTime())) {
      return NextResponse.json({ error: "Enter a valid subscription end date." }, { status: 400 });
    }
    const nextEnd = parsed.toISOString();
    const daysLeft = Math.ceil((parsed.getTime() - Date.now()) / 86_400_000);
    const nextStatus =
      daysLeft < 0 ? "expired" : daysLeft <= 3 ? "expiring_soon" : body.subStatus === "trial" ? "trial" : "active";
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
    await sql`
      UPDATE admin_subscriptions
      SET renewal_date = ${nextEnd}::timestamptz, updated_at = NOW()
      WHERE shop_id = ${shopId}
    `.catch(() => {});
    await pushAppNotification({
      recipientRole: "shop_owner",
      shopId,
      title: `Subscription End Date Updated`,
      body: `Your plan validity date is now ${parsed.toLocaleDateString("en-IN")} (${Math.max(0, daysLeft)} day(s) left).`,
      type: "subscription",
      priority: daysLeft <= 3 ? "urgent" : "normal",
      actionUrl: "/partner",
    });
    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "sub_set_end_date",
      resource: "shops",
      entityId: shopId,
      newValue: { endDate: nextEnd, daysLeft, nextStatus, planType: body.planType, nextPaymentAmount: body.nextPaymentAmount },
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
    return NextResponse.json({ ok: true, nextEnd, daysLeft, nextStatus });
  }

  if (body.action === "cancel_sub") {
    const reason = String(body.reason || "").trim() || "Cancelled by Super Admin";
    await sql`
      UPDATE admin_ops_shops
      SET sub_status = 'cancelled',
          subscription_status = 'cancelled',
          is_lifetime_access = FALSE,
          updated_at = NOW()
      WHERE id = ${shopId}
    `;
    await sql`
      UPDATE admin_subscriptions
      SET status = 'cancelled',
          notes = COALESCE(${reason}, notes),
          updated_at = NOW()
      WHERE shop_id = ${shopId}
    `.catch(() => {});
    if (body.suspendImmediately) {
      await suspendShopForUnpaidSubscription({
        shopId,
        reason: `Subscription cancelled: ${reason}. Pay Premium to reactivate your shop.`,
        actorEmail: auth.user.email,
      });
    } else {
      await pushAppNotification({
        recipientRole: "shop_owner",
        shopId,
        title: "Subscription Cancelled",
        body: `Your subscription was cancelled (${reason}). Choose a Premium plan to continue taking orders.`,
        type: "subscription",
        priority: "urgent",
        actionUrl: "/partner",
      });
    }
    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "sub_cancel",
      resource: "shops",
      entityId: shopId,
      reason,
      newValue: { status: "cancelled", suspendImmediately: Boolean(body.suspendImmediately) },
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "send_trial_over_alert") {
    const [shopRows, premRows] = await Promise.all([
      sql`SELECT id, name, next_payment_amount, current_period_end FROM admin_ops_shops WHERE id = ${shopId} LIMIT 1`,
      sql`SELECT * FROM admin_plans WHERE active = TRUE ORDER BY is_premium DESC, price_inr DESC LIMIT 1`,
    ]);
    const sr = shopRows[0];
    const prem = premRows[0];
    const origAmt = prem ? Number(prem.original_price_inr || prem.price_inr || 999) : Number(sr?.next_payment_amount || 999);
    const offerAmt =
      body.amount !== undefined && body.amount !== null
        ? Math.max(0, Number(body.amount))
        : prem
        ? Number(prem.price_inr || origAmt)
        : Number(sr?.next_payment_amount || 499);
    const planName = prem ? String(prem.name) : "Premium Plan";
    const durDays = prem ? Number(prem.duration_days || 30) : 30;
    const discPct = origAmt > offerAmt ? Math.round(((origAmt - offerAmt) / origAmt) * 100) : 0;
    const feats = prem && Array.isArray(prem.features) ? prem.features : [];
    const offerId = `pofr_trial_${crypto.randomUUID()}`;
    const msg =
      String(body.comment || "").trim() ||
      `Your free trial is over! Pay for ${planName} today to keep your shop live, keep accepting customer orders, and avoid automatic suspension.`;

    await sql`
      INSERT INTO partner_offers (
        id, title, message, badge_text, original_price, offer_price, discount_percent,
        discount_label, cta_label, cta_url, banner_theme, target_scope, target_shop_ids,
        valid_from, valid_until, is_active, is_dismissible, reminder_type,
        plan_id, plan_name, plan_duration_days, plan_features, days_remaining_override
      ) VALUES (
        ${offerId},
        'Trial Over — Pay Premium to Continue',
        ${msg},
        'TRIAL ENDED • ACTION REQUIRED',
        ${origAmt}, ${offerAmt}, ${discPct},
        ${discPct > 0 ? `${discPct}% OFF • Save ₹${Math.round(origAmt - offerAmt)}` : null},
        'Pay Premium & Continue',
        '/partner',
        'gold',
        'selected_shops',
        ${JSON.stringify([shopId])}::jsonb,
        NOW(),
        NOW() + INTERVAL '7 days',
        TRUE,
        FALSE,
        'last_reminder',
        ${prem?.id ? String(prem.id) : null},
        ${planName},
        ${durDays},
        ${JSON.stringify(feats)}::jsonb,
        0
      )
    `;

    await pushAppNotification({
      recipientRole: "shop_owner",
      shopId,
      title: "🚨 Trial Over — Pay Premium to Continue!",
      body: `${msg} Special offer: ₹${offerAmt} (${durDays} days). Unpaid shops will be suspended automatically.`,
      type: "subscription",
      priority: "urgent",
      actionUrl: "/partner",
    });

    await sql`
      INSERT INTO admin_messages (
        id, sender_id, sender_email, target_scope, target_shop_ids, title, body,
        category, priority, cta_url, sent_count
      ) VALUES (
        ${`msg_${crypto.randomUUID()}`}, ${auth.user.id}, ${auth.user.email},
        'selected_shops', ${JSON.stringify([shopId])}::jsonb,
        'Trial Over — Pay Premium to Continue',
        ${`${msg}\n\nPlan: ${planName} (${durDays}d) — ₹${offerAmt}`},
        'subscription', 'urgent', '/partner', 1
      )
    `;

    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "sub_trial_over_alert",
      resource: "shops",
      entityId: shopId,
      newValue: { planName, offerAmt, durDays },
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
    return NextResponse.json({ ok: true, offerId, planName, offerAmt });
  }

  if (body.action === "suspend_unpaid") {
    const reason =
      String(body.reason || "").trim() ||
      "Unpaid after free trial / subscription expiry. Pay Premium to reactivate your shop.";
    await suspendShopForUnpaidSubscription({
      shopId,
      reason,
      actorEmail: auth.user.email,
    });
    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "shop_suspend_unpaid",
      resource: "shops",
      entityId: shopId,
      reason,
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
    return NextResponse.json({ ok: true });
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
