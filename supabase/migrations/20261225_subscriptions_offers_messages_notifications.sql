-- =====================================================================
-- Migration: 20261225_subscriptions_offers_messages_notifications.sql
-- Purpose:
--   Full Subscription Tracking, Offers/Banners, Direct & Broadcast
--   Messaging, Shop Complaints, Separate Customer vs Admin Quality
--   Ratings, Real-Time App Notifications, Audit Logs, and Expiry Check
--   with strict Row Level Security (RLS) + Realtime publication.
-- =====================================================================

-- 1. Extend public.shops with subscription & notification credits columns
ALTER TABLE public.shops ADD COLUMN IF NOT EXISTS plan_type TEXT NOT NULL DEFAULT 'free_trial'
  CHECK (plan_type IN ('free_trial','monthly','christmas_lifetime','custom'));
ALTER TABLE public.shops ADD COLUMN IF NOT EXISTS sub_status TEXT NOT NULL DEFAULT 'trial'
  CHECK (sub_status IN ('trial','active','expiring_soon','grace_period','expired','lifetime','paused'));
ALTER TABLE public.shops ADD COLUMN IF NOT EXISTS trial_started_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE public.shops ADD COLUMN IF NOT EXISTS trial_ends_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '14 days');
ALTER TABLE public.shops ADD COLUMN IF NOT EXISTS current_period_start TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE public.shops ADD COLUMN IF NOT EXISTS current_period_end TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '14 days');
ALTER TABLE public.shops ADD COLUMN IF NOT EXISTS next_payment_amount NUMERIC NOT NULL DEFAULT 499;
ALTER TABLE public.shops ADD COLUMN IF NOT EXISTS deposit_amount_paid NUMERIC NOT NULL DEFAULT 0;
ALTER TABLE public.shops ADD COLUMN IF NOT EXISTS grace_days INT NOT NULL DEFAULT 2;
ALTER TABLE public.shops ADD COLUMN IF NOT EXISTS last_payment_at TIMESTAMPTZ;
ALTER TABLE public.shops ADD COLUMN IF NOT EXISTS is_lifetime_access BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.shops ADD COLUMN IF NOT EXISTS notification_credits INT NOT NULL DEFAULT 100;
ALTER TABLE public.shops ADD COLUMN IF NOT EXISTS admin_private_notes TEXT;
ALTER TABLE public.shops ADD COLUMN IF NOT EXISTS last_price_update_at TIMESTAMPTZ;

-- 2. Subscription payments (UTR renewal proofs)
CREATE TABLE IF NOT EXISTS public.subscription_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  plan_type TEXT NOT NULL,
  amount NUMERIC NOT NULL CHECK (amount >= 0),
  period_days INT NOT NULL DEFAULT 30,
  utr_number TEXT NOT NULL,
  screenshot_url TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  admin_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verified_at TIMESTAMPTZ,
  verified_by UUID REFERENCES auth.users(id)
);
CREATE INDEX IF NOT EXISTS idx_sub_payments_shop ON public.subscription_payments (shop_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sub_payments_status ON public.subscription_payments (status, created_at DESC);

-- 3. Partner Offers & Promotional Banners pushed by Super Admin
CREATE TABLE IF NOT EXISTS public.partner_offers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  badge_text TEXT DEFAULT 'SPECIAL OFFER',
  original_price NUMERIC,
  offer_price NUMERIC,
  discount_label TEXT,
  cta_label TEXT DEFAULT 'Claim Offer',
  cta_url TEXT,
  banner_theme TEXT NOT NULL DEFAULT 'gold' CHECK (banner_theme IN ('gold','emerald','ocean','urgent')),
  target_scope TEXT NOT NULL DEFAULT 'all'
    CHECK (target_scope IN ('all','expired_only','trial_only','no_items_only','selected_shops')),
  target_shop_ids UUID[] DEFAULT ARRAY[]::UUID[],
  valid_from TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  valid_until TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '7 days'),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_dismissible BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_partner_offers_active ON public.partner_offers (is_active, valid_until DESC);

-- 4. Direct & Broadcast Messages + Read Tracking
CREATE TABLE IF NOT EXISTS public.admin_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id UUID REFERENCES auth.users(id),
  target_scope TEXT NOT NULL DEFAULT 'all' CHECK (target_scope IN ('all','selected_shops')),
  target_shop_ids UUID[] DEFAULT ARRAY[]::UUID[],
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'announcement'
    CHECK (category IN ('announcement','offer','subscription','items_reminder','complaint')),
  priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('normal','urgent')),
  cta_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_admin_messages_created ON public.admin_messages (created_at DESC);

