-- =====================================================================
-- FissoFish Security Hardening: Storage Buckets, RLS Guard & Audit Queries
-- Idempotent — safe to run repeatedly in Supabase SQL Editor.
-- =====================================================================

-- 1. Enforce private buckets for sensitive proofs + strict 5 MB & MIME allowlist
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('shop-assets', 'shop-assets', TRUE, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('parcel-proofs', 'parcel-proofs', FALSE, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('payment-proofs', 'payment-proofs', FALSE, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('quality-claims', 'quality-claims', FALSE, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 2. Enable RLS on every public table defensively
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT tablename
    FROM pg_tables
    WHERE schemaname = 'public' AND rowsecurity = FALSE
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', r.tablename);
  END LOOP;
END $$;

-- 3. Strict Storage object policies (drop legacy broad policies if present)
DROP POLICY IF EXISTS "fisso_shop_assets_public_read" ON storage.objects;
DROP POLICY IF EXISTS "fisso_shop_assets_owner_write" ON storage.objects;
DROP POLICY IF EXISTS "fisso_private_proofs_read" ON storage.objects;
DROP POLICY IF EXISTS "fisso_private_proofs_upload" ON storage.objects;

-- Public catalog images: readable by anyone
CREATE POLICY "fisso_shop_assets_public_read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'shop-assets');

-- Shop assets: only authenticated owners writing into their own {shop_id}/ folder (or super_admin)
CREATE POLICY "fisso_shop_assets_owner_write"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'shop-assets'
    AND (
      public.is_super_admin()
      OR EXISTS (
        SELECT 1 FROM public.shops s
        WHERE s.id::text = (storage.foldername(name))[1]
          AND s.owner_user_id = auth.uid()
      )
    )
  );

-- Private proof buckets (payment-proofs, quality-claims, parcel-proofs):
-- readable ONLY by owning shop owner, uploader, or super_admin (served via signed URLs)
CREATE POLICY "fisso_private_proofs_read"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id IN ('payment-proofs', 'quality-claims', 'parcel-proofs')
    AND (
      public.is_super_admin()
      OR owner = auth.uid()
      OR EXISTS (
        SELECT 1 FROM public.shops s
        WHERE s.id::text = (storage.foldername(name))[1]
          AND s.owner_user_id = auth.uid()
      )
    )
  );

CREATE POLICY "fisso_private_proofs_upload"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id IN ('payment-proofs', 'quality-claims', 'parcel-proofs')
    AND auth.uid() IS NOT NULL
  );

-- =====================================================================
-- 4. POST-RUN VERIFICATION QUERIES (copy/inspect output in Supabase SQL Editor)
-- =====================================================================

-- 4a) Tables in `public` where RLS is OFF (expect 0 rows)
SELECT schemaname, tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY rowsecurity ASC, tablename;

-- 4b) All active RLS policies (review for unintended USING (true) on write/PII tables)
SELECT tablename, policyname, cmd, roles, qual, with_check
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, cmd;

-- 4c) Storage buckets (verify payment-proofs, quality-claims, parcel-proofs are public=false + 5 MB)
SELECT id, name, public, file_size_limit, allowed_mime_types
FROM storage.buckets;
