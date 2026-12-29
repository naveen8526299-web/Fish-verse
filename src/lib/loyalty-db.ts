import crypto from "node:crypto";
import { ensureCommerceV3Schema, generateReferralCode, notifyEvent } from "./commerce-v3-db";
import { getAdminSql } from "./admin-db";
import { isNeonConfigured } from "./neon-db";
import { extractIndian10Digits, type MarketplaceOrder, type MarketplaceShop } from "./marketplace-types";

export type TierSlug = "starter" | "silver" | "gold" | "platinum";
export type SellerTierSlug = "new_partner" | "active_partner" | "gold_partner" | "premium_partner";

export interface LoyaltyRules {
  enabled: boolean;
  pointsPer100Inr: number;
  pointValueInr: number;
  minOrderForEarn: number;
  minPointsToRedeem: number;
  maxRedemptionPctOfOrder: number;
  maxRedemptionPointsPerOrder: number;
  pointExpiryDays: number;
  firstOrderBonusPoints: number;
  referralReferrerPoints: number;
  referralReferredPoints: number;
  referralMinOrderInr: number;
  maxReferralsPerAccount: number;
  allowCouponStacking: boolean;
  birthdayBonusPoints: number;
  updatedAt?: string;
}

export interface MembershipTier {
  slug: TierSlug;
  nameEn: string;
  nameTa: string;
  minSpend12m: number;
  minOrders12m: number;
  earnMultiplier: number;
  benefits: string[];
  sortOrder: number;
}

export interface SellerAchievementTier {
  slug: SellerTierSlug;
  nameEn: string;
  nameTa: string;
  minCompletedOrders: number;
  minAvgRating: number;
  benefits: string[];
  sortOrder: number;
}

export interface RewardCampaign {
  id: string;
  title: string;
  titleTa: string | null;
  description: string | null;
  campaignType: string;
  bonusPoints: number;
  multiplier: number;
  minOrderValue: number;
  shopId: string | null;
  categorySlug: string | null;
  budgetInr: number;
  spentInr: number;
  perUserLimit: number;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
}

export const DEFAULT_LOYALTY_RULES: LoyaltyRules = {
  enabled: true,
  pointsPer100Inr: 5,
  pointValueInr: 1,
  minOrderForEarn: 100,
  minPointsToRedeem: 50,
  maxRedemptionPctOfOrder: 20,
  maxRedemptionPointsPerOrder: 500,
  pointExpiryDays: 180,
  firstOrderBonusPoints: 25,
  referralReferrerPoints: 50,
  referralReferredPoints: 50,
  referralMinOrderInr: 300,
  maxReferralsPerAccount: 10,
  allowCouponStacking: false,
  birthdayBonusPoints: 50,
};

export const DEFAULT_MEMBERSHIP_TIERS: MembershipTier[] = [
  {
    slug: "starter",
    nameEn: "Starter",
    nameTa: "தொடக்க நிலை",
    minSpend12m: 0,
    minOrders12m: 0,
    earnMultiplier: 1.0,
    benefits: ["Earn standard reward points on delivered orders", "Share referral code for bonus points"],
    sortOrder: 1,
  },
  {
    slug: "silver",
    nameEn: "Silver",
    nameTa: "வெள்ளி",
    minSpend12m: 2500,
    minOrders12m: 4,
    earnMultiplier: 1.25,
    benefits: ["1.25x reward points multiplier", "Access to Silver member offers when active"],
    sortOrder: 2,
  },
  {
    slug: "gold",
    nameEn: "Gold",
    nameTa: "தங்கம்",
    minSpend12m: 7500,
    minOrders12m: 10,
    earnMultiplier: 1.5,
    benefits: ["1.5x reward points multiplier", "Early access to selected festival promotions"],
    sortOrder: 3,
  },
  {
    slug: "platinum",
    nameEn: "Platinum",
    nameTa: "பிளாட்டினம்",
    minSpend12m: 15000,
    minOrders12m: 20,
    earnMultiplier: 2.0,
    benefits: ["2x reward points multiplier", "Priority care when helpline agents are available"],
    sortOrder: 4,
  },
];

export const DEFAULT_SELLER_TIERS: SellerAchievementTier[] = [
  {
    slug: "new_partner",
    nameEn: "New Partner",
    nameTa: "புதிய கூட்டாளர்",
    minCompletedOrders: 0,
    minAvgRating: 0,
    benefits: ["Branded public storefront", "Daily rates & order manager"],
    sortOrder: 1,
  },
  {
    slug: "active_partner",
    nameEn: "Active Partner",
    nameTa: "செயல்படும் கூட்டாளர்",
    minCompletedOrders: 10,
    minAvgRating: 3.8,
    benefits: ["Active Partner badge on storefront", "Repeat-customer insights"],
    sortOrder: 2,
  },
  {
    slug: "gold_partner",
    nameEn: "Gold Partner",
    nameTa: "தங்க கூட்டாளர்",
    minCompletedOrders: 50,
    minAvgRating: 4.2,
    benefits: ["Gold Partner badge", "Priority campaign eligibility"],
    sortOrder: 3,
  },
  {
    slug: "premium_partner",
    nameEn: "Premium Partner",
    nameTa: "பிரீமியம் கூட்டாளர்",
    minCompletedOrders: 100,
    minAvgRating: 4.5,
    benefits: ["Premium Partner badge", "Featured placement opportunities when offered"],
    sortOrder: 4,
  },
];

// =========================================================================
// Pure, unit-testable reward & tier calculation helpers (ZERO frontend trust)
// =========================================================================

export function calculateEarnPoints(params: {
  orderSubtotal: number;
  rules: LoyaltyRules;
  tierMultiplier?: number;
  campaignBonus?: number;
  isFirstCompletedOrder?: boolean;
}): number {
  const {
    orderSubtotal,
    rules,
    tierMultiplier = 1,
    campaignBonus = 0,
    isFirstCompletedOrder = false,
  } = params;
  if (!rules.enabled) return 0;
  const cleanSub = Math.max(0, Number(orderSubtotal || 0));
  if (cleanSub < rules.minOrderForEarn) return 0;
  const base = (cleanSub / 100) * Math.max(0, rules.pointsPer100Inr);
  const multiplied = Math.floor(base * Math.max(1, tierMultiplier));
  const welcome = isFirstCompletedOrder ? Math.max(0, Math.floor(rules.firstOrderBonusPoints)) : 0;
  return Math.max(0, multiplied + welcome + Math.max(0, Math.floor(campaignBonus)));
}

