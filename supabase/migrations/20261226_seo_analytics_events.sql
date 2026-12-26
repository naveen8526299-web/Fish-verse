-- =====================================================================
-- FissoFish Consent-Aware SEO & Conversion Analytics (Idempotent)
-- Stores zero customer PII and zero customer GPS coordinates.
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.seo_analytics_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  product_id UUID NULL,
  category_slug TEXT NULL,
  event_type TEXT NOT NULL CHECK (event_type IN (
    'storefront_visit', 'product_click', 'whatsapp_click', 'phone_click',
    'maps_click', 'add_to_cart', 'checkout_start', 'order_complete',
    'category_view', 'search_query'
  )),
  search_term TEXT NULL,
  referrer_host TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_seo_events_shop_type_time
  ON public.seo_analytics_events (shop_id, event_type, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_seo_events_type_time
  ON public.seo_analytics_events (event_type, created_at DESC);

ALTER TABLE public.seo_analytics_events ENABLE ROW LEVEL SECURITY;

-- Strict non-PII anonymous insert for consented events
DROP POLICY IF EXISTS "fisso_seo_ev_insert" ON public.seo_analytics_events;
CREATE POLICY "fisso_seo_ev_insert"
  ON public.seo_analytics_events FOR INSERT
  WITH CHECK (
    event_type IN (
      'storefront_visit', 'product_click', 'whatsapp_click', 'phone_click',
      'maps_click', 'add_to_cart', 'checkout_start', 'order_complete',
      'category_view', 'search_query'
    )
    AND (search_term IS NULL OR LENGTH(search_term) <= 60)
  );

-- Owners read ONLY their own shop's aggregated analytics; super_admin reads all
DROP POLICY IF EXISTS "fisso_seo_ev_owner_read" ON public.seo_analytics_events;
CREATE POLICY "fisso_seo_ev_owner_read"
  ON public.seo_analytics_events FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR (
      shop_id IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM public.shops s
        WHERE s.id = shop_id AND s.owner_user_id = auth.uid()
      )
    )
  );
