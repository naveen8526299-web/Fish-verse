-- FissoFish Rewards, Retention, Referral & Partner Growth System
-- Idempotent PostgreSQL / Supabase Migration with strict Row Level Security (RLS)
-- Reuses existing loyalty_accounts, loyalty_transactions, referral_codes, referrals tables.

-- 1. Extend existing loyalty_accounts
ALTER TABLE IF EXISTS public.loyalty_accounts
  ADD COLUMN IF NOT EXISTS pending_points INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS redeemed_points INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS expired_points INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS tier_slug TEXT NOT NULL DEFAULT 'starter',
  ADD COLUMN IF NOT EXISTS tier_spend_12m NUMERIC NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS tier_orders_12m INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS tier_review_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '365 days'),
  ADD COLUMN IF NOT EXISTS birthday_mmdd TEXT,
  ADD COLUMN IF NOT EXISTS is_suspended BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS suspended_reason TEXT,
  ADD COLUMN IF NOT EXISTS fraud_flags INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- 2. Extend existing loyalty_transactions
ALTER TABLE IF EXISTS public.loyalty_transactions
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'posted',
  ADD COLUMN IF NOT EXISTS rupee_value NUMERIC NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS actor_user_id TEXT,
  ADD COLUMN IF NOT EXISTS reason TEXT,
  ADD COLUMN IF NOT EXISTS shop_id TEXT,
  ADD COLUMN IF NOT EXISTS campaign_id TEXT,
  ADD COLUMN IF NOT EXISTS metadata JSONB;

CREATE UNIQUE INDEX IF NOT EXISTS idx_loyalty_tx_event_key
  ON public.loyalty_transactions (event_key)
  WHERE event_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_loyalty_tx_phone_created
  ON public.loyalty_transactions (customer_phone, created_at DESC);

-- 3. Extend existing referrals
ALTER TABLE IF EXISTS public.referrals
  ADD COLUMN IF NOT EXISTS referrer_reward_points INT NOT NULL DEFAULT 50,
  ADD COLUMN IF NOT EXISTS referred_reward_points INT NOT NULL DEFAULT 50,
  ADD COLUMN IF NOT EXISTS device_hash TEXT,
  ADD COLUMN IF NOT EXISTS ip_hash TEXT,
  ADD COLUMN IF NOT EXISTS fraud_status TEXT NOT NULL DEFAULT 'clean',
  ADD COLUMN IF NOT EXISTS fraud_reason TEXT,
  ADD COLUMN IF NOT EXISTS rewarded_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS reversed_at TIMESTAMPTZ;

-- 4. Loyalty configuration singleton
CREATE TABLE IF NOT EXISTS public.loyalty_rules (
  id TEXT PRIMARY KEY,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  points_per_100_inr NUMERIC NOT NULL DEFAULT 5,
  point_value_inr NUMERIC NOT NULL DEFAULT 1,
  min_order_for_earn NUMERIC NOT NULL DEFAULT 100,
  min_points_to_redeem INT NOT NULL DEFAULT 50,
  max_redemption_pct_of_order NUMERIC NOT NULL DEFAULT 20,
  max_redemption_points_per_order INT NOT NULL DEFAULT 500,
  point_expiry_days INT NOT NULL DEFAULT 180,
  first_order_bonus_points INT NOT NULL DEFAULT 25,
  referral_referrer_points INT NOT NULL DEFAULT 50,
  referral_referred_points INT NOT NULL DEFAULT 50,
  referral_min_order_inr NUMERIC NOT NULL DEFAULT 300,
  max_referrals_per_account INT NOT NULL DEFAULT 10,
  allow_coupon_stacking BOOLEAN NOT NULL DEFAULT FALSE,
  birthday_bonus_points INT NOT NULL DEFAULT 50,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by TEXT
);

INSERT INTO public.loyalty_rules (id) VALUES ('default') ON CONFLICT (id) DO NOTHING;

