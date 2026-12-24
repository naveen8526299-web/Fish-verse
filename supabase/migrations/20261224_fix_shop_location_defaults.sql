-- =====================================================================
-- Migration: 20261224_fix_shop_location_defaults.sql
-- Purpose:
--   1. Drop hardcoded Gandhipuram defaults ('Gandhipuram', '641012',
--      11.01827, 76.96777) from public.shops so new shops can NEVER
--      silently inherit central Gandhipuram coordinates.
--   2. Allow lat/lng to be NULL until the owner pins their exact shop.
--   3. Ensure location columns (area, landmark, city, google_maps_url) exist.
--   4. Protect shop-approval columns while letting shop owners update
--      only their own shop's location & profile columns via RLS + trigger.
-- =====================================================================

-- 1. Add missing location columns idempotently
ALTER TABLE public.shops ADD COLUMN IF NOT EXISTS area TEXT;
ALTER TABLE public.shops ADD COLUMN IF NOT EXISTS landmark TEXT;
ALTER TABLE public.shops ADD COLUMN IF NOT EXISTS city TEXT;
ALTER TABLE public.shops ADD COLUMN IF NOT EXISTS pincode TEXT;
ALTER TABLE public.shops ADD COLUMN IF NOT EXISTS maps_url TEXT;
ALTER TABLE public.shops ADD COLUMN IF NOT EXISTS google_maps_url TEXT;
ALTER TABLE public.shops ADD COLUMN IF NOT EXISTS location_confirmed BOOLEAN NOT NULL DEFAULT FALSE;

-- 2. Drop hardcoded Gandhipuram DEFAULT constraints safely
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'shops' AND column_name = 'area'
  ) THEN
    ALTER TABLE public.shops ALTER COLUMN area DROP DEFAULT;
    ALTER TABLE public.shops ALTER COLUMN area DROP NOT NULL;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'shops' AND column_name = 'address'
  ) THEN
    ALTER TABLE public.shops ALTER COLUMN address DROP DEFAULT;
    ALTER TABLE public.shops ALTER COLUMN address DROP NOT NULL;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'shops' AND column_name = 'city'
  ) THEN
    ALTER TABLE public.shops ALTER COLUMN city DROP DEFAULT;
    ALTER TABLE public.shops ALTER COLUMN city DROP NOT NULL;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'shops' AND column_name = 'pincode'
  ) THEN
    ALTER TABLE public.shops ALTER COLUMN pincode DROP DEFAULT;
    ALTER TABLE public.shops ALTER COLUMN pincode DROP NOT NULL;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'shops' AND column_name = 'lat'
  ) THEN
    ALTER TABLE public.shops ALTER COLUMN lat DROP DEFAULT;
    ALTER TABLE public.shops ALTER COLUMN lat DROP NOT NULL;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'shops' AND column_name = 'lng'
  ) THEN
    ALTER TABLE public.shops ALTER COLUMN lng DROP DEFAULT;
    ALTER TABLE public.shops ALTER COLUMN lng DROP NOT NULL;
  END IF;

  -- Also drop defaults if latitude/longitude aliases exist
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'shops' AND column_name = 'latitude'
  ) THEN
    ALTER TABLE public.shops ALTER COLUMN latitude DROP DEFAULT;
    ALTER TABLE public.shops ALTER COLUMN latitude DROP NOT NULL;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'shops' AND column_name = 'longitude'
  ) THEN
    ALTER TABLE public.shops ALTER COLUMN longitude DROP DEFAULT;
    ALTER TABLE public.shops ALTER COLUMN longitude DROP NOT NULL;
  END IF;
END $$;

-- 3. Mark existing non-Gandhipuram pinned shops as confirmed
UPDATE public.shops
SET location_confirmed = TRUE
WHERE lat IS NOT NULL
  AND lng IS NOT NULL
  AND abs(lat) > 0.001
  AND abs(lng) > 0.001
  AND NOT (abs(lat - 11.01827) < 0.0002 AND abs(lng - 76.96777) < 0.0002)
  AND NOT (abs(lat - 11.0168) < 0.0002 AND abs(lng - 76.9688) < 0.0002);

-- 4. Coordinate bounds constraint (allows NULL when unset, rejects 0/NaN/out-of-range)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'shops_valid_lat_lng_chk'
  ) THEN
    ALTER TABLE public.shops
      ADD CONSTRAINT shops_valid_lat_lng_chk
      CHECK (
        (lat IS NULL AND lng IS NULL)
        OR (
          lat IS NOT NULL AND lng IS NOT NULL
          AND lat BETWEEN -90 AND 90
          AND lng BETWEEN -180 AND 180
          AND abs(lat) > 0.001
          AND abs(lng) > 0.001
        )
      );
  END IF;
END $$;

-- 5. Sync RLS policy so authenticated shop owners/members can update
--    ONLY their own shop row (never Shop B).
ALTER TABLE public.shops ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Shop owner can update own shop location" ON public.shops;
CREATE POLICY "Shop owner can update own shop location"
ON public.shops
FOR UPDATE
TO authenticated
USING (
  owner_user_id = auth.uid()
  OR (
    EXISTS (
      SELECT 1 FROM public.shop_members sm
      WHERE sm.shop_id = shops.id
        AND sm.user_id = auth.uid()
        AND sm.is_active = TRUE
        AND sm.member_role IN ('owner', 'staff')
    )
  )
)
WITH CHECK (
  owner_user_id = auth.uid()
  OR (
    EXISTS (
      SELECT 1 FROM public.shop_members sm
      WHERE sm.shop_id = shops.id
        AND sm.user_id = auth.uid()
        AND sm.is_active = TRUE
        AND sm.member_role IN ('owner', 'staff')
    )
  )
);

-- 6. Guard trigger: prevent non-admin shop owners from modifying
--    status, is_demo, or admin_notes during location/profile updates.
CREATE OR REPLACE FUNCTION public.guard_shop_owner_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon') THEN
    IF NEW.status IS DISTINCT FROM OLD.status
       OR NEW.is_demo IS DISTINCT FROM OLD.is_demo
       OR NEW.admin_notes IS DISTINCT FROM OLD.admin_notes THEN
      IF NOT public.has_admin_permission(auth.uid(), 'shops', 'update') THEN
        RAISE EXCEPTION 'Only platform admins can change shop approval status or demo flags.';
      END IF;
    END IF;
  END IF;
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_shop_owner_update ON public.shops;
CREATE TRIGGER trg_guard_shop_owner_update
BEFORE UPDATE ON public.shops
FOR EACH ROW
EXECUTE FUNCTION public.guard_shop_owner_update();
