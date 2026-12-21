-- =====================================================================
-- FissoFish & FissoFish Partner — Selective Time Slot Booking,
-- Dynamic Morning/Evening/Tomorrow Pricing & Advance Token System
-- Timezone rule: UTC storage, explicit AT TIME ZONE 'Asia/Kolkata' (IST)
-- Idempotent Migration (2026-12-21)
-- =====================================================================

-- A. EXTEND public.shops
ALTER TABLE public.shops
  ADD COLUMN IF NOT EXISTS allow_delivery BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS allow_pickup BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS allow_tomorrow_preorder BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS allow_preorder_when_closed BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS slot_cutoff_minutes INT NOT NULL DEFAULT 45,
  ADD COLUMN IF NOT EXISTS tomorrow_booking_cutoff_time TIME NULL,
  ADD COLUMN IF NOT EXISTS pickup_instructions TEXT NULL,
  ADD COLUMN IF NOT EXISTS tomorrow_payment_mode TEXT NOT NULL DEFAULT 'cod_allowed',
  ADD COLUMN IF NOT EXISTS tomorrow_token_type TEXT NOT NULL DEFAULT 'percent',
  ADD COLUMN IF NOT EXISTS tomorrow_token_value NUMERIC NOT NULL DEFAULT 30,
  ADD COLUMN IF NOT EXISTS tomorrow_token_min_amount NUMERIC NOT NULL DEFAULT 50,
  ADD COLUMN IF NOT EXISTS tomorrow_token_max_amount NUMERIC NULL,
  ADD COLUMN IF NOT EXISTS tomorrow_token_order_threshold NUMERIC NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS tomorrow_cancel_cutoff_time TIME NOT NULL DEFAULT '05:30',
  ADD COLUMN IF NOT EXISTS token_hold_minutes INT NOT NULL DEFAULT 20;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'shops_tomorrow_payment_mode_chk') THEN
    ALTER TABLE public.shops ADD CONSTRAINT shops_tomorrow_payment_mode_chk
      CHECK (tomorrow_payment_mode IN ('cod_allowed', 'token_required', 'full_prepaid_only'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'shops_tomorrow_token_type_chk') THEN
    ALTER TABLE public.shops ADD CONSTRAINT shops_tomorrow_token_type_chk
      CHECK (tomorrow_token_type IN ('fixed', 'percent'));
  END IF;
END $$;

-- B. CREATE public.shop_time_slots
CREATE TABLE IF NOT EXISTS public.shop_time_slots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  fulfillment_type TEXT NOT NULL CHECK (fulfillment_type IN ('delivery', 'pickup', 'both')) DEFAULT 'both',
  day_type TEXT NOT NULL CHECK (day_type IN ('all', 'weekday', 'weekend')) DEFAULT 'all',
  period_bucket TEXT NOT NULL CHECK (period_bucket IN ('morning', 'midday', 'evening', 'custom')) DEFAULT 'custom',
  label TEXT NOT NULL,
  label_ta TEXT,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  max_orders INT NOT NULL DEFAULT 10 CHECK (max_orders > 0),
  extra_fee NUMERIC NOT NULL DEFAULT 0 CHECK (extra_fee >= 0),
  price_adjustment_pct NUMERIC NOT NULL DEFAULT 0 CHECK (price_adjustment_pct >= -50 AND price_adjustment_pct <= 50),
  sort_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_shop_time_slots_lookup
  ON public.shop_time_slots (shop_id, is_active, sort_order);

-- Seed sensible default slots ONLY for active shops with zero slots
INSERT INTO public.shop_time_slots (shop_id, fulfillment_type, day_type, period_bucket, label, label_ta, start_time, end_time, max_orders, sort_order)
SELECT s.id, 'both', 'all', v.period_bucket, v.label, v.label_ta, v.start_time::time, v.end_time::time, v.max_orders, v.sort_order
FROM public.shops s
CROSS JOIN (VALUES
  ('morning', 'Early Morning Catch', 'அதிகாலை புதிய பிடி', '07:00', '09:00', 10, 1),
  ('morning', 'Morning', 'காலை', '09:30', '11:30', 10, 2),
  ('midday', 'Midday / Lunch', 'மதியம்', '11:30', '13:30', 8, 3),
  ('evening', 'Evening', 'மாலை', '16:30', '18:30', 10, 4),
  ('evening', 'Late Evening', 'இரவு ஆரம்பம்', '18:30', '20:30', 8, 5)
) AS v(period_bucket, label, label_ta, start_time, end_time, max_orders, sort_order)
WHERE s.status = 'active'
  AND NOT EXISTS (SELECT 1 FROM public.shop_time_slots st WHERE st.shop_id = s.id);

-- C. EXTEND public.shop_products & CREATE public.product_price_history
ALTER TABLE public.shop_products
  ADD COLUMN IF NOT EXISTS morning_price_per_kg NUMERIC NULL CHECK (morning_price_per_kg IS NULL OR morning_price_per_kg >= 0),
  ADD COLUMN IF NOT EXISTS evening_price_per_kg NUMERIC NULL CHECK (evening_price_per_kg IS NULL OR evening_price_per_kg >= 0),
  ADD COLUMN IF NOT EXISTS tomorrow_price_per_kg NUMERIC NULL CHECK (tomorrow_price_per_kg IS NULL OR tomorrow_price_per_kg >= 0),
  ADD COLUMN IF NOT EXISTS slot_pricing_note TEXT NULL;

CREATE TABLE IF NOT EXISTS public.product_price_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_product_id UUID NOT NULL REFERENCES public.shop_products(id) ON DELETE CASCADE,
  price_bucket TEXT NOT NULL CHECK (price_bucket IN ('base', 'morning', 'evening', 'tomorrow')),
  price_per_kg NUMERIC NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_product_price_history_lookup
  ON public.product_price_history (shop_product_id, price_bucket, recorded_at DESC);

CREATE OR REPLACE FUNCTION public.log_shop_product_price_history()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' OR NEW.price_per_kg IS DISTINCT FROM OLD.price_per_kg THEN
    INSERT INTO public.product_price_history (shop_product_id, price_bucket, price_per_kg)
    VALUES (NEW.id, 'base', NEW.price_per_kg);
  END IF;
  IF NEW.morning_price_per_kg IS NOT NULL AND (TG_OP = 'INSERT' OR NEW.morning_price_per_kg IS DISTINCT FROM OLD.morning_price_per_kg) THEN
    INSERT INTO public.product_price_history (shop_product_id, price_bucket, price_per_kg)
    VALUES (NEW.id, 'morning', NEW.morning_price_per_kg);
  END IF;
  IF NEW.evening_price_per_kg IS NOT NULL AND (TG_OP = 'INSERT' OR NEW.evening_price_per_kg IS DISTINCT FROM OLD.evening_price_per_kg) THEN
    INSERT INTO public.product_price_history (shop_product_id, price_bucket, price_per_kg)
    VALUES (NEW.id, 'evening', NEW.evening_price_per_kg);
  END IF;
  IF NEW.tomorrow_price_per_kg IS NOT NULL AND (TG_OP = 'INSERT' OR NEW.tomorrow_price_per_kg IS DISTINCT FROM OLD.tomorrow_price_per_kg) THEN
    INSERT INTO public.product_price_history (shop_product_id, price_bucket, price_per_kg)
    VALUES (NEW.id, 'tomorrow', NEW.tomorrow_price_per_kg);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_log_shop_product_price_history ON public.shop_products;
CREATE TRIGGER trg_log_shop_product_price_history
  AFTER INSERT OR UPDATE ON public.shop_products
  FOR EACH ROW EXECUTE FUNCTION public.log_shop_product_price_history();

-- D. EXTEND public.orders, public.order_items, public.payment_proofs
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS fulfillment_type TEXT NOT NULL DEFAULT 'delivery',
  ADD COLUMN IF NOT EXISTS order_timing TEXT NOT NULL DEFAULT 'scheduled_today',
  ADD COLUMN IF NOT EXISTS scheduled_date DATE NULL,
  ADD COLUMN IF NOT EXISTS slot_id UUID NULL REFERENCES public.shop_time_slots(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS slot_label TEXT NULL,
  ADD COLUMN IF NOT EXISTS slot_period_bucket TEXT NULL,
  ADD COLUMN IF NOT EXISTS slot_start_time TIME NULL,
  ADD COLUMN IF NOT EXISTS slot_end_time TIME NULL,
  ADD COLUMN IF NOT EXISTS slot_extra_fee NUMERIC NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS is_preorder BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS ready_for_pickup_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS payment_plan TEXT NOT NULL DEFAULT 'full',
  ADD COLUMN IF NOT EXISTS payment_stage TEXT NOT NULL DEFAULT 'unpaid',
  ADD COLUMN IF NOT EXISTS amount_due_now NUMERIC NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS advance_token_amount NUMERIC NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS advance_paid_amount NUMERIC NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS balance_due_amount NUMERIC NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS token_payment_method TEXT NULL,
  ADD COLUMN IF NOT EXISTS token_hold_expires_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS balance_payment_method TEXT NULL,
  ADD COLUMN IF NOT EXISTS balance_collected_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS balance_collected_by UUID NULL,
  ADD COLUMN IF NOT EXISTS cancellation_policy_snapshot JSONB NULL;

CREATE INDEX IF NOT EXISTS idx_orders_slot_capacity
  ON public.orders (shop_id, scheduled_date, slot_id, fulfillment_type, order_status);
CREATE INDEX IF NOT EXISTS idx_orders_token_holds
  ON public.orders (payment_stage, token_hold_expires_at);

ALTER TABLE public.order_items
  ADD COLUMN IF NOT EXISTS applied_price_bucket TEXT NULL,
  ADD COLUMN IF NOT EXISTS applied_price_per_kg NUMERIC NULL,
  ADD COLUMN IF NOT EXISTS prior_30d_lowest_price NUMERIC NULL;

ALTER TABLE public.payment_proofs
  ADD COLUMN IF NOT EXISTS payment_purpose TEXT NOT NULL DEFAULT 'full';

-- F. SERVER-SIDE PRICING, SLOT AVAILABILITY & ADVANCE TOKEN FUNCTIONS (IST)
CREATE OR REPLACE FUNCTION public.resolve_unit_price(
  p_product public.shop_products,
  p_slot public.shop_time_slots,
  p_is_tomorrow BOOLEAN
)
RETURNS TABLE(unit_price NUMERIC, applied_bucket TEXT)
LANGUAGE plpgsql STABLE AS $$
DECLARE
  v_price NUMERIC := p_product.price_per_kg;
  v_bucket TEXT := 'base';
  v_explicit_override BOOLEAN := FALSE;
BEGIN
  IF p_is_tomorrow AND p_product.tomorrow_price_per_kg IS NOT NULL THEN
    v_price := p_product.tomorrow_price_per_kg;
    v_bucket := 'tomorrow';
    v_explicit_override := TRUE;
  ELSIF p_slot.period_bucket = 'morning' AND p_product.morning_price_per_kg IS NOT NULL THEN
    v_price := p_product.morning_price_per_kg;
    v_bucket := 'morning';
    v_explicit_override := TRUE;
  ELSIF p_slot.period_bucket = 'evening' AND p_product.evening_price_per_kg IS NOT NULL THEN
    v_price := p_product.evening_price_per_kg;
    v_bucket := 'evening';
    v_explicit_override := TRUE;
  END IF;

  IF NOT v_explicit_override AND COALESCE(p_slot.price_adjustment_pct, 0) <> 0 THEN
    v_price := ROUND(v_price * (1 + p_slot.price_adjustment_pct / 100.0));
  END IF;

  RETURN QUERY SELECT v_price, v_bucket;
END;
$$;

CREATE OR REPLACE FUNCTION public.compute_tomorrow_token(
  p_shop public.shops,
  p_total NUMERIC
)
RETURNS TABLE(token_amount NUMERIC, balance_amount NUMERIC, allowed_plans TEXT[])
LANGUAGE plpgsql STABLE AS $$
DECLARE
  v_tok NUMERIC := 0;
BEGIN
  IF p_shop.tomorrow_payment_mode = 'cod_allowed' OR p_total < COALESCE(p_shop.tomorrow_token_order_threshold, 0) THEN
    RETURN QUERY SELECT 0::numeric, p_total, ARRAY['cod', 'full']::text[];
    RETURN;
  END IF;

  IF p_shop.tomorrow_payment_mode = 'full_prepaid_only' THEN
    RETURN QUERY SELECT p_total, 0::numeric, ARRAY['full']::text[];
    RETURN;
  END IF;

  IF p_shop.tomorrow_token_type = 'fixed' THEN
    v_tok := COALESCE(p_shop.tomorrow_token_value, 0);
  ELSE
    v_tok := ROUND(p_total * (COALESCE(p_shop.tomorrow_token_value, 30) / 100.0));
  END IF;

  v_tok := GREATEST(v_tok, COALESCE(p_shop.tomorrow_token_min_amount, 0));
  IF p_shop.tomorrow_token_max_amount IS NOT NULL AND p_shop.tomorrow_token_max_amount > 0 THEN
    v_tok := LEAST(v_tok, p_shop.tomorrow_token_max_amount);
  END IF;
  v_tok := LEAST(v_tok, p_total);

  RETURN QUERY SELECT v_tok, GREATEST(0, p_total - v_tok), ARRAY['advance_token', 'full']::text[];
END;
$$;

CREATE OR REPLACE FUNCTION public.get_shop_slot_availability(
  p_shop_id UUID,
  p_date DATE,
  p_fulfillment TEXT
)
RETURNS TABLE(
  slot_id UUID,
  label TEXT,
  label_ta TEXT,
  period_bucket TEXT,
  start_time TIME,
  end_time TIME,
  max_orders INT,
  booked_count INT,
  remaining_count INT,
  extra_fee NUMERIC,
  price_adjustment_pct NUMERIC,
  is_available BOOLEAN,
  unavailable_reason TEXT
)
LANGUAGE plpgsql STABLE AS $$
DECLARE
  v_shop public.shops%ROWTYPE;
  v_ist_now TIMESTAMP := NOW() AT TIME ZONE 'Asia/Kolkata';
  v_today_ist DATE := v_ist_now::date;
  v_is_tomorrow BOOLEAN := (p_date = v_today_ist + 1);
  v_is_weekend BOOLEAN := (EXTRACT(ISODOW FROM p_date) IN (6, 7));
BEGIN
  IF p_date <> v_today_ist AND p_date <> v_today_ist + 1 THEN
    RAISE EXCEPTION 'Only Today and Tomorrow (max 1 day early) are allowed for booking.';
  END IF;

  SELECT * INTO v_shop FROM public.shops WHERE id = p_shop_id;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    st.id,
    st.label,
    st.label_ta,
    st.period_bucket,
    st.start_time,
    st.end_time,
    st.max_orders,
    COALESCE(bk.cnt, 0)::int AS booked_count,
    GREATEST(0, st.max_orders - COALESCE(bk.cnt, 0))::int AS remaining_count,
    st.extra_fee,
    st.price_adjustment_pct,
    CASE
      WHEN v_is_tomorrow AND NOT v_shop.allow_tomorrow_preorder THEN FALSE
      WHEN v_is_tomorrow AND v_shop.tomorrow_booking_cutoff_time IS NOT NULL AND v_ist_now::time > v_shop.tomorrow_booking_cutoff_time THEN FALSE
      WHEN NOT v_is_tomorrow AND (v_ist_now + (v_shop.slot_cutoff_minutes || ' minutes')::interval)::time >= st.start_time THEN FALSE
      WHEN NOT v_is_tomorrow AND NOT v_shop.is_open AND NOT v_shop.allow_preorder_when_closed THEN FALSE
      WHEN COALESCE(bk.cnt, 0) >= st.max_orders THEN FALSE
      ELSE TRUE
    END AS is_available,
    CASE
      WHEN v_is_tomorrow AND NOT v_shop.allow_tomorrow_preorder THEN 'Tomorrow pre-orders disabled'
      WHEN v_is_tomorrow AND v_shop.tomorrow_booking_cutoff_time IS NOT NULL AND v_ist_now::time > v_shop.tomorrow_booking_cutoff_time THEN 'Tomorrow booking cutoff passed'
      WHEN NOT v_is_tomorrow AND (v_ist_now + (v_shop.slot_cutoff_minutes || ' minutes')::interval)::time >= st.start_time THEN 'Cutoff passed'
      WHEN COALESCE(bk.cnt, 0) >= st.max_orders THEN 'Slot Full'
      ELSE NULL
    END AS unavailable_reason
  FROM public.shop_time_slots st
  LEFT JOIN (
    SELECT o.slot_id, COUNT(*) AS cnt
    FROM public.orders o
    WHERE o.shop_id = p_shop_id
      AND o.scheduled_date = p_date
      AND o.order_status <> 'cancelled'
      AND NOT (o.payment_stage = 'awaiting_token' AND o.token_hold_expires_at IS NOT NULL AND o.token_hold_expires_at < NOW())
    GROUP BY o.slot_id
  ) bk ON bk.slot_id = st.id
  WHERE st.shop_id = p_shop_id
    AND st.is_active = TRUE
    AND (st.fulfillment_type = 'both' OR st.fulfillment_type = p_fulfillment)
    AND (st.day_type = 'all' OR (v_is_weekend AND st.day_type = 'weekend') OR (NOT v_is_weekend AND st.day_type = 'weekday'))
  ORDER BY st.sort_order, st.start_time;
END;
$$;

-- G. RLS & REALTIME
ALTER TABLE public.shop_time_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_price_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS shop_time_slots_public_read ON public.shop_time_slots;
CREATE POLICY shop_time_slots_public_read ON public.shop_time_slots
  FOR SELECT TO anon, authenticated
  USING (
    is_active = TRUE AND EXISTS (
      SELECT 1 FROM public.shops s
      WHERE s.id = shop_time_slots.shop_id AND s.status = 'active' AND COALESCE(s.is_demo, FALSE) = FALSE
    )
  );

DROP POLICY IF EXISTS shop_time_slots_owner_manage ON public.shop_time_slots;
CREATE POLICY shop_time_slots_owner_manage ON public.shop_time_slots
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.shops s
      WHERE s.id = shop_time_slots.shop_id
        AND (s.owner_user_id = auth.uid() OR (to_regproc('public.is_shop_member') IS NOT NULL AND public.is_shop_member(auth.uid(), s.id)))
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.shops s
      WHERE s.id = shop_time_slots.shop_id
        AND (s.owner_user_id = auth.uid() OR (to_regproc('public.is_shop_member') IS NOT NULL AND public.is_shop_member(auth.uid(), s.id)))
    )
  );

DROP POLICY IF EXISTS product_price_history_public_read ON public.product_price_history;
CREATE POLICY product_price_history_public_read ON public.product_price_history
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.shop_products sp
      JOIN public.shops s ON s.id = sp.shop_id
      WHERE sp.id = product_price_history.shop_product_id
        AND s.status = 'active' AND COALESCE(s.is_demo, FALSE) = FALSE
    )
  );

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.shop_time_slots;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