-- 5. Membership tiers
CREATE TABLE IF NOT EXISTS public.membership_tiers (
  slug TEXT PRIMARY KEY,
  name_en TEXT NOT NULL,
  name_ta TEXT NOT NULL,
  min_spend_12m NUMERIC NOT NULL DEFAULT 0,
  min_orders_12m INT NOT NULL DEFAULT 0,
  earn_multiplier NUMERIC NOT NULL DEFAULT 1,
  benefits JSONB NOT NULL DEFAULT '[]'::jsonb,
  sort_order INT NOT NULL DEFAULT 1
);

INSERT INTO public.membership_tiers (slug, name_en, name_ta, min_spend_12m, min_orders_12m, earn_multiplier, benefits, sort_order) VALUES
  ('starter', 'Starter', 'தொடக்க நிலை', 0, 0, 1.0, '["Earn standard reward points on delivered orders","Share referral code for bonus points"]'::jsonb, 1),
  ('silver', 'Silver', 'வெள்ளி', 2500, 4, 1.25, '["1.25x reward points multiplier","Access to Silver member offers when active"]'::jsonb, 2),
  ('gold', 'Gold', 'தங்கம்', 7500, 10, 1.5, '["1.5x reward points multiplier","Early access to selected festival promotions"]'::jsonb, 3),
  ('platinum', 'Platinum', 'பிளாட்டினம்', 15000, 20, 2.0, '["2x reward points multiplier","Priority care when helpline agents are available"]'::jsonb, 4)
