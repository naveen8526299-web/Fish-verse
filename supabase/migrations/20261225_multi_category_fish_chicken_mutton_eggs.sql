-- =====================================================================
-- FissoFish Multi-Category Migration (Idempotent)
-- Adds Chicken, Mutton, Naatu Kozhi, Eggs & Marinades alongside Fish
-- =====================================================================

-- 1. Shop specialty categories + optional Halal badge
ALTER TABLE public.shops
  ADD COLUMN IF NOT EXISTS shop_categories TEXT[] NOT NULL DEFAULT ARRAY['fish']::TEXT[];

ALTER TABLE public.shops
  ADD COLUMN IF NOT EXISTS halal_certified BOOLEAN NOT NULL DEFAULT FALSE;

-- 2. Product categories & meat attributes
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS item_category TEXT NOT NULL DEFAULT 'fish'
  CHECK (item_category IN ('fish', 'chicken', 'mutton', 'eggs_marinades'));

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS sub_type TEXT NULL;

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS skin_option TEXT NULL
  CHECK (skin_option IS NULL OR skin_option IN ('skinless', 'with_skin', 'not_applicable'));

-- 3. Widen fish_catalog_info category constraint safely
DO $$
DECLARE
  v_conname TEXT;
BEGIN
  SELECT conname INTO v_conname
  FROM pg_constraint
  WHERE conrelid = 'public.fish_catalog_info'::regclass
    AND contype = 'c'
    AND pg_get_constraintdef(oid) ILIKE '%category%';
  IF v_conname IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.fish_catalog_info DROP CONSTRAINT %I', v_conname);
  END IF;
  ALTER TABLE public.fish_catalog_info
    ADD CONSTRAINT fish_catalog_info_category_check
    CHECK (category IN ('sea_fish','dam_fish','prawns','crab','squid','dry_fish','chicken','mutton','eggs_marinades'));
END $$;

