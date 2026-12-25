-- =====================================================================
-- FissoFish Commerce V3 Migration (Idempotent)
-- Feature Flags, Custom Weight Pricing, Live Stock, Order Transitions,
-- Delivery Zones, Analytics RPC, Loyalty/Referrals/Coupons & 20-Fish Guide
-- =====================================================================

-- 1. FEATURE FLAGS & PER-SHOP OVERRIDES
CREATE TABLE IF NOT EXISTS public.app_feature_flags (
  key TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  enabled_global BOOLEAN NOT NULL DEFAULT FALSE,
  description TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by UUID NULL
);

CREATE TABLE IF NOT EXISTS public.shop_feature_overrides (
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  flag_key TEXT NOT NULL REFERENCES public.app_feature_flags(key) ON DELETE CASCADE,
  enabled BOOLEAN NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (shop_id, flag_key)
);

INSERT INTO public.app_feature_flags (key, label, enabled_global, description) VALUES
  ('live_stock_management', 'Live Stock Management', TRUE, 'Available / Limited / Sold Out toggles & weight-based atomic stock deduction.'),
  ('smart_order_pipeline', 'Smart Order Pipeline', TRUE, 'Server-validated status transitions, Today/Tomorrow filters & WhatsApp alerts.'),
  ('delivery_zones', 'Delivery Zones & Charges', TRUE, 'Distance tiers, area/pincode rules, free-delivery threshold & pickup fallback.'),
  ('owner_analytics', 'Shop Owner Analytics', TRUE, 'SQL aggregate sales, kg sold, popular fish, profit estimate & CSV export.'),
  ('fish_info_discovery', 'Fish Guide & Discovery', TRUE, '20-fish Tamil/English/Tanglish alias search & nutrition/cooking guide.'),
  ('customer_loyalty', 'Customer Loyalty & Referrals', TRUE, 'Points strictly after delivered+paid orders with server-validated redemption.'),
  ('promotions_coupons', 'Promotions & Coupons', TRUE, 'Flat/percent promo codes with caps & per-customer limits.'),
  ('rate_board_ocr', 'Rate Board OCR (Phase 2)', FALSE, 'Flagged OFF — code preserved intact for future use.'),
  ('upi_ocr_reader', 'UPI Screenshot OCR (Postponed)', FALSE, 'Flagged OFF — manual verification always required; never auto-approves.'),
  ('payment_gateway_razorpay', 'Razorpay Online Checkout', FALSE, 'Auto-enabled only when server secrets exist and this flag is ON.')
ON CONFLICT (key) DO NOTHING;

-- 2. CUSTOM WEIGHT PRICING & LIVE STOCK COLUMNS ON products
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS pricing_mode TEXT NOT NULL DEFAULT 'per_kg' CHECK (pricing_mode IN ('per_kg','custom_packs'));
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS allow_250g BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS allow_500g BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS allow_1kg BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS price_250g NUMERIC NULL CHECK (price_250g IS NULL OR price_250g > 0);
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS price_500g NUMERIC NULL CHECK (price_500g IS NULL OR price_500g > 0);
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS price_1kg NUMERIC NULL CHECK (price_1kg IS NULL OR price_1kg > 0);
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS display_unit TEXT NOT NULL DEFAULT '1kg' CHECK (display_unit IN ('250g','500g','1kg'));
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS cost_price_per_kg NUMERIC NULL CHECK (cost_price_per_kg IS NULL OR cost_price_per_kg >= 0);
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS cleaning_fee_per_kg NUMERIC NOT NULL DEFAULT 0 CHECK (cleaning_fee_per_kg >= 0);
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS cleaned_yield_pct NUMERIC NOT NULL DEFAULT 70 CHECK (cleaned_yield_pct BETWEEN 25 AND 100);
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS stock_status TEXT NOT NULL DEFAULT 'available' CHECK (stock_status IN ('available','limited','sold_out'));
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS stock_tracking_mode TEXT NOT NULL DEFAULT 'status_only' CHECK (stock_tracking_mode IN ('status_only','weight_based'));
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS available_stock_grams INT NULL CHECK (available_stock_grams IS NULL OR available_stock_grams >= 0);
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS low_stock_threshold_grams INT NOT NULL DEFAULT 2000;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS tomorrow_preorder_limit_grams INT NULL;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS catalog_info_id TEXT NULL;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS price_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS stock_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- Public-safe view (strictly excludes owner-private cost_price_per_kg!)
CREATE OR REPLACE VIEW public.public_products_view AS
SELECT
  id, shop_id, name, tamil_name, water_type, price_per_kg,
  pricing_mode, allow_250g, allow_500g, allow_1kg,
  price_250g, price_500g, price_1kg, display_unit,
  cleaning_fee_per_kg, cleaned_yield_pct, stock_status,
  stock_tracking_mode, available_stock_grams, low_stock_threshold_grams,
  tomorrow_preorder_limit_grams, catalog_info_id, in_stock, image_url,
  price_updated_at, stock_updated_at
