-- FissoFish Phase 5: Advanced Advertising, Offers, Funding-Source Separation & Deduplicated Analytics
-- Idempotent Supabase / PostgreSQL RLS mirror migration (live runtime also runs additive DDL in categories-db.ts / commerce-v3-db.ts)

-- 1. Extend shop_advertisements
ALTER TABLE IF EXISTS public.shop_advertisements
  ADD COLUMN IF NOT EXISTS funding_source TEXT NOT NULL DEFAULT 'partner_funded',
  ADD COLUMN IF NOT EXISTS template_key TEXT,
  ADD COLUMN IF NOT EXISTS priority INT NOT NULL DEFAULT 10,
  ADD COLUMN IF NOT EXISTS budget_inr DOUBLE PRECISION NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS target_area TEXT,
  ADD COLUMN IF NOT EXISTS campaign_type TEXT,
  ADD COLUMN IF NOT EXISTS discount_text TEXT,
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS approved_by TEXT,
  ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ;

ALTER TABLE IF EXISTS public.shop_advertisements
  DROP CONSTRAINT IF EXISTS shop_advertisements_funding_source_check;
ALTER TABLE IF EXISTS public.shop_advertisements
  ADD CONSTRAINT shop_advertisements_funding_source_check
  CHECK (funding_source IN ('partner_funded', 'platform_funded'));

ALTER TABLE IF EXISTS public.shop_advertisements
  DROP CONSTRAINT IF EXISTS shop_advertisements_placement_check;
ALTER TABLE IF EXISTS public.shop_advertisements
  ADD CONSTRAINT shop_advertisements_placement_check
  CHECK (placement IN ('homepage_banner','featured_shop','sponsored_product','category_banner','shop_banner','offer_strip'));

-- 2. Extend shop_ad_metrics
ALTER TABLE IF EXISTS public.shop_ad_metrics
  ADD COLUMN IF NOT EXISTS product_views BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cart_adds BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS revenue_attributed_inr DOUBLE PRECISION NOT NULL DEFAULT 0;

-- 3. Create deduplicated shop_ad_events
CREATE TABLE IF NOT EXISTS public.shop_ad_events (
  event_key TEXT PRIMARY KEY,
  ad_id TEXT NOT NULL,
  shop_id TEXT,
  target_category TEXT,
  metric TEXT NOT NULL CHECK (metric IN ('impression','click','product_view','cart_add','order_attributed')),
  order_id TEXT,
  revenue_inr DOUBLE PRECISION NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_shop_ad_events_ad_metric ON public.shop_ad_events (ad_id, metric, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_shop_ad_events_shop_time ON public.shop_ad_events (shop_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_shop_ad_events_time ON public.shop_ad_events (created_at DESC);

-- 4. Extend v3_coupons and admin_coupons with strict funding-source attribution
ALTER TABLE IF EXISTS public.v3_coupons
  ADD COLUMN IF NOT EXISTS funding_source TEXT NOT NULL DEFAULT 'partner_funded',
  ADD COLUMN IF NOT EXISTS category_slug TEXT,
  ADD COLUMN IF NOT EXISTS applies_to_product_ids_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS campaign_type TEXT,
  ADD COLUMN IF NOT EXISTS first_order_only BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS free_delivery BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS stackable BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS terms_text TEXT;

ALTER TABLE IF EXISTS public.v3_coupons
  DROP CONSTRAINT IF EXISTS v3_coupons_funding_source_check;
ALTER TABLE IF EXISTS public.v3_coupons
  ADD CONSTRAINT v3_coupons_funding_source_check
  CHECK (funding_source IN ('partner_funded', 'platform_funded'));

ALTER TABLE IF EXISTS public.admin_coupons
  ADD COLUMN IF NOT EXISTS funding_source TEXT NOT NULL DEFAULT 'platform_funded';

-- 5. Enable Row Level Security & Strict Isolation Policies
ALTER TABLE IF EXISTS public.shop_advertisements ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.shop_ad_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.shop_ad_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.v3_coupons ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "ads_public_read_live" ON public.shop_advertisements;
CREATE POLICY "ads_public_read_live" ON public.shop_advertisements
  FOR SELECT USING (
    status = 'active'
    AND is_active = TRUE
    AND starts_at <= NOW()
    AND ends_at > NOW()
  );

DROP POLICY IF EXISTS "ads_owner_read_own" ON public.shop_advertisements;
CREATE POLICY "ads_owner_read_own" ON public.shop_advertisements
  FOR SELECT USING (
    shop_id = (auth.jwt() ->> 'shop_id')
    OR (auth.jwt() ->> 'role') = 'super_admin'
  );

DROP POLICY IF EXISTS "ads_owner_insert_partner_pending" ON public.shop_advertisements;
CREATE POLICY "ads_owner_insert_partner_pending" ON public.shop_advertisements
  FOR INSERT WITH CHECK (
    (shop_id = (auth.jwt() ->> 'shop_id') AND funding_source = 'partner_funded' AND status = 'pending')
    OR (auth.jwt() ->> 'role') = 'super_admin'
  );

DROP POLICY IF EXISTS "ads_owner_toggle_or_admin_all" ON public.shop_advertisements;
CREATE POLICY "ads_owner_toggle_or_admin_all" ON public.shop_advertisements
  FOR UPDATE USING (
    shop_id = (auth.jwt() ->> 'shop_id')
    OR (auth.jwt() ->> 'role') = 'super_admin'
  );

DROP POLICY IF EXISTS "ad_metrics_owner_or_admin_read" ON public.shop_ad_metrics;
CREATE POLICY "ad_metrics_owner_or_admin_read" ON public.shop_ad_metrics
  FOR SELECT USING (
    (auth.jwt() ->> 'role') = 'super_admin'
    OR EXISTS (
      SELECT 1 FROM public.shop_advertisements a
      WHERE a.id = shop_ad_metrics.ad_id
        AND a.shop_id = (auth.jwt() ->> 'shop_id')
    )
  );

DROP POLICY IF EXISTS "ad_events_owner_or_admin_read" ON public.shop_ad_events;
CREATE POLICY "ad_events_owner_or_admin_read" ON public.shop_ad_events
  FOR SELECT USING (
    (auth.jwt() ->> 'role') = 'super_admin'
    OR shop_id = (auth.jwt() ->> 'shop_id')
  );

DROP POLICY IF EXISTS "v3_coupons_public_read_active" ON public.v3_coupons;
CREATE POLICY "v3_coupons_public_read_active" ON public.v3_coupons
  FOR SELECT USING (
    is_active = TRUE AND valid_from <= NOW() AND valid_until > NOW()
  );

DROP POLICY IF EXISTS "v3_coupons_owner_manage_own" ON public.v3_coupons;
CREATE POLICY "v3_coupons_owner_manage_own" ON public.v3_coupons
  FOR ALL USING (
    (shop_id = (auth.jwt() ->> 'shop_id') AND funding_source = 'partner_funded')
    OR (auth.jwt() ->> 'role') = 'super_admin'
  )
  WITH CHECK (
    (shop_id = (auth.jwt() ->> 'shop_id') AND funding_source = 'partner_funded')
    OR (auth.jwt() ->> 'role') = 'super_admin'
  );
