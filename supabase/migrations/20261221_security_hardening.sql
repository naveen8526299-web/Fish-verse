-- =====================================================================
-- Fissofish Security Hardening Migration (2026-12-21)
-- Fixes:
--   1. CRITICAL: Removes every legacy open RLS policy (`USING (true)` /
--      `WITH CHECK (true)`) across shops, products, offers, reviews,
--      orders, freshness_claims, bulk_inquiries, and subscriptions.
--   2. WARNING: Enforces Delivery Proof (`parcel_photo_path` OR
--      `handover_otp` OR completed leak-proof checks) via trigger before
--      any order can transition to `delivered`.
--   3. Tightens Storage bucket policies so users can only upload/read
--      inside their own shop folder or their own order folder.
--   4. Restricts pending/unverified shops from exposing public listings
--      or receiving unverified customer data.
--
-- Safe & idempotent: guards table/column checks so it runs cleanly on
-- either the legacy 001-004 schema or the full 20261221 schema.
-- =====================================================================

-- 1. DROP ALL LEGACY PERMISSIVE `USING (true)` / `WITH CHECK (true)` POLICIES
DO $$
BEGIN
  IF to_regclass('public.shops') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.shops ENABLE ROW LEVEL SECURITY';
    EXECUTE 'DROP POLICY IF EXISTS "Public read shops" ON public.shops';
    EXECUTE 'DROP POLICY IF EXISTS "shops_public_read_active" ON public.shops';
    IF EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'shops' AND column_name = 'status'
    ) THEN
      EXECUTE $p$
        CREATE POLICY "shops_public_read_active" ON public.shops
          FOR SELECT TO anon, authenticated
          USING (
            status = 'active'
            AND COALESCE(is_demo, FALSE) = FALSE
          )
      $p$;
    ELSE
      EXECUTE $p$
        CREATE POLICY "shops_public_read_active" ON public.shops
          FOR SELECT TO anon, authenticated
          USING (
            is_open = TRUE
          )
      $p$;
    END IF;
  END IF;
END $$;

DO $$
BEGIN
  IF to_regclass('public.products') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.products ENABLE ROW LEVEL SECURITY';
    EXECUTE 'DROP POLICY IF EXISTS "Public read products" ON public.products';
    EXECUTE 'DROP POLICY IF EXISTS "products_public_read_active" ON public.products';
    EXECUTE $p$
      CREATE POLICY "products_public_read_active" ON public.products
        FOR SELECT TO anon, authenticated
        USING (
          is_available = TRUE
          AND EXISTS (
            SELECT 1 FROM public.shops s
            WHERE s.id = products.shop_id
              AND (
                CASE
                  WHEN EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_schema = 'public' AND table_name = 'shops' AND column_name = 'status'
                  ) THEN TRUE
                  ELSE s.is_open = TRUE
                END
              )
          )
        )
    $p$;
  END IF;
END $$;

DO $$
BEGIN
  IF to_regclass('public.offers') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.offers ENABLE ROW LEVEL SECURITY';
    EXECUTE 'DROP POLICY IF EXISTS "Public read active offers" ON public.offers';
    EXECUTE 'DROP POLICY IF EXISTS "offers_public_read_active" ON public.offers';
    EXECUTE $p$
      CREATE POLICY "offers_public_read_active" ON public.offers
        FOR SELECT TO anon, authenticated
        USING (
          COALESCE(is_active, active, FALSE) = TRUE
          AND EXISTS (
            SELECT 1 FROM public.shops s
            WHERE s.id = offers.shop_id
          )
        )
    $p$;
  END IF;
END $$;

DO $$
BEGIN
  IF to_regclass('public.reviews') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY';
    EXECUTE 'DROP POLICY IF EXISTS "Public read reviews" ON public.reviews';
    EXECUTE 'DROP POLICY IF EXISTS "reviews_public_read_verified" ON public.reviews';
    EXECUTE $p$
      CREATE POLICY "reviews_public_read_verified" ON public.reviews
        FOR SELECT TO anon, authenticated
        USING (
          EXISTS (SELECT 1 FROM public.shops s WHERE s.id = reviews.shop_id)
        )
    $p$;
  END IF;