export function validatePointsRedemption(params: {
  requestedPoints: number;
  accountBalance: number;
  orderSubtotal: number;
  rules: LoyaltyRules;
  isSuspended?: boolean;
  hasCouponApplied?: boolean;
}): {
  ok: boolean;
  pointsToRedeem: number;
  discountInr: number;
  error?: string;
} {
  const {
    requestedPoints,
    accountBalance,
    orderSubtotal,
    rules,
    isSuspended = false,
    hasCouponApplied = false,
  } = params;
  const req = Math.floor(Math.max(0, Number(requestedPoints || 0)));
  if (req === 0) return { ok: true, pointsToRedeem: 0, discountInr: 0 };
  if (!rules.enabled) {
    return { ok: false, pointsToRedeem: 0, discountInr: 0, error: "Rewards programme is paused." };
  }
  if (isSuspended) {
    return { ok: false, pointsToRedeem: 0, discountInr: 0, error: "Reward account is suspended for review." };
  }
  if (hasCouponApplied && !rules.allowCouponStacking) {
    return {
      ok: false,
      pointsToRedeem: 0,
      discountInr: 0,
      error: "Coupon codes cannot be combined with reward points on the same order.",
    };
  }
  if (req < rules.minPointsToRedeem) {
    return {
      ok: false,
      pointsToRedeem: 0,
      discountInr: 0,
      error: `Minimum ${rules.minPointsToRedeem} points required to redeem.`,
    };
  }
  if (req > accountBalance) {
    return {
      ok: false,
      pointsToRedeem: 0,
      discountInr: 0,
      error: "Requested points exceed your available balance.",
    };
  }
  const maxPctInr = Math.floor((Math.max(0, orderSubtotal) * Math.max(0, rules.maxRedemptionPctOfOrder)) / 100);
  const maxPtsByPct = rules.pointValueInr > 0 ? Math.floor(maxPctInr / rules.pointValueInr) : 0;
  const hardCap = Math.min(accountBalance, rules.maxRedemptionPointsPerOrder, maxPtsByPct);
  const allowedPts = Math.min(req, Math.max(0, hardCap));
  if (allowedPts < rules.minPointsToRedeem) {
    return {
      ok: false,
      pointsToRedeem: 0,
      discountInr: 0,
      error: `Maximum redemption on this order is ${Math.max(0, hardCap)} points (${rules.maxRedemptionPctOfOrder}% cap).`,
    };
  }
  const discountInr = Math.round(allowedPts * rules.pointValueInr * 100) / 100;
  return { ok: true, pointsToRedeem: allowedPts, discountInr };
}

export function resolveMembershipTier(
  spend12m: number,
  orders12m: number,
  tiers: MembershipTier[] = DEFAULT_MEMBERSHIP_TIERS
): { current: MembershipTier; next: MembershipTier | null; progressPct: number } {
  const ordered = [...tiers].sort((a, b) => a.sortOrder - b.sortOrder);
  let current = ordered[0];
  for (const t of ordered) {
    if (spend12m >= t.minSpend12m && orders12m >= t.minOrders12m) current = t;
  }
  const idx = ordered.findIndex((t) => t.slug === current.slug);
  const next = idx >= 0 && idx < ordered.length - 1 ? ordered[idx + 1] : null;
  if (!next) return { current, next: null, progressPct: 100 };
  const spendRatio = next.minSpend12m > 0 ? Math.min(1, spend12m / next.minSpend12m) : 1;
  const orderRatio = next.minOrders12m > 0 ? Math.min(1, orders12m / next.minOrders12m) : 1;
  return { current, next, progressPct: Math.round(Math.min(spendRatio, orderRatio) * 100) };
}

export function resolveSellerTier(
  completedOrders: number,
  avgRating: number,
  tiers: SellerAchievementTier[] = DEFAULT_SELLER_TIERS
): { current: SellerAchievementTier; next: SellerAchievementTier | null; progressPct: number } {
  const ordered = [...tiers].sort((a, b) => a.sortOrder - b.sortOrder);
  let current = ordered[0];
  for (const t of ordered) {
    const ratingOk = t.minAvgRating <= 0 || avgRating >= t.minAvgRating;
    if (completedOrders >= t.minCompletedOrders && ratingOk) current = t;
  }
  const idx = ordered.findIndex((t) => t.slug === current.slug);
  const next = idx >= 0 && idx < ordered.length - 1 ? ordered[idx + 1] : null;
  if (!next) return { current, next: null, progressPct: 100 };
  const pct = next.minCompletedOrders > 0 ? Math.min(100, Math.round((completedOrders / next.minCompletedOrders) * 100)) : 100;
  return { current, next, progressPct: pct };
}

export function hashSignal(raw: string | null | undefined): string | null {
  if (!raw || !raw.trim()) return null;
  return crypto.createHash("sha256").update(raw.trim().toLowerCase()).digest("hex").slice(0, 32);
}

// =========================================================================
// Idempotent Neon Postgres Schema Extension
// =========================================================================

let loyaltySchemaReady = false;
let loyaltySchemaPromise: Promise<void> | null = null;

