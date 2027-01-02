-- FissoFish Phase 3: Product Customisation Options & Extra Charges (Idempotent Supabase Mirror Migration)
-- NOTE: Live production runtime uses Neon PostgreSQL (lazy DDL in src/lib/commerce-v3-db.ts).
-- Preserves all existing records.

CREATE TABLE IF NOT EXISTS public.product_customisation_options (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL,
  shop_id TEXT NOT NULL,
  group_name TEXT NOT NULL,
  option_label TEXT NOT NULL,
  extra_charge_inr DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK (extra_charge_inr >= 0),
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  in_stock BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INT NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_prod_cust_opts_prod
  ON public.product_customisation_options (product_id, sort_order ASC);
CREATE INDEX IF NOT EXISTS idx_prod_cust_opts_shop
  ON public.product_customisation_options (shop_id);

ALTER TABLE public.product_customisation_options ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read customisation options" ON public.product_customisation_options;
CREATE POLICY "Public read customisation options"
  ON public.product_customisation_options FOR SELECT
  USING (TRUE);

DROP POLICY IF EXISTS "Partner manage own customisation options" ON public.product_customisation_options;
CREATE POLICY "Partner manage own customisation options"
  ON public.product_customisation_options FOR ALL
  USING (public.is_super_admin() OR EXISTS (
    SELECT 1 FROM public.shops s WHERE s.id::text = shop_id AND s.owner_id = auth.uid()
  ))
  WITH CHECK (public.is_super_admin() OR EXISTS (
    SELECT 1 FROM public.shops s WHERE s.id::text = shop_id AND s.owner_id = auth.uid()
  ));