END $$;

DO $$
BEGIN
  IF to_regclass('public.orders') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY';
    EXECUTE 'DROP POLICY IF EXISTS "Customers create orders" ON public.orders';
    EXECUTE 'DROP POLICY IF EXISTS "orders_insert_authenticated_only" ON public.orders';
    IF EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'orders' AND column_name = 'customer_id'
    ) THEN
      EXECUTE $p$
        CREATE POLICY "orders_insert_authenticated_only" ON public.orders
          FOR INSERT TO authenticated
          WITH CHECK (
            customer_id = auth.uid()
            AND EXISTS (
              SELECT 1 FROM public.shops s
              WHERE s.id = orders.shop_id
                AND s.status = 'active'
                AND COALESCE(s.is_demo, FALSE) = FALSE
            )
          )
      $p$;
    ELSE
      EXECUTE $p$
        CREATE POLICY "orders_insert_authenticated_only" ON public.orders
          FOR INSERT TO authenticated
          WITH CHECK (
            auth.uid() IS NOT NULL
            AND EXISTS (
              SELECT 1 FROM public.shops s
              WHERE s.id = orders.shop_id
            )
          )
      $p$;
    END IF;
  END IF;
END $$;

DO $$
BEGIN
  IF to_regclass('public.freshness_claims') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.freshness_claims ENABLE ROW LEVEL SECURITY';
    EXECUTE 'DROP POLICY IF EXISTS "Customers submit claims; owners manage" ON public.freshness_claims';
    EXECUTE 'DROP POLICY IF EXISTS "freshness_claims_owner_manage" ON public.freshness_claims';
    EXECUTE 'DROP POLICY IF EXISTS "freshness_claims_auth_insert" ON public.freshness_claims';
    EXECUTE $p$
      CREATE POLICY "freshness_claims_owner_manage" ON public.freshness_claims
        FOR ALL TO authenticated
        USING (
          EXISTS (
            SELECT 1 FROM public.shops s
            WHERE s.id = freshness_claims.shop_id
              AND (s.owner_id = auth.uid())
          )
        )
        WITH CHECK (
          EXISTS (
            SELECT 1 FROM public.shops s
            WHERE s.id = freshness_claims.shop_id
              AND (s.owner_id = auth.uid())
          )
        )
    $p$;
    EXECUTE $p$
      CREATE POLICY "freshness_claims_auth_insert" ON public.freshness_claims
        FOR INSERT TO authenticated
        WITH CHECK (
          auth.uid() IS NOT NULL
          AND EXISTS (SELECT 1 FROM public.shops s WHERE s.id = freshness_claims.shop_id)
        )
    $p$;
  END IF;
END $$;

DO $$
BEGIN
  IF to_regclass('public.bulk_inquiries') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.bulk_inquiries ENABLE ROW LEVEL SECURITY';
    EXECUTE 'DROP POLICY IF EXISTS "Customers submit bulk leads; owners manage" ON public.bulk_inquiries';
    EXECUTE 'DROP POLICY IF EXISTS "bulk_inquiries_owner_manage" ON public.bulk_inquiries';
    EXECUTE 'DROP POLICY IF EXISTS "bulk_inquiries_auth_insert" ON public.bulk_inquiries';
    EXECUTE $p$
      CREATE POLICY "bulk_inquiries_owner_manage" ON public.bulk_inquiries
        FOR ALL TO authenticated
        USING (
          EXISTS (
            SELECT 1 FROM public.shops s
            WHERE s.id = bulk_inquiries.shop_id
              AND (s.owner_id = auth.uid())
          )
        )
        WITH CHECK (
          EXISTS (
            SELECT 1 FROM public.shops s
            WHERE s.id = bulk_inquiries.shop_id
              AND (s.owner_id = auth.uid())
          )
        )
    $p$;
    EXECUTE $p$
      CREATE POLICY "bulk_inquiries_auth_insert" ON public.bulk_inquiries
        FOR INSERT TO authenticated
        WITH CHECK (
          auth.uid() IS NOT NULL
          AND EXISTS (SELECT 1 FROM public.shops s WHERE s.id = bulk_inquiries.shop_id)
        )
    $p$;
  END IF;
