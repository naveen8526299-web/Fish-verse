-- =========================================================================
-- FISSOFISH — 9-CATEGORY FRESH MEAT & SEAFOOD MARKETPLACE + COMPLIANCE + ADS
-- Idempotent migration: never drops or deletes existing shops, products, or orders.
-- =========================================================================

CREATE TABLE IF NOT EXISTS public.marketplace_categories (
  slug TEXT PRIMARY KEY,
  item_category TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_ta TEXT NOT NULL,
  emoji TEXT NOT NULL DEFAULT '🍽️',
  tagline_en TEXT NOT NULL DEFAULT '',
  tagline_ta TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL,
  accent_color TEXT NOT NULL DEFAULT '#0EA5E9',
  subcategories_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  default_cuts_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  allowed_cities_json JSONB NOT NULL DEFAULT '["coimbatore"]'::jsonb,
  sort_order INT NOT NULL DEFAULT 100,
  enabled_global BOOLEAN NOT NULL DEFAULT TRUE,
  requires_compliance_approval BOOLEAN NOT NULL DEFAULT FALSE,
  compliance_note TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by TEXT
);

INSERT INTO public.marketplace_categories (
  slug, item_category, name_en, name_ta, emoji, tagline_en, tagline_ta,
  image_url, accent_color, subcategories_json, default_cuts_json,
  allowed_cities_json, sort_order, enabled_global, requires_compliance_approval, compliance_note
) VALUES
  (
    'fish', 'fish', 'Fish & Seafood', 'மீன் & கடல் உணவு', '🐟',
    'Freshwater, Sea Fish, Prawns, Crab, Squid & Shellfish',
    'ஆற்று மீன், கடல் மீன், இறால், நண்டு & கணவாய்',
    '/images/seer-fish.webp', '#0284C7',
    '["Freshwater fish","Seawater fish","Prawns","Crabs","Lobsters","Squid","Shellfish"]'::jsonb,
    '["Whole fish","Cleaned fish","Head removed","Curry cut","Fry slices","Fillet"]'::jsonb,
    '["coimbatore"]'::jsonb, 1, TRUE, FALSE, NULL
  ),
  (
    'chicken', 'chicken', 'Chicken', 'சிக்கன் & நாட்டுக்கோழி', '🍗',
    'Broiler, Naatu Kozhi, Skinless, Boneless, Wings & Legs',
    'பிராய்லர், நாட்டுக்கோழி, போன்லெஸ் & லெக் பீஸ்',
    '/images/cat-chicken.webp', '#D97706',
    '["Broiler chicken","Country chicken / Nattu Kozhi","Skinless chicken","Whole chicken","Chicken breast","Chicken legs","Wings","Curry cut","Boneless chicken"]'::jsonb,
    '["Whole chicken","Curry cut","Boneless","Skinless","Breast pieces","Biryani cut","Drumsticks"]'::jsonb,
    '["coimbatore"]'::jsonb, 2, TRUE, FALSE, NULL
  ),
  (
    'mutton', 'mutton', 'Goat & Mutton', 'ஆட்டுக்கறி / மட்டன்', '🥩',
    'Goat Meat, Boneless, Chops, Liver, Brain & Soup Bones',
    'ஆட்டுக்கறி, போன்லெஸ், சாப்ஸ், ஈரல் & சூப் எலும்பு',
    '/images/cat-mutton.webp', '#BE123C',
    '["Goat meat","Mutton","Boneless mutton","Mutton chops","Liver","Brain","Intestines","Soup bones / Nalli"]'::jsonb,
    '["Bone-in curry cut","Boneless","Chops","Keema / Mince","Biryani cut","Soup bones"]'::jsonb,
    '["coimbatore"]'::jsonb, 3, TRUE, FALSE, NULL
  ),
  (
    'pork', 'pork', 'Pork', 'பன்றி இறைச்சி', '🥓',
    'Fresh Pork, Boneless, Ribs, Chops & Belly Cuts',
    'புதிய பன்றி இறைச்சி, போன்லெஸ், ரிப்ஸ் & சாப்ஸ்',
    '/images/cat-pork.webp', '#9F1239',
    '["Fresh pork","Boneless pork","Pork ribs","Pork chops","Pork belly"]'::jsonb,
    '["Bone-in","Boneless","Belly","Ribs","Chops","Curry cut"]'::jsonb,
    '["coimbatore"]'::jsonb, 4, TRUE, FALSE, 'FSSAI & hygiene compliance required.'
  ),
  (
    'pigeon', 'pigeon', 'Pigeon', 'புறா இறைச்சி', '🕊️',
    'Admin-approved specialty poultry where legally permitted',
    'சட்டப்பூர்வ அனுமதி பெற்ற கடைகளில் மட்டும்',
    '/images/cat-pigeon.webp', '#475569',
    '["Whole pigeon","Cleaned pigeon"]'::jsonb,
    '["Whole cleaned","Curry cut"]'::jsonb,
    '["coimbatore"]'::jsonb, 5, FALSE, TRUE,
    'Restricted category: requires explicit Admin approval & local legal/FSSAI verification before enabling or listing.'
  ),
  (
    'duck', 'duck', 'Duck', 'வாத்து இறைச்சி', '🦆',
    'Whole Dressed Farm Duck & Tender Meat Cuts',
    'முழு வாத்து & சுவையான வாத்து கறி துண்டுகள்',
    '/images/cat-duck.webp', '#0F766E',
    '["Whole duck","Duck meat cuts"]'::jsonb,
    '["Whole cleaned","Curry cut","Skin-on cuts","Skinless cuts"]'::jsonb,
    '["coimbatore"]'::jsonb, 6, TRUE, FALSE, NULL
  ),
  (
    'quail', 'quail', 'Quail (Kaadai)', 'காடை இறைச்சி', '🐦',
    'Whole Cleaned Quail & Farm Quail Eggs',
    'முழு காடை, சுத்தம் செய்த காடை & காடை முட்டை',
    '/images/cat-quail.webp', '#7C3AED',
    '["Whole quail","Cleaned quail","Quail eggs"]'::jsonb,
    '["Whole cleaned","Split fry cut","Curry cut"]'::jsonb,
    '["coimbatore"]'::jsonb, 7, TRUE, FALSE, NULL
  ),
  (
    'turkey', 'turkey', 'Turkey', 'வான்கோழி இறைச்சி', '🦃',
    'Lean Whole Turkey & Custom Turkey Meat Cuts',
    'வான்கோழி முழுது & துண்டு கறி',
    '/images/cat-turkey.webp', '#B45309',
    '["Whole turkey","Turkey meat cuts"]'::jsonb,
    '["Curry cut","Boneless breast","Drumsticks","Whole cleaned"]'::jsonb,
    '["coimbatore"]'::jsonb, 8, TRUE, FALSE, NULL
  ),
  (
    'eggs', 'eggs_marinades', 'Eggs & Marinades', 'முட்டை & மசாலா', '🥚',
    'Country Eggs, White Eggs, Duck Eggs, Quail Eggs & Packs',
    'நாட்டுக்கோழி, வெள்ளை, வாத்து, காடை முட்டைகள்',
    '/images/cat-eggs.webp', '#15803D',
    '["Country chicken eggs","Regular chicken eggs","Duck eggs","Quail eggs","Ready-to-cook marinades"]'::jsonb,
    '["6 pcs","12 pcs","30 pcs","Standard Pack","Ready to Fry"]'::jsonb,
    '["coimbatore"]'::jsonb, 9, TRUE, FALSE, NULL
  )
