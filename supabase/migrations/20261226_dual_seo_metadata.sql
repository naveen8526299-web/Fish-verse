-- =====================================================================
-- FissoFish Dual SEO Strategy Migration (Idempotent)
-- Adds SEO metadata columns on existing `shops` and `products` tables
-- plus sitemap tracking log. Zero duplicate core tables created.
-- =====================================================================

-- 1. Shop SEO metadata & Google Business Profile link
ALTER TABLE public.shops
  ADD COLUMN IF NOT EXISTS seo_title TEXT NULL,
  ADD COLUMN IF NOT EXISTS seo_description TEXT NULL,
  ADD COLUMN IF NOT EXISTS locality_slug TEXT NULL,
  ADD COLUMN IF NOT EXISTS google_business_profile_url TEXT NULL,
  ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ NULL;

-- Backfill locality_slug from existing area text safely (never hardcode Gandhipuram)
UPDATE public.shops
SET locality_slug = TRIM(BOTH '-' FROM REGEXP_REPLACE(LOWER(area), '[^a-z0-9]+', '-', 'g'))
WHERE locality_slug IS NULL AND area IS NOT NULL AND TRIM(area) <> '';

-- 2. Product SEO metadata
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS seo_slug TEXT NULL,
  ADD COLUMN IF NOT EXISTS seo_title TEXT NULL,
  ADD COLUMN IF NOT EXISTS seo_description TEXT NULL;

-- 3. Optional SEO sitemap generation / audit snapshot log
CREATE TABLE IF NOT EXISTS public.seo_sitemap_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  published_shops_count INT NOT NULL DEFAULT 0,
  published_products_count INT NOT NULL DEFAULT 0,
  locality_pages_count INT NOT NULL DEFAULT 0,
  category_pages_count INT NOT NULL DEFAULT 0,
  generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.seo_sitemap_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "fisso_seo_logs_admin_read" ON public.seo_sitemap_logs;
CREATE POLICY "fisso_seo_logs_admin_read"
  ON public.seo_sitemap_logs FOR SELECT
  USING (public.is_super_admin());

-- 4. Public discovery indexes (only active non-demo shops)
CREATE INDEX IF NOT EXISTS idx_shops_active_slug
  ON public.shops (slug)
  WHERE status = 'active' AND COALESCE(is_demo, FALSE) = FALSE;

CREATE INDEX IF NOT EXISTS idx_shops_active_locality
  ON public.shops (locality_slug)
  WHERE status = 'active' AND COALESCE(is_demo, FALSE) = FALSE;

-- 5. Confirm public SELECT policies strictly exclude pending/suspended/demo shops
DROP POLICY IF EXISTS "fisso_shops_public_seo_read" ON public.shops;
CREATE POLICY "fisso_shops_public_seo_read"
  ON public.shops FOR SELECT
  USING (status = 'active' AND COALESCE(is_demo, FALSE) = FALSE);