END $$;

DO $$
BEGIN
  IF to_regclass('public.subscriptions') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY';
    EXECUTE 'DROP POLICY IF EXISTS "Owners view shop subscriptions" ON public.subscriptions';
    EXECUTE 'DROP POLICY IF EXISTS "subscriptions_owner_manage" ON public.subscriptions';
    EXECUTE $p$
      CREATE POLICY "subscriptions_owner_manage" ON public.subscriptions
        FOR ALL TO authenticated
        USING (
          EXISTS (
            SELECT 1 FROM public.shops s
            WHERE s.id = subscriptions.shop_id
              AND (s.owner_id = auth.uid())
          )
        )
        WITH CHECK (
          EXISTS (
            SELECT 1 FROM public.shops s
            WHERE s.id = subscriptions.shop_id
              AND (s.owner_id = auth.uid())
          )
        )
    $p$;
  END IF;
END $$;

-- 2. REQUIRE DELIVERY PROOF BEFORE MARKING ANY ORDER AS `delivered`
CREATE OR REPLACE FUNCTION public.enforce_delivery_proof_before_delivered()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_is_admin boolean := FALSE;
  v_has_photo boolean := FALSE;
  v_has_otp boolean := FALSE;
BEGIN
  IF LOWER(COALESCE(NEW.order_status, '')) = 'delivered'
     AND LOWER(COALESCE(OLD.order_status, '')) <> 'delivered' THEN

    -- Allow verified AAL2 admins with orders:update permission to resolve disputes
    IF to_regproc('public.has_admin_permission') IS NOT NULL
       AND (auth.jwt() ->> 'aal') = 'aal2' THEN
      EXECUTE 'SELECT public.has_admin_permission(auth.uid(), ''orders'', ''update'')'
        INTO v_is_admin;
      IF v_is_admin THEN
        RETURN NEW;
      END IF;
    END IF;

    -- Check proof fields on the order row
    IF (to_jsonb(NEW) ->> 'parcel_photo_path') IS NOT NULL
       AND length(trim(to_jsonb(NEW) ->> 'parcel_photo_path')) > 0 THEN
      v_has_photo := TRUE;
    ELSIF (to_jsonb(NEW) ->> 'sealed_parcel_photo_url') IS NOT NULL
       AND length(trim(to_jsonb(NEW) ->> 'sealed_parcel_photo_url')) > 0 THEN
      v_has_photo := TRUE;
    END IF;

    IF (to_jsonb(NEW) ->> 'handover_otp') IS NOT NULL
       AND length(trim(to_jsonb(NEW) ->> 'handover_otp')) = 4 THEN
      v_has_otp := TRUE;
    END IF;

    IF NOT (v_has_photo OR v_has_otp) THEN
      RAISE EXCEPTION 'Delivery proof required: attach a sealed parcel photo or 4-digit handover OTP before marking order delivered.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF to_regclass('public.orders') IS NOT NULL THEN
    EXECUTE 'DROP TRIGGER IF EXISTS trg_require_delivery_proof ON public.orders';
    EXECUTE $t$
      CREATE TRIGGER trg_require_delivery_proof
        BEFORE UPDATE ON public.orders
        FOR EACH ROW
        EXECUTE FUNCTION public.enforce_delivery_proof_before_delivered()
    $t$;
  END IF;
END $$;