CREATE TABLE IF NOT EXISTS public.admin_message_reads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id UUID NOT NULL REFERENCES public.admin_messages(id) ON DELETE CASCADE,
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  read_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (message_id, shop_id)
);

-- 5. Shop Complaints
CREATE TABLE IF NOT EXISTS public.shop_complaints (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  order_id UUID,
  customer_name TEXT NOT NULL,
  customer_phone TEXT,
  category TEXT NOT NULL DEFAULT 'other'
    CHECK (category IN ('quality','weight','delay','payment','behaviour','app_issue','other')),
  description TEXT NOT NULL,
  photo_url TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','in_progress','resolved','closed')),
  resolution_note TEXT,
  admin_internal_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_shop_complaints_shop ON public.shop_complaints (shop_id, status, created_at DESC);

-- 6. Shop Reviews (separate customer reviews vs FissoFish Quality Rating)
CREATE TABLE IF NOT EXISTS public.shop_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  order_id UUID,
  reviewer_type TEXT NOT NULL DEFAULT 'customer'
    CHECK (reviewer_type IN ('customer','admin_quality_check')),
  reviewer_name TEXT NOT NULL,
  rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  is_public BOOLEAN NOT NULL DEFAULT TRUE,
  admin_reply TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_shop_reviews_shop ON public.shop_reviews (shop_id, is_public, created_at DESC);

-- 7. Real-Time App Notifications
CREATE TABLE IF NOT EXISTS public.app_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_role TEXT NOT NULL CHECK (recipient_role IN ('shop_owner','super_admin')),
  shop_id UUID REFERENCES public.shops(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'message'
    CHECK (type IN ('subscription','offer','message','complaint','new_order','payment','no_items')),
  priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('normal','urgent')),
  action_url TEXT,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_app_notifs_role ON public.app_notifications (recipient_role, shop_id, is_read, created_at DESC);

-- 8. Super Admin DB Role Helper (NEVER rely only on frontend email checks)
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid()
      AND role IN ('super_admin', 'admin')
  );
$$;

-- 9. Strict Row Level Security
ALTER TABLE public.subscription_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.partner_offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_message_reads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_complaints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "sub_payments_read_own_or_admin" ON public.subscription_payments;
CREATE POLICY "sub_payments_read_own_or_admin" ON public.subscription_payments
  FOR SELECT TO authenticated
  USING (public.is_super_admin() OR public.is_shop_member(auth.uid(), shop_id));

DROP POLICY IF EXISTS "sub_payments_insert_own" ON public.subscription_payments;
CREATE POLICY "sub_payments_insert_own" ON public.subscription_payments
  FOR INSERT TO authenticated
  WITH CHECK (status = 'pending' AND public.is_shop_member(auth.uid(), shop_id));

DROP POLICY IF EXISTS "partner_offers_read" ON public.partner_offers;
CREATE POLICY "partner_offers_read" ON public.partner_offers
  FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR (
      is_active = TRUE
      AND (
        target_scope = 'all'
        OR EXISTS (
          SELECT 1 FROM public.shops s
          WHERE public.is_shop_member(auth.uid(), s.id)
            AND (
              (target_scope = 'expired_only' AND s.sub_status IN ('expired','grace_period'))
              OR (target_scope = 'trial_only' AND s.sub_status = 'trial')
              OR (target_scope = 'selected_shops' AND s.id = ANY(target_shop_ids))
              OR target_scope = 'no_items_only'
            )
        )
      )
    )
  );

DROP POLICY IF EXISTS "admin_messages_read" ON public.admin_messages;
CREATE POLICY "admin_messages_read" ON public.admin_messages
  FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR target_scope = 'all'
    OR EXISTS (
      SELECT 1 FROM public.shops s
      WHERE public.is_shop_member(auth.uid(), s.id) AND s.id = ANY(target_shop_ids)
    )
  );

DROP POLICY IF EXISTS "admin_message_reads_own" ON public.admin_message_reads;
CREATE POLICY "admin_message_reads_own" ON public.admin_message_reads
  FOR ALL TO authenticated
  USING (public.is_super_admin() OR public.is_shop_member(auth.uid(), shop_id))
  WITH CHECK (public.is_super_admin() OR public.is_shop_member(auth.uid(), shop_id));

DROP POLICY IF EXISTS "shop_complaints_select" ON public.shop_complaints;
CREATE POLICY "shop_complaints_select" ON public.shop_complaints
  FOR SELECT TO authenticated
  USING (public.is_super_admin() OR public.is_shop_member(auth.uid(), shop_id));