ON CONFLICT (slug) DO NOTHING;

-- Regulated / restricted category approvals per shop (e.g. Pigeon)
CREATE TABLE IF NOT EXISTS public.shop_category_approvals (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL,
  item_category TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending_review' CHECK (status IN ('pending_review','approved','rejected')),
  compliance_doc_url TEXT,
  compliance_note TEXT,
  reviewed_by TEXT,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (shop_id, item_category)
);
CREATE INDEX IF NOT EXISTS idx_shop_cat_appr_status ON public.shop_category_approvals (status, item_category);

-- Sponsored Shop Advertisements & Promotional Placements
CREATE TABLE IF NOT EXISTS public.shop_advertisements (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL,
  shop_name TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  banner_image TEXT,
  placement TEXT NOT NULL DEFAULT 'featured_shop'
    CHECK (placement IN ('homepage_banner','featured_shop','sponsored_product','category_banner')),
  target_category TEXT,
  target_product_id TEXT,
  cta_label TEXT NOT NULL DEFAULT 'Shop Now',
  coupon_code TEXT,
  price_inr NUMERIC NOT NULL DEFAULT 0 CHECK (price_inr >= 0),
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','active','paused','rejected','expired')),
  starts_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ends_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '7 days'),
  admin_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_shop_ads_active ON public.shop_advertisements (status, placement, ends_at DESC);
CREATE INDEX IF NOT EXISTS idx_shop_ads_shop ON public.shop_advertisements (shop_id, created_at DESC);

-- Enable RLS
ALTER TABLE public.marketplace_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_category_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_advertisements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public_read_enabled_categories" ON public.marketplace_categories;
CREATE POLICY "public_read_enabled_categories"
  ON public.marketplace_categories FOR SELECT
  USING (enabled_global = TRUE);

DROP POLICY IF EXISTS "public_read_active_ads" ON public.shop_advertisements;
CREATE POLICY "public_read_active_ads"
  ON public.shop_advertisements FOR SELECT
  USING (status = 'active' AND ends_at > NOW());

-- Safely extend shop profile branding columns (if table exists in Supabase)
DO $$
BEGIN
  IF to_regclass('public.shops') IS NOT NULL THEN
    ALTER TABLE public.shops ADD COLUMN IF NOT EXISTS logo_url TEXT;
    ALTER TABLE public.shops ADD COLUMN IF NOT EXISTS gallery_images JSONB NOT NULL DEFAULT '[]'::jsonb;
    ALTER TABLE public.shops ADD COLUMN IF NOT EXISTS fssai_verified BOOLEAN NOT NULL DEFAULT FALSE;
    ALTER TABLE public.shops ADD COLUMN IF NOT EXISTS city TEXT NOT NULL DEFAULT 'Coimbatore';
  END IF;
END $$;

-- Widen fish_catalog_info / products category check constraints safely
DO $$
DECLARE v_conname TEXT;
BEGIN
  IF to_regclass('public.products') IS NOT NULL THEN
    SELECT conname INTO v_conname FROM pg_constraint
    WHERE conrelid = 'public.products'::regclass AND contype = 'c' AND pg_get_constraintdef(oid) ILIKE '%item_category%'
    LIMIT 1;
    IF v_conname IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.products DROP CONSTRAINT %I', v_conname);
    END IF;
    ALTER TABLE public.products ADD CONSTRAINT products_item_category_check
      CHECK (item_category IN ('fish','chicken','mutton','pork','pigeon','duck','quail','turkey','eggs_marinades'));
  END IF;
END $$;