FROM public.products
WHERE is_demo = FALSE;

GRANT SELECT ON public.public_products_view TO anon, authenticated;

-- 3. IMMUTABLE ORDER ITEM SNAPSHOT COLUMNS & STATUS HISTORY
ALTER TABLE public.order_items ADD COLUMN IF NOT EXISTS selected_unit TEXT NULL;
ALTER TABLE public.order_items ADD COLUMN IF NOT EXISTS unit_gross_grams INT NULL;
ALTER TABLE public.order_items ADD COLUMN IF NOT EXISTS pack_qty INT NOT NULL DEFAULT 1;
ALTER TABLE public.order_items ADD COLUMN IF NOT EXISTS ordered_total_grams INT NULL;
ALTER TABLE public.order_items ADD COLUMN IF NOT EXISTS unit_price_snapshot NUMERIC NULL;
ALTER TABLE public.order_items ADD COLUMN IF NOT EXISTS cost_per_kg_snapshot NUMERIC NULL;
ALTER TABLE public.order_items ADD COLUMN IF NOT EXISTS cleaning_fee_snapshot NUMERIC NOT NULL DEFAULT 0;
ALTER TABLE public.order_items ADD COLUMN IF NOT EXISTS cleaned_net_grams_est INT NULL;
ALTER TABLE public.order_items ADD COLUMN IF NOT EXISTS actual_packed_grams INT NULL;
ALTER TABLE public.order_items ADD COLUMN IF NOT EXISTS actual_line_total NUMERIC NULL;
ALTER TABLE public.order_items ADD COLUMN IF NOT EXISTS item_unavailable BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS public.order_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  old_status TEXT NULL,
  new_status TEXT NOT NULL,
  actor_id UUID NULL,
  actor_role TEXT NULL,
  note TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. SHOP DELIVERY ZONES
