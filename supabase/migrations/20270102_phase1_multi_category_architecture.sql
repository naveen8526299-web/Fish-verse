-- FissoFish Phase 1: Multi-Category Architecture (Idempotent Supabase Mirror Migration)
-- NOTE: Live production runtime uses Neon PostgreSQL (lazy DDL in src/lib/categories-db.ts and
-- src/lib/commerce-v3-db.ts). This migration mirrors the exact relational structure + RLS policies
-- for Supabase PostgreSQL if/when Supabase is re-enabled. NEVER drops existing records.

CREATE TABLE IF NOT EXISTS public.marketplace_categories (
  slug TEXT PRIMARY KEY,
  item_category TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_ta TEXT NOT NULL,
  emoji TEXT NOT NULL DEFAULT '🍽️',
  tagline_en TEXT NOT NULL DEFAULT '',
  tagline_ta TEXT NOT NULL DEFAULT '',
  description_en TEXT,
  description_ta TEXT,
  image_url TEXT NOT NULL,
  hero_banner_url TEXT,
  theme_preset TEXT NOT NULL DEFAULT 'marine',
  accent_color TEXT NOT NULL DEFAULT '#205651',
  subcategories_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  default_cuts_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  prep_options_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  unit_modes_json JSONB NOT NULL DEFAULT '["weight"]'::jsonb,
  seo_title TEXT,
  seo_description TEXT,
  allowed_cities_json JSONB NOT NULL DEFAULT '["coimbatore"]'::jsonb,
  sort_order INT NOT NULL DEFAULT 100,
  enabled_global BOOLEAN NOT NULL DEFAULT TRUE,
  show_on_home BOOLEAN NOT NULL DEFAULT TRUE,
  is_custom BOOLEAN NOT NULL DEFAULT FALSE,
  requires_compliance_approval BOOLEAN NOT NULL DEFAULT FALSE,
  compliance_note TEXT,
  deleted_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by TEXT
);

CREATE TABLE IF NOT EXISTS public.marketplace_subcategories (
  id TEXT PRIMARY KEY,
  category_slug TEXT NOT NULL REFERENCES public.marketplace_categories(slug) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  name_en TEXT NOT NULL,
  name_ta TEXT NOT NULL DEFAULT '',
  image_url TEXT,
  description TEXT,
  sort_order INT NOT NULL DEFAULT 50,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (category_slug, slug)
);
CREATE INDEX IF NOT EXISTS idx_subcats_cat_sort
  ON public.marketplace_subcategories (category_slug, enabled, sort_order ASC);

CREATE TABLE IF NOT EXISTS public.shop_enabled_categories (
  shop_id TEXT NOT NULL,
  category_slug TEXT NOT NULL REFERENCES public.marketplace_categories(slug) ON DELETE CASCADE,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (shop_id, category_slug)
);
CREATE INDEX IF NOT EXISTS idx_shop_enabled_cats_slug
  ON public.shop_enabled_categories (category_slug, enabled);

CREATE TABLE IF NOT EXISTS public.product_variants (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL,
  shop_id TEXT NOT NULL,
  label TEXT NOT NULL,
  weight_grams INT CHECK (weight_grams IS NULL OR weight_grams > 0),
  price_inr DOUBLE PRECISION NOT NULL CHECK (price_inr >= 0),
  unit_mode TEXT NOT NULL DEFAULT 'weight' CHECK (unit_mode IN ('weight','piece','pack')),
  in_stock BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INT NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_prod_variants_prod ON public.product_variants (product_id, sort_order ASC);
CREATE INDEX IF NOT EXISTS idx_prod_variants_shop ON public.product_variants (shop_id);

CREATE TABLE IF NOT EXISTS public.product_media (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL,
  shop_id TEXT NOT NULL,
  image_url TEXT NOT NULL,
  alt_text TEXT,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_prod_media_prod ON public.product_media (product_id, sort_order ASC);

-- Row Level Security (strict public read / partner own-shop / admin all)
ALTER TABLE public.marketplace_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.marketplace_subcategories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_enabled_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_media ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read active categories" ON public.marketplace_categories;
CREATE POLICY "Public read active categories"
  ON public.marketplace_categories FOR SELECT
  USING (enabled_global = TRUE AND deleted_at IS NULL);

DROP POLICY IF EXISTS "Public read active subcategories" ON public.marketplace_subcategories;
CREATE POLICY "Public read active subcategories"
  ON public.marketplace_subcategories FOR SELECT
  USING (enabled = TRUE);

DROP POLICY IF EXISTS "Public read enabled shop categories" ON public.shop_enabled_categories;
CREATE POLICY "Public read enabled shop categories"
  ON public.shop_enabled_categories FOR SELECT
  USING (enabled = TRUE);

DROP POLICY IF EXISTS "Public read product variants" ON public.product_variants;
CREATE POLICY "Public read product variants"
  ON public.product_variants FOR SELECT
  USING (TRUE);

DROP POLICY IF EXISTS "Public read product media" ON public.product_media;
CREATE POLICY "Public read product media"
  ON public.product_media FOR SELECT
  USING (TRUE);

-- Admin & partner write policies rely on server-verified role helpers (auth.uid() -> shops / user_roles)
DROP POLICY IF EXISTS "Admin manage categories" ON public.marketplace_categories;
CREATE POLICY "Admin manage categories"
  ON public.marketplace_categories FOR ALL
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "Admin manage subcategories" ON public.marketplace_subcategories;
CREATE POLICY "Admin manage subcategories"
  ON public.marketplace_subcategories FOR ALL
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "Partner manage own shop categories" ON public.shop_enabled_categories;
CREATE POLICY "Partner manage own shop categories"
  ON public.shop_enabled_categories FOR ALL
  USING (public.is_super_admin() OR EXISTS (
    SELECT 1 FROM public.shops s WHERE s.id::text = shop_id AND s.owner_id = auth.uid()
  ))
  WITH CHECK (public.is_super_admin() OR EXISTS (
    SELECT 1 FROM public.shops s WHERE s.id::text = shop_id AND s.owner_id = auth.uid()
  ));

DROP POLICY IF EXISTS "Partner manage own product variants" ON public.product_variants;
CREATE POLICY "Partner manage own product variants"
  ON public.product_variants FOR ALL
  USING (public.is_super_admin() OR EXISTS (
    SELECT 1 FROM public.shops s WHERE s.id::text = shop_id AND s.owner_id = auth.uid()
  ))
  WITH CHECK (public.is_super_admin() OR EXISTS (
    SELECT 1 FROM public.shops s WHERE s.id::text = shop_id AND s.owner_id = auth.uid()
  ));

DROP POLICY IF EXISTS "Partner manage own product media" ON public.product_media;
CREATE POLICY "Partner manage own product media"
  ON public.product_media FOR ALL
  USING (public.is_super_admin() OR EXISTS (
    SELECT 1 FROM public.shops s WHERE s.id::text = shop_id AND s.owner_id = auth.uid()
  ))
  WITH CHECK (public.is_super_admin() OR EXISTS (
    SELECT 1 FROM public.shops s WHERE s.id::text = shop_id AND s.owner_id = auth.uid()
  ));
