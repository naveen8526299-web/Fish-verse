-- =====================================================================
-- FissoFish Partner — Swiggy-Style Shop Open / Closed Control System
-- Idempotent Migration (2026-12-21)
-- Covers:
--   1. New columns on public.shops (open_mode, auto_reopen_at,
--      closed_reason, operating_hours in Asia/Kolkata IST, audit cols)
--   2. public.shop_status_logs audit/history table + strict tenant RLS
--   3. Single source-of-truth public.compute_shop_is_open(...) function
--   4. SECURITY DEFINER RPC public.set_shop_availability(...)
--   5. Race-condition checkout guard trigger on public.orders
--   6. Supabase Realtime publication for public.shops
-- =====================================================================

-- 1. ADD MISSING AVAILABILITY COLUMNS TO public.shops
ALTER TABLE public.shops
  ADD COLUMN IF NOT EXISTS is_open BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS open_mode TEXT NOT NULL DEFAULT 'auto',
  ADD COLUMN IF NOT EXISTS auto_reopen_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS closed_reason TEXT NULL,
  ADD COLUMN IF NOT EXISTS operating_hours JSONB NOT NULL DEFAULT '{
    "timezone": "Asia/Kolkata",
    "mon": { "enabled": true, "slots": [{ "open": "06:30", "close": "13:30" }, { "open": "16:30", "close": "20:30" }] },
    "tue": { "enabled": true, "slots": [{ "open": "06:30", "close": "13:30" }, { "open": "16:30", "close": "20:30" }] },
    "wed": { "enabled": true, "slots": [{ "open": "06:30", "close": "13:30" }, { "open": "16:30", "close": "20:30" }] },
    "thu": { "enabled": true, "slots": [{ "open": "06:30", "close": "13:30" }, { "open": "16:30", "close": "20:30" }] },
    "fri": { "enabled": true, "slots": [{ "open": "06:30", "close": "13:30" }, { "open": "16:30", "close": "20:30" }] },
    "sat": { "enabled": true, "slots": [{ "open": "06:30", "close": "13:30" }, { "open": "16:30", "close": "20:30" }] },
    "sun": { "enabled": true, "slots": [{ "open": "06:30", "close": "13:30" }, { "open": "16:30", "close": "20:30" }] }
  }'::jsonb,
  ADD COLUMN IF NOT EXISTS last_status_changed_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS last_status_changed_by UUID NULL REFERENCES auth.users(id) ON DELETE SET NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'shops_open_mode_check'
      AND conrelid = 'public.shops'::regclass
  ) THEN
    ALTER TABLE public.shops
      ADD CONSTRAINT shops_open_mode_check
      CHECK (open_mode IN ('auto', 'force_open', 'force_closed'));
  END IF;
END $$;

-- 2. AUDIT / HISTORY TABLE: public.shop_status_logs
CREATE TABLE IF NOT EXISTS public.shop_status_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  actor_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  old_mode TEXT,
  new_mode TEXT NOT NULL CHECK (new_mode IN ('auto', 'force_open', 'force_closed')),
  is_open BOOLEAN NOT NULL,
  reason TEXT,
  auto_reopen_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_shop_status_logs_shop_created
  ON public.shop_status_logs (shop_id, created_at DESC);

ALTER TABLE public.shop_status_logs ENABLE ROW LEVEL SECURITY;

-- Strict tenant isolation for shop_status_logs
DROP POLICY IF EXISTS shop_status_logs_owner_read ON public.shop_status_logs;
CREATE POLICY shop_status_logs_owner_read ON public.shop_status_logs
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.shops s
      WHERE s.id = shop_status_logs.shop_id
        AND (
          s.owner_user_id = auth.uid()
          OR (
            to_regproc('public.is_shop_member') IS NOT NULL
            AND public.is_shop_member(auth.uid(), s.id)
          )
        )
    )
    OR (
      to_regproc('public.has_admin_permission') IS NOT NULL
      AND (auth.jwt() ->> 'aal') = 'aal2'
      AND public.has_admin_permission(auth.uid(), 'shops', 'view')
    )
  );

-- Block direct client INSERT/UPDATE/DELETE; writes happen through SECURITY DEFINER RPC
DROP POLICY IF EXISTS shop_status_logs_no_client_write ON public.shop_status_logs;

-- 3. SINGLE SOURCE-OF-TRUTH FUNCTION (Asia/Kolkata IST)
CREATE OR REPLACE FUNCTION public.compute_shop_is_open(
  p_status TEXT,
  p_is_open BOOLEAN,
  p_open_mode TEXT,
  p_auto_reopen_at TIMESTAMPTZ,
  p_operating_hours JSONB,
  p_now TIMESTAMPTZ DEFAULT NOW()
)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  v_mode TEXT := COALESCE(p_open_mode, 'auto');
  v_ist_now TIMESTAMP;
  v_day_key TEXT;
  v_hhmm TEXT;
  v_day_cfg JSONB;
  v_slot JSONB;
  v_open TEXT;
  v_close TEXT;