CREATE TABLE IF NOT EXISTS public.shop_delivery_zones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  zone_name TEXT NOT NULL,
  zone_type TEXT NOT NULL DEFAULT 'distance' CHECK (zone_type IN ('distance','area','pincode')),
  min_km NUMERIC DEFAULT 0,
  max_km NUMERIC DEFAULT 5,
  area_or_pincode TEXT NULL,
  delivery_fee NUMERIC NOT NULL DEFAULT 30 CHECK (delivery_fee >= 0),
  min_order_value NUMERIC NOT NULL DEFAULT 0 CHECK (min_order_value >= 0),
  free_above_amount NUMERIC NULL,
  peak_surcharge_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  peak_surcharge_amount NUMERIC NOT NULL DEFAULT 0 CHECK (peak_surcharge_amount >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. LOYALTY, REFERRALS & COUPONS
CREATE TABLE IF NOT EXISTS public.loyalty_accounts (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  points_balance INT NOT NULL DEFAULT 0 CHECK (points_balance >= 0),
  lifetime_earned INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.loyalty_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  order_id UUID NULL,
  tx_type TEXT NOT NULL CHECK (tx_type IN ('earn','redeem','referral_bonus','admin_adjust','expire','reverse')),
  points INT NOT NULL,
  note TEXT NULL,
  event_key TEXT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.referral_codes (
  code TEXT PRIMARY KEY,
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.referrals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  referred_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','rewarded')),
  reward_points INT NOT NULL DEFAULT 50,
  order_id UUID NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (referrer_id <> referred_id)
);

-- 6. FISH CATALOG INFO (20 COIMBATORE DAM & SEA FISH)
CREATE TABLE IF NOT EXISTS public.fish_catalog_info (
  id TEXT PRIMARY KEY,
  name_en TEXT NOT NULL,
  name_ta TEXT NOT NULL,
  aliases TEXT[] NOT NULL DEFAULT '{}',
  category TEXT NOT NULL CHECK (category IN ('sea_fish','dam_fish','prawns','crab','squid','dry_fish')),
  nutrition_summary_en TEXT NOT NULL,
  nutrition_summary_ta TEXT NOT NULL,
  best_for_dishes TEXT[] NOT NULL DEFAULT '{}',
  bone_level TEXT NOT NULL CHECK (bone_level IN ('Low','Medium','High')),
  recommended_cuts TEXT[] NOT NULL DEFAULT '{}',
  typical_cleaned_yield_pct INT NOT NULL DEFAULT 70,
  cleaning_info_en TEXT NOT NULL,
  cleaning_info_ta TEXT NOT NULL
);

INSERT INTO public.fish_catalog_info (id, name_en, name_ta, aliases, category, nutrition_summary_en, nutrition_summary_ta, best_for_dishes, bone_level, recommended_cuts, typical_cleaned_yield_pct, cleaning_info_en, cleaning_info_ta) VALUES
  ('fish_vanjaram','Vanjaram (Seer Fish)','வஞ்சிரம்',ARRAY['vanjaram','vanjiram','seer','surmai','neymeen','வஞ்சிரம்'],'sea_fish','Rich in high-quality protein and naturally occurring omega-3 fatty acids.','நல்ல புரதச்சத்து மற்றும் இயற்கையான ஒமேகா-3 சத்து கொண்டது.',ARRAY['Fry','Kulambu','Biryani'],'Low',ARRAY['Fry Slices','Kulambu Cut','Fillet'],75,'Scaled, gutted, single center bone steaks.','செதில் நீக்கி நடுமுள் மட்டும் கொண்ட துண்டுகளாக வெட்டப்படும்.'),
  ('fish_sankara','Sankara (Red Snapper)','சங்கரா மீன்',ARRAY['sankara','red snapper','snapper','சங்கரா'],'sea_fish','Lean marine protein source with balanced minerals.','மென்மையான சுவையும் நல்ல புரதமும் கொண்ட கடல் மீன்.',ARRAY['Kulambu','Fry','Gravy'],'Medium',ARRAY['Kulambu Cut','Whole Cleaned','Fry Slices'],68,'Descaled, gills & gut removed.','செதில் மற்றும் குடல் நீக்கி சுத்தமாக தரப்படும்.'),
  ('fish_mathi','Mathi (Sardine)','மத்தி மீன்',ARRAY['mathi','chaala','sardine','மத்தி'],'sea_fish','Small sea fish containing protein, calcium, and omega-3.','புரதம், கால்சியம் மற்றும் ஒமேகா-3 கொண்ட சிறிய கடல் மீன்.',ARRAY['Fry','Kulambu'],'High',ARRAY['Whole Cleaned','Headless & Cleaned'],70,'Head & gut removed, fry ready.','தலை, குடல் நீக்கி வறுவல் அல்லது குழம்புக்கு தயார்.'),
  ('fish_ayala','Ayala (Mackerel)','அயலை மீன்',ARRAY['ayala','bangda','mackerel','அயலை'],'sea_fish','Flavorful marine fish with protein and healthy fats.','புரதமும் ஆரோக்கியமான கொழுப்பும் கொண்ட சுவையான மீன்.',ARRAY['Fry','Kulambu','Roast'],'Medium',ARRAY['Whole Cleaned','Fry Slices'],72,'Gutted with fry slits on request.','சுத்தம் செய்து வறுவலுக்கு கீறித் தரப்படும்.'),
  ('fish_white_pomfret','White Pomfret (Vaval)','வெள்ளை வவ்வால்',ARRAY['white pomfret','vaval','pomfret','வெள்ளை வவ்வால்'],'sea_fish','Mild white flesh rich in lean protein.','மென்மையான வெள்ளை சதை, குழந்தைகளுக்கும் ஏற்றது.',ARRAY['Fry','Roast','Kids Friendly','Kulambu'],'Low',ARRAY['Whole Cleaned','Fry Slices'],76,'Fins trimmed & gutted cleanly.','துடுப்பு & குடல் நீக்கி சுத்தமாகத் தரப்படும்.'),
  ('fish_black_pomfret','Black Pomfret','கருப்பு வவ்வால்',ARRAY['black pomfret','karuppu vaval','கருப்பு வவ்வால்'],'sea_fish','Firm-textured protein-rich sea fish.','உறுதியான சதையும் நல்ல புரதமும் கொண்ட கடல் மீன்.',ARRAY['Fry','Kulambu','Gravy'],'Low',ARRAY['Fry Slices','Kulambu Cut'],74,'Cut into neat round steaks.','சம அளவு வட்டத் துண்டுகளாக வெட்டப்படும்.'),
  ('fish_tiger_prawns','Tiger Prawns','டைகர் இறால்',ARRAY['tiger prawn','prawns','eraal','இறால்'],'prawns','Low-fat, protein-rich shellfish for fry & biryani.','குறைந்த கொழுப்பும் அதிக புரதமும் கொண்ட இறால்.',ARRAY['Fry','Biryani','Gravy','Kids Friendly'],'Low',ARRAY['Headless & Deveined','Cleaned Whole'],62,'Shell, head & black vein removed.','தோடு, தலை & நரம்பு நீக்கித் தரப்படும்.'),
  ('fish_white_prawns','White Prawns','வெள்ளை இறால்',ARRAY['white prawn','eraal','shrimp','வெள்ளை இறால்'],'prawns','Sweet-tasting protein-rich prawns.','குழம்பு & மிளகு வறுவலுக்கு ஏற்ற இறால்.',ARRAY['Gravy','Fry','Biryani','Kids Friendly'],'Low',ARRAY['Headless & Deveined','Peeled'],60,'Peeled & deveined cleanly.','தோல் & நரம்பு நீக்கித் தரப்படும்.'),
  ('fish_blue_crab','Blue Crab (Nandu)','நீல நண்டு',ARRAY['crab','nandu','blue crab','நண்டு'],'crab','Protein, zinc & B vitamins; loved for rasam & fry.','நண்டு ரசம் மற்றும் மிளகு வறுவலுக்கு சிறந்தது.',ARRAY['Soup','Gravy','Fry'],'Medium',ARRAY['Whole Cleaned','Cut & Cracked'],65,'Shell & gills removed, claws cracked.','ஓடு, செவுள் நீக்கி கால்கள் நசுக்கி தரப்படும்.'),
  ('fish_nethili','Nethili (Anchovy)','நெத்திலி',ARRAY['nethili','anchovy','நெத்திலி'],'sea_fish','Small nutrient-dense fish with protein & calcium.','புரதம், கால்சியம் கொண்ட சத்தான சிறு மீன்.',ARRAY['Fry','Kulambu'],'Low',ARRAY['Headless & Cleaned','Whole Cleaned'],66,'Heads & guts cleared cleanly.','தலை & குடல் நீக்கித் தரப்படும்.'),
  ('fish_sheela','Sheela (Barracuda)','ஷீலா மீன்',ARRAY['sheela','ooli','barracuda','ஷீலா'],'sea_fish','Lean firm flesh at great family value.','குடும்பத்திற்கு ஏற்ற உறுதியான சதை கொண்ட மீன்.',ARRAY['Fry','Kulambu','Biryani'],'Low',ARRAY['Fry Slices','Kulambu Cut'],74,'Neat single-bone steaks.','சமமான வறுவல் துண்டுகளாக வெட்டப்படும்.'),
  ('fish_koduva','Koduva (Seabass)','கொடுவா',ARRAY['koduva','seabass','bhetki','கொடுவா'],'sea_fish','Mild flaky white fish with lean protein.','மென்மையான வெள்ளை சதை கொண்ட மீன்.',ARRAY['Fry','Roast','Biryani','Kids Friendly'],'Low',ARRAY['Fillet','Fry Slices'],72,'Steaks or boneless fillet cuts.','துண்டுகளாக அல்லது ஃபில்லெட்டாக தரப்படும்.'),
  ('fish_tuna','Tuna (Choorai)','சூரை மீன்',ARRAY['tuna','choorai','soorai','சூரை'],'sea_fish','High-protein dense meat for roast & gravy.','அதிக புரதம்; ரோஸ்ட் மற்றும் குழம்புக்கு ஏற்றது.',ARRAY['Gravy','Fry','Roast'],'Low',ARRAY['Kulambu Cut','Biryani Cut'],76,'Bloodline trimmed & rinsed cleanly.','கரும் பகுதி சுத்தம் செய்து தரப்படும்.'),
  ('fish_sura','Baby Shark (Paal Sura)','பால் சுறா',ARRAY['sura','shark','paal sura','சுறா'],'sea_fish','Cartilage-only lean protein for Sura Puttu.','கூர்மையான முள் இல்லாதது; சுறா புட்டுக்கு சிறந்தது.',ARRAY['Gravy','Kids Friendly','Fry'],'Low',ARRAY['Kulambu Cut','Fillet'],78,'Rough skin removed cleanly.','தோல் நீக்கி துண்டுகளாகத் தரப்படும்.'),
  ('fish_rohu','Rohu (Dam Fish)','ரோகு (அணை மீன்)',ARRAY['rohu','dam fish','ரோகு'],'dam_fish','Freshwater dam fish rich in protein.','நன்னீர் அணை மீன்; நல்ல புரதம் கொண்டது.',ARRAY['Kulambu','Fry','Gravy'],'High',ARRAY['Kulambu Cut','Fry Slices'],68,'Descaled deeply, curry pieces.','செதில் நீக்கி குழம்புக்கு வெட்டப்படும்.'),
  ('fish_catla','Catla (Dam Fish)','கட்லா (அணை மீன்)',ARRAY['catla','katla','dam fish','கட்லா'],'dam_fish','Popular Coimbatore dam catch.','கோவையில் பிரபலமான அணை மீன்.',ARRAY['Kulambu','Gravy','Fry'],'Medium',ARRAY['Kulambu Cut','Fry Slices'],66,'Thick belly steaks for Sunday kulambu.','குழம்புக்கு ஏற்ற பெரிய துண்டுகளாக வெட்டப்படும்.'),
  ('fish_murrel','Murrel (Viral)','விரால் மீன்',ARRAY['viral','murrel','snakehead','விரால்'],'dam_fish','Firm white freshwater protein fish.','குறைந்த முள்ளும் உறுதியான சதையும் கொண்ட மீன்.',ARRAY['Kulambu','Fry','Gravy','Kids Friendly'],'Low',ARRAY['Kulambu Cut','Fry Slices'],70,'Turmeric wash & thick steaks.','மஞ்சள் நீர் கழுவலுடன் சுத்தம் செய்யப்படும்.'),
  ('fish_tilapia','Tilapia (Jilebi)','ஜிலேபி மீன்',ARRAY['tilapia','jilebi','ஜிலேபி'],'dam_fish','Budget-friendly mild freshwater fish.','குறைந்த விலையில் புரதம் தரும் அணை மீன்.',ARRAY['Fry','Kulambu','Kids Friendly'],'Low',ARRAY['Whole Cleaned','Fillet'],65,'Black belly lining scrubbed clean.','வயிற்றுக் கறுப்புப் பகுதி சுத்தம் செய்யப்படும்.'),
  ('fish_squid','Squid (Kanava)','கணவாய்',ARRAY['squid','kanava','calamari','கணவாய்'],'squid','Tender low-fat seafood high in protein.','குறைந்த கொழுப்பும் அதிக புரதமும் கொண்டது.',ARRAY['Fry','Roast','Gravy','Kids Friendly'],'Low',ARRAY['Whole Cleaned','Fillet'],68,'Ink sac & outer skin removed.','மைப்பை & தோல் நீக்கி வெட்டப்படும்.'),
  ('fish_emperor','Emperor (Vila Meen)','விளை மீன்',ARRAY['vila meen','emperor','விளை மீன்'],'sea_fish','Sweet-fleshed coastal fish.','இனிப்பான சுவையும் புரதமும் கொண்ட கடல் மீன்.',ARRAY['Kulambu','Fry','Biryani'],'Medium',ARRAY['Kulambu Cut','Whole Cleaned'],70,'Descaled & neatly portioned.','செதில் நீக்கி சுத்தமாக வெட்டப்படும்.')
ON CONFLICT (id) DO NOTHING;

-- 7. DEDUPLICATION KEY ON app_notifications
ALTER TABLE IF EXISTS public.app_notifications ADD COLUMN IF NOT EXISTS event_key TEXT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_app_notifs_event_key ON public.app_notifications(event_key) WHERE event_key IS NOT NULL;

-- 8. ENABLE RLS ON EVERY NEW TABLE
ALTER TABLE public.app_feature_flags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_feature_overrides ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_delivery_zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loyalty_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loyalty_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fish_catalog_info ENABLE ROW LEVEL SECURITY;

-- Policies (idempotent drop+create)
DROP POLICY IF EXISTS "fisso_flags_public_read" ON public.app_feature_flags;
CREATE POLICY "fisso_flags_public_read" ON public.app_feature_flags FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "fisso_flags_admin_write" ON public.app_feature_flags;
CREATE POLICY "fisso_flags_admin_write" ON public.app_feature_flags FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "fisso_fishinfo_public_read" ON public.fish_catalog_info;
CREATE POLICY "fisso_fishinfo_public_read" ON public.fish_catalog_info FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "fisso_fishinfo_admin_write" ON public.fish_catalog_info;
CREATE POLICY "fisso_fishinfo_admin_write" ON public.fish_catalog_info FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "fisso_zones_public_read" ON public.shop_delivery_zones;
CREATE POLICY "fisso_zones_public_read" ON public.shop_delivery_zones FOR SELECT USING (is_active = TRUE);
DROP POLICY IF EXISTS "fisso_zones_owner_manage" ON public.shop_delivery_zones;
CREATE POLICY "fisso_zones_owner_manage" ON public.shop_delivery_zones FOR ALL
  USING (public.is_super_admin() OR EXISTS (SELECT 1 FROM public.shops s WHERE s.id = shop_id AND s.owner_user_id = auth.uid()))
  WITH CHECK (public.is_super_admin() OR EXISTS (SELECT 1 FROM public.shops s WHERE s.id = shop_id AND s.owner_user_id = auth.uid()));

DROP POLICY IF EXISTS "fisso_loyalty_own_read" ON public.loyalty_accounts;
CREATE POLICY "fisso_loyalty_own_read" ON public.loyalty_accounts FOR SELECT USING (auth.uid() = user_id OR public.is_super_admin());
DROP POLICY IF EXISTS "fisso_loyalty_tx_own_read" ON public.loyalty_transactions;
CREATE POLICY "fisso_loyalty_tx_own_read" ON public.loyalty_transactions FOR SELECT USING (auth.uid() = user_id OR public.is_super_admin());

-- 9. TRANSACTIONAL RPC: SERVER-VALIDATED ORDER TRANSITION
CREATE OR REPLACE FUNCTION public.transition_order_status(
  p_order_id UUID,
  p_new_status TEXT,
  p_note TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order RECORD;
  v_allowed BOOLEAN := FALSE;
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'Order not found');
  END IF;

  IF NOT (public.is_super_admin() OR EXISTS (SELECT 1 FROM public.shops s WHERE s.id = v_order.shop_id AND s.owner_user_id = auth.uid())) THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'Unauthorized');
  END IF;

  -- Strict forward pipeline
  IF (v_order.order_status IN ('placed','new') AND p_new_status IN ('accepted','cancelled','rejected'))
     OR (v_order.order_status = 'accepted' AND p_new_status IN ('preparing','cutting','cancelled'))
     OR (v_order.order_status IN ('preparing','cutting') AND p_new_status IN ('ready','packed','cancelled'))
     OR (v_order.order_status IN ('ready','packed') AND p_new_status IN ('dispatched','out_for_delivery','delivered'))
     OR (v_order.order_status IN ('dispatched','out_for_delivery') AND p_new_status IN ('delivered'))
     OR public.is_super_admin() THEN
    v_allowed := TRUE;
  END IF;

  IF NOT v_allowed THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', format('Invalid transition %s -> %s', v_order.order_status, p_new_status));
  END IF;

  UPDATE public.orders SET order_status = p_new_status, updated_at = NOW() WHERE id = p_order_id;
  INSERT INTO public.order_status_history (order_id, old_status, new_status, actor_id, actor_role, note)
  VALUES (p_order_id, v_order.order_status, p_new_status, auth.uid(), CASE WHEN public.is_super_admin() THEN 'super_admin' ELSE 'shop_owner' END, p_note);

  -- Auto-restore stock on cancel/reject before dispatch
  IF p_new_status IN ('cancelled','rejected') AND v_order.order_status IN ('placed','new','accepted','preparing','cutting') THEN
    UPDATE public.products p
    SET available_stock_grams = COALESCE(p.available_stock_grams, 0) + COALESCE(oi.ordered_total_grams, oi.gross_weight_grams, 0),
        stock_status = CASE
          WHEN COALESCE(p.available_stock_grams, 0) + COALESCE(oi.ordered_total_grams, oi.gross_weight_grams, 0) <= 0 THEN 'sold_out'
          WHEN COALESCE(p.available_stock_grams, 0) + COALESCE(oi.ordered_total_grams, oi.gross_weight_grams, 0) <= p.low_stock_threshold_grams THEN 'limited'
          ELSE 'available'
        END,
        stock_updated_at = NOW()
    FROM public.order_items oi
    WHERE oi.order_id = p_order_id AND oi.shop_product_id = p.id AND p.stock_tracking_mode = 'weight_based';
  END IF;

  RETURN jsonb_build_object('ok', TRUE, 'new_status', p_new_status);
END;
$$;

-- 10. REALTIME PUBLICATION FOR products
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'products'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.products;
  END IF;
END $$;