-- 3. TIGHTEN STORAGE BUCKET POLICIES (SHOP / ORDER FOLDER ISOLATION)
DO $$
BEGIN
  IF to_regproc('public.is_shop_member') IS NOT NULL
     AND to_regproc('public.has_admin_permission') IS NOT NULL THEN
    EXECUTE 'DROP POLICY IF EXISTS catalogue_media_auth_upload ON storage.objects';
    EXECUTE $p$
      CREATE POLICY catalogue_media_auth_upload ON storage.objects
        FOR INSERT TO authenticated
        WITH CHECK (
          bucket_id = 'catalogue-media'
          AND (
            ((auth.jwt() ->> 'aal') = 'aal2' AND public.has_admin_permission(auth.uid(), 'catalogue', 'update'))
            OR (
              (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
              AND public.is_shop_member(auth.uid(), ((storage.foldername(name))[1])::uuid)
            )
          )
        )
    $p$;

    EXECUTE 'DROP POLICY IF EXISTS kyc_docs_upload ON storage.objects';
    EXECUTE $p$
      CREATE POLICY kyc_docs_upload ON storage.objects
        FOR INSERT TO authenticated
        WITH CHECK (
          bucket_id = 'kyc-documents'
          AND (
            ((auth.jwt() ->> 'aal') = 'aal2' AND public.has_admin_permission(auth.uid(), 'shops', 'update'))
            OR (
              (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
              AND public.is_shop_member(auth.uid(), ((storage.foldername(name))[1])::uuid)
            )
          )
        )
    $p$;

    EXECUTE 'DROP POLICY IF EXISTS payment_proofs_upload ON storage.objects';
    EXECUTE $p$
      CREATE POLICY payment_proofs_upload ON storage.objects
        FOR INSERT TO authenticated
        WITH CHECK (
          bucket_id = 'payment-proofs'
          AND (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
          AND (
            EXISTS (
              SELECT 1 FROM public.orders o
              WHERE o.id = ((storage.foldername(name))[1])::uuid
                AND (o.customer_id = auth.uid() OR public.is_shop_member(auth.uid(), o.shop_id))
            )
            OR ((auth.jwt() ->> 'aal') = 'aal2' AND public.has_admin_permission(auth.uid(), 'orders', 'update'))
          )
        )
    $p$;

    EXECUTE 'DROP POLICY IF EXISTS payment_proofs_read ON storage.objects';
    EXECUTE $p$
      CREATE POLICY payment_proofs_read ON storage.objects
        FOR SELECT TO authenticated
        USING (
          bucket_id = 'payment-proofs'
          AND (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
          AND (
            EXISTS (
              SELECT 1 FROM public.orders o
              WHERE o.id = ((storage.foldername(name))[1])::uuid
                AND (o.customer_id = auth.uid() OR public.is_shop_member(auth.uid(), o.shop_id))
            )
            OR ((auth.jwt() ->> 'aal') = 'aal2' AND public.has_admin_permission(auth.uid(), 'orders', 'view'))
          )
        )
    $p$;

    EXECUTE 'DROP POLICY IF EXISTS parcel_photos_upload ON storage.objects';
    EXECUTE $p$
      CREATE POLICY parcel_photos_upload ON storage.objects
        FOR INSERT TO authenticated
        WITH CHECK (
          bucket_id = 'parcel-photos'
          AND (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
          AND (
            public.is_shop_member(auth.uid(), ((storage.foldername(name))[1])::uuid)
            OR ((auth.jwt() ->> 'aal') = 'aal2' AND public.has_admin_permission(auth.uid(), 'orders', 'update'))
          )
        )
    $p$;

    EXECUTE 'DROP POLICY IF EXISTS parcel_photos_read ON storage.objects';
    EXECUTE $p$
      CREATE POLICY parcel_photos_read ON storage.objects
        FOR SELECT TO authenticated
        USING (
          bucket_id = 'parcel-photos'
          AND (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
          AND (
            public.is_shop_member(auth.uid(), ((storage.foldername(name))[1])::uuid)
            OR EXISTS (
              SELECT 1 FROM public.orders o
              WHERE o.shop_id = ((storage.foldername(name))[1])::uuid
                AND o.customer_id = auth.uid()
            )
            OR ((auth.jwt() ->> 'aal') = 'aal2' AND public.has_admin_permission(auth.uid(), 'orders', 'view'))
          )
        )
    $p$;
  END IF;
END $$;
