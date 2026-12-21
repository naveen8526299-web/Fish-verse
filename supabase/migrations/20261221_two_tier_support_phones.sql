-- =====================================================================
-- FissoFish & FissoFish Partner — Two-Tier Customer Support &
-- Escalation Phone System (Idempotent Migration 2026-12-21)
-- Tier 1: Per-shop customer_care_phone / whatsapp / hours (snapshotted on orders)
-- Tier 2: Platform Big Issue / Escalation Helpline (default 9363228912)
-- =====================================================================

-- A. EXTEND public.shops WITH PER-SHOP CUSTOMER CARE FIELDS
ALTER TABLE public.shops
  ADD COLUMN IF NOT EXISTS customer_care_phone TEXT NULL,
  ADD COLUMN IF NOT EXISTS customer_care_whatsapp TEXT NULL,
  ADD COLUMN IF NOT EXISTS customer_care_hours TEXT NOT NULL DEFAULT '6:30 AM – 8:30 PM IST';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'shops_care_phone_chk') THEN
    ALTER TABLE public.shops ADD CONSTRAINT shops_care_phone_chk
      CHECK (customer_care_phone IS NULL OR customer_care_phone ~ '^[6-9][0-9]{9}$');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'shops_care_whatsapp_chk') THEN
    ALTER TABLE public.shops ADD CONSTRAINT shops_care_whatsapp_chk
      CHECK (customer_care_whatsapp IS NULL OR customer_care_whatsapp ~ '^[6-9][0-9]{9}$');
  END IF;
END $$;

-- Backfill existing shops where customer_care_phone is NULL and phone has valid 10 digits
UPDATE public.shops
SET customer_care_phone = RIGHT(regexp_replace(phone, '\D', '', 'g'), 10)
WHERE customer_care_phone IS NULL
  AND phone IS NOT NULL
  AND RIGHT(regexp_replace(phone, '\D', '', 'g'), 10) ~ '^[6-9][0-9]{9}$';

-- B. EXTEND public.legal_compliance_settings (platform_settings equivalent)
DO $$
BEGIN
  IF to_regclass('public.legal_compliance_settings') IS NOT NULL THEN
    ALTER TABLE public.legal_compliance_settings
      ADD COLUMN IF NOT EXISTS platform_escalation_phone TEXT NOT NULL DEFAULT '9363228912',
      ADD COLUMN IF NOT EXISTS platform_escalation_whatsapp TEXT NOT NULL DEFAULT '9363228912',
      ADD COLUMN IF NOT EXISTS platform_escalation_hours TEXT NOT NULL DEFAULT '8:00 AM – 9:00 PM IST';

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'legal_settings_esc_phone_chk') THEN
      ALTER TABLE public.legal_compliance_settings ADD CONSTRAINT legal_settings_esc_phone_chk
        CHECK (platform_escalation_phone ~ '^[6-9][0-9]{9}$');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'legal_settings_esc_wa_chk') THEN
      ALTER TABLE public.legal_compliance_settings ADD CONSTRAINT legal_settings_esc_wa_chk
        CHECK (platform_escalation_whatsapp ~ '^[6-9][0-9]{9}$');
    END IF;

    -- Populate grievance_officer_phone only if currently blank/null (do NOT overwrite later admin edits)
    UPDATE public.legal_compliance_settings
    SET grievance_officer_phone = '9363228912'
    WHERE id = 'default' AND (grievance_officer_phone IS NULL OR trim(grievance_officer_phone) = '');
  END IF;
END $$;

-- C. EXTEND public.orders WITH IMMUTABLE CONTACT SNAPSHOTS
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS shop_care_phone_snapshot TEXT NULL,
  ADD COLUMN IF NOT EXISTS shop_care_whatsapp_snapshot TEXT NULL,
  ADD COLUMN IF NOT EXISTS platform_escalation_phone_snapshot TEXT NOT NULL DEFAULT '9363228912';