BEGIN
  -- Rule 1: Pending, suspended, or rejected shops can NEVER appear open
  IF COALESCE(p_status, 'pending') <> 'active' THEN
    RETURN FALSE;
  END IF;

  -- Rule 2: Manual override OPEN outside schedule
  IF v_mode = 'force_open' THEN
    RETURN TRUE;
  END IF;

  -- Rule 3: Manual override CLOSED (falls through to auto once auto_reopen_at passes)
  IF v_mode = 'force_closed' THEN
    IF p_auto_reopen_at IS NOT NULL AND p_now >= p_auto_reopen_at THEN
      v_mode := 'auto';
    ELSE
      RETURN FALSE;
    END IF;
  END IF;

  -- Rule 4: Auto schedule evaluation in Asia/Kolkata (IST)
  IF p_operating_hours IS NULL THEN
    RETURN COALESCE(p_is_open, FALSE);
  END IF;

  v_ist_now := p_now AT TIME ZONE 'Asia/Kolkata';
  v_day_key := LOWER(TO_CHAR(v_ist_now, 'Dy')); -- mon, tue, wed, thu, fri, sat, sun
  v_hhmm := TO_CHAR(v_ist_now, 'HH24:MI');

  v_day_cfg := p_operating_hours -> v_day_key;
  IF v_day_cfg IS NULL OR COALESCE((v_day_cfg ->> 'enabled')::BOOLEAN, FALSE) = FALSE THEN
    RETURN FALSE;
  END IF;

  IF jsonb_typeof(v_day_cfg -> 'slots') = 'array' THEN
    FOR v_slot IN SELECT * FROM jsonb_array_elements(v_day_cfg -> 'slots')
    LOOP
      v_open := v_slot ->> 'open';
      v_close := v_slot ->> 'close';
      IF v_open IS NOT NULL AND v_close IS NOT NULL AND v_hhmm >= v_open AND v_hhmm < v_close THEN
        RETURN TRUE;
      END IF;
    END LOOP;
  END IF;

  RETURN FALSE;
END;
$$;

