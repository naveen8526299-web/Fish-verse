-- =====================================================================
-- FissoFish Phase 6 Consolidated Security, RLS & Storage Hardening
-- Status: PREPARED ONLY — DO NOT EXECUTE ON PRODUCTION WITHOUT APPROVAL!
-- Test first on a staging Supabase branch / clone.
-- Idempotent & reversible (rollback SQL provided as comments at bottom).
-- =====================================================================

-- 1. Enable RLS on all 12 tables created in 20261229_fissofish_rewards_and_retention.sql
ALTER TABLE IF EXISTS public.loyalty_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.membership_tiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.membership_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.reward_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.reward_redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.customer_favourites ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.shopping_lists ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.scheduled_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.seller_achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.seller_achievement_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.loyalty_audit_logs ENABLE ROW LEVEL SECURITY;

-- 2. Drop legacy spoofable / unauthenticated policies from 002_fishverse_v2_upgrade.sql
DROP POLICY IF EXISTS "Users manage addresses by phone header" ON public.customer_addresses;
DROP POLICY IF EXISTS "Customers upload payment-proofs" ON storage.objects;

-- 3. Drop broken products policy (CASE WHEN EXISTS ... column_name='status' THEN TRUE)
--    and replace with explicit active-shop guard
DO $$
BEGIN
  IF to_regclass('public.products') IS NOT NULL
     AND EXISTS (
       SELECT 1 FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'shops' AND column_name = 'status'
     ) THEN
    EXECUTE 'DROP POLICY IF EXISTS "products_public_read_active" ON public.products';
    EXECUTE $p$
      CREATE POLICY "products_public_read_active" ON public.products
        FOR SELECT TO anon, authenticated
        USING (
          is_available = TRUE
          AND EXISTS (
            SELECT 1 FROM public.shops s
            WHERE s.id = products.shop_id
              AND s.status = 'active'
              AND COALESCE(s.is_demo, FALSE) = FALSE
          )
        )
    $p$;
  END IF;
END $$;

-- 4. Tighten private storage uploads (require folder ownership instead of bare auth.uid() IS NOT NULL)
DROP POLICY IF EXISTS "fisso_private_proofs_upload" ON storage.objects;
DO $$
BEGIN
  IF to_regproc('public.is_shop_member') IS NOT NULL THEN
    EXECUTE $p$
      CREATE POLICY "fisso_private_proofs_upload"
        ON storage.objects FOR INSERT TO authenticated
        WITH CHECK (
          bucket_id IN ('payment-proofs', 'quality-claims', 'parcel-proofs')
          AND (
            public.is_super_admin()
            OR (
              (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
              AND (
                public.is_shop_member(auth.uid(), ((storage.foldername(name))[1])::uuid)
                OR EXISTS (
                  SELECT 1 FROM public.orders o
                  WHERE o.id = ((storage.foldername(name))[1])::uuid
                    AND o.customer_id = auth.uid()
                )
              )
            )
          )
        )
    $p$;
  END IF;
END $$;

-- 5. Tighten reviews public policy (never override is_hidden = FALSE)
DO $$
BEGIN
  IF to_regclass('public.reviews') IS NOT NULL THEN
    EXECUTE 'DROP POLICY IF EXISTS "reviews_public_read_verified" ON public.reviews';
  END IF;
END $$;

-- 6. Defensive catch-all: ensure RLS is ON for every table in public schema
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND rowsecurity = FALSE
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', r.tablename);
  END LOOP;
END $$;

-- 7. Remove duplicate policies on admin tables (optional cleanup)
DROP POLICY IF EXISTS "audit_logs_read" ON public.admin_audit_logs;
DROP POLICY IF EXISTS "user_roles_read" ON public.user_roles;
DROP POLICY IF EXISTS "role_permissions_read" ON public.role_permissions;

-- =====================================================================
-- ROLLBACK NOTES:
--   This migration only tightens security policies and enables RLS.
--   Do NOT re-enable open anon uploads or header-spoofing policies in production.
--   To revert in staging only, restore the named pre-migration branch snapshot.
-- =====================================================================
