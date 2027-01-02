-- FissoFish Phase 6: Partner-Managed Shop Collections & Business Analytics RLS Mirror Migration
-- Idempotent Supabase / PostgreSQL mirror migration

CREATE TABLE IF NOT EXISTS public.shop_collections (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL,
  title TEXT NOT NULL,
  slug TEXT NOT NULL,
  description TEXT,
  image_url TEXT,
  product_ids_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  featured BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INT NOT NULL DEFAULT 10,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (shop_id, slug)
);

CREATE INDEX IF NOT EXISTS idx_shop_collections_shop
  ON public.shop_collections (shop_id, enabled, sort_order ASC);

ALTER TABLE IF EXISTS public.shop_collections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "shop_collections_public_read_enabled" ON public.shop_collections;
CREATE POLICY "shop_collections_public_read_enabled" ON public.shop_collections
  FOR SELECT USING (enabled = TRUE);

DROP POLICY IF EXISTS "shop_collections_owner_manage_own" ON public.shop_collections;
CREATE POLICY "shop_collections_owner_manage_own" ON public.shop_collections
  FOR ALL USING (
    shop_id = (auth.jwt() ->> 'shop_id')
    OR (auth.jwt() ->> 'role') = 'super_admin'
  )
  WITH CHECK (
    shop_id = (auth.jwt() ->> 'shop_id')
    OR (auth.jwt() ->> 'role') = 'super_admin'
  );
