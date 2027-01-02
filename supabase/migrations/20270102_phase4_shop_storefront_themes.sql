-- FissoFish Phase 4: Individual Shop Storefront Themes & Draft/Publish (Idempotent Supabase Mirror)
-- NOTE: Live production runtime uses Neon PostgreSQL (src/lib/categories-db.ts).

CREATE TABLE IF NOT EXISTS public.shop_storefront_themes (
  shop_id TEXT PRIMARY KEY,
  preset_key TEXT NOT NULL DEFAULT 'editorial_marine',
  theme_slug TEXT NOT NULL DEFAULT 'multi_category',
  primary_color TEXT NOT NULL DEFAULT '#102B2E',
  accent_color TEXT NOT NULL DEFAULT '#205651',
  logo_url TEXT,
  hero_image_url TEXT,
  hero_headline TEXT,
  hero_subtitle TEXT,
  featured_product_ids_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  announcement_text TEXT,
  draft_config_json JSONB,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  published_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.shop_storefront_themes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read published storefront themes" ON public.shop_storefront_themes;
CREATE POLICY "Public read published storefront themes"
  ON public.shop_storefront_themes FOR SELECT
  USING (is_published = TRUE);

DROP POLICY IF EXISTS "Partner manage own storefront theme" ON public.shop_storefront_themes;
CREATE POLICY "Partner manage own storefront theme"
  ON public.shop_storefront_themes FOR ALL
  USING (public.is_super_admin() OR EXISTS (
    SELECT 1 FROM public.shops s WHERE s.id::text = shop_id AND s.owner_id = auth.uid()
  ))
  WITH CHECK (public.is_super_admin() OR EXISTS (
    SELECT 1 FROM public.shops s WHERE s.id::text = shop_id AND s.owner_id = auth.uid()
  ));