DROP POLICY IF EXISTS "shop_complaints_insert" ON public.shop_complaints;
CREATE POLICY "shop_complaints_insert" ON public.shop_complaints
  FOR INSERT TO anon, authenticated
  WITH CHECK (length(trim(description)) >= 5);

DROP POLICY IF EXISTS "shop_reviews_public_select" ON public.shop_reviews;
CREATE POLICY "shop_reviews_public_select" ON public.shop_reviews
  FOR SELECT TO anon, authenticated
  USING (is_public = TRUE OR public.is_super_admin() OR public.is_shop_member(auth.uid(), shop_id));

DROP POLICY IF EXISTS "app_notifications_select" ON public.app_notifications;
CREATE POLICY "app_notifications_select" ON public.app_notifications
  FOR SELECT TO authenticated
  USING (
    (recipient_role = 'super_admin' AND public.is_super_admin())
    OR (recipient_role = 'shop_owner' AND shop_id IS NOT NULL AND public.is_shop_member(auth.uid(), shop_id))
  );

DROP POLICY IF EXISTS "app_notifications_update_read" ON public.app_notifications;
CREATE POLICY "app_notifications_update_read" ON public.app_notifications
  FOR UPDATE TO authenticated
  USING (
    (recipient_role = 'super_admin' AND public.is_super_admin())
    OR (recipient_role = 'shop_owner' AND shop_id IS NOT NULL AND public.is_shop_member(auth.uid(), shop_id))
  )
  WITH CHECK (
    (recipient_role = 'super_admin' AND public.is_super_admin())
    OR (recipient_role = 'shop_owner' AND shop_id IS NOT NULL AND public.is_shop_member(auth.uid(), shop_id))
  );

-- 10. Realtime Publication (idempotent)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'app_notifications'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.app_notifications;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'admin_messages'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.admin_messages;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'partner_offers'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.partner_offers;
  END IF;
END $$;

-- 11. Daily Expiry Check Function (deduplicated per day)
CREATE OR REPLACE FUNCTION public.check_expiring_subscriptions()
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_created INT := 0;
  v_row RECORD;
  v_days INT;
BEGIN
  FOR v_row IN
    SELECT id, name, current_period_end, next_payment_amount, sub_status, is_lifetime_access
    FROM public.shops
    WHERE is_lifetime_access = FALSE
      AND current_period_end IS NOT NULL
  LOOP
    v_days := CEIL(EXTRACT(EPOCH FROM (v_row.current_period_end - NOW())) / 86400.0);

    IF v_days < 0 THEN
      UPDATE public.shops SET sub_status = 'expired' WHERE id = v_row.id AND sub_status <> 'expired';
      IF NOT EXISTS (
        SELECT 1 FROM public.app_notifications
        WHERE shop_id = v_row.id AND type = 'subscription' AND created_at::date = NOW()::date
      ) THEN
        INSERT INTO public.app_notifications (recipient_role, shop_id, title, body, type, priority, action_url)
        VALUES ('shop_owner', v_row.id, 'Subscription Expired — Renew Now',
          format('Your FissoFish plan expired. Next payment ₹%s to continue accepting orders.', v_row.next_payment_amount),
          'subscription', 'urgent', '/partner');
        v_created := v_created + 1;
      END IF;
    ELSIF v_days <= 3 THEN
      UPDATE public.shops SET sub_status = 'expiring_soon' WHERE id = v_row.id AND sub_status IN ('active','trial');
      IF NOT EXISTS (
        SELECT 1 FROM public.app_notifications
        WHERE shop_id = v_row.id AND type = 'subscription' AND created_at::date = NOW()::date
      ) THEN
        INSERT INTO public.app_notifications (recipient_role, shop_id, title, body, type, priority, action_url)
        VALUES ('shop_owner', v_row.id, format('Plan Expiring in %s day(s)', v_days),
          format('Renew early to stay live! Next payment: ₹%s.', v_row.next_payment_amount),
          'subscription', 'urgent', '/partner');
        v_created := v_created + 1;
      END IF;
    END IF;
  END LOOP;
  RETURN v_created;
END;
$$;

-- Optional daily pg_cron schedule (run in Supabase SQL Editor if pg_cron extension enabled):
-- SELECT cron.schedule('fissofish-daily-sub-check', '0 3 * * *', $$SELECT public.check_expiring_subscriptions();$$);

-- Manual Super Admin Role Setup (replace UUID with your auth.users.id):
-- INSERT INTO public.user_roles (user_id, role)
-- VALUES ('<YOUR_AUTH_USER_UUID>', 'super_admin')
-- ON CONFLICT (user_id, role) DO NOTHING;
