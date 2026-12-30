import crypto from "node:crypto";
import { ensureAdminSchema, getAdminSql } from "@/lib/admin-db";

let partnerOpsInitialized = false;
let partnerOpsPromise: Promise<void> | null = null;

/**
 * Ensures all Subscription Tracking, Partner Offers, Direct/Broadcast Messaging,
 * Complaints, Quality Ratings, and Real-Time Notification tables exist in Neon Postgres.
 * Safe and idempotent to call across serverless cold starts.
 */
export async function ensurePartnerOpsSchema(): Promise<void> {
  if (partnerOpsInitialized) return;
  if (partnerOpsPromise) return partnerOpsPromise;

  partnerOpsPromise = (async () => {
    const sql = getAdminSql();
    try {
      const probe = await sql`
        SELECT
          (to_regclass('public.app_notifications') IS NOT NULL) AS has_notifs,
          EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'app_notifications' AND column_name = 'event_key'
          ) AS has_event_key,
          EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'admin_ops_shops' AND column_name = 'last_price_update_at'
          ) AS has_shop_cols,
          EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'partner_offers' AND column_name = 'reminder_type'
          ) AS has_offer_cols,
          EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'admin_plans' AND column_name = 'discount_percent'
          ) AS has_plan_discount
      `;
      const r = probe[0] as {
        has_notifs?: boolean;
        has_event_key?: boolean;
        has_shop_cols?: boolean;
        has_offer_cols?: boolean;
        has_plan_discount?: boolean;
      } | undefined;
      if (r?.has_notifs && r?.has_event_key && r?.has_shop_cols && r?.has_offer_cols && r?.has_plan_discount) {
        partnerOpsInitialized = true;
        return;
      }
    } catch {
      // Fall through to full idempotent init
    }

    await ensureAdminSchema();

  // 1. Extend admin_ops_shops with full subscription tracking & credits
  await sql`ALTER TABLE admin_ops_shops ADD COLUMN IF NOT EXISTS plan_type TEXT NOT NULL DEFAULT 'free_trial'`;
  await sql`ALTER TABLE admin_ops_shops ADD COLUMN IF NOT EXISTS sub_status TEXT NOT NULL DEFAULT 'trial'`;
  await sql`ALTER TABLE admin_ops_shops ADD COLUMN IF NOT EXISTS trial_started_at TIMESTAMPTZ DEFAULT NOW()`;
  await sql`ALTER TABLE admin_ops_shops ADD COLUMN IF NOT EXISTS trial_ends_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '14 days')`;
  await sql`ALTER TABLE admin_ops_shops ADD COLUMN IF NOT EXISTS current_period_start TIMESTAMPTZ DEFAULT NOW()`;
  await sql`ALTER TABLE admin_ops_shops ADD COLUMN IF NOT EXISTS current_period_end TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '14 days')`;
  await sql`ALTER TABLE admin_ops_shops ADD COLUMN IF NOT EXISTS next_payment_amount DOUBLE PRECISION NOT NULL DEFAULT 499`;
  await sql`ALTER TABLE admin_ops_shops ADD COLUMN IF NOT EXISTS deposit_amount_paid DOUBLE PRECISION NOT NULL DEFAULT 0`;
  await sql`ALTER TABLE admin_ops_shops ADD COLUMN IF NOT EXISTS grace_days INT NOT NULL DEFAULT 2`;
  await sql`ALTER TABLE admin_ops_shops ADD COLUMN IF NOT EXISTS last_payment_at TIMESTAMPTZ`;
  await sql`ALTER TABLE admin_ops_shops ADD COLUMN IF NOT EXISTS is_lifetime_access BOOLEAN NOT NULL DEFAULT FALSE`;
  await sql`ALTER TABLE admin_ops_shops ADD COLUMN IF NOT EXISTS notification_credits INT NOT NULL DEFAULT 100`;
  await sql`ALTER TABLE admin_ops_shops ADD COLUMN IF NOT EXISTS admin_private_notes TEXT`;
  await sql`ALTER TABLE admin_ops_shops ADD COLUMN IF NOT EXISTS last_price_update_at TIMESTAMPTZ`;

  // 2. Subscription payments (UTR renewal proofs + offline payments)
  await sql`
    CREATE TABLE IF NOT EXISTS subscription_payments (
      id TEXT PRIMARY KEY,
      shop_id TEXT NOT NULL,
      shop_name TEXT NOT NULL DEFAULT '',
      plan_type TEXT NOT NULL DEFAULT 'monthly',
      amount DOUBLE PRECISION NOT NULL DEFAULT 0,
      period_days INT NOT NULL DEFAULT 30,
      utr_number TEXT NOT NULL,
      screenshot_url TEXT,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
      admin_note TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      verified_at TIMESTAMPTZ,
      verified_by TEXT
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS idx_sub_pay_shop ON subscription_payments (shop_id, created_at DESC)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_sub_pay_status ON subscription_payments (status, created_at DESC)`;

  // 3. Partner Offers & Promotional Banners pushed by Super Admin
  await sql`
    CREATE TABLE IF NOT EXISTS partner_offers (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      badge_text TEXT DEFAULT 'SPECIAL OFFER',
      original_price DOUBLE PRECISION,
      offer_price DOUBLE PRECISION,
      discount_label TEXT,
      cta_label TEXT DEFAULT 'Claim Offer',
      cta_url TEXT,
      banner_theme TEXT NOT NULL DEFAULT 'gold' CHECK (banner_theme IN ('gold','emerald','ocean','urgent')),
      target_scope TEXT NOT NULL DEFAULT 'all'
        CHECK (target_scope IN ('all','expired_only','trial_only','no_items_only','selected_shops')),
      target_shop_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
      valid_from TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      valid_until TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '7 days'),
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      is_dismissible BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`ALTER TABLE partner_offers ADD COLUMN IF NOT EXISTS reminder_type TEXT NOT NULL DEFAULT 'offer'`;
  await sql`ALTER TABLE partner_offers ADD COLUMN IF NOT EXISTS plan_id TEXT`;
  await sql`ALTER TABLE partner_offers ADD COLUMN IF NOT EXISTS plan_name TEXT`;
  await sql`ALTER TABLE partner_offers ADD COLUMN IF NOT EXISTS plan_duration_days INT`;
  await sql`ALTER TABLE partner_offers ADD COLUMN IF NOT EXISTS plan_features JSONB NOT NULL DEFAULT '[]'::jsonb`;
  await sql`ALTER TABLE partner_offers ADD COLUMN IF NOT EXISTS discount_percent DOUBLE PRECISION`;
  await sql`ALTER TABLE partner_offers ADD COLUMN IF NOT EXISTS days_remaining_override INT`;

  await sql`ALTER TABLE admin_plans ADD COLUMN IF NOT EXISTS original_price_inr DOUBLE PRECISION`;
  await sql`ALTER TABLE admin_plans ADD COLUMN IF NOT EXISTS discount_percent DOUBLE PRECISION NOT NULL DEFAULT 0`;
  await sql`ALTER TABLE admin_plans ADD COLUMN IF NOT EXISTS duration_days INT NOT NULL DEFAULT 30`;
  await sql`ALTER TABLE admin_plans ADD COLUMN IF NOT EXISTS is_premium BOOLEAN NOT NULL DEFAULT FALSE`;

  // 4. Direct & Broadcast Messages + Read Tracking
  await sql`
    CREATE TABLE IF NOT EXISTS admin_messages (
      id TEXT PRIMARY KEY,
      sender_id TEXT,
      sender_email TEXT,
      target_scope TEXT NOT NULL DEFAULT 'all' CHECK (target_scope IN ('all','selected_shops')),
      target_shop_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'announcement'
        CHECK (category IN ('announcement','offer','subscription','items_reminder','complaint')),
      priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('normal','urgent')),
      cta_url TEXT,
      sent_count INT NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS admin_message_reads (
      message_id TEXT NOT NULL,
      shop_id TEXT NOT NULL,
      read_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (message_id, shop_id)
    )
  `;

  // 5. Shop Complaints
  await sql`
    CREATE TABLE IF NOT EXISTS shop_complaints (
      id TEXT PRIMARY KEY,
      shop_id TEXT NOT NULL,
      shop_name TEXT NOT NULL DEFAULT '',
      order_id TEXT,
      customer_name TEXT NOT NULL,
      customer_phone TEXT,
      category TEXT NOT NULL DEFAULT 'other'
        CHECK (category IN ('quality','weight','delay','payment','behaviour','app_issue','other')),
      description TEXT NOT NULL,
      photo_url TEXT,
      status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','in_progress','resolved','closed')),
      resolution_note TEXT,
      admin_internal_note TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      resolved_at TIMESTAMPTZ
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS idx_shop_complaints_shop ON shop_complaints (shop_id, status, created_at DESC)`;

  // 6. Shop Reviews (separate real customer reviews vs FissoFish Quality Check)
  await sql`
    CREATE TABLE IF NOT EXISTS shop_reviews (
      id TEXT PRIMARY KEY,
      shop_id TEXT NOT NULL,
      order_id TEXT,
      reviewer_type TEXT NOT NULL DEFAULT 'customer'
        CHECK (reviewer_type IN ('customer','admin_quality_check')),
      reviewer_name TEXT NOT NULL,
      rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
      comment TEXT,
      is_public BOOLEAN NOT NULL DEFAULT TRUE,
      admin_reply TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS idx_shop_reviews_shop ON shop_reviews (shop_id, is_public, created_at DESC)`;

  // 7. Real-Time App Notifications
  await sql`
    CREATE TABLE IF NOT EXISTS app_notifications (
      id TEXT PRIMARY KEY,
      recipient_role TEXT NOT NULL CHECK (recipient_role IN ('shop_owner','super_admin')),
      shop_id TEXT,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'message'
        CHECK (type IN ('subscription','offer','message','complaint','new_order','payment','no_items')),
      priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('normal','urgent')),
      action_url TEXT,
      event_key TEXT,
      is_read BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`ALTER TABLE app_notifications ADD COLUMN IF NOT EXISTS event_key TEXT`;
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS idx_app_notifs_event_key ON app_notifications (event_key) WHERE event_key IS NOT NULL`;
  await sql`CREATE INDEX IF NOT EXISTS idx_app_notifs_role ON app_notifications (recipient_role, shop_id, is_read, created_at DESC)`;

  partnerOpsInitialized = true;
  })().catch((err) => {
    partnerOpsPromise = null;
    throw err;
  });

  return partnerOpsPromise;
}

export async function pushAppNotification(params: {
  recipientRole: "shop_owner" | "super_admin";
  shopId?: string | null;
  title: string;
  body: string;
  type: "subscription" | "offer" | "message" | "complaint" | "new_order" | "payment" | "no_items";
  priority?: "normal" | "urgent";
  actionUrl?: string | null;
  eventKey?: string | null;
}): Promise<string | null> {
  await ensurePartnerOpsSchema();
  const sql = getAdminSql();
  const id = `ntf_${crypto.randomUUID()}`;
  const eventKey = params.eventKey?.trim() || null;
  if (eventKey) {
    const inserted = await sql`
      INSERT INTO app_notifications (
        id, recipient_role, shop_id, title, body, type, priority, action_url, event_key, is_read
      ) VALUES (
        ${id}, ${params.recipientRole}, ${params.shopId || null},
        ${params.title.slice(0, 140)}, ${params.body.slice(0, 800)},
        ${params.type}, ${params.priority || "normal"}, ${params.actionUrl || null}, ${eventKey}, FALSE
      )
      ON CONFLICT (event_key) WHERE event_key IS NOT NULL DO NOTHING
      RETURNING id
    `;
    return inserted[0]?.id ? String(inserted[0].id) : null;
  }
  await sql`
    INSERT INTO app_notifications (
      id, recipient_role, shop_id, title, body, type, priority, action_url, is_read
    ) VALUES (
      ${id}, ${params.recipientRole}, ${params.shopId || null},
      ${params.title.slice(0, 140)}, ${params.body.slice(0, 800)},
      ${params.type}, ${params.priority || "normal"}, ${params.actionUrl || null}, FALSE
    )
  `;
  return id;
}

export function computeDaysRemaining(periodEnd?: string | Date | null, isLifetime?: boolean): number | null {
  if (isLifetime) return null;
  if (!periodEnd) return 0;
  const endMs = new Date(periodEnd).getTime();
  if (!Number.isFinite(endMs)) return 0;
  return Math.ceil((endMs - Date.now()) / 86_400_000);
}

export function deriveSubStatus(row: {
  is_lifetime_access?: boolean;
  sub_status?: string;
  current_period_end?: string | Date | null;
  grace_days?: number;
}): "lifetime" | "paused" | "cancelled" | "trial" | "active" | "expiring_soon" | "grace_period" | "expired" {
  if (row.is_lifetime_access || row.sub_status === "lifetime") return "lifetime";
  if (row.sub_status === "paused") return "paused";
  if (row.sub_status === "cancelled") return "cancelled";
  const days = computeDaysRemaining(row.current_period_end, false);
  const grace = Number(row.grace_days ?? 2);
  if (days === null) return "lifetime";
  if (days < -grace) return "expired";
  if (days < 0) return "grace_period";
  if (days <= 3) return "expiring_soon";
  if (row.sub_status === "trial") return "trial";
  return "active";
}

/**
 * Suspends a shop in both Neon admin_ops_shops AND live fv_marketplace_state
 * when a trial/subscription remains unpaid past the grace period (or by admin action).
 */
export async function suspendShopForUnpaidSubscription(params: {
  shopId: string;
  reason: string;
  actorEmail?: string;
  eventKey?: string;
}): Promise<{ suspended: boolean }> {
  await ensurePartnerOpsSchema();
  const sql = getAdminSql();
  const cleanReason = params.reason.trim() || "Subscription expired and unpaid — pay Premium to reactivate.";

  const rows = await sql`
    SELECT id, name, status, next_payment_amount
    FROM admin_ops_shops
    WHERE id = ${params.shopId}
    LIMIT 1
  `;
  const shopRow = rows[0];
  if (!shopRow || shopRow.status === "rejected") {
    return { suspended: false };
  }

  await sql`
    UPDATE admin_ops_shops
    SET status = 'suspended',
        subscription_status = 'past_due',
        is_online = FALSE,
        updated_at = NOW()
    WHERE id = ${params.shopId}
  `;

  try {
    const { mutateMarketplace } = await import("@/lib/marketplace");
    await mutateMarketplace((latest) => ({
      ...latest,
      shops: latest.shops.map((s) =>
        s.id === params.shopId
          ? {
              ...s,
              status: "suspended" as const,
              isOpen: false,
              openMode: "force_closed" as const,
              closedReason: cleanReason,
              lastStatusChangedAt: new Date().toISOString(),
              lastStatusChangedBy: params.actorEmail || "system:expiry-cron",
            }
          : s
      ),
    }));
  } catch {
    // Marketplace state sync best-effort if running outside full env
  }

  const offerId = `pofr_susp_${params.shopId.slice(0, 12)}_${new Date().toISOString().slice(0, 10)}`;
  const amt = Number(shopRow.next_payment_amount || 499);
  await sql`
    INSERT INTO partner_offers (
      id, title, message, badge_text, offer_price, cta_label, cta_url,
      banner_theme, target_scope, target_shop_ids, valid_from, valid_until,
      is_active, is_dismissible, reminder_type, days_remaining_override
    ) VALUES (
      ${offerId},
      'Shop Suspended — Pay Premium to Reactivate',
      ${cleanReason},
      'SUSPENDED • UNPAID',
      ${amt},
      'Pay Premium & Reactivate',
      '/partner',
      'urgent',
      'selected_shops',
      ${JSON.stringify([params.shopId])}::jsonb,
      NOW(),
      NOW() + INTERVAL '14 days',
      TRUE,
      FALSE,
      'expired_reactivate',
      0
    )
    ON CONFLICT (id) DO NOTHING
  `;

  await pushAppNotification({
    recipientRole: "shop_owner",
    shopId: params.shopId,
    title: "Shop Suspended — Pay Premium to Continue",
    body: `${cleanReason} Next payable: ₹${amt}. Open Partner Portal to choose a plan & submit payment proof.`,
    type: "subscription",
    priority: "urgent",
    actionUrl: "/partner",
    eventKey: params.eventKey || null,
  });

  return { suspended: true };
}

/**
 * Deduplicated daily check: sends trial/expiry reminders and auto-suspends
 * shops whose subscription/trial remained unpaid beyond grace_days.
 */
export async function checkExpiringSubscriptionsAndNudges(): Promise<{
  checked: number;
  alertsCreated: number;
  autoSuspended: number;
}> {
  await ensurePartnerOpsSchema();
  const sql = getAdminSql();
  const shops = await sql`
    SELECT id, name, status, current_period_end, next_payment_amount, sub_status,
           grace_days, is_lifetime_access, total_orders
    FROM admin_ops_shops
    WHERE is_demo = FALSE
  `;

  let alertsCreated = 0;
  let autoSuspended = 0;
  const todayIso = new Date().toISOString().slice(0, 10);

  for (const s of shops) {
    if (s.is_lifetime_access) continue;
    const derived = deriveSubStatus({
      is_lifetime_access: Boolean(s.is_lifetime_access),
      sub_status: String(s.sub_status || "trial"),
      current_period_end: s.current_period_end ? String(s.current_period_end) : null,
      grace_days: Number(s.grace_days ?? 2),
    });
    const days = computeDaysRemaining(s.current_period_end ? String(s.current_period_end) : null, false) ?? 0;

    if (derived !== s.sub_status && s.sub_status !== "paused" && s.sub_status !== "cancelled") {
      await sql`UPDATE admin_ops_shops SET sub_status = ${derived}, updated_at = NOW() WHERE id = ${String(s.id)}`;
    }

    if (derived === "expired" && s.status !== "suspended" && s.status !== "rejected") {
      const res = await suspendShopForUnpaidSubscription({
        shopId: String(s.id),
        reason: `Your free trial / subscription ended on ${s.current_period_end ? new Date(String(s.current_period_end)).toLocaleDateString("en-IN") : "today"} and passed the grace period without payment. Pay Premium to reactivate your shop immediately.`,
        actorEmail: "system:auto-suspend",
        eventKey: `autosusp_${String(s.id)}_${todayIso}`,
      });
      if (res.suspended) {
        autoSuspended += 1;
        alertsCreated += 1;
      }
      continue;
    }

    if (derived === "expired" || derived === "grace_period" || derived === "expiring_soon") {
      const existing = await sql`
        SELECT id FROM app_notifications
        WHERE shop_id = ${String(s.id)} AND type = 'subscription'
          AND created_at::date = NOW()::date
        LIMIT 1
      `;
      if (existing.length === 0) {
        const title =
          derived === "expired"
            ? "Trial / Plan Over — Pay Premium to Continue"
            : derived === "grace_period"
            ? "Grace Period Ending! Pay Now to Avoid Shop Suspension"
            : `Plan Expiring in ${Math.max(0, days)} day(s) — Pay Premium to Continue`;
        const body = `Next payment: ₹${Number(s.next_payment_amount || 499)}. Open Partner Portal to renew, choose a Premium discount plan & avoid shop suspension.`;
        await pushAppNotification({
          recipientRole: "shop_owner",
          shopId: String(s.id),
          title,
          body,
          type: "subscription",
          priority: "urgent",
          actionUrl: "/partner",
          eventKey: `sub_${String(s.id)}_${derived}_${todayIso}`,
        });
        alertsCreated += 1;
      }
    }
  }

  return { checked: shops.length, alertsCreated, autoSuspended };
}
