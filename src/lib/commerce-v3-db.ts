import crypto from "node:crypto";
import { ensureAdminSchema, getAdminSql } from "@/lib/admin-db";
import { ensurePartnerOpsSchema, pushAppNotification } from "@/lib/partner-ops-db";

let commerceV3Initialized = false;
let commerceV3Promise: Promise<void> | null = null;

export interface FeatureFlagSeed {
  key: string;
  label: string;
  enabled_global: boolean;
  description: string;
}

export const DEFAULT_FEATURE_FLAGS: FeatureFlagSeed[] = [
  {
    key: "live_stock_management",
    label: "Live Stock Management",
    enabled_global: true,
    description: "Available / Limited / Sold Out toggles, weight-based stock deduction & low-stock alerts.",
  },
  {
    key: "smart_order_pipeline",
    label: "Smart Order Pipeline",
    enabled_global: true,
    description: "Server-validated status transitions, Today/Tomorrow filters & 1-tap WhatsApp updates.",
  },
  {
    key: "delivery_zones",
    label: "Delivery Zones & Charges",
    enabled_global: true,
    description: "Distance tiers, area/pincode rules, free-delivery threshold & self-pickup fallback.",
  },
  {
    key: "owner_analytics",
    label: "Shop Owner Analytics",
    enabled_global: true,
    description: "Real SQL revenue, kg sold, popular fish, cost-based profit estimate & CSV export.",
  },
  {
    key: "fish_info_discovery",
    label: "Fish Guide & Discovery",
    enabled_global: true,
    description: "20-fish Tamil/English/Tanglish alias search, nutrition/cooking/bone guide & filter chips.",
  },
  {
    key: "customer_loyalty",
    label: "Customer Loyalty & Referrals",
    enabled_global: true,
    description: "Points awarded strictly after delivered+paid orders with server-validated redemption.",
  },
  {
    key: "promotions_coupons",
    label: "Promotions & Coupons",
    enabled_global: true,
    description: "Flat/percent promo codes with min order value, caps & usage limits.",
  },
  {
    key: "rate_board_ocr",
    label: "Rate Board OCR (Phase 2)",
    enabled_global: false,
    description: "Flagged OFF — existing code kept intact for future whiteboard rate scanning.",
  },
  {
    key: "upi_ocr_reader",
    label: "UPI Screenshot OCR (Postponed)",
    enabled_global: false,
    description: "Flagged OFF — manual human verification always required; never auto-approves payments.",
  },
  {
    key: "payment_gateway_razorpay",
    label: "Razorpay Online Checkout",
    enabled_global: false,
    description: "Auto-enabled only when server secrets exist AND this switch is turned ON.",
  },
  {
    key: "maintenance_mode",
    label: "Maintenance Mode",
    enabled_global: false,
    description: "Shows customer maintenance notice while keeping /admin access available.",
  },
  {
    key: "fissofish_delivery_network",
    label: "FissoFish Central Delivery Network",
    enabled_global: false,
    description: "Keep OFF until verified riders, KYC & dispatch SOPs are operational.",
  },
];

export interface FishCatalogInfoSeed {
  id: string;
  name_en: string;
  name_ta: string;
  aliases: string[];
  category:
    | "sea_fish"
    | "dam_fish"
    | "prawns"
    | "crab"
    | "squid"
    | "dry_fish"
    | "chicken"
    | "mutton"
    | "eggs_marinades";
  nutrition_summary_en: string;
  nutrition_summary_ta: string;
  best_for_dishes: string[];
  bone_level: "Low" | "Medium" | "High";
  recommended_cuts: string[];
  typical_cleaned_yield_pct: number;
  cleaning_info_en: string;
  cleaning_info_ta: string;
}