ON CONFLICT (slug) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.membership_history (
  id TEXT PRIMARY KEY,
  customer_phone TEXT NOT NULL,
  old_tier TEXT,
  new_tier TEXT NOT NULL,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Reward campaigns
CREATE TABLE IF NOT EXISTS public.reward_campaigns (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  title_ta TEXT,
  description TEXT,
  campaign_type TEXT NOT NULL DEFAULT 'festival',
  bonus_points INT NOT NULL DEFAULT 0,
  multiplier NUMERIC NOT NULL DEFAULT 1,
  min_order_value NUMERIC NOT NULL DEFAULT 0,
  shop_id TEXT,
  category_slug TEXT,
  budget_inr NUMERIC NOT NULL DEFAULT 0,
  spent_inr NUMERIC NOT NULL DEFAULT 0,
  per_user_limit INT NOT NULL DEFAULT 1,
  starts_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ends_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '30 days'),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Reward redemptions ledger
CREATE TABLE IF NOT EXISTS public.reward_redemptions (
  id TEXT PRIMARY KEY,
  customer_phone TEXT NOT NULL,
  order_id TEXT NOT NULL,
  points_redeemed INT NOT NULL CHECK (points_redeemed > 0),
  discount_inr NUMERIC NOT NULL CHECK (discount_inr >= 0),
  status TEXT NOT NULL DEFAULT 'applied' CHECK (status IN ('applied','reversed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Customer favourites & alerts
CREATE TABLE IF NOT EXISTS public.customer_favourites (
  id TEXT PRIMARY KEY,
  customer_phone TEXT NOT NULL,
  target_type TEXT NOT NULL CHECK (target_type IN ('product','shop')),
  target_id TEXT NOT NULL,
  notify_restock BOOLEAN NOT NULL DEFAULT FALSE,
  notify_price_drop BOOLEAN NOT NULL DEFAULT FALSE,
  target_price NUMERIC,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (customer_phone, target_type, target_id)
);

-- 9. Shopping lists
CREATE TABLE IF NOT EXISTS public.shopping_lists (
  id TEXT PRIMARY KEY,
  customer_phone TEXT NOT NULL,
  name TEXT NOT NULL,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Scheduled / recurring orders (NO auto-charge unless authorized)
CREATE TABLE IF NOT EXISTS public.scheduled_orders (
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
);

-- 11. Seller achievements
CREATE TABLE IF NOT EXISTS public.seller_achievements (
  slug TEXT PRIMARY KEY,
  name_en TEXT NOT NULL,
  name_ta TEXT NOT NULL,
  min_completed_orders INT NOT NULL DEFAULT 0,
  min_avg_rating NUMERIC NOT NULL DEFAULT 0,
  benefits JSONB NOT NULL DEFAULT '[]'::jsonb,
  sort_order INT NOT NULL DEFAULT 1
);

INSERT INTO public.seller_achievements (slug, name_en, name_ta, min_completed_orders, min_avg_rating, benefits, sort_order) VALUES
  ('new_partner', 'New Partner', 'புதிய கூட்டாளர்', 0, 0, '["Branded public storefront","Daily rates & order manager"]'::jsonb, 1),
  ('active_partner', 'Active Partner', 'செயல்படும் கூட்டாளர்', 10, 3.8, '["Active Partner badge on storefront","Repeat-customer insights"]'::jsonb, 2),
  ('gold_partner', 'Gold Partner', 'தங்க கூட்டாளர்', 50, 4.2, '["Gold Partner badge","Priority campaign eligibility"]'::jsonb, 3),
  ('premium_partner', 'Premium Partner', 'பிரீமியம் கூட்டாளர்', 100, 4.5, '["Premium Partner badge","Featured placement opportunities when offered"]'::jsonb, 4)
ON CONFLICT (slug) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.seller_achievement_history (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL,
  old_tier TEXT,
  new_tier TEXT NOT NULL,
  completed_orders INT NOT NULL DEFAULT 0,
  avg_rating NUMERIC NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. Customer notification preferences
CREATE TABLE IF NOT EXISTS public.notification_preferences (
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
);

-- 13. Immutable loyalty audit logs (append-only)
CREATE TABLE IF NOT EXISTS public.loyalty_audit_logs (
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
);

CREATE OR REPLACE FUNCTION public.prevent_loyalty_audit_mutation()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'loyalty_audit_logs is strictly append-only and cannot be updated or deleted.';
END;
$$;

DROP TRIGGER IF EXISTS trg_loyalty_audit_immutable ON public.loyalty_audit_logs;
CREATE TRIGGER trg_loyalty_audit_immutable
  BEFORE UPDATE OR DELETE ON public.loyalty_audit_logs
  FOR EACH ROW EXECUTE FUNCTION public.prevent_loyalty_audit_mutation();

-- 14. Enable Row Level Security (RLS) on every loyalty & retention table
ALTER TABLE IF EXISTS public.loyalty_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.loyalty_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.referral_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.referrals ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.loyalty_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.membership_tiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.membership_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.reward_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.reward_redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.customer_favourites ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.shopping_lists ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.scheduled_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.seller_achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.seller_achievement_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.loyalty_audit_logs ENABLE ROW LEVEL SECURITY;

-- Public read-only for programme configuration (no customer PII)
DROP POLICY IF EXISTS "Public read loyalty rules" ON public.loyalty_rules;
CREATE POLICY "Public read loyalty rules" ON public.loyalty_rules FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "Public read membership tiers" ON public.membership_tiers;
CREATE POLICY "Public read membership tiers" ON public.membership_tiers FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "Public read active reward campaigns" ON public.reward_campaigns;
CREATE POLICY "Public read active reward campaigns" ON public.reward_campaigns
  FOR SELECT USING (is_active = TRUE AND NOW() >= starts_at AND NOW() <= ends_at);

DROP POLICY IF EXISTS "Public read seller achievements" ON public.seller_achievements;
CREATE POLICY "Public read seller achievements" ON public.seller_achievements FOR SELECT USING (TRUE);

-- All personal loyalty, referral, favourite, list, schedule, and audit mutations occur ONLY via trusted server/service_role APIs.
-- No anonymous INSERT/UPDATE/DELETE policies are granted.