-- Backfill existing orders from their linked shops row where snapshot is NULL
UPDATE public.orders o
SET
  shop_care_phone_snapshot = COALESCE(
    NULLIF(s.customer_care_phone, ''),
    CASE WHEN RIGHT(regexp_replace(COALESCE(s.phone, ''), '\D', '', 'g'), 10) ~ '^[6-9][0-9]{9}$'
         THEN RIGHT(regexp_replace(s.phone, '\D', '', 'g'), 10)
         ELSE NULL END
  ),
  shop_care_whatsapp_snapshot = COALESCE(
    NULLIF(s.customer_care_whatsapp, ''),
    NULLIF(s.customer_care_phone, ''),
    CASE WHEN RIGHT(regexp_replace(COALESCE(s.phone, ''), '\D', '', 'g'), 10) ~ '^[6-9][0-9]{9}$'
         THEN RIGHT(regexp_replace(s.phone, '\D', '', 'g'), 10)
         ELSE NULL END
  ),
  platform_escalation_phone_snapshot = '9363228912'
FROM public.shops s
WHERE o.shop_id = s.id
  AND o.shop_care_phone_snapshot IS NULL;

-- D. TRIGGER: AUTOMATICALLY POPULATE SNAPSHOTS ON EVERY NEW ORDER
CREATE OR REPLACE FUNCTION public.populate_order_support_snapshots()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_shop_care TEXT;
  v_shop_wa TEXT;
  v_shop_phone TEXT;
  v_esc_phone TEXT := '9363228912';
BEGIN
  SELECT customer_care_phone, customer_care_whatsapp, phone
  INTO v_shop_care, v_shop_wa, v_shop_phone
  FROM public.shops
  WHERE id = NEW.shop_id;

  IF to_regclass('public.legal_compliance_settings') IS NOT NULL THEN
    SELECT COALESCE(NULLIF(platform_escalation_phone, ''), '9363228912')
    INTO v_esc_phone
    FROM public.legal_compliance_settings
    WHERE id = 'default'
    LIMIT 1;
  END IF;

  IF NEW.shop_care_phone_snapshot IS NULL THEN
    NEW.shop_care_phone_snapshot := COALESCE(
      NULLIF(v_shop_care, ''),
      CASE WHEN RIGHT(regexp_replace(COALESCE(v_shop_phone, ''), '\D', '', 'g'), 10) ~ '^[6-9][0-9]{9}$'
           THEN RIGHT(regexp_replace(v_shop_phone, '\D', '', 'g'), 10)
           ELSE NULL END
    );
  END IF;

  IF NEW.shop_care_whatsapp_snapshot IS NULL THEN
    NEW.shop_care_whatsapp_snapshot := COALESCE(
      NULLIF(v_shop_wa, ''),
      NEW.shop_care_phone_snapshot
    );
  END IF;

  IF NEW.platform_escalation_phone_snapshot IS NULL OR trim(NEW.platform_escalation_phone_snapshot) = '' THEN
    NEW.platform_escalation_phone_snapshot := COALESCE(v_esc_phone, '9363228912');
  END IF;

  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF to_regclass('public.orders') IS NOT NULL THEN
    EXECUTE 'DROP TRIGGER IF EXISTS trg_populate_order_support_snapshots ON public.orders';
    EXECUTE $t$
      CREATE TRIGGER trg_populate_order_support_snapshots
        BEFORE INSERT ON public.orders
        FOR EACH ROW
        EXECUTE FUNCTION public.populate_order_support_snapshots()
    $t$;
  END IF;
END $$;

-- E. VERIFY STRICT TENANT ISOLATION ON shops CARE PHONE UPDATES
-- Public SELECT policy on shops stays active & non-demo only.
-- Shop owners/staff can only update their OWN shop (enforced by is_shop_member(auth.uid(), id)).
DROP POLICY IF EXISTS shops_owner_update_own ON public.shops;
CREATE POLICY shops_owner_update_own ON public.shops
  FOR UPDATE TO authenticated
  USING (
    owner_user_id = auth.uid()
    OR (to_regproc('public.is_shop_member') IS NOT NULL AND public.is_shop_member(auth.uid(), id))
    OR (to_regproc('public.has_admin_permission') IS NOT NULL AND (auth.jwt() ->> 'aal') = 'aal2' AND public.has_admin_permission(auth.uid(), 'shops', 'update'))
  )
  WITH CHECK (
    owner_user_id = auth.uid()
    OR (to_regproc('public.is_shop_member') IS NOT NULL AND public.is_shop_member(auth.uid(), id))
    OR (to_regproc('public.has_admin_permission') IS NOT NULL AND (auth.jwt() ->> 'aal') = 'aal2' AND public.has_admin_permission(auth.uid(), 'shops', 'update'))
  );