export const FISH_CATALOG_INFO_SEED: FishCatalogInfoSeed[] = [
  {
    id: "fish_vanjaram",
    name_en: "Vanjaram (Seer Fish)",
    name_ta: "வஞ்சிரம்",
    aliases: ["vanjaram", "vanjiram", "seer", "surmai", "neymeen", "king fish", "வஞ்சிரம்"],
    category: "sea_fish",
    nutrition_summary_en: "Rich in high-quality protein and naturally occurring omega-3 fatty acids.",
    nutrition_summary_ta: "நல்ல புரதச்சத்து மற்றும் இயற்கையான ஒமேகா-3 சத்து கொண்டது.",
    best_for_dishes: ["Fry", "Kulambu", "Biryani"],
    bone_level: "Low",
    recommended_cuts: ["Fry Slices", "Kulambu Cut", "Fillet"],
    typical_cleaned_yield_pct: 75,
    cleaning_info_en: "Scaled, gutted, fins trimmed, single center bone steaks.",
    cleaning_info_ta: "செதில் நீக்கி, சுத்தம் செய்து நடுமுள் மட்டும் கொண்ட துண்டுகளாக வெட்டப்படும்.",
  },
  {
    id: "fish_sankara",
    name_en: "Sankara (Red Snapper)",
    name_ta: "சங்கரா மீன்",
    aliases: ["sankara", "shankara", "red snapper", "snapper", "சங்கரா"],
    category: "sea_fish",
    nutrition_summary_en: "Lean marine protein source with balanced minerals and mild flavor.",
    nutrition_summary_ta: "மென்மையான சுவையும் நல்ல புரதமும் கொண்ட கடல் மீன்.",
    best_for_dishes: ["Kulambu", "Fry", "Gravy"],
    bone_level: "Medium",
    recommended_cuts: ["Kulambu Cut", "Whole Cleaned", "Fry Slices"],
    typical_cleaned_yield_pct: 68,
    cleaning_info_en: "Descaled, gills & gut removed; head optional for kulambu.",
    cleaning_info_ta: "செதில் மற்றும் குடல் நீக்கி குழம்புக்கு தலையுடன் அல்லது தலை இல்லாமல் தரப்படும்.",
  },
  {
    id: "fish_mathi",
    name_en: "Mathi (Sardine)",
    name_ta: "மத்தி மீன்",
    aliases: ["mathi", "chaala", "sardine", "kavalai", "மத்தி"],
    category: "sea_fish",
    nutrition_summary_en: "Popular small sea fish containing protein, calcium, and omega-3.",
    nutrition_summary_ta: "புரதம், கால்சியம் மற்றும் ஒமேகா-3 கொண்ட சிறிய கடல் மீன்.",
    best_for_dishes: ["Fry", "Kulambu"],
    bone_level: "High",
    recommended_cuts: ["Whole Cleaned", "Headless & Cleaned"],
    typical_cleaned_yield_pct: 70,
    cleaning_info_en: "Scales scraped, head & gut removed, ready for crispy fry or gravy.",
    cleaning_info_ta: "செதில், தலை, குடல் நீக்கி வறுவல் அல்லது குழம்புக்கு தயார்.",
  },
  {
    id: "fish_ayala",
    name_en: "Ayala (Mackerel)",
    name_ta: "அயலை மீன்",
    aliases: ["ayala", "ayila", "bangda", "mackerel", "அயலை"],
    category: "sea_fish",
    nutrition_summary_en: "Flavorful marine fish providing protein and naturally occurring healthy fats.",
    nutrition_summary_ta: "புரதமும் ஆரோக்கியமான கொழுப்புச் சத்தும் கொண்ட சுவையான மீன்.",
    best_for_dishes: ["Fry", "Kulambu", "Roast"],
    bone_level: "Medium",
    recommended_cuts: ["Whole Cleaned", "Fry Slices"],
    typical_cleaned_yield_pct: 72,
    cleaning_info_en: "Gutted with diagonal fry slits on request.",
    cleaning_info_ta: "சுத்தம் செய்து வறுவலுக்கு கீறித் தரப்படும்.",
  },
  {
    id: "fish_white_pomfret",
    name_en: "White Pomfret (Vaval)",
    name_ta: "வெள்ளை வவ்வால்",
    aliases: ["white pomfret", "vaval", "vavval", "pomfret", "வெள்ளை வவ்வால்"],
    category: "sea_fish",
    nutrition_summary_en: "Mild, buttery white flesh rich in lean protein and easy to eat.",
    nutrition_summary_ta: "மென்மையான வெள்ளை சதை, குழந்தைகளுக்கும் ஏற்ற எளிய முள் அமைப்பு.",
    best_for_dishes: ["Fry", "Roast", "Kids Friendly", "Kulambu"],
    bone_level: "Low",
    recommended_cuts: ["Whole Cleaned", "Fry Slices", "Steaks"],
    typical_cleaned_yield_pct: 76,
    cleaning_info_en: "Fins trimmed, gutted cleanly, scored for masala coating.",
    cleaning_info_ta: "வால், துடுப்பு, குடல் நீக்கி மசாலா தடவ ஏதுவாக தரப்படும்.",
  },
  {
    id: "fish_black_pomfret",
    name_en: "Black Pomfret (Karuppu Vaval)",
    name_ta: "கருப்பு வவ்வால்",
    aliases: ["black pomfret", "karuppu vaval", "halwa", "கருப்பு வவ்வால்"],
    category: "sea_fish",
    nutrition_summary_en: "Firm-textured sea fish packed with protein and savory coastal flavor.",
    nutrition_summary_ta: "உறுதியான சதையும் நல்ல புரதமும் கொண்ட கடல் மீன்.",
    best_for_dishes: ["Fry", "Kulambu", "Gravy"],
    bone_level: "Low",
    recommended_cuts: ["Fry Slices", "Kulambu Cut", "Whole Cleaned"],
    typical_cleaned_yield_pct: 74,
    cleaning_info_en: "Outer scales & gut cleaned, even round steaks cut to thickness.",
    cleaning_info_ta: "சுத்தம் செய்து சம அளவு வட்டத் துண்டுகளாக வெட்டப்படும்.",
  },
  {
    id: "fish_tiger_prawns",
    name_en: "Tiger Prawns (Karuvandu Eraal)",
    name_ta: "டைகர் இறால்",
    aliases: ["tiger prawn", "prawns", "eraal", "eral", "jhinga", "இறால்"],
    category: "prawns",
    nutrition_summary_en: "Low-fat, protein-rich shellfish popular for quick stir-fries and biryani.",
    nutrition_summary_ta: "குறைந்த கொழுப்பும் அதிக புரதமும் கொண்ட இறால்.",
    best_for_dishes: ["Fry", "Biryani", "Gravy", "Kids Friendly"],
    bone_level: "Low",
    recommended_cuts: ["Headless & Deveined", "Cleaned Whole"],
    typical_cleaned_yield_pct: 62,
    cleaning_info_en: "Shell, head, and black vein removed cleanly on request.",
    cleaning_info_ta: "தோடு, தலை மற்றும் நரம்பு நீக்கி சுத்தமாகத் தரப்படும்.",
  },
  {
    id: "fish_white_prawns",
    name_en: "White Prawns (Vellai Eraal)",
    name_ta: "வெள்ளை இறால்",
    aliases: ["white prawn", "eraal", "shrimp", "small prawn", "வெள்ளை இறால்"],
    category: "prawns",
    nutrition_summary_en: "Sweet-tasting protein-rich prawns great for curries, pepper fry, and rice.",
    nutrition_summary_ta: "குழம்பு, மிளகு வறுவல் மற்றும் பிரியாணிக்கு ஏற்ற புரதச் சத்து இறால்.",
    best_for_dishes: ["Gravy", "Fry", "Biryani", "Kids Friendly"],
    bone_level: "Low",
    recommended_cuts: ["Headless & Deveined", "Peeled"],
    typical_cleaned_yield_pct: 60,
    cleaning_info_en: "Peeled and deveined thoroughly for zero grit.",
    cleaning_info_ta: "தோல் & நரம்பு நீக்கி சமைக்கத் தயாராக தரப்படும்.",
  },
  {
    id: "fish_blue_crab",
    name_en: "Blue Swimmer Crab (Nandu)",
    name_ta: "நீல நண்டு",
    aliases: ["crab", "nandu", "blue crab", "kekda", "நண்டு"],
    category: "crab",
    nutrition_summary_en: "Rich in protein, zinc, and B vitamins; loved for Coimbatore rasam & pepper fry.",
    nutrition_summary_ta: "நல்ல புரதமும் தாதுச்சத்தும் கொண்டது; நண்டு ரசம் மற்றும் வறுவலுக்கு சிறந்தது.",
    best_for_dishes: ["Soup", "Gravy", "Fry"],
    bone_level: "Medium",
    recommended_cuts: ["Whole Cleaned", "Cut & Cracked"],
    typical_cleaned_yield_pct: 65,
    cleaning_info_en: "Top shell, gills, and apron removed; claws lightly cracked.",
    cleaning_info_ta: "ஓடு, செவுள் நீக்கி கால்கள் நசுக்கி சுத்தம் செய்யப்படும்.",
  },
  {
    id: "fish_nethili",
    name_en: "Nethili (Anchovy)",
    name_ta: "நெத்திலி",
    aliases: ["nethili", "anchovy", "kozhuva", "நெத்திலி"],
    category: "sea_fish",
    nutrition_summary_en: "Small nutrient-dense fish with protein, calcium, and iron.",
    nutrition_summary_ta: "புரதம், கால்சியம் மற்றும் இரும்புச்சத்து கொண்ட சத்தான சிறு மீன்.",
    best_for_dishes: ["Fry", "Kulambu"],
    bone_level: "Low",
    recommended_cuts: ["Headless & Cleaned", "Whole Cleaned"],
    typical_cleaned_yield_pct: 66,
    cleaning_info_en: "Heads pinched & guts cleared cleanly — ready to marinate.",
    cleaning_info_ta: "தலை & குடல் நீக்கி மசாலா தடவத் தயாராக தரப்படும்.",
  },
  {
    id: "fish_sheela",
    name_en: "Sheela (Barracuda)",
    name_ta: "ஷீலா மீன்",
    aliases: ["sheela", "ooli", "barracuda", "ஷீலா", "ஊளி"],
    category: "sea_fish",
    nutrition_summary_en: "Lean firm flesh similar to seer fish at a great family value price.",
    nutrition_summary_ta: "வஞ்சிரம் போன்ற உறுதியான சதை, குடும்பத்திற்கு ஏற்ற நல்ல விலை.",
    best_for_dishes: ["Fry", "Kulambu", "Biryani"],
    bone_level: "Low",
    recommended_cuts: ["Fry Slices", "Kulambu Cut", "Fillet"],
    typical_cleaned_yield_pct: 74,
    cleaning_info_en: "Descaled, gutted, and sliced into neat single-bone steaks.",
    cleaning_info_ta: "சுத்தம் செய்து சமமான வறுவல் துண்டுகளாக வெட்டப்படும்.",
  },
  {
    id: "fish_koduva",
    name_en: "Koduva (Seabass)",
    name_ta: "கொடுவா",
    aliases: ["koduva", "seabass", "bhetki", "கொடுவா"],
    category: "sea_fish",
    nutrition_summary_en: "Mild, flaky white fish offering lean protein and low saturated fat.",
    nutrition_summary_ta: "மென்மையான வெள்ளை சதை மற்றும் குறைந்த கொழுப்பு கொண்ட மீன்.",
    best_for_dishes: ["Fry", "Roast", "Biryani", "Kids Friendly"],
    bone_level: "Low",
    recommended_cuts: ["Fillet", "Fry Slices", "Kulambu Cut"],
    typical_cleaned_yield_pct: 72,
    cleaning_info_en: "Available as skin-on steaks or boneless fillet cuts.",
    cleaning_info_ta: "துண்டுகளாக அல்லது முள் இல்லா ஃபில்லெட்டாக தரப்படும்.",
  },
  {
    id: "fish_tuna",
    name_en: "Tuna (Choorai)",
    name_ta: "சூரை மீன்",
    aliases: ["tuna", "choorai", "soorai", "கெளுத்தி", "சூரை"],
    category: "sea_fish",
    nutrition_summary_en: "High-protein dense meat ideal for spicy roast, gravy, and cutlets.",
    nutrition_summary_ta: "அதிக புரதச்சத்து கொண்டது; ரோஸ்ட் மற்றும் குழம்புக்கு ஏற்றது.",
    best_for_dishes: ["Gravy", "Fry", "Roast"],
    bone_level: "Low",
    recommended_cuts: ["Kulambu Cut", "Biryani Cut", "Fry Slices"],
    typical_cleaned_yield_pct: 76,
    cleaning_info_en: "Skin trimmed & dark bloodline rinsed cleanly.",
    cleaning_info_ta: "தோல் & கரும் பகுதி சுத்தம் செய்து துண்டுகளாக தரப்படும்.",
  },
  {
    id: "fish_sura",
    name_en: "Baby Shark (Paal Sura)",
    name_ta: "பால் சுறா",
    aliases: ["sura", "shark", "paal sura", "puttu", "சுறா"],
    category: "sea_fish",
    nutrition_summary_en: "Cartilage-only lean protein fish famous for traditional Sura Puttu.",
    nutrition_summary_ta: "கூர்மையான முள் இல்லாதது; சுறா புட்டு செய்ய சிறந்த புரத மீன்.",
    best_for_dishes: ["Gravy", "Kids Friendly", "Fry"],
    bone_level: "Low",
    recommended_cuts: ["Kulambu Cut", "Whole Cleaned", "Fillet"],
    typical_cleaned_yield_pct: 78,
    cleaning_info_en: "Rough skin removed and cut into boil-ready blocks.",
    cleaning_info_ta: "தோல் நீக்கி வேகவைக்க ஏதுவான துண்டுகளாகத் தரப்படும்.",
  },
  {
    id: "fish_rohu",
    name_en: "Rohu (Dam Fish)",
    name_ta: "ரோகு (அணை மீன்)",
    aliases: ["rohu", "ravi", "dam fish", "freshwater", "ரோகு"],
    category: "dam_fish",
    nutrition_summary_en: "Freshwater dam fish rich in protein with mild earthy sweetness.",
    nutrition_summary_ta: "நன்னீர் அணை மீன்; நல்ல புரதச்சத்தும் மென்மையான சுவையும் கொண்டது.",
    best_for_dishes: ["Kulambu", "Fry", "Gravy"],
    bone_level: "High",
    recommended_cuts: ["Kulambu Cut", "Fry Slices", "Headless"],
    typical_cleaned_yield_pct: 68,
    cleaning_info_en: "Descaled deeply, gills cleaned, classic South Indian curry pieces.",
    cleaning_info_ta: "செதில் நன்கு நீக்கி குழம்புக்கு ஏற்ற துண்டுகளாக வெட்டப்படும்.",
  },
  {
    id: "fish_catla",
    name_en: "Catla (Dam Fish)",
    name_ta: "கட்லா (அணை மீன்)",
    aliases: ["catla", "katla", "kendai", "dam fish", "கட்லா", "கெண்டை"],
    category: "dam_fish",
    nutrition_summary_en: "Popular Coimbatore dam catch with tender protein-rich meat.",
    nutrition_summary_ta: "கோவையில் மிகவும் விரும்பப்படும் அணை மீன்; மென்மையான சதை.",
    best_for_dishes: ["Kulambu", "Gravy", "Fry"],
    bone_level: "Medium",
    recommended_cuts: ["Kulambu Cut", "Fry Slices"],
    typical_cleaned_yield_pct: 66,
    cleaning_info_en: "Thick belly steaks & flavorful head cut for Sunday kulambu.",
    cleaning_info_ta: "ஞாயிறு மீன் குழம்புக்கு ஏற்ற பெரிய துண்டுகளாக வெட்டப்படும்.",
  },
  {
    id: "fish_murrel",
    name_en: "Murrel / Snakehead (Viral)",
    name_ta: "விரால் மீன்",
    aliases: ["viral", "murrel", "snakehead", "korameenu", "விரால்"],
    category: "dam_fish",
    nutrition_summary_en: "Firm white freshwater protein fish prized for homestyle gravies.",
    nutrition_summary_ta: "உறுதியான வெள்ளை சதையும் குறைந்த முள்ளும் கொண்ட நன்னீர் மீன்.",
    best_for_dishes: ["Kulambu", "Fry", "Gravy", "Kids Friendly"],
    bone_level: "Low",
    recommended_cuts: ["Kulambu Cut", "Fry Slices", "Whole Cleaned"],
    typical_cleaned_yield_pct: 70,
    cleaning_info_en: "Deeply cleaned with turmeric wash; thick boneless-feel steaks.",
    cleaning_info_ta: "மஞ்சள் நீர் கழுவலுடன் சுத்தம் செய்து தரப்படும்.",
  },
  {
    id: "fish_tilapia",
    name_en: "Tilapia (Jilebi)",
    name_ta: "ஜிலேபி மீன்",
    aliases: ["tilapia", "jilebi", "jalebi", "dam", "ஜிலேபி"],
    category: "dam_fish",
    nutrition_summary_en: "Budget-friendly mild freshwater fish offering lean protein.",
    nutrition_summary_ta: "குறைந்த விலையில் புரதம் தரும் மென்மையான அணை மீன்.",
    best_for_dishes: ["Fry", "Kulambu", "Kids Friendly"],
    bone_level: "Low",
    recommended_cuts: ["Whole Cleaned", "Fillet", "Fry Slices"],
    typical_cleaned_yield_pct: 65,
    cleaning_info_en: "Scales & black belly lining scrubbed clean to avoid mud smell.",
    cleaning_info_ta: "வயிற்றுக் கறுப்புப் பகுதியை நன்கு சுத்தம் செய்து தரப்படும்.",
  },
  {
    id: "fish_squid",
    name_en: "Squid (Kanava)",
    name_ta: "கணவாய்",
    aliases: ["squid", "kanava", "calamari", "கணவாய்"],
    category: "squid",
    nutrition_summary_en: "Tender low-fat seafood high in protein for rings & pepper masala.",
    nutrition_summary_ta: "குறைந்த கொழுப்பும் அதிக புரதமும் கொண்ட கணவாய்.",
    best_for_dishes: ["Fry", "Roast", "Gravy", "Kids Friendly"],
    bone_level: "Low",
    recommended_cuts: ["Whole Cleaned", "Fillet"],
    typical_cleaned_yield_pct: 68,
    cleaning_info_en: "Ink sac, clear backbone, and outer skin stripped cleanly.",
    cleaning_info_ta: "மைப்பை, தோல் மற்றும் எலும்பு நீக்கி வளையங்களாக வெட்டப்படும்.",
  },
  {
    id: "fish_emperor",
    name_en: "Emperor (Vila Meen)",
    name_ta: "விளை மீன்",
    aliases: ["vila meen", "velameen", "emperor", "sheeri", "விளை மீன்"],
    category: "sea_fish",
    nutrition_summary_en: "Sweet-fleshed coastal fish containing protein and healthy minerals.",
    nutrition_summary_ta: "இனிப்பான சுவையும் நல்ல புரதமும் கொண்ட கடல் மீன்.",
    best_for_dishes: ["Kulambu", "Fry", "Biryani"],
    bone_level: "Medium",
    recommended_cuts: ["Kulambu Cut", "Whole Cleaned", "Fry Slices"],
    typical_cleaned_yield_pct: 70,
    cleaning_info_en: "Descaled, gutted, and neatly portioned for gravy or pan fry.",
    cleaning_info_ta: "செதில் & குடல் நீக்கி குழம்பு அல்லது வறுவலுக்கு தயார்.",
  },
  // --- CHICKEN ---
  {
    id: "meat_broiler_chicken",
    name_en: "Broiler Chicken",
    name_ta: "பிராய்லர் சிக்கன்",
    aliases: ["chicken", "broiler", "kozhi", "kari", "சிக்கன்", "கோழி"],
    category: "chicken",
    nutrition_summary_en: "Lean everyday protein source ideal for curries, fries, and biryanis.",
    nutrition_summary_ta: "தினசரி சமையலுக்கு ஏற்ற நல்ல புரதச்சத்து கொண்ட சிக்கன்.",
    best_for_dishes: ["Kulambu", "Fry", "Biryani", "Gravy", "Kids Friendly"],
    bone_level: "Medium",
    recommended_cuts: ["Curry Cut - Skinless", "Curry Cut - With Skin", "Biryani Cut"],
    typical_cleaned_yield_pct: 95,
    cleaning_info_en: "Skinless or with-skin curry pieces, freshly washed and trimmed.",
    cleaning_info_ta: "தோல் நீக்கிய அல்லது தோலுடன் சுத்தமாக வெட்டித் தரப்படும்.",
  },
  {
    id: "meat_naatu_kozhi",
    name_en: "Naatu Kozhi (Country Chicken)",
    name_ta: "நாட்டுக்கோழி",
    aliases: ["naatu kozhi", "country chicken", "nattu kozhi", "kozhi", "நாட்டுக்கோழி"],
    category: "chicken",
    nutrition_summary_en: "Firm-textured free-range protein beloved for Coimbatore kulambu & rasam.",
    nutrition_summary_ta: "கோவை நாட்டுக்கோழி குழம்பு மற்றும் ரசத்திற்கு மிகச் சிறந்தது.",
    best_for_dishes: ["Kulambu", "Soup", "Gravy", "Roast"],
    bone_level: "Medium",
    recommended_cuts: ["Curry Cut - With Skin", "Curry Cut - Skinless", "Whole Cleaned"],
    typical_cleaned_yield_pct: 92,
    cleaning_info_en: "Turmeric flame-singed & chopped into traditional gravy pieces.",
    cleaning_info_ta: "மஞ்சள் தேய்த்துச் சுட்டு குழம்பு துண்டுகளாக வெட்டப்படும்.",
  },
  {
    id: "meat_chicken_boneless",
    name_en: "Chicken Boneless",
    name_ta: "சிக்கன் போன்லெஸ்",
    aliases: ["boneless chicken", "chicken cubes", "chicken breast", "சிக்கன் போன்லெஸ்"],
    category: "chicken",
    nutrition_summary_en: "High-protein, low-fat boneless cubes ready for tikka, fry & kids dishes.",
    nutrition_summary_ta: "முள்/எலும்பு இல்லாத அதிக புரதச் சத்து கொண்ட சிக்கன்.",
    best_for_dishes: ["Fry", "Gravy", "Roast", "Kids Friendly"],
    bone_level: "Low",
    recommended_cuts: ["Boneless Cubes", "Strips", "Mince"],
    typical_cleaned_yield_pct: 100,
    cleaning_info_en: "Trimmed pure breast or thigh cubes — zero waste.",
    cleaning_info_ta: "எலும்பு & கொழுப்பு நீக்கிய சுத்தமான சதைத் துண்டுகள்.",
  },
  {
    id: "meat_chicken_drumsticks",
    name_en: "Chicken Drumsticks / Leg Piece",
    name_ta: "லெக் பீஸ்",
    aliases: ["drumsticks", "leg piece", "chicken leg", "lollipop", "லெக் பீஸ்"],
    category: "chicken",
    nutrition_summary_en: "Juicy dark-meat protein popular for tandoori, roast & biryani.",
    nutrition_summary_ta: "ரோஸ்ட், தந்தூரி மற்றும் பிரியாணிக்கு விருப்பமான லெக் பீஸ்.",
    best_for_dishes: ["Fry", "Roast", "Biryani", "Kids Friendly"],
    bone_level: "Low",
    recommended_cuts: ["Whole Drumsticks", "Slit for Masala"],
    typical_cleaned_yield_pct: 95,
    cleaning_info_en: "Skin removed on request, scored lightly for even marination.",
    cleaning_info_ta: "தோல் நீக்கி மசாலா இறங்கக் கீறித் தரப்படும்.",
  },
  {
    id: "meat_chicken_wings",
    name_en: "Chicken Wings",
    name_ta: "சிக்கன் விங்ஸ்",
    aliases: ["chicken wings", "wings", "lollipop", "விங்ஸ்"],
    category: "chicken",
    nutrition_summary_en: "Tasty snack-cut protein pieces great for crispy fry & starters.",
    nutrition_summary_ta: "மொறுமொறு வறுவல் மற்றும் ஸ்டார்ட்டர்களுக்கு ஏற்றது.",
    best_for_dishes: ["Fry", "Roast", "Kids Friendly"],
    bone_level: "Medium",
    recommended_cuts: ["Full Wings", "Lollipop Cut"],
    typical_cleaned_yield_pct: 95,
    cleaning_info_en: "Wing tips trimmed cleanly and ready for coating.",
    cleaning_info_ta: "சுத்தம் செய்து மசாலா தடவத் தயாராகத் தரப்படும்.",
  },
  {
    id: "meat_chicken_liver",
    name_en: "Chicken Liver / Gizzard",
    name_ta: "சிக்கன் ஈரல்",
    aliases: ["chicken liver", "gizzard", "eeral", "ஈரல்", "சிக்கன் ஈரல்"],
    category: "chicken",
    nutrition_summary_en: "Protein- and iron-rich cut commonly cooked as pepper fry.",
    nutrition_summary_ta: "புரதமும் இரும்புச்சத்தும் நிறைந்த சிக்கன் ஈரல்.",
    best_for_dishes: ["Fry", "Gravy"],
    bone_level: "Low",
    recommended_cuts: ["Cleaned Whole", "Medium Pieces"],
    typical_cleaned_yield_pct: 98,
    cleaning_info_en: "Membrane & bile removed cleanly, washed thoroughly.",
    cleaning_info_ta: "பித்தப்பை நீக்கி நன்கு சுத்தம் செய்து தரப்படும்.",
  },
  // --- MUTTON ---
  {
    id: "meat_goat_mutton_curry",
    name_en: "Goat Mutton Curry Cut",
    name_ta: "ஆட்டுக்கறி குழம்பு கட்",
    aliases: ["mutton", "goat", "aatu kari", "kari", "ஆட்டுக்கறி", "மட்டன்"],
    category: "mutton",
    nutrition_summary_en: "Classic Coimbatore Sunday protein rich in iron, zinc & B12.",
    nutrition_summary_ta: "இரும்புச்சத்தும் புரதமும் கொண்ட கோவை ஞாயிறு ஆட்டுக்கறி.",
    best_for_dishes: ["Kulambu", "Biryani", "Gravy", "Fry"],
    bone_level: "Medium",
    recommended_cuts: ["Curry Cut with Bone", "Biryani Cut", "Chops"],
    typical_cleaned_yield_pct: 96,
    cleaning_info_en: "Balanced shoulder & rib pieces trimmed of excess fat.",
    cleaning_info_ta: "அதிக கொழுப்பு நீக்கி சம அளவு எலும்புடன் கூடிய துண்டுகள்.",
  },
  {
    id: "meat_mutton_boneless",
    name_en: "Mutton Boneless",
    name_ta: "மட்டன் போன்லெஸ்",
    aliases: ["mutton boneless", "goat boneless", "மட்டன் போன்லெஸ்"],
    category: "mutton",
    nutrition_summary_en: "Pure tender red-meat protein ideal for chukka, korma & fry.",
    nutrition_summary_ta: "சுக்கா மற்றும் வறுவலுக்கு ஏற்ற எலும்பில்லாத ஆட்டுக்கறி.",
    best_for_dishes: ["Fry", "Gravy", "Biryani", "Kids Friendly"],
    bone_level: "Low",
    recommended_cuts: ["Boneless Cubes", "Small Chukka Cut"],
    typical_cleaned_yield_pct: 100,
    cleaning_info_en: "Trimmed pure leg/shoulder cubes, zero bone shards.",
    cleaning_info_ta: "எலும்பு இல்லாத சுத்தமான சதைத் துண்டுகள்.",
  },
  {
    id: "meat_mutton_keema",
    name_en: "Mutton Keema / Mince",
    name_ta: "கொத்துக்கறி",
    aliases: ["keema", "mince", "kothu kari", "கொத்துக்கறி", "கீமா"],
    category: "mutton",
    nutrition_summary_en: "Finely minced lean goat protein perfect for dosa, samosa & gravy.",
    nutrition_summary_ta: "கறி தோசை மற்றும் குழம்புக்கு ஏற்ற மென்மையான கொத்துக்கறி.",
    best_for_dishes: ["Gravy", "Fry", "Kids Friendly"],
    bone_level: "Low",
    recommended_cuts: ["Fine Mince", "Coarse Kothu Cut"],
    typical_cleaned_yield_pct: 100,
    cleaning_info_en: "Freshly minced to order after trimming sinew.",
    cleaning_info_ta: "ஆர்டருக்குப் பிறகு புதிதாகக் கொத்தித் தரப்படும்.",
  },
  {
    id: "meat_mutton_nalli",
    name_en: "Mutton Soup Bones / Nalli",
    name_ta: "சூப் எலும்பு / நல்லி",
    aliases: ["nalli", "soup bones", "mutton bone", "மட்டன் எலும்பு", "நல்லி"],
    category: "mutton",
    nutrition_summary_en: "Flavorful marrow bones rich in minerals for traditional soups.",
    nutrition_summary_ta: "ஆட்டுக்கால் & நல்லி சூப் வைக்கச் சிறந்த எலும்புகள்.",
    best_for_dishes: ["Soup", "Kulambu", "Gravy"],
    bone_level: "High",
    recommended_cuts: ["Marrow Bones", "Soup Cut"],
    typical_cleaned_yield_pct: 95,
    cleaning_info_en: "Clean-sawed marrow pieces with meat on the bone.",
    cleaning_info_ta: "சூப் செய்ய ஏற்றவாறு சுத்தமாக வெட்டப்பட்ட நல்லி எலும்புகள்.",
  },
  {
    id: "meat_mutton_liver",
    name_en: "Mutton Liver (Aatu Eeral)",
    name_ta: "ஆட்டு ஈரல்",
    aliases: ["mutton liver", "aatu eeral", "eeral", "ஆட்டு ஈரல்"],
    category: "mutton",
    nutrition_summary_en: "Nutrient-dense organ meat high in iron, protein & vitamin B12.",
    nutrition_summary_ta: "அதிக இரும்புச்சத்தும் புரதமும் கொண்ட ஆட்டு ஈரல்.",
    best_for_dishes: ["Fry", "Gravy"],
    bone_level: "Low",
    recommended_cuts: ["Small Fry Cubes", "Medium Slices"],
    typical_cleaned_yield_pct: 98,
    cleaning_info_en: "Fresh whole liver peeled and sliced neatly.",
    cleaning_info_ta: "புதிய ஈரலைச் சுத்தம் செய்து துண்டுகளாக வெட்டித் தரப்படும்.",
  },
  {
    id: "meat_mutton_trotters",
    name_en: "Mutton Head / Trotters (Paya)",
    name_ta: "தலைக்கறி / ஆட்டுக்கால்",
    aliases: ["trotters", "paya", "aatu kaal", "thalai kari", "ஆட்டுக்கால்", "தலைக்கறி"],
    category: "mutton",
    nutrition_summary_en: "Traditional slow-cooked cut prized for rich broth and paya.",
    nutrition_summary_ta: "பாரம்பரிய பாயா மற்றும் ஆட்டுக்கால் சூப்பிற்கு சிறந்தது.",
    best_for_dishes: ["Soup", "Kulambu", "Gravy"],
    bone_level: "High",
    recommended_cuts: ["Cleaned & Torch-Singed", "Paya Cut"],
    typical_cleaned_yield_pct: 92,
    cleaning_info_en: "Deeply cleaned, scraped & cut for slow simmering.",
    cleaning_info_ta: "நன்கு சுத்தம் செய்து சூப் செய்யத் தயாராக வெட்டப்படும்.",
  },
  // --- EGGS & MARINADES ---
  {
    id: "egg_white",
    name_en: "White Eggs",
    name_ta: "வெள்ளை முட்டை",
    aliases: ["egg", "eggs", "white egg", "muttai", "முட்டை"],
    category: "eggs_marinades",
    nutrition_summary_en: "Everyday complete protein packed in convenient 6, 12, or 30 pc trays.",
    nutrition_summary_ta: "தினசரி புரதச்சத்து நிறைந்த புதிய வெள்ளை முட்டை (6/12/30).",
    best_for_dishes: ["Fry", "Gravy", "Kids Friendly"],
    bone_level: "Low",
    recommended_cuts: ["6 pcs", "12 pcs", "30 pcs"],
    typical_cleaned_yield_pct: 100,
    cleaning_info_en: "Fresh farm-packed eggs checked before dispatch.",
    cleaning_info_ta: "பண்ணையிலிருந்து நேராக வந்த புதிய முட்டைகள்.",
  },
  {
    id: "egg_country",
    name_en: "Country Eggs (Naatu Kozhi Muttai)",
    name_ta: "நாட்டுக்கோழி முட்டை",
    aliases: ["country egg", "naatu kozhi muttai", "brown egg", "நாட்டுக்கோழி முட்டை"],
    category: "eggs_marinades",
    nutrition_summary_en: "Free-range style brown eggs prized for rich flavor & protein.",
    nutrition_summary_ta: "சுவையும் சத்தும் மிகுந்த நாட்டுக்கோழி முட்டைகள்.",
    best_for_dishes: ["Fry", "Gravy", "Kids Friendly"],
    bone_level: "Low",
    recommended_cuts: ["6 pcs", "12 pcs", "30 pcs"],
    typical_cleaned_yield_pct: 100,
    cleaning_info_en: "Hand-checked fresh brown country eggs in cushioned tray.",
    cleaning_info_ta: "பாதுகாப்பான அட்டையில் தரப்படும் புதிய நாட்டுக்கோழி முட்டைகள்.",
  },
  {
    id: "marinade_ready_fry",
    name_en: "Ready-to-Fry Masala Pack",
    name_ta: "மசாலா ரெடி பேக்",
    aliases: ["marinade", "masala pack", "ready to fry", "மசாலா"],
    category: "eggs_marinades",
    nutrition_summary_en: "Pre-cleaned & homestyle masala-coated fish/chicken ready for pan fry.",
    nutrition_summary_ta: "வீட்டு மசாலா தடவி வறுக்கத் தயாராக உள்ள மீன் / சிக்கன் பேக்.",
    best_for_dishes: ["Fry", "Roast", "Kids Friendly"],
    bone_level: "Low",
    recommended_cuts: ["Ready to Fry", "250g Pack", "500g Pack"],
    typical_cleaned_yield_pct: 100,
    cleaning_info_en: "Chilled sealed pouch — just open and fry in 10 mins.",
    cleaning_info_ta: "10 நிமிடத்தில் வறுத்துச் சாப்பிட ஏதுவான ரெடி பேக்.",
  },
];

