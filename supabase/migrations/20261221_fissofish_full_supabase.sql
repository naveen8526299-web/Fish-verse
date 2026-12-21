-- =====================================================================
-- FissoFish & FissoFish Partner — Complete Idempotent Supabase Migration
-- Default Service Location: Gandhipuram, Coimbatore 641012 (11.01827, 76.96777)
-- Covers: Core tables, Indexes, RBAC, Immutable Audit Log, Atomic Coupon RPC,
--         Strict RLS on every table, 4 Storage Buckets & Realtime Publication
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- =====================================================================
-- 1. ENUMS & UPDATED_AT TRIGGER
-- =====================================================================
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'app_role') THEN
    CREATE TYPE public.app_role AS ENUM (
      'super_admin',
      'admin',
      'ops_manager',
      'customer_care',
      'finance',
      'content_manager'
    );
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- =====================================================================
-- 2. CORE USERS, ADDRESSES, SHOPS & MULTI-STAFF
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  phone TEXT CHECK (phone IS NULL OR phone ~ '^[6-9][0-9]{9}$'),
  marketing_consent BOOLEAN NOT NULL DEFAULT FALSE,
  consent_timestamp TIMESTAMPTZ,
  consent_source TEXT,
  is_blocked BOOLEAN NOT NULL DEFAULT FALSE,
  blocked_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.customer_addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  label TEXT NOT NULL DEFAULT 'Home' CHECK (label IN ('Home','Work','Other')),
  door_no TEXT NOT NULL,
  area TEXT NOT NULL DEFAULT 'Gandhipuram',
  landmark TEXT,
  pincode TEXT NOT NULL DEFAULT '641012',
  lat DOUBLE PRECISION NOT NULL DEFAULT 11.01827,
  lng DOUBLE PRECISION NOT NULL DEFAULT 76.96777,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.shops (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  phone TEXT,
  area TEXT NOT NULL DEFAULT 'Gandhipuram',
  address TEXT,
  pincode TEXT NOT NULL DEFAULT '641012',
  lat DOUBLE PRECISION NOT NULL DEFAULT 11.01827,
  lng DOUBLE PRECISION NOT NULL DEFAULT 76.96777,
  delivery_radius_km DOUBLE PRECISION NOT NULL DEFAULT 6,
  base_delivery_fee DOUBLE PRECISION NOT NULL DEFAULT 30,
  per_km_fee DOUBLE PRECISION NOT NULL DEFAULT 8,
  upi_id TEXT,
  upi_qr_path TEXT,
  fssai_number TEXT,
  fssai_doc_path TEXT,
  licence_doc_path TEXT,
  shop_photo_path TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','suspended','rejected')),
  is_open BOOLEAN NOT NULL DEFAULT FALSE,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  rating DOUBLE PRECISION NOT NULL DEFAULT 0,
  admin_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.shop_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  member_role TEXT NOT NULL CHECK (member_role IN ('owner','staff','rider')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (shop_id, user_id)
);

-- =====================================================================
-- 3. FISH CATALOGUE & LIVE SHOP INVENTORY
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.fish_catalogue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name_en TEXT NOT NULL,
  name_ta TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('Dam','Sea')),
  photo_path TEXT,
  allowed_cuts TEXT[] NOT NULL DEFAULT ARRAY['Curry Cut','Fry Slices','Whole Cleaned'],
  typical_net_yield_pct INT NOT NULL DEFAULT 72,
  nutrition_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  nutrition_source TEXT,
  nutrition_verified_date DATE,
  approval_status TEXT NOT NULL DEFAULT 'pending' CHECK (approval_status IN ('pending','approved','rejected')),
  submitted_by_shop_id UUID REFERENCES public.shops(id) ON DELETE SET NULL,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.shop_products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  catalogue_id UUID REFERENCES public.fish_catalogue(id) ON DELETE SET NULL,
  custom_name_en TEXT,
  custom_name_ta TEXT,
  category TEXT NOT NULL CHECK (category IN ('Dam','Sea')),
  price_per_kg NUMERIC(10,2) NOT NULL CHECK (price_per_kg >= 0),
  gross_weight_options INT[] NOT NULL DEFAULT ARRAY[250,500,1000,2000],
  net_yield_pct INT NOT NULL DEFAULT 72,
  cut_styles TEXT[] NOT NULL DEFAULT ARRAY['Curry Cut','Fry Slices','Whole Cleaned'],
  stock_status TEXT NOT NULL DEFAULT 'in_stock' CHECK (stock_status IN ('in_stock','low_stock','sold_out')),
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  photo_path TEXT,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =====================================================================
-- 4. ORDERS, ITEMS, STATUS EVENTS, PAYMENT PROOFS & WEBHOOKS
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_no TEXT NOT NULL UNIQUE,
  customer_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE RESTRICT,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL CHECK (customer_phone ~ '^[6-9][0-9]{9}$'),
  delivery_address TEXT,
  landmark TEXT,
  pincode TEXT DEFAULT '641012',
  delivery_lat DOUBLE PRECISION,
  delivery_lng DOUBLE PRECISION,
  distance_km NUMERIC(8,2),
  subtotal NUMERIC(10,2) NOT NULL DEFAULT 0,
  delivery_fee NUMERIC(10,2) NOT NULL DEFAULT 0,
  discount NUMERIC(10,2) NOT NULL DEFAULT 0,
  total_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  coupon_code TEXT,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('upi_qr','razorpay','cod')),
  payment_status TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending','pending_verification','paid','failed','refund_requested','refunded')),
  order_status TEXT NOT NULL DEFAULT 'placed' CHECK (order_status IN ('placed','accepted','cutting','packed','out_for_delivery','delivered','cancelled','disputed')),
  eta_minutes INT,
  is_late BOOLEAN NOT NULL DEFAULT FALSE,
  leak_proof_checks JSONB DEFAULT '{}'::jsonb,
  parcel_photo_path TEXT,
  dispatch_provider TEXT CHECK (dispatch_provider IS NULL OR dispatch_provider IN ('own_rider','rapido','porter')),
  rider_name TEXT,
  rider_phone TEXT,
  vehicle_no TEXT,
  tracking_url TEXT,
  handover_otp TEXT,
  customer_care_notes TEXT,
  cancellation_reason TEXT,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  shop_product_id UUID REFERENCES public.shop_products(id) ON DELETE SET NULL,
  fish_name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('Dam','Sea')),
  cut_style TEXT NOT NULL,
  gross_weight_grams INT NOT NULL CHECK (gross_weight_grams > 0),
  net_weight_grams INT NOT NULL CHECK (net_weight_grams > 0),
  unit_price NUMERIC(10,2) NOT NULL,
  quantity INT NOT NULL DEFAULT 1,
  line_total NUMERIC(10,2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.order_status_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  old_status TEXT,
  new_status TEXT NOT NULL,
  actor_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.payment_proofs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  customer_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  utr_number TEXT NOT NULL,
  claimed_amount NUMERIC(10,2) NOT NULL,
  screenshot_path TEXT,
  verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending','approved','rejected')),
  verified_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ,
  mismatch_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.payment_webhooks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider TEXT NOT NULL,
  webhook_event_id TEXT NOT NULL UNIQUE,
  event_type TEXT NOT NULL,
  payload_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  signature_verified BOOLEAN NOT NULL DEFAULT FALSE,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =====================================================================
-- 5. SUBSCRIPTIONS, FINANCE, COUPONS, REVIEWS, SUPPORT & CMS
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.subscription_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  price_inr NUMERIC(10,2) NOT NULL,
  billing_cycle TEXT NOT NULL DEFAULT 'monthly',
  trial_days INT NOT NULL DEFAULT 14,
  features JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.shop_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  plan_id UUID NOT NULL REFERENCES public.subscription_plans(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'trialing' CHECK (status IN ('active','trialing','past_due','cancelled')),
  current_period_end TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_no TEXT NOT NULL UNIQUE,
  order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
  shop_id UUID REFERENCES public.shops(id) ON DELETE SET NULL,
  amount_inr NUMERIC(10,2) NOT NULL,
  status TEXT NOT NULL DEFAULT 'issued',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.refund_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  amount_inr NUMERIC(10,2) NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','processed')),
  requested_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  decided_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.payouts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  period_label TEXT NOT NULL,
  gross_gmv NUMERIC(10,2) NOT NULL DEFAULT 0,
  commission_inr NUMERIC(10,2) NOT NULL DEFAULT 0,
  net_payout_inr NUMERIC(10,2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled','approved','paid','hold')),
  utr_ref TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.coupons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  discount_type TEXT NOT NULL CHECK (discount_type IN ('flat','percent')),
  discount_value NUMERIC(10,2) NOT NULL,
  max_discount_inr NUMERIC(10,2),
  min_order_inr NUMERIC(10,2) NOT NULL DEFAULT 0,
  usage_limit_total INT NOT NULL DEFAULT 500,
  usage_count INT NOT NULL DEFAULT 0,
  per_customer_limit INT NOT NULL DEFAULT 1,
  eligible_areas TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  valid_from TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  valid_until TIMESTAMPTZ NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.coupon_redemptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id UUID NOT NULL REFERENCES public.coupons(id) ON DELETE CASCADE,
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  customer_phone TEXT,
  discount_applied NUMERIC(10,2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (coupon_id, order_id)
);

CREATE TABLE IF NOT EXISTS public.reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
  customer_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  is_flagged BOOLEAN NOT NULL DEFAULT FALSE,
  is_hidden BOOLEAN NOT NULL DEFAULT FALSE,
  hide_reason TEXT,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.support_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
  shop_id UUID REFERENCES public.shops(id) ON DELETE SET NULL,
  customer_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  subject TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('low','normal','high','urgent')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','in_progress','resolved')),
  sla_due_at TIMESTAMPTZ,
  csat_score INT CHECK (csat_score IS NULL OR csat_score BETWEEN 1 AND 5),
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ticket_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  sender_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  is_internal BOOLEAN NOT NULL DEFAULT FALSE,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.canned_replies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  language TEXT NOT NULL CHECK (language IN ('en','ta')),
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.content_blocks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slot TEXT NOT NULL,
  title_en TEXT NOT NULL,
  title_ta TEXT,
  body_en TEXT,
  body_ta TEXT,
  media_path TEXT,
  cta_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INT NOT NULL DEFAULT 0,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.platform_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.admin_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  severity TEXT NOT NULL CHECK (severity IN ('info','warning','critical')),
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  detail TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','acknowledged','resolved')),
  assigned_to UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =====================================================================
-- 6. ADMIN RBAC, AUDIT LOG & LOGIN RATE LIMITING
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.role_permissions (
  role public.app_role NOT NULL,
  resource TEXT NOT NULL,
  can_view BOOLEAN NOT NULL DEFAULT FALSE,
  can_create BOOLEAN NOT NULL DEFAULT FALSE,
  can_update BOOLEAN NOT NULL DEFAULT FALSE,
  can_delete BOOLEAN NOT NULL DEFAULT FALSE,
  can_export BOOLEAN NOT NULL DEFAULT FALSE,
  can_unmask_pii BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY (role, resource)
);

CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_role TEXT,
  action TEXT NOT NULL,
  resource TEXT NOT NULL,
  entity_id TEXT,
  old_value JSONB,
  new_value JSONB,
  reason TEXT,
  ip_address TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION public.prevent_admin_audit_mutation()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'admin_audit_logs is strictly append-only (UPDATE and DELETE are forbidden).';
END;
$$;

DROP TRIGGER IF EXISTS trg_immutable_admin_audit_logs ON public.admin_audit_logs;
CREATE TRIGGER trg_immutable_admin_audit_logs
  BEFORE UPDATE OR DELETE ON public.admin_audit_logs
  FOR EACH ROW EXECUTE FUNCTION public.prevent_admin_audit_mutation();

CREATE TABLE IF NOT EXISTS public.admin_login_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  ip_address TEXT NOT NULL,
  success BOOLEAN NOT NULL DEFAULT FALSE,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =====================================================================
-- 7. SECURITY DEFINER HELPERS (FIXED search_path)
-- =====================================================================
CREATE OR REPLACE FUNCTION public.is_shop_member(_user_id UUID, _shop_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.shops s
    WHERE s.id = _shop_id AND s.owner_user_id = _user_id
  ) OR EXISTS (
    SELECT 1 FROM public.shop_members sm
    WHERE sm.shop_id = _shop_id AND sm.user_id = _user_id AND sm.is_active = TRUE
  );
$$;

CREATE OR REPLACE FUNCTION public.has_admin_permission(
  _user_id UUID,
  _resource TEXT,
  _action TEXT
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE((
    SELECT CASE _action
      WHEN 'view' THEN rp.can_view
      WHEN 'create' THEN rp.can_create
      WHEN 'update' THEN rp.can_update
      WHEN 'delete' THEN rp.can_delete
      WHEN 'export' THEN rp.can_export
      WHEN 'unmask_pii' THEN rp.can_unmask_pii
      ELSE FALSE
    END
    FROM public.user_roles ur
    JOIN public.role_permissions rp ON rp.role = ur.role
    WHERE ur.user_id = _user_id AND rp.resource = _resource
    LIMIT 1
  ), FALSE);
$$;

-- Atomic coupon redemption RPC (prevents race-condition double usage)
CREATE OR REPLACE FUNCTION public.redeem_coupon_atomic(
  _code TEXT,
  _order_id UUID,
  _user_id UUID,
  _customer_phone TEXT,
  _order_total NUMERIC,
  _area TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_coupon public.coupons%ROWTYPE;
  v_user_uses INT;
  v_discount NUMERIC;
BEGIN
  SELECT * INTO v_coupon
  FROM public.coupons
  WHERE UPPER(code) = UPPER(_code)
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Coupon not found');
  END IF;
  IF NOT v_coupon.is_active OR NOW() < v_coupon.valid_from OR NOW() > v_coupon.valid_until THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Coupon expired or inactive');
  END IF;
  IF _order_total < v_coupon.min_order_inr THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Minimum order amount not met');
  END IF;
  IF array_length(v_coupon.eligible_areas, 1) > 0 AND _area IS NOT NULL AND NOT (_area = ANY(v_coupon.eligible_areas)) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Coupon not eligible in this area');
  END IF;
  IF v_coupon.usage_count >= v_coupon.usage_limit_total THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Global coupon limit reached');
  END IF;

  SELECT COUNT(*) INTO v_user_uses
  FROM public.coupon_redemptions
  WHERE coupon_id = v_coupon.id
    AND (customer_phone = _customer_phone OR (_user_id IS NOT NULL AND user_id = _user_id));

  IF v_user_uses >= v_coupon.per_customer_limit THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Per-customer coupon limit reached');
  END IF;

  IF v_coupon.discount_type = 'percent' THEN
    v_discount := ROUND((_order_total * v_coupon.discount_value) / 100.0, 2);
  ELSE
    v_discount := v_coupon.discount_value;
  END IF;
  IF v_coupon.max_discount_inr IS NOT NULL THEN
    v_discount := LEAST(v_discount, v_coupon.max_discount_inr);
  END IF;
  v_discount := LEAST(v_discount, _order_total);

  UPDATE public.coupons SET usage_count = usage_count + 1, updated_at = NOW() WHERE id = v_coupon.id;
  INSERT INTO public.coupon_redemptions (coupon_id, order_id, user_id, customer_phone, discount_applied)
  VALUES (v_coupon.id, _order_id, _user_id, _customer_phone, v_discount);

  RETURN jsonb_build_object('ok', true, 'discount_applied', v_discount, 'code', v_coupon.code);
END;
$$;

-- =====================================================================
-- 8. INDEXES (B-TREE + PG_TRGM GIN)
-- =====================================================================
CREATE INDEX IF NOT EXISTS idx_shops_status_demo ON public.shops (status, is_demo, pincode, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_shops_name_trgm ON public.shops USING GIN (name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_shop_products_shop ON public.shop_products (shop_id, is_available, stock_status);
CREATE INDEX IF NOT EXISTS idx_fish_cat_status ON public.fish_catalogue (approval_status, category);
CREATE INDEX IF NOT EXISTS idx_fish_cat_name_trgm ON public.fish_catalogue USING GIN (name_en gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_orders_shop ON public.orders (shop_id, order_status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_customer ON public.orders (customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_phone ON public.orders (customer_phone);
CREATE INDEX IF NOT EXISTS idx_orders_invoice ON public.orders (invoice_no);
CREATE INDEX IF NOT EXISTS idx_orders_payment ON public.orders (payment_status, is_demo, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payment_proofs_order ON public.payment_proofs (order_id, shop_id, verification_status);
CREATE INDEX IF NOT EXISTS idx_tickets_status ON public.support_tickets (status, sla_due_at);
CREATE INDEX IF NOT EXISTS idx_audit_created ON public.admin_audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_actor ON public.admin_audit_logs (actor_user_id, resource, action);

-- =====================================================================
-- 9. ENABLE ROW LEVEL SECURITY ON EVERY TABLE
-- =====================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fish_catalogue ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_status_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_proofs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_webhooks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.refund_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupon_redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ticket_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.canned_replies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_login_attempts ENABLE ROW LEVEL SECURITY;

-- Storefront Public Reads
DROP POLICY IF EXISTS shops_public_active ON public.shops;
CREATE POLICY shops_public_active ON public.shops
  FOR SELECT TO anon, authenticated
  USING (status = 'active' AND is_demo = FALSE);

DROP POLICY IF EXISTS shop_products_public_active ON public.shop_products;
CREATE POLICY shop_products_public_active ON public.shop_products
  FOR SELECT TO anon, authenticated
  USING (
    is_available = TRUE AND is_demo = FALSE
    AND EXISTS (SELECT 1 FROM public.shops s WHERE s.id = shop_id AND s.status = 'active' AND s.is_demo = FALSE)
  );

DROP POLICY IF EXISTS fish_catalogue_public_approved ON public.fish_catalogue;
CREATE POLICY fish_catalogue_public_approved ON public.fish_catalogue
  FOR SELECT TO anon, authenticated
  USING (approval_status = 'approved');

-- Shop Tenant Isolation (Owner cannot self-approve status or toggle is_demo)
DROP POLICY IF EXISTS shops_member_read ON public.shops;
CREATE POLICY shops_member_read ON public.shops
  FOR SELECT TO authenticated
  USING (public.is_shop_member(auth.uid(), id));

DROP POLICY IF EXISTS shops_owner_insert ON public.shops;
CREATE POLICY shops_owner_insert ON public.shops
  FOR INSERT TO authenticated
  WITH CHECK (owner_user_id = auth.uid() AND status = 'pending' AND is_demo = FALSE);

DROP POLICY IF EXISTS shops_owner_update ON public.shops;
CREATE POLICY shops_owner_update ON public.shops
  FOR UPDATE TO authenticated
  USING (public.is_shop_member(auth.uid(), id))
  WITH CHECK (
    public.is_shop_member(auth.uid(), id)
    AND status = (SELECT s.status FROM public.shops s WHERE s.id = id)
    AND is_demo = (SELECT s.is_demo FROM public.shops s WHERE s.id = id)
  );

DROP POLICY IF EXISTS shop_products_member_all ON public.shop_products;
CREATE POLICY shop_products_member_all ON public.shop_products
  FOR ALL TO authenticated
  USING (public.is_shop_member(auth.uid(), shop_id))
  WITH CHECK (public.is_shop_member(auth.uid(), shop_id) AND is_demo = FALSE);

DROP POLICY IF EXISTS shop_members_read ON public.shop_members;
CREATE POLICY shop_members_read ON public.shop_members
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_shop_member(auth.uid(), shop_id));

-- Customer Privacy
DROP POLICY IF EXISTS profiles_own ON public.profiles;
CREATE POLICY profiles_own ON public.profiles
  FOR ALL TO authenticated
  USING (id = auth.uid()) WITH CHECK (id = auth.uid());

DROP POLICY IF EXISTS addresses_own ON public.customer_addresses;
CREATE POLICY addresses_own ON public.customer_addresses
  FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS orders_customer_or_shop ON public.orders;
CREATE POLICY orders_customer_or_shop ON public.orders
  FOR SELECT TO authenticated
  USING (customer_id = auth.uid() OR public.is_shop_member(auth.uid(), shop_id));

DROP POLICY IF EXISTS orders_customer_insert ON public.orders;
CREATE POLICY orders_customer_insert ON public.orders
  FOR INSERT TO authenticated
  WITH CHECK (customer_id = auth.uid() AND payment_status IN ('pending','pending_verification') AND is_demo = FALSE);

DROP POLICY IF EXISTS orders_shop_update ON public.orders;
CREATE POLICY orders_shop_update ON public.orders
  FOR UPDATE TO authenticated
  USING (public.is_shop_member(auth.uid(), shop_id))
  WITH CHECK (public.is_shop_member(auth.uid(), shop_id));

DROP POLICY IF EXISTS order_items_read ON public.order_items;
CREATE POLICY order_items_read ON public.order_items
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND (o.customer_id = auth.uid() OR public.is_shop_member(auth.uid(), o.shop_id))));

DROP POLICY IF EXISTS payment_proofs_rw ON public.payment_proofs;
CREATE POLICY payment_proofs_rw ON public.payment_proofs
  FOR SELECT TO authenticated
  USING (customer_id = auth.uid() OR public.is_shop_member(auth.uid(), shop_id));

DROP POLICY IF EXISTS payment_proofs_insert ON public.payment_proofs;
CREATE POLICY payment_proofs_insert ON public.payment_proofs
  FOR INSERT TO authenticated
  WITH CHECK (customer_id = auth.uid() AND verification_status = 'pending');

DROP POLICY IF EXISTS reviews_public_visible ON public.reviews;
CREATE POLICY reviews_public_visible ON public.reviews
  FOR SELECT TO anon, authenticated
  USING (is_hidden = FALSE AND is_demo = FALSE);

DROP POLICY IF EXISTS reviews_customer_insert ON public.reviews;
CREATE POLICY reviews_customer_insert ON public.reviews
  FOR INSERT TO authenticated
  WITH CHECK (customer_id = auth.uid());

DROP POLICY IF EXISTS tickets_own ON public.support_tickets;
CREATE POLICY tickets_own ON public.support_tickets
  FOR ALL TO authenticated
  USING (customer_id = auth.uid()) WITH CHECK (customer_id = auth.uid());

-- Admin Tables: Strictly AAL2 + role_permissions (Zero access for anon/customers/owners)
DROP POLICY IF EXISTS user_roles_admin_read ON public.user_roles;
CREATE POLICY user_roles_admin_read ON public.user_roles
  FOR SELECT TO authenticated
  USING ((auth.jwt() ->> 'aal') = 'aal2' AND (user_id = auth.uid() OR public.has_admin_permission(auth.uid(), 'admin_users', 'view')));

DROP POLICY IF EXISTS role_permissions_admin_read ON public.role_permissions;
CREATE POLICY role_permissions_admin_read ON public.role_permissions
  FOR SELECT TO authenticated
  USING ((auth.jwt() ->> 'aal') = 'aal2' AND EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid()));

DROP POLICY IF EXISTS admin_audit_logs_read ON public.admin_audit_logs;
CREATE POLICY admin_audit_logs_read ON public.admin_audit_logs
  FOR SELECT TO authenticated
  USING ((auth.jwt() ->> 'aal') = 'aal2' AND public.has_admin_permission(auth.uid(), 'audit_logs', 'view'));

DROP POLICY IF EXISTS admin_alerts_read ON public.admin_alerts;
CREATE POLICY admin_alerts_read ON public.admin_alerts
  FOR SELECT TO authenticated
  USING ((auth.jwt() ->> 'aal') = 'aal2' AND public.has_admin_permission(auth.uid(), 'alerts', 'view'));

DROP POLICY IF EXISTS payment_webhooks_admin_read ON public.payment_webhooks;
CREATE POLICY payment_webhooks_admin_read ON public.payment_webhooks
  FOR SELECT TO authenticated
  USING ((auth.jwt() ->> 'aal') = 'aal2' AND public.has_admin_permission(auth.uid(), 'finance', 'view'));

-- =====================================================================
-- 10. STORAGE BUCKETS (3 PRIVATE + 1 PUBLIC READ)
-- =====================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('kyc-documents', 'kyc-documents', FALSE),
  ('payment-proofs', 'payment-proofs', FALSE),
  ('parcel-photos', 'parcel-photos', FALSE),
  ('catalogue-media', 'catalogue-media', TRUE)
ON CONFLICT (id) DO UPDATE SET public = EXCLUDED.public;

-- Public read ONLY on catalogue-media
DROP POLICY IF EXISTS catalogue_media_public_read ON storage.objects;
CREATE POLICY catalogue_media_public_read ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'catalogue-media');

DROP POLICY IF EXISTS catalogue_media_auth_upload ON storage.objects;
CREATE POLICY catalogue_media_auth_upload ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'catalogue-media'
    AND (storage.foldername(name))[1] IS NOT NULL
    AND (
      ((auth.jwt() ->> 'aal') = 'aal2' AND public.has_admin_permission(auth.uid(), 'catalogue', 'update'))
      OR (
        (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        AND public.is_shop_member(auth.uid(), ((storage.foldername(name))[1])::uuid)
      )
    )
  );

-- Private buckets: owner/shop/admin scoped (served via short-lived signed URLs)
DROP POLICY IF EXISTS kyc_docs_upload ON storage.objects;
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
  );

DROP POLICY IF EXISTS kyc_docs_read ON storage.objects;
CREATE POLICY kyc_docs_read ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'kyc-documents'
    AND (
      ((auth.jwt() ->> 'aal') = 'aal2' AND public.has_admin_permission(auth.uid(), 'shops', 'view'))
      OR (
        (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        AND public.is_shop_member(auth.uid(), ((storage.foldername(name))[1])::uuid)
      )
    )
  );

DROP POLICY IF EXISTS payment_proofs_upload ON storage.objects;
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
  );

DROP POLICY IF EXISTS payment_proofs_read ON storage.objects;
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
  );

DROP POLICY IF EXISTS parcel_photos_upload ON storage.objects;
CREATE POLICY parcel_photos_upload ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'parcel-photos'
    AND (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    AND (
      public.is_shop_member(auth.uid(), ((storage.foldername(name))[1])::uuid)
      OR ((auth.jwt() ->> 'aal') = 'aal2' AND public.has_admin_permission(auth.uid(), 'orders', 'update'))
    )
  );

DROP POLICY IF EXISTS parcel_photos_read ON storage.objects;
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
  );

-- =====================================================================
-- 11. ENABLE SUPABASE REALTIME
-- =====================================================================
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.shop_products;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.order_status_events;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- =====================================================================
-- 12. LEAST-PRIVILEGE POLICIES FOR REMAINING RLS-ENABLED TABLES
-- =====================================================================
DROP POLICY IF EXISTS platform_settings_public_read ON public.platform_settings;
CREATE POLICY platform_settings_public_read ON public.platform_settings
  FOR SELECT TO anon, authenticated
  USING (key IN ('legal_compliance', 'platform_fees', 'service_areas', 'maintenance_mode', 'support_contact'));

DROP POLICY IF EXISTS content_blocks_public_read ON public.content_blocks;
CREATE POLICY content_blocks_public_read ON public.content_blocks
  FOR SELECT TO anon, authenticated
  USING (is_active = TRUE AND is_demo = FALSE);

DROP POLICY IF EXISTS coupons_public_active ON public.coupons;
CREATE POLICY coupons_public_active ON public.coupons
  FOR SELECT TO anon, authenticated
  USING (is_active = TRUE);

DROP POLICY IF EXISTS coupon_redemptions_own_read ON public.coupon_redemptions;
CREATE POLICY coupon_redemptions_own_read ON public.coupon_redemptions
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR ((auth.jwt() ->> 'aal') = 'aal2' AND public.has_admin_permission(auth.uid(), 'offers', 'view'))
  );

DROP POLICY IF EXISTS subscription_plans_public_read ON public.subscription_plans;
CREATE POLICY subscription_plans_public_read ON public.subscription_plans
  FOR SELECT TO anon, authenticated
  USING (is_active = TRUE);

DROP POLICY IF EXISTS shop_subscriptions_member_read ON public.shop_subscriptions;
CREATE POLICY shop_subscriptions_member_read ON public.shop_subscriptions
  FOR SELECT TO authenticated
  USING (
    public.is_shop_member(auth.uid(), shop_id)
    OR ((auth.jwt() ->> 'aal') = 'aal2' AND public.has_admin_permission(auth.uid(), 'finance', 'view'))
  );

DROP POLICY IF EXISTS invoices_member_or_admin_read ON public.invoices;
CREATE POLICY invoices_member_or_admin_read ON public.invoices
  FOR SELECT TO authenticated
  USING (
    (shop_id IS NOT NULL AND public.is_shop_member(auth.uid(), shop_id))
    OR EXISTS (SELECT 1 FROM public.orders o WHERE o.id = invoices.order_id AND o.customer_id = auth.uid())
    OR ((auth.jwt() ->> 'aal') = 'aal2' AND public.has_admin_permission(auth.uid(), 'finance', 'view'))
  );

DROP POLICY IF EXISTS refund_requests_member_or_admin_read ON public.refund_requests;
CREATE POLICY refund_requests_member_or_admin_read ON public.refund_requests
  FOR SELECT TO authenticated
  USING (
    public.is_shop_member(auth.uid(), shop_id)
    OR EXISTS (SELECT 1 FROM public.orders o WHERE o.id = refund_requests.order_id AND o.customer_id = auth.uid())
    OR ((auth.jwt() ->> 'aal') = 'aal2' AND public.has_admin_permission(auth.uid(), 'finance', 'view'))
  );

DROP POLICY IF EXISTS payouts_member_or_admin_read ON public.payouts;
CREATE POLICY payouts_member_or_admin_read ON public.payouts
  FOR SELECT TO authenticated
  USING (
    public.is_shop_member(auth.uid(), shop_id)
    OR ((auth.jwt() ->> 'aal') = 'aal2' AND public.has_admin_permission(auth.uid(), 'finance', 'view'))
  );

DROP POLICY IF EXISTS order_status_events_read ON public.order_status_events;
CREATE POLICY order_status_events_read ON public.order_status_events
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_status_events.order_id
        AND (
          o.customer_id = auth.uid()
          OR public.is_shop_member(auth.uid(), o.shop_id)
          OR ((auth.jwt() ->> 'aal') = 'aal2' AND public.has_admin_permission(auth.uid(), 'orders', 'view'))
        )
    )
  );

DROP POLICY IF EXISTS ticket_messages_read ON public.ticket_messages;
CREATE POLICY ticket_messages_read ON public.ticket_messages
  FOR SELECT TO authenticated
  USING (
    (
      is_internal = FALSE
      AND EXISTS (
        SELECT 1 FROM public.support_tickets t
        WHERE t.id = ticket_messages.ticket_id AND t.user_id = auth.uid()
      )
    )
    OR ((auth.jwt() ->> 'aal') = 'aal2' AND public.has_admin_permission(auth.uid(), 'support', 'view'))
  );

DROP POLICY IF EXISTS canned_replies_admin_read ON public.canned_replies;
CREATE POLICY canned_replies_admin_read ON public.canned_replies
  FOR SELECT TO authenticated
  USING ((auth.jwt() ->> 'aal') = 'aal2' AND public.has_admin_permission(auth.uid(), 'support', 'view'));

DROP POLICY IF EXISTS admin_login_attempts_admin_read ON public.admin_login_attempts;
CREATE POLICY admin_login_attempts_admin_read ON public.admin_login_attempts
  FOR SELECT TO authenticated
  USING ((auth.jwt() ->> 'aal') = 'aal2' AND public.has_admin_permission(auth.uid(), 'audit_logs', 'view'));