-- 4. Seed 15 Coimbatore Chicken, Mutton, Eggs & Marinade presets
INSERT INTO public.fish_catalog_info (
  id, name_en, name_ta, aliases, category,
  nutrition_summary_en, nutrition_summary_ta,
  best_for_dishes, bone_level, recommended_cuts,
  typical_cleaned_yield_pct, cleaning_info_en, cleaning_info_ta
) VALUES
  ('meat_broiler_chicken','Broiler Chicken','பிராய்லர் சிக்கன்',ARRAY['chicken','broiler','kozhi','kari','சிக்கன்','கோழி'],'chicken','Lean everyday protein source ideal for curries, fries & biryanis.','தினசரி சமையலுக்கு ஏற்ற நல்ல புரதச்சத்து கொண்ட சிக்கன்.',ARRAY['Kulambu','Fry','Biryani','Gravy','Kids Friendly'],'Medium',ARRAY['Curry Cut - Skinless','Curry Cut - With Skin','Biryani Cut'],95,'Skinless or with-skin curry pieces.','தோல் நீக்கிய அல்லது தோலுடன் சுத்தமாக வெட்டப்படும்.'),
  ('meat_naatu_kozhi','Naatu Kozhi (Country Chicken)','நாட்டுக்கோழி',ARRAY['naatu kozhi','country chicken','nattu kozhi','நாட்டுக்கோழி'],'chicken','Firm-textured free-range protein for Coimbatore kulambu & rasam.','கோவை நாட்டுக்கோழி குழம்பு மற்றும் ரசத்திற்கு சிறந்தது.',ARRAY['Kulambu','Soup','Gravy','Roast'],'Medium',ARRAY['Curry Cut - With Skin','Curry Cut - Skinless','Whole Cleaned'],92,'Flame-singed & chopped into gravy pieces.','மஞ்சள் தேய்த்து சுட்டு குழம்பு துண்டுகளாக வெட்டப்படும்.'),
  ('meat_chicken_boneless','Chicken Boneless','சிக்கன் போன்லெஸ்',ARRAY['boneless chicken','chicken cubes','சிக்கன் போன்லெஸ்'],'chicken','High-protein, low-fat boneless cubes for tikka & kids dishes.','எலும்பு இல்லாத அதிக புரதச் சத்து சிக்கன்.',ARRAY['Fry','Gravy','Roast','Kids Friendly'],'Low',ARRAY['Boneless Cubes','Strips','Mince'],100,'Trimmed pure breast or thigh cubes.','எலும்பு நீக்கிய சுத்தமான சதைத் துண்டுகள்.'),
  ('meat_chicken_drumsticks','Chicken Drumsticks / Leg Piece','லெக் பீஸ்',ARRAY['drumsticks','leg piece','chicken leg','லெக் பீஸ்'],'chicken','Juicy protein pieces popular for roast & biryani.','ரோஸ்ட் மற்றும் பிரியாணிக்கு விருப்பமான லெக் பீஸ்.',ARRAY['Fry','Roast','Biryani','Kids Friendly'],'Low',ARRAY['Whole Drumsticks','Slit for Masala'],95,'Skin removed on request, scored for masala.','தோல் நீக்கி மசாலா இறங்க கீறித் தரப்படும்.'),
  ('meat_chicken_wings','Chicken Wings','சிக்கன் விங்ஸ்',ARRAY['chicken wings','wings','விங்ஸ்'],'chicken','Tasty snack-cut protein for crispy fry & starters.','மொறுமொறு வறுவல் மற்றும் ஸ்டார்ட்டர்களுக்கு ஏற்றது.',ARRAY['Fry','Roast','Kids Friendly'],'Medium',ARRAY['Full Wings','Lollipop Cut'],95,'Wing tips trimmed cleanly.','சுத்தம் செய்து மசாலா தடவத் தயாராக தரப்படும்.'),
  ('meat_chicken_liver','Chicken Liver / Gizzard','சிக்கன் ஈரல்',ARRAY['chicken liver','gizzard','eeral','சிக்கன் ஈரல்'],'chicken','Protein- and iron-rich cut for pepper fry.','புரதமும் இரும்புச்சத்தும் நிறைந்த சிக்கன் ஈரல்.',ARRAY['Fry','Gravy'],'Low',ARRAY['Cleaned Whole','Medium Pieces'],98,'Membrane & bile removed cleanly.','பித்தப்பை நீக்கி நன்கு சுத்தம் செய்யப்படும்.'),
  ('meat_goat_mutton_curry','Goat Mutton Curry Cut','ஆட்டுக்கறி குழம்பு கட்',ARRAY['mutton','goat','aatu kari','ஆட்டுக்கறி','மட்டன்'],'mutton','Classic Coimbatore Sunday protein rich in iron, zinc & B12.','இரும்புச்சத்தும் புரதமும் கொண்ட ஆட்டுக்கறி.',ARRAY['Kulambu','Biryani','Gravy','Fry'],'Medium',ARRAY['Curry Cut with Bone','Biryani Cut','Chops'],96,'Balanced shoulder & rib pieces trimmed.','அதிக கொழுப்பு நீக்கி சம அளவு துண்டுகளாக வெட்டப்படும்.'),
  ('meat_mutton_boneless','Mutton Boneless','மட்டன் போன்லெஸ்',ARRAY['mutton boneless','goat boneless','மட்டன் போன்லெஸ்'],'mutton','Pure tender red-meat protein for chukka & fry.','சுக்கா மற்றும் வறுவலுக்கு ஏற்ற ஆட்டுக்கறி.',ARRAY['Fry','Gravy','Biryani','Kids Friendly'],'Low',ARRAY['Boneless Cubes','Small Chukka Cut'],100,'Trimmed pure leg/shoulder cubes.','எலும்பு இல்லாத சுத்தமான சதைத் துண்டுகள்.'),
  ('meat_mutton_keema','Mutton Keema / Mince','கொத்துக்கறி',ARRAY['keema','mince','kothu kari','கொத்துக்கறி'],'mutton','Finely minced lean goat protein for dosa & gravy.','கறி தோசை & குழம்புக்கு ஏற்ற கொத்துக்கறி.',ARRAY['Gravy','Fry','Kids Friendly'],'Low',ARRAY['Fine Mince','Coarse Kothu Cut'],100,'Freshly minced to order.','ஆர்டருக்குப் பிறகு புதிதாகக் கொத்தித் தரப்படும்.'),
  ('meat_mutton_nalli','Mutton Soup Bones / Nalli','சூப் எலும்பு / நல்லி',ARRAY['nalli','soup bones','நல்லி','மட்டன் எலும்பு'],'mutton','Flavorful marrow bones for traditional soups.','ஆட்டுக்கால் & நல்லி சூப் வைக்க சிறந்தது.',ARRAY['Soup','Kulambu','Gravy'],'High',ARRAY['Marrow Bones','Soup Cut'],95,'Clean-sawed marrow pieces.','சுத்தமாக வெட்டப்பட்ட நல்லி எலும்புகள்.'),
  ('meat_mutton_liver','Mutton Liver (Aatu Eeral)','ஆட்டு ஈரல்',ARRAY['mutton liver','aatu eeral','ஆட்டு ஈரல்'],'mutton','Nutrient-dense cut high in iron & protein.','அதிக இரும்புச்சத்து கொண்ட ஆட்டு ஈரல்.',ARRAY['Fry','Gravy'],'Low',ARRAY['Small Fry Cubes','Medium Slices'],98,'Fresh whole liver peeled & sliced.','புதிய ஈரலைச் சுத்தம் செய்து வெட்டப்படும்.'),
  ('meat_mutton_trotters','Mutton Head / Trotters (Paya)','தலைக்கறி / ஆட்டுக்கால்',ARRAY['trotters','paya','aatu kaal','ஆட்டுக்கால்','தலைக்கறி'],'mutton','Traditional slow-cooked cut for rich paya.','பாரம்பரிய பாயா மற்றும் சூப்பிற்கு சிறந்தது.',ARRAY['Soup','Kulambu','Gravy'],'High',ARRAY['Cleaned & Torch-Singed','Paya Cut'],92,'Deeply cleaned & cut for simmering.','நன்கு சுத்தம் செய்து சூப் செய்யத் தயாராக வெட்டப்படும்.'),
  ('egg_white','White Eggs','வெள்ளை முட்டை',ARRAY['egg','eggs','white egg','muttai','முட்டை'],'eggs_marinades','Complete everyday protein in 6/12/30 pc trays.','தினசரி புரதச்சத்து நிறைந்த வெள்ளை முட்டை.',ARRAY['Fry','Gravy','Kids Friendly'],'Low',ARRAY['6 pcs','12 pcs','30 pcs'],100,'Fresh farm-packed eggs checked.','பண்ணையிலிருந்து நேராக வந்த புதிய முட்டைகள்.'),
  ('egg_country','Country Eggs (Naatu Kozhi Muttai)','நாட்டுக்கோழி முட்டை',ARRAY['country egg','naatu kozhi muttai','நாட்டுக்கோழி முட்டை'],'eggs_marinades','Free-range style brown eggs rich in flavor.','சுவையும் சத்தும் மிகுந்த நாட்டுக்கோழி முட்டை.',ARRAY['Fry','Gravy','Kids Friendly'],'Low',ARRAY['6 pcs','12 pcs','30 pcs'],100,'Hand-checked fresh brown eggs.','பாதுகாப்பான அட்டையில் புதிய நாட்டுக்கோழி முட்டைகள்.'),
  ('marinade_ready_fry','Ready-to-Fry Masala Pack','மசாலா ரெடி பேக்',ARRAY['marinade','masala pack','ready to fry','மசாலா'],'eggs_marinades','Pre-cleaned homestyle masala-coated pack.','வீட்டு மசாலா தடவிய ரெடி பேக்.',ARRAY['Fry','Roast','Kids Friendly'],'Low',ARRAY['Ready to Fry','250g Pack','500g Pack'],100,'Chilled sealed pouch — fry in 10 mins.','10 நிமிடத்தில் வறுத்துச் சாப்பிடத் தயார்.')
ON CONFLICT (id) DO NOTHING;

-- 5. Safe view rebuild (excludes cost_price_per_kg)
CREATE OR REPLACE VIEW public.public_products_view AS
SELECT
  id, shop_id, name, tamil_name, water_type, item_category, sub_type, skin_option,
  price_per_kg, pricing_mode, allow_250g, allow_500g, allow_1kg,
  price_250g, price_500g, price_1kg, display_unit,
  cleaning_fee_per_kg, cleaned_yield_pct, stock_status,
  stock_tracking_mode, available_stock_grams, low_stock_threshold_grams,
  tomorrow_preorder_limit_grams, catalog_info_id, in_stock, image_url,
  price_updated_at, stock_updated_at
FROM public.products
WHERE is_demo = FALSE;

GRANT SELECT ON public.public_products_view TO anon, authenticated;