export async function ensureCommerceV3Schema(): Promise<void> {
  if (commerceV3Initialized) return;
  if (commerceV3Promise) return commerceV3Promise;

  commerceV3Promise = (async () => {
    const sql = getAdminSql();
    // Fast 1-round-trip readiness probe skips ~130 DDL/seed queries on warm DBs
    try {
      const probe = await sql`
        SELECT
          (to_regclass('public.v3_coupon_redemptions') IS NOT NULL) AS ready,
          (to_regclass('public.product_variants') IS NOT NULL) AS has_variants,
          (to_regclass('public.product_media') IS NOT NULL) AS has_media,
          (to_regclass('public.product_customisation_options') IS NOT NULL) AS has_cust_opts,
          EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public'
              AND table_name = 'v3_coupons'
              AND column_name = 'funding_source'
          ) AS has_coupon_funding,
          (SELECT COUNT(*)::int FROM app_feature_flags) AS flags_cnt,
          (SELECT COUNT(*)::int FROM fish_catalog_info) AS fish_cnt
      `;
      const row = probe[0] as
        | {
            ready?: boolean;
            has_variants?: boolean;
            has_media?: boolean;
            has_cust_opts?: boolean;
            has_coupon_funding?: boolean;
            flags_cnt?: number;
            fish_cnt?: number;
          }
        | undefined;
      if (
        row?.ready &&
        row?.has_variants &&
        row?.has_media &&
        row?.has_cust_opts &&
        row?.has_coupon_funding &&
        Number(row.flags_cnt || 0) >= DEFAULT_FEATURE_FLAGS.length &&
        Number(row.fish_cnt || 0) >= FISH_CATALOG_INFO_SEED.length
      ) {
        commerceV3Initialized = true;
        return;
      }
    } catch {
      // Fresh or partially migrated DB — fall through to full idempotent init
    }

    await ensureAdminSchema();
    await ensurePartnerOpsSchema();

    await sql`
      CREATE TABLE IF NOT EXISTS app_feature_flags (
        key TEXT PRIMARY KEY,
        label TEXT NOT NULL,
        enabled_global BOOLEAN NOT NULL DEFAULT FALSE,
        description TEXT NOT NULL DEFAULT '',
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_by TEXT
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS shop_feature_overrides (
        shop_id TEXT NOT NULL,
        flag_key TEXT NOT NULL REFERENCES app_feature_flags(key) ON DELETE CASCADE,
        enabled BOOLEAN NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (shop_id, flag_key)
      )
    `;

    await sql`
      INSERT INTO app_feature_flags (key, label, enabled_global, description)
      SELECT key, label, enabled_global, description
      FROM jsonb_to_recordset(${JSON.stringify(DEFAULT_FEATURE_FLAGS)}::jsonb)
        AS x(key TEXT, label TEXT, enabled_global BOOLEAN, description TEXT)
      ON CONFLICT (key) DO NOTHING
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS fish_catalog_info (
        id TEXT PRIMARY KEY,
        name_en TEXT NOT NULL,
        name_ta TEXT NOT NULL,
        aliases JSONB NOT NULL DEFAULT '[]'::jsonb,
        category TEXT NOT NULL CHECK (category IN ('sea_fish','dam_fish','prawns','crab','squid','dry_fish','chicken','mutton','eggs_marinades')),
        nutrition_summary_en TEXT NOT NULL,
        nutrition_summary_ta TEXT NOT NULL,
        best_for_dishes JSONB NOT NULL DEFAULT '[]'::jsonb,
        bone_level TEXT NOT NULL CHECK (bone_level IN ('Low','Medium','High')),
        recommended_cuts JSONB NOT NULL DEFAULT '[]'::jsonb,
        typical_cleaned_yield_pct INT NOT NULL DEFAULT 70,
        cleaning_info_en TEXT NOT NULL,
        cleaning_info_ta TEXT NOT NULL
      )
    `;
    // Widen existing check constraint only when needed (avoids table lock on every cold start)
    await sql`
      DO $$
      DECLARE v_conname TEXT; v_def TEXT;
      BEGIN
        SELECT conname, pg_get_constraintdef(oid) INTO v_conname, v_def FROM pg_constraint
        WHERE conrelid = 'fish_catalog_info'::regclass AND contype = 'c' AND pg_get_constraintdef(oid) ILIKE '%category%'
        LIMIT 1;
        IF v_def IS NULL OR v_def NOT ILIKE '%eggs_marinades%' THEN
          IF v_conname IS NOT NULL THEN
            EXECUTE format('ALTER TABLE fish_catalog_info DROP CONSTRAINT %I', v_conname);
          END IF;
          ALTER TABLE fish_catalog_info ADD CONSTRAINT fish_catalog_info_category_check
            CHECK (category IN ('sea_fish','dam_fish','prawns','crab','squid','dry_fish','chicken','mutton','eggs_marinades'));
        END IF;
      END $$;
    `;

    await sql`
      INSERT INTO fish_catalog_info (
        id, name_en, name_ta, aliases, category,
        nutrition_summary_en, nutrition_summary_ta,
        best_for_dishes, bone_level, recommended_cuts,
        typical_cleaned_yield_pct, cleaning_info_en, cleaning_info_ta
      )
      SELECT
        id, name_en, name_ta, aliases, category,
        nutrition_summary_en, nutrition_summary_ta,
        best_for_dishes, bone_level, recommended_cuts,
        typical_cleaned_yield_pct, cleaning_info_en, cleaning_info_ta
      FROM jsonb_to_recordset(${JSON.stringify(FISH_CATALOG_INFO_SEED)}::jsonb)
        AS x(
          id TEXT,
          name_en TEXT,
          name_ta TEXT,
          aliases JSONB,
          category TEXT,
          nutrition_summary_en TEXT,
          nutrition_summary_ta TEXT,
          best_for_dishes JSONB,
          bone_level TEXT,
          recommended_cuts JSONB,
          typical_cleaned_yield_pct INT,
          cleaning_info_en TEXT,
          cleaning_info_ta TEXT
        )
      ON CONFLICT (id) DO NOTHING
    `;

  await sql`
    CREATE TABLE IF NOT EXISTS product_commerce_settings (
      product_id TEXT PRIMARY KEY,
      shop_id TEXT NOT NULL,
      pricing_mode TEXT NOT NULL DEFAULT 'per_kg' CHECK (pricing_mode IN ('per_kg','custom_packs')),
      allow_250g BOOLEAN NOT NULL DEFAULT TRUE,
      allow_500g BOOLEAN NOT NULL DEFAULT TRUE,
      allow_1kg BOOLEAN NOT NULL DEFAULT TRUE,
      price_250g DOUBLE PRECISION,
      price_500g DOUBLE PRECISION,
      price_1kg DOUBLE PRECISION,
      display_unit TEXT NOT NULL DEFAULT '1kg' CHECK (display_unit IN ('250g','500g','1kg')),
      cost_price_per_kg DOUBLE PRECISION,
      cleaning_fee_per_kg DOUBLE PRECISION NOT NULL DEFAULT 0,
      cleaned_yield_pct DOUBLE PRECISION NOT NULL DEFAULT 70,
      stock_status TEXT NOT NULL DEFAULT 'available' CHECK (stock_status IN ('available','limited','sold_out')),
      stock_tracking_mode TEXT NOT NULL DEFAULT 'status_only' CHECK (stock_tracking_mode IN ('status_only','weight_based')),
      available_stock_grams INT,
      low_stock_threshold_grams INT NOT NULL DEFAULT 2000,
      tomorrow_preorder_limit_grams INT,
      catalog_info_id TEXT,
      price_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      stock_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      custom_packs_json JSONB NOT NULL DEFAULT '[]'::jsonb
    )
  `;
  await sql`ALTER TABLE product_commerce_settings ADD COLUMN IF NOT EXISTS custom_packs_json JSONB NOT NULL DEFAULT '[]'::jsonb`;
  await sql`ALTER TABLE product_commerce_settings ADD COLUMN IF NOT EXISTS product_slug TEXT`;
  await sql`ALTER TABLE product_commerce_settings ADD COLUMN IF NOT EXISTS category_slug TEXT`;
  await sql`ALTER TABLE product_commerce_settings ADD COLUMN IF NOT EXISTS subcategory_slug TEXT`;
  await sql`ALTER TABLE product_commerce_settings ADD COLUMN IF NOT EXISTS is_featured BOOLEAN NOT NULL DEFAULT FALSE`;
  await sql`ALTER TABLE product_commerce_settings ADD COLUMN IF NOT EXISTS product_status TEXT NOT NULL DEFAULT 'active'`;
  await sql`ALTER TABLE product_commerce_settings ADD COLUMN IF NOT EXISTS customisation_options_json JSONB NOT NULL DEFAULT '[]'::jsonb`;
  await sql`CREATE INDEX IF NOT EXISTS idx_prod_comm_shop ON product_commerce_settings (shop_id)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_prod_comm_cat_sub ON product_commerce_settings (category_slug, subcategory_slug)`;

  // Phase 1 relational product variants (weight/piece packs with DB-stored pricing)
  await sql`
    CREATE TABLE IF NOT EXISTS product_variants (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL,
      shop_id TEXT NOT NULL,
      label TEXT NOT NULL,
      weight_grams INT CHECK (weight_grams IS NULL OR weight_grams > 0),
      price_inr DOUBLE PRECISION NOT NULL CHECK (price_inr >= 0),
      unit_mode TEXT NOT NULL DEFAULT 'weight' CHECK (unit_mode IN ('weight','piece','pack')),
      in_stock BOOLEAN NOT NULL DEFAULT TRUE,
      sort_order INT NOT NULL DEFAULT 1,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS idx_prod_variants_prod ON product_variants (product_id, sort_order ASC)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_prod_variants_shop ON product_variants (shop_id)`;

  // Phase 1 relational additional product images
  await sql`
    CREATE TABLE IF NOT EXISTS product_media (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL,
      shop_id TEXT NOT NULL,
      image_url TEXT NOT NULL,
      alt_text TEXT,
      is_primary BOOLEAN NOT NULL DEFAULT FALSE,
      sort_order INT NOT NULL DEFAULT 1,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS idx_prod_media_prod ON product_media (product_id, sort_order ASC)`;

  // Phase 3 relational product customisation options & extra charges
  await sql`
    CREATE TABLE IF NOT EXISTS product_customisation_options (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL,
      shop_id TEXT NOT NULL,
      group_name TEXT NOT NULL,
      option_label TEXT NOT NULL,
      extra_charge_inr DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK (extra_charge_inr >= 0),
      is_default BOOLEAN NOT NULL DEFAULT FALSE,
      in_stock BOOLEAN NOT NULL DEFAULT TRUE,
      sort_order INT NOT NULL DEFAULT 1,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS idx_prod_cust_opts_prod ON product_customisation_options (product_id, sort_order ASC)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_prod_cust_opts_shop ON product_customisation_options (shop_id)`;

  await sql`
    CREATE TABLE IF NOT EXISTS order_status_history (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL,
      old_status TEXT,
      new_status TEXT NOT NULL,
      actor_id TEXT,
      actor_role TEXT,
      note TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS idx_order_hist_order ON order_status_history (order_id, created_at DESC)`;

  await sql`
    CREATE TABLE IF NOT EXISTS order_item_scale_adjustments (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL,
      shop_id TEXT NOT NULL,
      product_id TEXT NOT NULL,
      ordered_grams INT NOT NULL,
      actual_packed_grams INT,
      variance_pct DOUBLE PRECISION,
      requires_customer_confirm BOOLEAN NOT NULL DEFAULT FALSE,
      actual_line_total DOUBLE PRECISION,
      item_unavailable BOOLEAN NOT NULL DEFAULT FALSE,
      note TEXT,
      updated_by TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS shop_delivery_zones (
      id TEXT PRIMARY KEY,
      shop_id TEXT NOT NULL,
      zone_name TEXT NOT NULL,
      zone_type TEXT NOT NULL DEFAULT 'distance' CHECK (zone_type IN ('distance','area','pincode')),
      min_km DOUBLE PRECISION DEFAULT 0,
      max_km DOUBLE PRECISION DEFAULT 5,
      area_or_pincode TEXT,
      delivery_fee DOUBLE PRECISION NOT NULL DEFAULT 30,
      min_order_value DOUBLE PRECISION NOT NULL DEFAULT 0,
      free_above_amount DOUBLE PRECISION,
      peak_surcharge_enabled BOOLEAN NOT NULL DEFAULT FALSE,
      peak_surcharge_amount DOUBLE PRECISION NOT NULL DEFAULT 0,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS idx_deliv_zones_shop ON shop_delivery_zones (shop_id, is_active)`;

  await sql`
    CREATE TABLE IF NOT EXISTS loyalty_accounts (
      customer_phone TEXT PRIMARY KEY,
      customer_name TEXT,
      points_balance INT NOT NULL DEFAULT 0 CHECK (points_balance >= 0),
      lifetime_points_earned INT NOT NULL DEFAULT 0,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS loyalty_transactions (
      id TEXT PRIMARY KEY,
      customer_phone TEXT NOT NULL,
      order_id TEXT,
      tx_type TEXT NOT NULL CHECK (tx_type IN ('earn','redeem','referral_bonus','admin_adjust','expire','reverse')),
      points INT NOT NULL,
      note TEXT,
      event_key TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS idx_loyalty_tx_event_key ON loyalty_transactions (event_key) WHERE event_key IS NOT NULL`;

  await sql`
    CREATE TABLE IF NOT EXISTS referral_codes (
      code TEXT PRIMARY KEY,
      customer_phone TEXT NOT NULL UNIQUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS referrals (
      id TEXT PRIMARY KEY,
      referrer_phone TEXT NOT NULL,
      referred_phone TEXT NOT NULL UNIQUE,
      code TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','rewarded')),
      reward_points INT NOT NULL DEFAULT 50,
      order_id TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CHECK (referrer_phone <> referred_phone)
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS v3_coupons (
      code TEXT PRIMARY KEY,
      shop_id TEXT,
      discount_type TEXT NOT NULL CHECK (discount_type IN ('flat','percent')),
      discount_value DOUBLE PRECISION NOT NULL CHECK (discount_value > 0),
      max_discount DOUBLE PRECISION,
      min_order_value DOUBLE PRECISION NOT NULL DEFAULT 0,
      global_limit INT,
      per_customer_limit INT NOT NULL DEFAULT 1,
      used_count INT NOT NULL DEFAULT 0,
      valid_from TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      valid_until TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '30 days'),
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  // Phase 5 additive columns — strict funding-source separation & offer rules
  await sql`ALTER TABLE v3_coupons ADD COLUMN IF NOT EXISTS funding_source TEXT NOT NULL DEFAULT 'partner_funded'`;
  await sql`ALTER TABLE v3_coupons ADD COLUMN IF NOT EXISTS category_slug TEXT`;
  await sql`ALTER TABLE v3_coupons ADD COLUMN IF NOT EXISTS applies_to_product_ids_json JSONB NOT NULL DEFAULT '[]'::jsonb`;
  await sql`ALTER TABLE v3_coupons ADD COLUMN IF NOT EXISTS campaign_type TEXT`;
  await sql`ALTER TABLE v3_coupons ADD COLUMN IF NOT EXISTS first_order_only BOOLEAN NOT NULL DEFAULT FALSE`;
  await sql`ALTER TABLE v3_coupons ADD COLUMN IF NOT EXISTS free_delivery BOOLEAN NOT NULL DEFAULT FALSE`;
  await sql`ALTER TABLE v3_coupons ADD COLUMN IF NOT EXISTS stackable BOOLEAN NOT NULL DEFAULT FALSE`;
  await sql`ALTER TABLE v3_coupons ADD COLUMN IF NOT EXISTS terms_text TEXT`;

  await sql`
    CREATE TABLE IF NOT EXISTS v3_coupon_redemptions (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL REFERENCES v3_coupons(code) ON DELETE CASCADE,
      order_id TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      discount_applied DOUBLE PRECISION NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  commerceV3Initialized = true;
  })().catch((err) => {
    commerceV3Promise = null;
    throw err;
  });

  return commerceV3Promise;
}

/**
 * Single consolidated notification entry point with idempotent event_key deduplication.
 * Prevents duplicate popups, bells, or chimes on refreshes/retries.
 */
export async function notifyEvent(params: {
  recipientRole: "shop_owner" | "super_admin";
  shopId?: string | null;
  title: string;
  body: string;
  type: "subscription" | "offer" | "message" | "complaint" | "new_order" | "payment" | "no_items";
  priority?: "normal" | "urgent";
  actionUrl?: string | null;
  eventKey: string;
}): Promise<{ sent: boolean; id: string | null }> {
  const id = await pushAppNotification({
    recipientRole: params.recipientRole,
    shopId: params.shopId,
    title: params.title,
    body: params.body,
    type: params.type,
    priority: params.priority,
    actionUrl: params.actionUrl,
    eventKey: params.eventKey,
  });
  return { sent: Boolean(id), id };
}

export async function getEffectiveFeatureFlags(shopId?: string | null): Promise<Record<string, boolean>> {
  await ensureCommerceV3Schema();
  const sql = getAdminSql();
  const flags = await sql`SELECT key, enabled_global FROM app_feature_flags`;
  const map: Record<string, boolean> = {};
  for (const f of flags) {
    map[String(f.key)] = Boolean(f.enabled_global);
  }
  if (shopId) {
    const overrides = await sql`
      SELECT flag_key, enabled FROM shop_feature_overrides WHERE shop_id = ${shopId}
    `;
    for (const o of overrides) {
      map[String(o.flag_key)] = Boolean(o.enabled);
    }
  }
  // Razorpay flag requires real server secrets too
  const hasRazorpaySecrets = Boolean(
    process.env.RAZORPAY_KEY_ID?.trim() && process.env.RAZORPAY_KEY_SECRET?.trim()
  );
  if (!hasRazorpaySecrets) {
    map.payment_gateway_razorpay = false;
  }
  return map;
}

export function generateReferralCode(phone10: string): string {
  const hash = crypto.createHash("sha256").update(`fisso_${phone10}`).digest("hex").slice(0, 4).toUpperCase();
  return `FISSO${phone10.slice(-2)}${hash}`;
}
