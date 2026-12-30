import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  computeDaysRemaining,
  deriveSubStatus,
  ensurePartnerOpsSchema,
  pushAppNotification,
} from "@/lib/partner-ops-db";
import { getAdminSql } from "@/lib/admin-db";
import { syncMarketplaceIntoAdminOps } from "@/lib/admin-sync";
import { getAuthenticatedOwner } from "@/lib/owner-auth";
import { readMarketplace } from "@/lib/marketplace";

export async function GET() {
  const state = await readMarketplace();
  const owner = await getAuthenticatedOwner(state);
  if (!owner) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  await ensurePartnerOpsSchema();
  await syncMarketplaceIntoAdminOps().catch(() => {});
  const sql = getAdminSql();

  const shopId = owner.shopId;
  const shopProductCount = (state.products || []).filter((p) => p.shopId === shopId).length;

  const [shopRows, allOffers, allMessages, reads, payments, complaints, reviews, notifications, availablePlans] =
    await Promise.all([
      sql`
        SELECT id, name, plan_type, sub_status, trial_started_at, trial_ends_at,
               current_period_start, current_period_end, next_payment_amount,
               deposit_amount_paid, grace_days, last_payment_at, is_lifetime_access,
               notification_credits
        FROM admin_ops_shops WHERE id = ${shopId} LIMIT 1
      `,
      sql`
        SELECT * FROM partner_offers
        WHERE is_active = TRUE AND valid_until >= NOW()
        ORDER BY created_at DESC
      `,
      sql`
        SELECT * FROM admin_messages
        ORDER BY created_at DESC
        LIMIT 50
      `,
      sql`SELECT message_id, read_at FROM admin_message_reads WHERE shop_id = ${shopId}`,
      sql`SELECT * FROM subscription_payments WHERE shop_id = ${shopId} ORDER BY created_at DESC LIMIT 30`,
      sql`
        SELECT id, shop_id, order_id, customer_name, customer_phone, category,
               description, photo_url, status, resolution_note, created_at, resolved_at
        FROM shop_complaints
        WHERE shop_id = ${shopId}
        ORDER BY created_at DESC
        LIMIT 40
      `,
      sql`
        SELECT id, shop_id, order_id, reviewer_type, reviewer_name, rating, comment, admin_reply, created_at
        FROM shop_reviews
        WHERE shop_id = ${shopId} AND is_public = TRUE
        ORDER BY created_at DESC
        LIMIT 40
      `,
      sql`
        SELECT * FROM app_notifications
        WHERE recipient_role = 'shop_owner' AND shop_id = ${shopId}
        ORDER BY created_at DESC
        LIMIT 30
      `,
      sql`
        SELECT id, name, price_inr, original_price_inr, discount_percent, duration_days,
               is_premium, billing_cycle, trial_days, commission_pct, max_products,
               badge_label, features
        FROM admin_plans
        WHERE active = TRUE
        ORDER BY is_premium ASC, price_inr ASC
      `,
    ]);

  const s = shopRows[0] || {
    id: shopId,
    name: owner.name,
    plan_type: "free_trial",
    sub_status: "trial",
    current_period_start: new Date().toISOString(),
    current_period_end: new Date(Date.now() + 14 * 86_400_000).toISOString(),
    next_payment_amount: 499,
    deposit_amount_paid: 0,
    grace_days: 2,
    is_lifetime_access: false,
    notification_credits: 100,
  };

  const effectiveStatus = deriveSubStatus({
    is_lifetime_access: Boolean(s.is_lifetime_access),
    sub_status: String(s.sub_status || "trial"),
    current_period_end: s.current_period_end ? String(s.current_period_end) : null,
    grace_days: Number(s.grace_days ?? 2),
  });
  const daysRemaining = computeDaysRemaining(
    s.current_period_end ? String(s.current_period_end) : null,
    Boolean(s.is_lifetime_access)
  );

  // Filter targeted offers strictly for this shop
  const offers = allOffers.filter((o) => {
    const scope = String(o.target_scope || "all");
    const ids = Array.isArray(o.target_shop_ids) ? (o.target_shop_ids as string[]) : [];
    if (scope === "all") return true;
    if (scope === "expired_only") return effectiveStatus === "expired" || effectiveStatus === "grace_period";
    if (scope === "trial_only") return effectiveStatus === "trial" || effectiveStatus === "expiring_soon";
    if (scope === "no_items_only") return shopProductCount === 0;
    if (scope === "selected_shops") return ids.includes(shopId);
    return false;
  });

  // Filter targeted messages + attach read status
  const readSet = new Set(reads.map((r) => String(r.message_id)));
  const messages = allMessages
    .filter((m) => {
      if (m.target_scope === "all") return true;
      const ids = Array.isArray(m.target_shop_ids) ? (m.target_shop_ids as string[]) : [];
      return ids.includes(shopId);
    })
    .map((m) => ({
      ...m,
      is_read: readSet.has(String(m.id)),
    }));

  return NextResponse.json({
    subscription: {
      ...s,
      effective_status: effectiveStatus,
      days_remaining: daysRemaining,
      item_count: shopProductCount,
    },
    offers: offers.map((o) => ({
      ...o,
      days_valid: computeDaysRemaining(o.valid_until ? String(o.valid_until) : null, false),
    })),
    availablePlans,
    messages,
    unreadMessages: messages.filter((m) => !m.is_read).length,
    payments,
    complaints,
    reviews,
    unreadNotifications: notifications.filter((n) => !n.is_read).length,
  });
}