-- Helper to check whether current IST time falls inside scheduled operating hours
CREATE OR REPLACE FUNCTION public.is_within_shop_schedule(
  p_operating_hours JSONB,
  p_now TIMESTAMPTZ DEFAULT NOW()
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
AS $$
  SELECT public.compute_shop_is_open('active', FALSE, 'auto', NULL, p_operating_hours, p_now);
$$;

-- 4. SECURE TENANT-ISOLATED RPC: public.set_shop_availability(...)
CREATE OR REPLACE FUNCTION public.set_shop_availability(
  p_shop_id UUID,
  p_new_mode TEXT,
  p_auto_reopen_at TIMESTAMPTZ DEFAULT NULL,
  p_closed_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_shop public.shops%ROWTYPE;
  v_is_member BOOLEAN := FALSE;
  v_is_admin BOOLEAN := FALSE;
  v_effective_open BOOLEAN;
  v_clean_reopen TIMESTAMPTZ;
  v_clean_reason TEXT;
  v_in_schedule BOOLEAN := FALSE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required to change shop status.';
  END IF;

  IF p_new_mode NOT IN ('auto', 'force_open', 'force_closed') THEN
    RAISE EXCEPTION 'Invalid open_mode: must be auto, force_open, or force_closed.';
  END IF;

  SELECT * INTO v_shop FROM public.shops WHERE id = p_shop_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Shop not found.';
  END IF;

  -- Check shop membership (owner or active staff/owner in shop_members)
  IF v_shop.owner_user_id = v_uid THEN
    v_is_member := TRUE;
  ELSIF EXISTS (
    SELECT 1 FROM public.shop_members sm
    WHERE sm.shop_id = p_shop_id
      AND sm.user_id = v_uid
      AND sm.is_active = TRUE
      AND sm.member_role IN ('owner', 'staff')
  ) THEN
    v_is_member := TRUE;
  END IF;

  IF NOT v_is_member AND to_regproc('public.has_admin_permission') IS NOT NULL
     AND (auth.jwt() ->> 'aal') = 'aal2' THEN
    SELECT public.has_admin_permission(v_uid, 'shops', 'update') INTO v_is_admin;
  END IF;

  IF NOT (v_is_member OR v_is_admin) THEN
    RAISE EXCEPTION 'Forbidden: you do not have permission to change this shop''s availability.';
  END IF;

  -- Reject opening non-active shops
  IF v_shop.status <> 'active' AND p_new_mode = 'force_open' THEN
    RAISE EXCEPTION 'Cannot open shop while status is "%". Wait for Admin approval.', v_shop.status;
  END IF;

  v_clean_reopen := CASE WHEN p_new_mode = 'force_closed' THEN p_auto_reopen_at ELSE NULL END;
  v_clean_reason := CASE WHEN p_new_mode = 'force_closed' THEN NULLIF(trim(COALESCE(p_closed_reason, '')), '') ELSE NULL END;

  v_effective_open := public.compute_shop_is_open(
    v_shop.status,
    v_shop.is_open,
    p_new_mode,
    v_clean_reopen,
    v_shop.operating_hours,
    NOW()
  );

  v_in_schedule := public.is_within_shop_schedule(v_shop.operating_hours, NOW());

  UPDATE public.shops
  SET
    open_mode = p_new_mode,
    is_open = v_effective_open,
    auto_reopen_at = v_clean_reopen,
    closed_reason = v_clean_reason,
    last_status_changed_at = NOW(),
    last_status_changed_by = v_uid,
    updated_at = NOW()
  WHERE id = p_shop_id;

  INSERT INTO public.shop_status_logs (
    shop_id, actor_user_id, old_mode, new_mode, is_open, reason, auto_reopen_at
  ) VALUES (
    p_shop_id, v_uid, v_shop.open_mode, p_new_mode, v_effective_open, v_clean_reason, v_clean_reopen
  );

  -- Optional admin alert when an active shop closes unexpectedly during scheduled hours
  IF v_shop.status = 'active'
     AND p_new_mode = 'force_closed'
     AND v_in_schedule
     AND to_regclass('public.admin_alerts') IS NOT NULL THEN
    INSERT INTO public.admin_alerts (severity, category, title, detail, status)
    VALUES (
      'warning',
      'shop_availability',
      'Shop paused during scheduled hours: ' || v_shop.name,
      COALESCE(v_clean_reason, 'No reason specified') ||
        CASE WHEN v_clean_reopen IS NOT NULL
             THEN ' (auto-reopen: ' || TO_CHAR(v_clean_reopen AT TIME ZONE 'Asia/Kolkata', 'DD Mon HH12:MI AM') || ' IST)'
             ELSE ' (manual reopen)'
        END,
      'open'
    );
  END IF;

  RETURN jsonb_build_object(
    'shop_id', p_shop_id,
    'open_mode', p_new_mode,
    'is_open', v_effective_open,
    'auto_reopen_at', v_clean_reopen,
    'closed_reason', v_clean_reason,
    'last_status_changed_at', NOW()
  );
END;
$$;

REVOKE ALL ON FUNCTION public.set_shop_availability(UUID, TEXT, TIMESTAMPTZ, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_shop_availability(UUID, TEXT, TIMESTAMPTZ, TEXT) TO authenticated;

-- 5. RACE-CONDITION CHECKOUT GUARD TRIGGER ON public.orders
CREATE OR REPLACE FUNCTION public.block_order_if_shop_closed()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_shop public.shops%ROWTYPE;
BEGIN
  SELECT * INTO v_shop FROM public.shops WHERE id = NEW.shop_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Shop not found.';
  END IF;

  IF NOT public.compute_shop_is_open(
    v_shop.status,
    v_shop.is_open,
    v_shop.open_mode,
    v_shop.auto_reopen_at,
    v_shop.operating_hours,
    NOW()
  ) THEN
    RAISE EXCEPTION 'Sorry, % just closed or paused new orders. Please choose another open FissoFish shop.', v_shop.name;
  END IF;

  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF to_regclass('public.orders') IS NOT NULL THEN
    EXECUTE 'DROP TRIGGER IF EXISTS trg_block_order_if_shop_closed ON public.orders';
    EXECUTE $t$
      CREATE TRIGGER trg_block_order_if_shop_closed
        BEFORE INSERT ON public.orders
        FOR EACH ROW
        EXECUTE FUNCTION public.block_order_if_shop_closed()
    $t$;
  END IF;
END $$;

-- 6. STRICT PUBLIC SELECT ON public.shops (active & non-demo only)
ALTER TABLE public.shops ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS shops_public_read ON public.shops;
DROP POLICY IF EXISTS shops_public_read_active ON public.shops;
CREATE POLICY shops_public_read_active ON public.shops
  FOR SELECT TO anon, authenticated
  USING (status = 'active' AND COALESCE(is_demo, FALSE) = FALSE);

-- 7. ENABLE SUPABASE REALTIME FOR public.shops
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.shops;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
