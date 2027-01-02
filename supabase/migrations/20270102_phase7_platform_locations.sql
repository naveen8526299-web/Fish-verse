-- FissoFish Phase 7: Expandable Platform Locations & Service Areas RLS Mirror Migration
-- Idempotent Supabase / PostgreSQL mirror migration

CREATE TABLE IF NOT EXISTS public.platform_locations (
  id TEXT PRIMARY KEY,
  city_slug TEXT NOT NULL,
  city_name TEXT NOT NULL,
  area_slug TEXT NOT NULL,
  area_name TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'Tamil Nadu',
  pincode TEXT,
  delivery_supported BOOLEAN NOT NULL DEFAULT TRUE,
  is_primary_city BOOLEAN NOT NULL DEFAULT FALSE,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INT NOT NULL DEFAULT 50,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (city_slug, area_slug)
);

CREATE INDEX IF NOT EXISTS idx_platform_locations_city
  ON public.platform_locations (city_slug, enabled, sort_order ASC);

ALTER TABLE IF EXISTS public.platform_locations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "locations_public_read_enabled" ON public.platform_locations;
CREATE POLICY "locations_public_read_enabled" ON public.platform_locations
  FOR SELECT USING (enabled = TRUE);

DROP POLICY IF EXISTS "locations_admin_manage_all" ON public.platform_locations;
CREATE POLICY "locations_admin_manage_all" ON public.platform_locations
  FOR ALL USING (
    (auth.jwt() ->> 'role') IN ('super_admin', 'admin', 'ops_manager')
  )
  WITH CHECK (
    (auth.jwt() ->> 'role') IN ('super_admin', 'admin', 'ops_manager')
  );