export async function POST(request: Request) {
  const state = await readMarketplace();
  const owner = await getAuthenticatedOwner(state);
  if (!owner) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  await ensurePartnerOpsSchema();
  const sql = getAdminSql();
  const body = (await request.json()) as {
    action?: "submit_renewal_utr" | "mark_message_read";
    planType?: string;
    amount?: number;
    periodDays?: number;
    utrNumber?: string;
    screenshotUrl?: string;
    messageId?: string;
  };

  if (body.action === "submit_renewal_utr") {
    const utr = String(body.utrNumber || "").trim().toUpperCase();
    if (utr.length < 6) {
      return NextResponse.json(
        { error: "Please enter a valid UPI UTR / Transaction Reference ID (min 6 chars)." },
        { status: 400 }
      );
    }
    const myShop = state.shops.find((s) => s.id === owner.shopId);
    const id = `spay_${crypto.randomUUID()}`;
    const amount = Math.max(0, Number(body.amount || 499));
    const planType = String(body.planType || "monthly");
    const periodDays = Math.max(1, Math.round(Number(body.periodDays || 30)));

    await sql`
      INSERT INTO subscription_payments (
        id, shop_id, shop_name, plan_type, amount, period_days, utr_number, screenshot_url, status
      ) VALUES (
        ${id}, ${owner.shopId}, ${myShop?.name || owner.name}, ${planType},
        ${amount}, ${periodDays}, ${utr}, ${body.screenshotUrl?.trim() || null}, 'pending'
      )
    `;

    // Notify Super Admin in real time!
    await pushAppNotification({
      recipientRole: "super_admin",
      shopId: owner.shopId,
      title: `Pending Renewal Proof — ${myShop?.name || owner.name}`,
      body: `Submitted UTR ${utr} for ₹${amount} (${planType}). Tap to verify & activate.`,
      type: "payment",
      priority: "urgent",
      actionUrl: "/admin/payments",
    });

    return NextResponse.json({ ok: true, id });
  }

  if (body.action === "mark_message_read" && body.messageId) {
    await sql`
      INSERT INTO admin_message_reads (message_id, shop_id, read_at)
      VALUES (${body.messageId}, ${owner.shopId}, NOW())
      ON CONFLICT (message_id, shop_id) DO NOTHING
    `;
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
}