export async function ensureLoyaltySchema(): Promise<void> {
  if (!isNeonConfigured()) return;
  if (loyaltySchemaReady) return;
  if (loyaltySchemaPromise) return loyaltySchemaPromise;

  loyaltySchemaPromise = (async () => {
    await ensureCommerceV3Schema();
    const sql = getAdminSql();

    // Extend existing loyalty_accounts (no duplicate table!)
    await sql`ALTER TABLE loyalty_accounts ADD COLUMN IF NOT EXISTS pending_points INT NOT NULL DEFAULT 0`;
    await sql`ALTER TABLE loyalty_accounts ADD COLUMN IF NOT EXISTS redeemed_points INT NOT NULL DEFAULT 0`;
    await sql`ALTER TABLE loyalty_accounts ADD COLUMN IF NOT EXISTS expired_points INT NOT NULL DEFAULT 0`;
    await sql`ALTER TABLE loyalty_accounts ADD COLUMN IF NOT EXISTS tier_slug TEXT NOT NULL DEFAULT 'starter'`;
    await sql`ALTER TABLE loyalty_accounts ADD COLUMN IF NOT EXISTS tier_spend_12m DOUBLE PRECISION NOT NULL DEFAULT 0`;
    await sql`ALTER TABLE loyalty_accounts ADD COLUMN IF NOT EXISTS tier_orders_12m INT NOT NULL DEFAULT 0`;
    await sql`ALTER TABLE loyalty_accounts ADD COLUMN IF NOT EXISTS tier_review_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '365 days')`;
    await sql`ALTER TABLE loyalty_accounts ADD COLUMN IF NOT EXISTS birthday_mmdd TEXT`;
    await sql`ALTER TABLE loyalty_accounts ADD COLUMN IF NOT EXISTS is_suspended BOOLEAN NOT NULL DEFAULT FALSE`;
    await sql`ALTER TABLE loyalty_accounts ADD COLUMN IF NOT EXISTS suspended_reason TEXT`;
    await sql`ALTER TABLE loyalty_accounts ADD COLUMN IF NOT EXISTS fraud_flags INT NOT NULL DEFAULT 0`;
    await sql`ALTER TABLE loyalty_accounts ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`;

    // Extend existing loyalty_transactions
    await sql`ALTER TABLE loyalty_transactions ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'posted'`;
    await sql`ALTER TABLE loyalty_transactions ADD COLUMN IF NOT EXISTS rupee_value DOUBLE PRECISION NOT NULL DEFAULT 0`;
    await sql`ALTER TABLE loyalty_transactions ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ`;
    await sql`ALTER TABLE loyalty_transactions ADD COLUMN IF NOT EXISTS actor_user_id TEXT`;
    await sql`ALTER TABLE loyalty_transactions ADD COLUMN IF NOT EXISTS reason TEXT`;
    await sql`ALTER TABLE loyalty_transactions ADD COLUMN IF NOT EXISTS shop_id TEXT`;
    await sql`ALTER TABLE loyalty_transactions ADD COLUMN IF NOT EXISTS campaign_id TEXT`;
    await sql`ALTER TABLE loyalty_transactions ADD COLUMN IF NOT EXISTS metadata JSONB`;
    await sql`CREATE INDEX IF NOT EXISTS idx_loyalty_tx_phone_created ON loyalty_transactions (customer_phone, created_at DESC)`;

    // Extend existing referrals
    await sql`ALTER TABLE referrals ADD COLUMN IF NOT EXISTS referrer_reward_points INT NOT NULL DEFAULT 50`;
    await sql`ALTER TABLE referrals ADD COLUMN IF NOT EXISTS referred_reward_points INT NOT NULL DEFAULT 50`;
    await sql`ALTER TABLE referrals ADD COLUMN IF NOT EXISTS device_hash TEXT`;
    await sql`ALTER TABLE referrals ADD COLUMN IF NOT EXISTS ip_hash TEXT`;
    await sql`ALTER TABLE referrals ADD COLUMN IF NOT EXISTS fraud_status TEXT NOT NULL DEFAULT 'clean'`;
    await sql`ALTER TABLE referrals ADD COLUMN IF NOT EXISTS fraud_reason TEXT`;
    await sql`ALTER TABLE referrals ADD COLUMN IF NOT EXISTS rewarded_at TIMESTAMPTZ`;
    await sql`ALTER TABLE referrals ADD COLUMN IF NOT EXISTS reversed_at TIMESTAMPTZ`;

    await sql`
      CREATE TABLE IF NOT EXISTS loyalty_rules (
        id TEXT PRIMARY KEY,
        enabled BOOLEAN NOT NULL DEFAULT TRUE,
        points_per_100_inr DOUBLE PRECISION NOT NULL DEFAULT 5,
        point_value_inr DOUBLE PRECISION NOT NULL DEFAULT 1,
        min_order_for_earn DOUBLE PRECISION NOT NULL DEFAULT 100,
        min_points_to_redeem INT NOT NULL DEFAULT 50,
        max_redemption_pct_of_order DOUBLE PRECISION NOT NULL DEFAULT 20,
        max_redemption_points_per_order INT NOT NULL DEFAULT 500,
        point_expiry_days INT NOT NULL DEFAULT 180,
        first_order_bonus_points INT NOT NULL DEFAULT 25,
        referral_referrer_points INT NOT NULL DEFAULT 50,
        referral_referred_points INT NOT NULL DEFAULT 50,
        referral_min_order_inr DOUBLE PRECISION NOT NULL DEFAULT 300,
        max_referrals_per_account INT NOT NULL DEFAULT 10,
        allow_coupon_stacking BOOLEAN NOT NULL DEFAULT FALSE,
        birthday_bonus_points INT NOT NULL DEFAULT 50,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_by TEXT
      )
    `;
    await sql`
      INSERT INTO loyalty_rules (id) VALUES ('default') ON CONFLICT (id) DO NOTHING
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS membership_tiers (
        slug TEXT PRIMARY KEY,
        name_en TEXT NOT NULL,
        name_ta TEXT NOT NULL,
        min_spend_12m DOUBLE PRECISION NOT NULL DEFAULT 0,
        min_orders_12m INT NOT NULL DEFAULT 0,
        earn_multiplier DOUBLE PRECISION NOT NULL DEFAULT 1,
        benefits JSONB NOT NULL DEFAULT '[]'::jsonb,
        sort_order INT NOT NULL DEFAULT 1
      )
    `;
    for (const t of DEFAULT_MEMBERSHIP_TIERS) {
      await sql`
        INSERT INTO membership_tiers (slug, name_en, name_ta, min_spend_12m, min_orders_12m, earn_multiplier, benefits, sort_order)
        VALUES (${t.slug}, ${t.nameEn}, ${t.nameTa}, ${t.minSpend12m}, ${t.minOrders12m}, ${t.earnMultiplier}, ${JSON.stringify(t.benefits)}::jsonb, ${t.sortOrder})
        ON CONFLICT (slug) DO NOTHING
      `;
    }

    await sql`
      CREATE TABLE IF NOT EXISTS membership_history (
        id TEXT PRIMARY KEY,
        customer_phone TEXT NOT NULL,
        old_tier TEXT,
        new_tier TEXT NOT NULL,
        reason TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS reward_campaigns (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        title_ta TEXT,
        description TEXT,
        campaign_type TEXT NOT NULL DEFAULT 'festival',
        bonus_points INT NOT NULL DEFAULT 0,
        multiplier DOUBLE PRECISION NOT NULL DEFAULT 1,
        min_order_value DOUBLE PRECISION NOT NULL DEFAULT 0,
        shop_id TEXT,
        category_slug TEXT,
        budget_inr DOUBLE PRECISION NOT NULL DEFAULT 0,
        spent_inr DOUBLE PRECISION NOT NULL DEFAULT 0,
        per_user_limit INT NOT NULL DEFAULT 1,
        starts_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        ends_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '30 days'),
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS customer_favourites (
        id TEXT PRIMARY KEY,
        customer_phone TEXT NOT NULL,
        target_type TEXT NOT NULL CHECK (target_type IN ('product','shop')),
        target_id TEXT NOT NULL,
        notify_restock BOOLEAN NOT NULL DEFAULT FALSE,
        notify_price_drop BOOLEAN NOT NULL DEFAULT FALSE,
        target_price DOUBLE PRECISION,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (customer_phone, target_type, target_id)
      )
    `;
    await sql`CREATE INDEX IF NOT EXISTS idx_fav_phone ON customer_favourites (customer_phone)`;

    await sql`
      CREATE TABLE IF NOT EXISTS shopping_lists (
        id TEXT PRIMARY KEY,
        customer_phone TEXT NOT NULL,
        name TEXT NOT NULL,
        items JSONB NOT NULL DEFAULT '[]'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`CREATE INDEX IF NOT EXISTS idx_shoplist_phone ON shopping_lists (customer_phone)`;

    await sql`
      CREATE TABLE IF NOT EXISTS scheduled_orders (
        id TEXT PRIMARY KEY,
        customer_phone TEXT NOT NULL,
        shop_id TEXT NOT NULL,
        product_id TEXT NOT NULL,
        product_name TEXT NOT NULL,
        cut_style TEXT NOT NULL,
        weight_grams INT NOT NULL,
        fulfillment_type TEXT NOT NULL DEFAULT 'delivery' CHECK (fulfillment_type IN ('delivery','pickup')),
        frequency TEXT NOT NULL DEFAULT 'weekly' CHECK (frequency IN ('weekly','twice_weekly','biweekly','monthly')),
        preferred_day TEXT NOT NULL DEFAULT 'Sunday',
        status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','paused','cancelled')),
        skip_next BOOLEAN NOT NULL DEFAULT FALSE,
        next_run_date DATE,
        last_confirmed_order_id TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`CREATE INDEX IF NOT EXISTS idx_sched_phone ON scheduled_orders (customer_phone, status)`;

    await sql`
      CREATE TABLE IF NOT EXISTS seller_achievements (
        slug TEXT PRIMARY KEY,
        name_en TEXT NOT NULL,
        name_ta TEXT NOT NULL,
        min_completed_orders INT NOT NULL DEFAULT 0,
        min_avg_rating DOUBLE PRECISION NOT NULL DEFAULT 0,
        benefits JSONB NOT NULL DEFAULT '[]'::jsonb,
        sort_order INT NOT NULL DEFAULT 1
      )
    `;
    for (const s of DEFAULT_SELLER_TIERS) {
      await sql`
        INSERT INTO seller_achievements (slug, name_en, name_ta, min_completed_orders, min_avg_rating, benefits, sort_order)
        VALUES (${s.slug}, ${s.nameEn}, ${s.nameTa}, ${s.minCompletedOrders}, ${s.minAvgRating}, ${JSON.stringify(s.benefits)}::jsonb, ${s.sortOrder})
        ON CONFLICT (slug) DO NOTHING
      `;
    }

    await sql`
      CREATE TABLE IF NOT EXISTS seller_achievement_history (
        id TEXT PRIMARY KEY,
        shop_id TEXT NOT NULL,
        old_tier TEXT,
        new_tier TEXT NOT NULL,
        completed_orders INT NOT NULL DEFAULT 0,
        avg_rating DOUBLE PRECISION NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS notification_preferences (
        customer_phone TEXT PRIMARY KEY,
        in_app_enabled BOOLEAN NOT NULL DEFAULT TRUE,
        email_enabled BOOLEAN NOT NULL DEFAULT TRUE,
        sms_enabled BOOLEAN NOT NULL DEFAULT FALSE,
        whatsapp_enabled BOOLEAN NOT NULL DEFAULT FALSE,
        order_updates BOOLEAN NOT NULL DEFAULT TRUE,
        reward_alerts BOOLEAN NOT NULL DEFAULT TRUE,
        restock_alerts BOOLEAN NOT NULL DEFAULT TRUE,
        price_drop_alerts BOOLEAN NOT NULL DEFAULT TRUE,
        offer_alerts BOOLEAN NOT NULL DEFAULT FALSE,
        weekly_cap INT NOT NULL DEFAULT 4,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS loyalty_audit_logs (
        id TEXT PRIMARY KEY,
        actor_user_id TEXT NOT NULL,
        actor_role TEXT NOT NULL,
        action TEXT NOT NULL,
        resource TEXT NOT NULL,
        entity_id TEXT,
        old_value JSONB,
        new_value JSONB,
        reason TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`CREATE INDEX IF NOT EXISTS idx_loyalty_audit_created ON loyalty_audit_logs (created_at DESC)`;

    loyaltySchemaReady = true;
  })().catch((err) => {
    loyaltySchemaPromise = null;
    throw err;
  });

  return loyaltySchemaPromise;
}

// =========================================================================
// Readers & Audit Writer
// =========================================================================

export async function getLoyaltyRules(): Promise<LoyaltyRules> {
  if (!isNeonConfigured()) return DEFAULT_LOYALTY_RULES;
  try {
    await ensureLoyaltySchema();
    const sql = getAdminSql();
    const rows = await sql`SELECT * FROM loyalty_rules WHERE id = 'default' LIMIT 1`;
    if (!rows.length) return DEFAULT_LOYALTY_RULES;
    const r = rows[0];
    return {
      enabled: Boolean(r.enabled),
      pointsPer100Inr: Number(r.points_per_100_inr ?? 5),
      pointValueInr: Number(r.point_value_inr ?? 1),
      minOrderForEarn: Number(r.min_order_for_earn ?? 100),
      minPointsToRedeem: Number(r.min_points_to_redeem ?? 50),
      maxRedemptionPctOfOrder: Number(r.max_redemption_pct_of_order ?? 20),
      maxRedemptionPointsPerOrder: Number(r.max_redemption_points_per_order ?? 500),
      pointExpiryDays: Number(r.point_expiry_days ?? 180),
      firstOrderBonusPoints: Number(r.first_order_bonus_points ?? 25),
      referralReferrerPoints: Number(r.referral_referrer_points ?? 50),
      referralReferredPoints: Number(r.referral_referred_points ?? 50),
      referralMinOrderInr: Number(r.referral_min_order_inr ?? 300),
      maxReferralsPerAccount: Number(r.max_referrals_per_account ?? 10),
      allowCouponStacking: Boolean(r.allow_coupon_stacking),
      birthdayBonusPoints: Number(r.birthday_bonus_points ?? 50),
      updatedAt: r.updated_at ? String(r.updated_at) : undefined,
    };
  } catch {
    return DEFAULT_LOYALTY_RULES;
  }
}

export async function getMembershipTiers(): Promise<MembershipTier[]> {
  if (!isNeonConfigured()) return DEFAULT_MEMBERSHIP_TIERS;
  try {
    await ensureLoyaltySchema();
    const sql = getAdminSql();
    const rows = await sql`SELECT * FROM membership_tiers ORDER BY sort_order ASC`;
    if (!rows.length) return DEFAULT_MEMBERSHIP_TIERS;
    return rows.map((r) => ({
      slug: String(r.slug) as TierSlug,
      nameEn: String(r.name_en),
      nameTa: String(r.name_ta),
      minSpend12m: Number(r.min_spend_12m || 0),
      minOrders12m: Number(r.min_orders_12m || 0),
      earnMultiplier: Number(r.earn_multiplier || 1),
      benefits: Array.isArray(r.benefits) ? (r.benefits as string[]) : [],
      sortOrder: Number(r.sort_order || 1),
    }));
  } catch {
    return DEFAULT_MEMBERSHIP_TIERS;
  }
}

export async function getSellerTiers(): Promise<SellerAchievementTier[]> {
  if (!isNeonConfigured()) return DEFAULT_SELLER_TIERS;
  try {
    await ensureLoyaltySchema();
    const sql = getAdminSql();
    const rows = await sql`SELECT * FROM seller_achievements ORDER BY sort_order ASC`;
    if (!rows.length) return DEFAULT_SELLER_TIERS;
    return rows.map((r) => ({
      slug: String(r.slug) as SellerTierSlug,
      nameEn: String(r.name_en),
      nameTa: String(r.name_ta),
      minCompletedOrders: Number(r.min_completed_orders || 0),
      minAvgRating: Number(r.min_avg_rating || 0),
      benefits: Array.isArray(r.benefits) ? (r.benefits as string[]) : [],
      sortOrder: Number(r.sort_order || 1),
    }));
  } catch {
    return DEFAULT_SELLER_TIERS;
  }
}

export async function getActiveCampaigns(): Promise<RewardCampaign[]> {
  if (!isNeonConfigured()) return [];
  try {
    await ensureLoyaltySchema();
    const sql = getAdminSql();
    const rows = await sql`
      SELECT * FROM reward_campaigns
      WHERE is_active = TRUE AND NOW() >= starts_at AND NOW() <= ends_at
      ORDER BY ends_at ASC
    `;
    return rows.map((r) => ({
      id: String(r.id),
      title: String(r.title),
      titleTa: r.title_ta ? String(r.title_ta) : null,
      description: r.description ? String(r.description) : null,
      campaignType: String(r.campaign_type || "festival"),
      bonusPoints: Number(r.bonus_points || 0),
      multiplier: Number(r.multiplier || 1),
      minOrderValue: Number(r.min_order_value || 0),
      shopId: r.shop_id ? String(r.shop_id) : null,
      categorySlug: r.category_slug ? String(r.category_slug) : null,
      budgetInr: Number(r.budget_inr || 0),
      spentInr: Number(r.spent_inr || 0),
      perUserLimit: Number(r.per_user_limit || 1),
      startsAt: String(r.starts_at),
      endsAt: String(r.ends_at),
      isActive: Boolean(r.is_active),
    }));
  } catch {
    return [];
  }
}

export async function writeLoyaltyAudit(entry: {
  actorUserId: string;
  actorRole: string;
  action: string;
  resource: string;
  entityId?: string | null;
  oldValue?: unknown;
  newValue?: unknown;
  reason: string;
}): Promise<void> {
  if (!isNeonConfigured()) return;
  await ensureLoyaltySchema();
  const sql = getAdminSql();
  await sql`
    INSERT INTO loyalty_audit_logs (
      id, actor_user_id, actor_role, action, resource, entity_id, old_value, new_value, reason
    ) VALUES (
      ${`la_${crypto.randomUUID()}`},
      ${entry.actorUserId},
      ${entry.actorRole},
      ${entry.action},
      ${entry.resource},
      ${entry.entityId ?? null},
      ${entry.oldValue ? JSON.stringify(entry.oldValue) : null}::jsonb,
      ${entry.newValue ? JSON.stringify(entry.newValue) : null}::jsonb,
      ${entry.reason.slice(0, 500)}
    )
  `;
}

export async function ensureCustomerLoyaltyAccount(
  phone10: string,
  customerName?: string | null
): Promise<{
  phone10: string;
  pointsBalance: number;
  pendingPoints: number;
  lifetimePointsEarned: number;
  redeemedPoints: number;
  expiredPoints: number;
  tierSlug: TierSlug;
  tierSpend12m: number;
  tierOrders12m: number;
  tierReviewAt: string;
  birthdayMmdd: string | null;
  isSuspended: boolean;
  suspendedReason: string | null;
  referralCode: string;
}> {
  await ensureLoyaltySchema();
  const sql = getAdminSql();
  const code = generateReferralCode(phone10);

  await sql`
    INSERT INTO loyalty_accounts (customer_phone, customer_name)
    VALUES (${phone10}, ${customerName ?? null})
    ON CONFLICT (customer_phone) DO UPDATE SET
      customer_name = COALESCE(NULLIF(EXCLUDED.customer_name, ''), loyalty_accounts.customer_name)
  `;
  await sql`
    INSERT INTO referral_codes (code, customer_phone)
    VALUES (${code}, ${phone10})
    ON CONFLICT (customer_phone) DO NOTHING
  `;

  const [acctRows, codeRows] = await Promise.all([
    sql`SELECT * FROM loyalty_accounts WHERE customer_phone = ${phone10} LIMIT 1`,
    sql`SELECT code FROM referral_codes WHERE customer_phone = ${phone10} LIMIT 1`,
  ]);
  const a = acctRows[0];
  return {
    phone10,
    pointsBalance: Number(a?.points_balance || 0),
    pendingPoints: Number(a?.pending_points || 0),
    lifetimePointsEarned: Number(a?.lifetime_points_earned || 0),
    redeemedPoints: Number(a?.redeemed_points || 0),
    expiredPoints: Number(a?.expired_points || 0),
    tierSlug: (String(a?.tier_slug || "starter") as TierSlug),
    tierSpend12m: Number(a?.tier_spend_12m || 0),
    tierOrders12m: Number(a?.tier_orders_12m || 0),
    tierReviewAt: String(a?.tier_review_at || new Date(Date.now() + 365 * 86400_000).toISOString()),
    birthdayMmdd: a?.birthday_mmdd ? String(a.birthday_mmdd) : null,
    isSuspended: Boolean(a?.is_suspended),
    suspendedReason: a?.suspended_reason ? String(a.suspended_reason) : null,
    referralCode: String(codeRows[0]?.code || code),
  };
}

// =========================================================================
// Idempotent Order Award, Redemption, Referral & Refund Reversal Flows
// =========================================================================

export async function redeemOrderPointsIdempotent(params: {
  customerPhone: string;
  orderId: string;
  points: number;
  discountInr: number;
  shopId?: string | null;
}): Promise<{ applied: boolean; reason?: string }> {
  if (!isNeonConfigured() || params.points <= 0) return { applied: false };
  await ensureLoyaltySchema();
  const sql = getAdminSql();
  const eventKey = `redeem:${params.orderId}`;

  // Attempt atomic balance decrement FIRST (prevents race/negative balance)
  const deducted = await sql`
    UPDATE loyalty_accounts
    SET
      points_balance = points_balance - ${params.points},
      redeemed_points = redeemed_points + ${params.points},
      updated_at = NOW()
    WHERE customer_phone = ${params.customerPhone}
      AND is_suspended = FALSE
      AND points_balance >= ${params.points}
    RETURNING customer_phone
  `;
  if (!deducted.length) {
    return { applied: false, reason: "Insufficient points or suspended account." };
  }

  const inserted = await sql`
    INSERT INTO loyalty_transactions (
      id, customer_phone, order_id, shop_id, tx_type, points, rupee_value, status, note, event_key
    ) VALUES (
      ${`lt_${crypto.randomUUID()}`},
      ${params.customerPhone},
      ${params.orderId},
      ${params.shopId ?? null},
      'redeem',
      ${-params.points},
      ${params.discountInr},
      'posted',
      ${`Redeemed ${params.points} pts for ₹${params.discountInr} off order`},
      ${eventKey}
    )
    ON CONFLICT (event_key) WHERE event_key IS NOT NULL DO NOTHING
    RETURNING id
  `;
  if (!inserted.length) {
    // Refund the duplicate attempt immediately
    await sql`
      UPDATE loyalty_accounts
      SET points_balance = points_balance + ${params.points},
          redeemed_points = GREATEST(0, redeemed_points - ${params.points}),
          updated_at = NOW()
      WHERE customer_phone = ${params.customerPhone}
    `;
    return { applied: false, reason: "Duplicate redemption ignored." };
  }
  return { applied: true };
}

export async function awardOrderRewardsIdempotent(
  order: MarketplaceOrder,
  allOrders: MarketplaceOrder[] = [],
  shops: MarketplaceShop[] = []
): Promise<{ earnedPoints: number; referralCredited: boolean; newTier?: TierSlug }> {
  if (!isNeonConfigured()) return { earnedPoints: 0, referralCredited: false };
  const status = String(order.orderStatus || "");
  if (status !== "Delivered" && status !== "Picked Up") {
    return { earnedPoints: 0, referralCredited: false };
  }
  if (order.paymentStatus === "FAILED" || order.paymentStatus === "REFUNDED") {
    return { earnedPoints: 0, referralCredited: false };
  }
  const phone10 = extractIndian10Digits(order.customerPhone || "");
  if (!phone10) return { earnedPoints: 0, referralCredited: false };

  await ensureLoyaltySchema();
  const rules = await getLoyaltyRules();
  if (!rules.enabled) return { earnedPoints: 0, referralCredited: false };

  const acct = await ensureCustomerLoyaltyAccount(phone10, order.customerName);
  if (acct.isSuspended) return { earnedPoints: 0, referralCredited: false };

  const sql = getAdminSql();
  const tiers = await getMembershipTiers();
  const currentTierObj = tiers.find((t) => t.slug === acct.tierSlug) ?? tiers[0];

  // Qualifying 12-month completed orders for this customer
  const yearAgo = Date.now() - 365 * 86400_000;
  const completedOrders = allOrders.filter(
    (o) =>
      extractIndian10Digits(o.customerPhone || "") === phone10 &&
      (o.orderStatus === "Delivered" || o.orderStatus === "Picked Up") &&
      o.paymentStatus !== "FAILED" &&
      o.paymentStatus !== "REFUNDED"
  );
  const completed12m = completedOrders.filter((o) => {
    const ts = new Date(o.createdAt).getTime();
    return Number.isNaN(ts) || ts >= yearAgo;
  });
  const isFirstCompletedOrder = completedOrders.length <= 1;

  // Check active bonus campaigns within budget
  const campaigns = await getActiveCampaigns();
  let campaignBonus = 0;
  let campaignId: string | null = null;
  let campaignMultiplier = 1;
  for (const c of campaigns) {
    if (c.budgetInr > 0 && c.spentInr >= c.budgetInr) continue;
    if (order.subtotal < c.minOrderValue) continue;
    if (c.shopId && c.shopId !== order.shopId) continue;
    campaignBonus += c.bonusPoints;
    if (c.multiplier > campaignMultiplier) campaignMultiplier = c.multiplier;
    if (!campaignId) campaignId = c.id;
  }

  const earnedPoints = calculateEarnPoints({
    orderSubtotal: Math.max(0, Number(order.subtotal || 0) - Number(order.discountAmount || 0)),
    rules,
    tierMultiplier: Math.max(currentTierObj.earnMultiplier, campaignMultiplier),
    campaignBonus,
    isFirstCompletedOrder,
  });

  const eventKey = `earn:${order.id}`;
  let credited = false;
  if (earnedPoints > 0) {
    const expiresAt = new Date(Date.now() + Math.max(1, rules.pointExpiryDays) * 86400_000).toISOString();
    const txRes = await sql`
      INSERT INTO loyalty_transactions (
        id, customer_phone, order_id, shop_id, campaign_id, tx_type, points, rupee_value, status, note, expires_at, event_key
      ) VALUES (
        ${`lt_${crypto.randomUUID()}`},
        ${phone10},
        ${order.id},
        ${order.shopId},
        ${campaignId},
        'earn',
        ${earnedPoints},
        ${earnedPoints * rules.pointValueInr},
        'posted',
        ${`Earned ${earnedPoints} pts on delivered order ${order.invoiceNumber}`},
        ${expiresAt},
        ${eventKey}
      )
      ON CONFLICT (event_key) WHERE event_key IS NOT NULL DO NOTHING
      RETURNING id
    `;
    if (txRes.length) {
      credited = true;
      await sql`
        UPDATE loyalty_accounts
        SET
          points_balance = points_balance + ${earnedPoints},
          lifetime_points_earned = lifetime_points_earned + ${earnedPoints},
          updated_at = NOW()
        WHERE customer_phone = ${phone10}
      `;
      if (campaignId && campaignBonus > 0) {
        await sql`
          UPDATE reward_campaigns
          SET spent_inr = spent_inr + ${campaignBonus * rules.pointValueInr}
          WHERE id = ${campaignId}
        `;
      }
      await notifyEvent({
        recipientRole: "super_admin",
        shopId: order.shopId,
        type: "offer",
        title: `Rewards credited: ${earnedPoints} pts`,
        body: `Order ${order.invoiceNumber} delivered — points credited idempotently.`,
        eventKey: `notif_${eventKey}`,
      }).catch(() => {});
    }
  }

  // Recompute membership tier based on 12-month qualifying completed orders
  const spend12m = completed12m.reduce((s, o) => s + Number(o.grandTotal || 0), 0);
  const resolved = resolveMembershipTier(spend12m, completed12m.length, tiers);
  await sql`
    UPDATE loyalty_accounts
    SET tier_slug = ${resolved.current.slug},
        tier_spend_12m = ${spend12m},
        tier_orders_12m = ${completed12m.length},
        updated_at = NOW()
    WHERE customer_phone = ${phone10}
  `;
  if (resolved.current.slug !== acct.tierSlug) {
    await sql`
      INSERT INTO membership_history (id, customer_phone, old_tier, new_tier, reason)
      VALUES (${`mh_${crypto.randomUUID()}`}, ${phone10}, ${acct.tierSlug}, ${resolved.current.slug}, ${`12m spend ₹${Math.round(spend12m)} / ${completed12m.length} delivered orders`})
    `;
  }

  // Process pending referral ONLY after referred customer's first qualifying DELIVERED order
  let referralCredited = false;
  if (order.subtotal >= rules.referralMinOrderInr) {
    const pendingRefs = await sql`
      SELECT * FROM referrals
      WHERE referred_phone = ${phone10} AND status = 'pending' AND fraud_status = 'clean'
      LIMIT 1
    `;
    if (pendingRefs.length) {
      const ref = pendingRefs[0];
      const referrerPhone = String(ref.referrer_phone);
      const refCountRes = await sql`
        SELECT COUNT(*)::int AS cnt FROM referrals
        WHERE referrer_phone = ${referrerPhone} AND status = 'rewarded'
      `;
      if (Number(refCountRes[0]?.cnt || 0) < rules.maxReferralsPerAccount) {
        const refPts = Number(rules.referralReferrerPoints || 50);
        const recPts = Number(rules.referralReferredPoints || 50);

        const [r1, r2] = await Promise.all([
          sql`
            INSERT INTO loyalty_transactions (id, customer_phone, order_id, shop_id, tx_type, points, rupee_value, status, note, event_key)
            VALUES (${`lt_${crypto.randomUUID()}`}, ${referrerPhone}, ${order.id}, ${order.shopId}, 'referral_bonus', ${refPts}, ${refPts * rules.pointValueInr}, 'posted', ${`Referral reward — friend delivered order ${order.invoiceNumber}`}, ${`ref_referrer:${order.id}`})
            ON CONFLICT (event_key) WHERE event_key IS NOT NULL DO NOTHING
            RETURNING id
          `,
          sql`
            INSERT INTO loyalty_transactions (id, customer_phone, order_id, shop_id, tx_type, points, rupee_value, status, note, event_key)
            VALUES (${`lt_${crypto.randomUUID()}`}, ${phone10}, ${order.id}, ${order.shopId}, 'referral_bonus', ${recPts}, ${recPts * rules.pointValueInr}, 'posted', ${`Welcome referral bonus on delivered order ${order.invoiceNumber}`}, ${`ref_referred:${order.id}`})
            ON CONFLICT (event_key) WHERE event_key IS NOT NULL DO NOTHING
            RETURNING id
          `,
        ]);
        if (r1.length) {
          await sql`
            UPDATE loyalty_accounts
            SET points_balance = points_balance + ${refPts},
                lifetime_points_earned = lifetime_points_earned + ${refPts},
                updated_at = NOW()
            WHERE customer_phone = ${referrerPhone}
          `;
        }
        if (r2.length) {
          await sql`
            UPDATE loyalty_accounts
            SET points_balance = points_balance + ${recPts},
                lifetime_points_earned = lifetime_points_earned + ${recPts},
                updated_at = NOW()
            WHERE customer_phone = ${phone10}
          `;
        }
        if (r1.length || r2.length) {
          referralCredited = true;
          await sql`
            UPDATE referrals
            SET status = 'rewarded', order_id = ${order.id}, referrer_reward_points = ${refPts}, referred_reward_points = ${recPts}, rewarded_at = NOW()
            WHERE id = ${String(ref.id)}
          `;
        }
      }
    }
  }

  // Update seller achievement tier silently on completed order
  if (shops.length) {
    const shop = shops.find((s) => s.id === order.shopId);
    if (shop) {
      const shopCompleted = allOrders.filter(
        (o) =>
          o.shopId === shop.id &&
          (o.orderStatus === "Delivered" || o.orderStatus === "Picked Up")
      ).length;
      const sellerTiers = await getSellerTiers();
      const sResolved = resolveSellerTier(shopCompleted, Number(shop.rating || 0), sellerTiers);
      const prevHist = await sql`
        SELECT new_tier FROM seller_achievement_history WHERE shop_id = ${shop.id} ORDER BY created_at DESC LIMIT 1
      `;
      const prevTier = prevHist.length ? String(prevHist[0].new_tier) : null;
      if (prevTier !== sResolved.current.slug) {
        await sql`
          INSERT INTO seller_achievement_history (id, shop_id, old_tier, new_tier, completed_orders, avg_rating)
          VALUES (${`sah_${crypto.randomUUID()}`}, ${shop.id}, ${prevTier}, ${sResolved.current.slug}, ${shopCompleted}, ${Number(shop.rating || 0)})
        `;
      }
    }
  }

  return { earnedPoints: credited ? earnedPoints : 0, referralCredited, newTier: resolved.current.slug };
}

export async function reverseOrderRewardsIdempotent(params: {
  orderId: string;
  customerPhone: string;
  reason: string;
  refundRatio?: number;
  actorUserId?: string;
}): Promise<{ reversedPoints: number }> {
  if (!isNeonConfigured()) return { reversedPoints: 0 };
  const phone10 = extractIndian10Digits(params.customerPhone || "");
  if (!phone10) return { reversedPoints: 0 };
  const ratio = Math.max(0, Math.min(1, Number(params.refundRatio ?? 1)));
  if (ratio <= 0) return { reversedPoints: 0 };

  await ensureLoyaltySchema();
  const sql = getAdminSql();
  const orig = await sql`
    SELECT COALESCE(SUM(points), 0)::int AS earned
    FROM loyalty_transactions
    WHERE order_id = ${params.orderId} AND customer_phone = ${phone10} AND tx_type IN ('earn','referral_bonus') AND points > 0
  `;
  const toReverse = Math.round(Number(orig[0]?.earned || 0) * ratio);
  if (toReverse <= 0) return { reversedPoints: 0 };

  const eventKey = `reverse:${params.orderId}:${Math.round(ratio * 100)}`;
  const ins = await sql`
    INSERT INTO loyalty_transactions (id, customer_phone, order_id, tx_type, points, status, reason, note, actor_user_id, event_key)
    VALUES (${`lt_${crypto.randomUUID()}`}, ${phone10}, ${params.orderId}, 'reverse', ${-toReverse}, 'reversed', ${params.reason}, ${`Reversed ${toReverse} pts (${Math.round(ratio * 100)}% refund): ${params.reason}`}, ${params.actorUserId ?? "system"}, ${eventKey})
    ON CONFLICT (event_key) WHERE event_key IS NOT NULL DO NOTHING
    RETURNING id
  `;
  if (!ins.length) return { reversedPoints: 0 };

  await sql`
    UPDATE loyalty_accounts
    SET points_balance = GREATEST(0, points_balance - ${toReverse}),
        updated_at = NOW()
    WHERE customer_phone = ${phone10}
  `;
  return { reversedPoints: toReverse };
}

export async function claimReferralIdempotent(params: {
  referrerCode: string;
  referredPhone: string;
  deviceHash?: string | null;
  ipHash?: string | null;
}): Promise<{ ok: boolean; error?: string; fraudFlagged?: boolean }> {
  if (!isNeonConfigured()) return { ok: false, error: "Database unavailable." };
  const code = params.referrerCode.trim().toUpperCase();
  const refPhone = extractIndian10Digits(params.referredPhone);
  if (!code || !refPhone) return { ok: false, error: "Enter a valid referral code and 10-digit phone." };

  await ensureLoyaltySchema();
  const sql = getAdminSql();
  const rules = await getLoyaltyRules();
  if (!rules.enabled) return { ok: false, error: "Referral programme is currently paused." };

  const rc = await sql`SELECT customer_phone FROM referral_codes WHERE UPPER(code) = ${code} LIMIT 1`;
  if (!rc.length) return { ok: false, error: "Referral code not found." };
  const referrerPhone = String(rc[0].customer_phone);

  if (referrerPhone === refPhone) {
    return { ok: false, error: "Self-referral is not allowed." };
  }

  const existing = await sql`SELECT id FROM referrals WHERE referred_phone = ${refPhone} LIMIT 1`;
  if (existing.length) {
    return { ok: false, error: "This phone number has already used a referral code." };
  }

  const countRes = await sql`
    SELECT COUNT(*)::int AS cnt FROM referrals WHERE referrer_phone = ${referrerPhone} AND status = 'rewarded'
  `;
  if (Number(countRes[0]?.cnt || 0) >= rules.maxReferralsPerAccount) {
    return { ok: false, error: "Referrer has reached the maximum referral limit." };
  }

  // Basic duplicate-device/IP fraud check
  let fraudStatus = "clean";
  let fraudReason: string | null = null;
  if (params.deviceHash) {
    const dupDevice = await sql`
      SELECT COUNT(*)::int AS cnt FROM referrals WHERE referrer_phone = ${referrerPhone} AND device_hash = ${params.deviceHash}
    `;
    if (Number(dupDevice[0]?.cnt || 0) >= 2) {
      fraudStatus = "flagged";
      fraudReason = "Repeated device signal on referral claims";
    }
  }

  await sql`
    INSERT INTO referrals (
      id, referrer_phone, referred_phone, code, status, reward_points, referrer_reward_points, referred_reward_points, device_hash, ip_hash, fraud_status, fraud_reason
    ) VALUES (
      ${`ref_${crypto.randomUUID()}`},
      ${referrerPhone},
      ${refPhone},
      ${code},
      'pending',
      ${rules.referralReferrerPoints},
      ${rules.referralReferrerPoints},
      ${rules.referralReferredPoints},
      ${params.deviceHash ?? null},
      ${params.ipHash ?? null},
      ${fraudStatus},
      ${fraudReason}
    )
  `;
  return { ok: true, fraudFlagged: fraudStatus === "flagged" };
}

export async function computeLoyaltyProfitability(allOrders: MarketplaceOrder[]) {
  await ensureLoyaltySchema();
  const sql = getAdminSql();
  const rules = await getLoyaltyRules();

  const [txAgg, acctAgg, refAgg, campAgg] = await Promise.all([
    sql`
      SELECT
        COALESCE(SUM(points) FILTER (WHERE tx_type IN ('earn','referral_bonus','admin_adjust') AND points > 0), 0)::int AS issued,
        COALESCE(SUM(ABS(points)) FILTER (WHERE tx_type = 'redeem'), 0)::int AS redeemed,
        COALESCE(SUM(ABS(points)) FILTER (WHERE tx_type = 'reverse'), 0)::int AS reversed,
        COALESCE(SUM(ABS(points)) FILTER (WHERE tx_type = 'expire'), 0)::int AS expired,
        COALESCE(SUM(rupee_value) FILTER (WHERE tx_type = 'redeem'), 0)::float AS discount_cost
      FROM loyalty_transactions
    `,
    sql`
      SELECT
        COUNT(*)::int AS total_accounts,
        COALESCE(SUM(points_balance), 0)::int AS outstanding_points,
        COUNT(*) FILTER (WHERE is_suspended = TRUE)::int AS suspended_accounts
      FROM loyalty_accounts
    `,
    sql`
      SELECT
        COUNT(*)::int AS total_referrals,
        COUNT(*) FILTER (WHERE status = 'rewarded')::int AS rewarded_referrals,
        COUNT(*) FILTER (WHERE fraud_status IN ('flagged','blocked'))::int AS flagged_referrals
      FROM referrals
    `,
    sql`
      SELECT COALESCE(SUM(spent_inr), 0)::float AS campaign_cost FROM reward_campaigns
    `,
  ]);

  const byCustomer = new Map<string, number>();
  let completedRev = 0;
  for (const o of allOrders) {
    if (o.orderStatus === "Delivered" || o.orderStatus === "Picked Up") {
      completedRev += Number(o.grandTotal || 0);
      const p10 = extractIndian10Digits(o.customerPhone || "");
      if (p10) byCustomer.set(p10, (byCustomer.get(p10) || 0) + 1);
    }
  }
  const uniqueCustomers = byCustomer.size;
  const repeatCustomers = Array.from(byCustomer.values()).filter((c) => c >= 2).length;

  const outstandingPts = Number(acctAgg[0]?.outstanding_points || 0);
  const totalRef = Number(refAgg[0]?.total_referrals || 0);
  const rewardedRef = Number(refAgg[0]?.rewarded_referrals || 0);
  const totalCost = Number(txAgg[0]?.discount_cost || 0) + Number(campAgg[0]?.campaign_cost || 0);

  return {
    totalAccounts: Number(acctAgg[0]?.total_accounts || 0),
    suspendedAccounts: Number(acctAgg[0]?.suspended_accounts || 0),
    totalPointsIssued: Number(txAgg[0]?.issued || 0),
    totalPointsRedeemed: Number(txAgg[0]?.redeemed || 0),
    totalPointsReversed: Number(txAgg[0]?.reversed || 0),
    totalPointsExpired: Number(txAgg[0]?.expired || 0),
    outstandingPoints: outstandingPts,
    outstandingLiabilityInr: Math.round(outstandingPts * rules.pointValueInr * 100) / 100,
    totalDiscountCostInr: Math.round(totalCost * 100) / 100,
    completedRevenueInr: Math.round(completedRev * 100) / 100,
    repeatPurchaseRatePct:
      uniqueCustomers > 0 ? Math.round((repeatCustomers / uniqueCustomers) * 100) : 0,
    totalReferrals: totalRef,
    rewardedReferrals: rewardedRef,
    flaggedReferrals: Number(refAgg[0]?.flagged_referrals || 0),
    referralConversionRatePct:
      totalRef > 0 ? Math.round((rewardedRef / totalRef) * 100) : 0,
    // Never fabricate positive ROI when real cost or revenue is zero
    campaignRoiPct:
      totalCost > 0 && completedRev > 0
        ? Math.round(((completedRev - totalCost) / totalCost) * 100)
        : null,
  };
}
