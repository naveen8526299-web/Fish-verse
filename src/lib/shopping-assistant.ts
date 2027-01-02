/**
 * FissoFish Bilingual Tamil + English Voice & Text Shopping Assistant Engine
 * Pure TypeScript, zero external LLM calls (₹0/mo, zero PII sent externally).
 * Reads real live catalog products + real fish_catalog_info nutrition/benefits.
 */
import type { MarketplaceProduct, MarketplaceShop } from "./marketplace-types";
import { computePackLineTotal, getProductDisplayPrice } from "./cart-utils";

export type AssistantLang = "en" | "ta";

export type AssistantIntent =
  | "complaint"
  | "track_order"
  | "refund"
  | "benefits"
  | "order_product"
  | "offers"
  | "browse_category"
  | "greeting"
  | "help";

export interface FishInfoItem {
  id: string;
  name_en: string;
  name_ta: string;
  aliases: string[];
  category: string;
  nutrition_summary_en: string;
  nutrition_summary_ta: string;
  best_for_dishes: string[];
  bone_level: "Low" | "Medium" | "High";
  recommended_cuts: string[];
  typical_cleaned_yield_pct: number;
  cleaning_info_en: string;
  cleaning_info_ta: string;
}

export interface AssistantProductCard {
  product: MarketplaceProduct;
  shopId: string;
  shopSlug: string;
  shopName: string;
  shopArea: string;
  displayPrice: number;
  displayUnit: string;
  suggestedWeightGrams: number;
  suggestedCut: string;
  estimatedLineTotal: number;
  productUrl: string;
}

export interface AssistantActionLink {
  labelEn: string;
  labelTa: string;
  href: string;
  variant: "primary" | "secondary";
}

export interface AssistantReplyPayload {
  lang: AssistantLang;
  intent: AssistantIntent;
  replyText: string;
  spokenText: string;
  products: AssistantProductCard[];
  fishDetails: FishInfoItem[];
  actions: AssistantActionLink[];
  autoAddHint?: boolean;
  engine: "deterministic-catalog-rag";
}

export function detectLanguage(text: string, fallback: AssistantLang = "en"): AssistantLang {
  if (/[\u0B80-\u0BFF]/.test(text)) return "ta";
  if (/\b(vanakkam|eppadi|enga|meen|kozhi|vendum|venum|vilai|pugar|salugai|sutham|eraal|nandu|sathu)\b/i.test(text)) {
    return "ta";
  }
  return fallback;
}

export function extractWeightGrams(text: string): number {
  const t = text.toLowerCase();
  if (/250\s*(g|gm|gram|கிராம்)|quarter\s*kg|கால்\s*கிலோ/.test(t)) return 250;
  if (/750\s*(g|gm|gram|கிராம்)|முக்கால்\s*கிலோ/.test(t)) return 750;
  if (/500\s*(g|gm|gram|கிராம்)|half\s*kg|அரை\s*கிலோ/.test(t)) return 500;
  if (/2\s*(kg|kilo|கிலோ)|இரண்டு\s*கிலோ|two\s*kg/.test(t)) return 2000;
  if (/1\.5\s*(kg|kilo|கிலோ)|ஒன்றரை\s*கிலோ/.test(t)) return 1500;
  if (/1\s*(kg|kilo|கிலோ)|one\s*kg|ஒரு\s*கிலோ/.test(t)) return 1000;
  return 500;
}

export function extractPreferredCut(text: string): string {
  const t = text.toLowerCase();
  if (/boneless|போன்லெஸ்|முள்\s*இல்லாமல்/.test(t)) return "Boneless";
  if (/fillet|ஃபில்லெட்/.test(t)) return "Fillet";
  if (/fry|வறுவல்/.test(t)) return "Fry Cut";
  if (/curry|kulambu|குழம்பு/.test(t)) return "Curry Cut";
  if (/biryani|பிரியாணி/.test(t)) return "Biryani Cut";
  if (/whole|முழு/.test(t)) return "Whole Cleaned";
  return "";
}

export function parseShoppingIntent(rawQuery: string): AssistantIntent {
  const q = rawQuery.toLowerCase().trim();
  if (/complaint|issue|problem|bad|rotten|stale|wrong|damaged|missing|late|grievance|புகார்|பிரச்சனை|கெட்டு|தாமதம்|தவறு|சரியில்லை/.test(q)) {
    return "complaint";
  }
  if (/refund|cancel|money back|return|ரத்து|பணம்\s*திரும்ப|ரீஃபண்ட்/.test(q)) {
    return "refund";
  }
  if (/track|where is my order|order status|my order|bill|invoice|ஆர்டர்\s*எங்கே|டிராக்|நிலை|பில்|என்\s*ஆர்டர்/.test(q)) {
    return "track_order";
  }
  if (/offer|discount|coupon|deal|promo|சலுகை|தள்ளுபடி|கூப்பன்/.test(q)) {
    return "offers";
  }
  if (/benefit|nutrition|protein|omega|healthy|bone|yield|clean|detail|about|recipe|dish|fry or curry|சத்து|நன்மை|முள்|பயன்|விவரம்|குழம்பா|வறுவலா|எப்படி\s*சுத்தம்/.test(q)) {
    return "benefits";
  }
  if (/^(hi|hello|hey|vanakkam|வணக்கம்|ஹலோ|ஹாய்)\b/.test(q) && q.split(/\s+/).length <= 3) {
    return "greeting";
  }
  if (/(order|buy|add|want|need|price|rate|cost|250g|500g|1kg|kg|gm|கிலோ|ஆர்டர்|வேணும்|வேண்டும்|விலை|கார்ட்)/.test(q)) {
    return "order_product";
  }
  if (/\b(chicken|mutton|egg|eggs|fish|seafood|prawn|crab|சிக்கன்|கோழி|மட்டன்|முட்டை|மீன்|இறால்|நண்டு)\b/i.test(q)) {
    return "browse_category";
  }
  return "help";
}

function normalizeTamilAliases(text: string): string {
  return text
    .toLowerCase()
    .replace(/வஞ்சரம்/g, "வஞ்சிரம்")
    .replace(/அயலை/g, "அயிலை")
    .replace(/எறால்/g, "இறால்")
    .replace(/கனவாய்/g, "கணவாய்");
}

export function matchFishSpecies(query: string, species: FishInfoItem[]): FishInfoItem[] {
  const q = normalizeTamilAliases(query);
  if (/low\s*bone|less\s*bone|no\s*bone|kids|children|குறைந்த\s*முள்|முள்\s*குறைவு|குழந்தை/.test(q)) {
    return species.filter((s) => s.bone_level === "Low").slice(0, 5);
  }
  if (/biryani|பிரியாணி/.test(q)) {
    return species.filter((s) => s.best_for_dishes.some((d) => /biryani/i.test(d))).slice(0, 4);
  }
  if (/fry|வறுவல்/.test(q) && !species.some((s) => s.aliases.some((a) => q.includes(a.toLowerCase())))) {
    return species.filter((s) => s.best_for_dishes.some((d) => /fry/i.test(d))).slice(0, 4);
  }
  return species
    .filter((s) => {
      const terms = [s.name_en, s.name_ta, ...s.aliases].map((t) => normalizeTamilAliases(t));
      return terms.some((t) => t.length >= 3 && q.includes(t));
    })
    .slice(0, 3);
}

const BILINGUAL_PRODUCT_TERMS: Array<{ pattern: RegExp; tokens: string[] }> = [
  { pattern: /vanjaram|vanjiram|seer|neymeen|வஞ்சரம்/i, tokens: ["vanjaram", "seer", "வஞ்சரம்"] },
  { pattern: /sankara|snapper|சங்கரா/i, tokens: ["sankara", "snapper", "சங்கரா"] },
  { pattern: /ayala|mackerel|அயிலை|அயலை/i, tokens: ["ayala", "mackerel", "அயிலை"] },
  { pattern: /mathi|sardine|மத்தி/i, tokens: ["mathi", "sardine", "மத்தி"] },
  { pattern: /emperor|velameen|விளை\s*மீன்/i, tokens: ["emperor", "விளை"] },
  { pattern: /nethili|anchovy|நெத்திலி/i, tokens: ["nethili", "anchovy", "நெத்திலி"] },
  { pattern: /rohu|ரோகு/i, tokens: ["rohu", "ரோகு"] },
  { pattern: /catla|கட்லா/i, tokens: ["catla", "கட்லா"] },
  { pattern: /tilapia|திலாப்பியா|ஜிலேபி/i, tokens: ["tilapia", "திலாப்பியா"] },
  { pattern: /prawn|shrimp|eraal|eral|இறால்/i, tokens: ["prawn", "eraal", "இறால்"] },
  { pattern: /crab|nandu|நண்டு/i, tokens: ["crab", "nandu", "நண்டு"] },
  { pattern: /squid|kanava|கணவாய்/i, tokens: ["squid", "kanava", "கணவாய்"] },
  { pattern: /pomfret|vaval|வாவல்/i, tokens: ["pomfret", "vaval", "வாவல்"] },
  { pattern: /trevally|parai|பாறை/i, tokens: ["trevally", "parai", "பாறை"] },
  { pattern: /parrotfish|கிளி\s*மீன்/i, tokens: ["parrotfish"] },
  { pattern: /mullet|nagara|நாகரா/i, tokens: ["mullet", "nagara"] },
  { pattern: /chicken|kozhi|சிக்கன்|கோழி/i, tokens: ["chicken", "kozhi", "கோழி"] },
  { pattern: /mutton|goat|aatu|மட்டன்|ஆடு/i, tokens: ["mutton", "goat", "மட்டன்"] },
  { pattern: /egg|muttai|முட்டை/i, tokens: ["egg", "muttai", "முட்டை"] },
];

export function matchLiveProducts(
  query: string,
  shops: MarketplaceShop[],
  products: MarketplaceProduct[],
  weightGrams: number,
  preferredCut: string
): AssistantProductCard[] {
  const activeShops = shops.filter((s) => s.status === "active" && !s.isDemo);
  const shopMap = new Map(activeShops.map((s) => [s.id, s]));

  const expandedTokens = new Set<string>();
  for (const rule of BILINGUAL_PRODUCT_TERMS) {
    if (rule.pattern.test(query)) {
      for (const tok of rule.tokens) expandedTokens.add(tok.toLowerCase());
    }
  }

  // Add raw meaningful words if no bilingual rule hit
  if (expandedTokens.size === 0) {
    const cleanWords = query
      .toLowerCase()
      .split(/[^a-z0-9\u0B80-\u0BFF]+/)
      .filter((w) => w.length >= 3 && !["want", "need", "order", "please", "give", "show", "price", "rate", "fish", "meen", "with", "from", "have", "some", "for", "and", "the", "500g", "250g", "1kg", "kg", "gram", "curry", "fry", "cut", "details", "benefits"].includes(w));
    for (const w of cleanWords) expandedTokens.add(w);
  }

  const fishBroadQuery = /\b(fish|seafood|meen|மீன்)\b/i.test(query) && expandedTokens.size === 0;

  const matched = products
    .filter((p) => {
      const shop = shopMap.get(p.shopId);
      if (!shop || !p.inStock) return false;
      const cat = String(p.itemCategory || "fish");
      if (fishBroadQuery) return cat === "fish";
      if (expandedTokens.size === 0) return false;
      const safeWater = cat === "fish" ? p.waterType || "" : "";
      const hay = `${p.name} ${p.tamilName || ""} ${cat} ${safeWater} ${p.description || ""}`.toLowerCase();
      return Array.from(expandedTokens).some((tok) => hay.includes(tok));
    })
    .slice(0, 4);

  return matched.map((p) => {
    const shop = shopMap.get(p.shopId)!;
    const disp = getProductDisplayPrice(p);
    const chosenCut =
      (preferredCut &&
        (p.cutOptions || []).find((c) => c.toLowerCase().includes(preferredCut.toLowerCase()))) ||
      (p.cutOptions || [])[0] ||
      "";
    const lineTotal = computePackLineTotal(p, weightGrams, p.pricePerKg);
    return {
      product: p,
      shopId: shop.id,
      shopSlug: shop.slug,
      shopName: shop.name,
      shopArea: shop.area || "Coimbatore",
      displayPrice: disp.price,
      displayUnit: disp.unitEn,
      suggestedWeightGrams: weightGrams,
      suggestedCut: chosenCut,
      estimatedLineTotal: lineTotal,
      productUrl: `/product/${encodeURIComponent(p.id)}`,
    };
  });
}

export function buildAssistantReply(args: {
  query: string;
  langPref: AssistantLang;
  shops: MarketplaceShop[];
  products: MarketplaceProduct[];
  fishCatalog: FishInfoItem[];
}): AssistantReplyPayload {
  const lang = detectLanguage(args.query, args.langPref);
  const intent = parseShoppingIntent(args.query);
  const weightGrams = extractWeightGrams(args.query);
  const preferredCut = extractPreferredCut(args.query);
  const matchedFish = matchFishSpecies(args.query, args.fishCatalog);
  const matchedProducts = matchLiveProducts(
    args.query,
    args.shops,
    args.products,
    weightGrams,
    preferredCut
  );
  const autoAddHint = intent === "order_product" && matchedProducts.length > 0;

  if (intent === "complaint") {
    const en = "Sorry you had an issue. Here is how to raise a complaint quickly: open Lodge a Complaint below, enter your invoice number or mobile number, pick the issue (quality, missing item, delay, or payment), and submit. Our support team tracks every ticket directly.";
    const ta = "சிரமத்திற்கு வருந்துகிறோம். கீழே உள்ள 'புகார் பதிவு செய்க' பட்டனை அழுத்தி, உங்கள் பில் எண் அல்லது மொபைல் எண்ணை உள்ளிட்டு, தரம் / எடை / தாமதம் / பேமெண்ட் பிரச்சனையை பதிவு செய்யுங்கள். எங்கள் குழு உடனே கவனிக்கும்.";
    return {
      lang,
      intent,
      replyText: lang === "ta" ? ta : en,
      spokenText: lang === "ta" ? ta : en,
      products: [],
      fishDetails: [],
      actions: [
        { labelEn: "Lodge a Complaint", labelTa: "புகார் பதிவு செய்க", href: "/grievance", variant: "primary" },
        { labelEn: "My Orders", labelTa: "என் ஆர்டர்கள்", href: "/orders", variant: "secondary" },
        { labelEn: "Help & FAQ", labelTa: "உதவி மையம்", href: "/help", variant: "secondary" },
      ],
      engine: "deterministic-catalog-rag",
    };
  }

  if (intent === "refund") {
    const en = "For cancellations or refunds: shops handle cancellations with a valid reason, and refunds follow our published Refund Policy. Check your order status or raise a complaint with your invoice number.";
    const ta = "ஆர்டர் ரத்து அல்லது பணம் திரும்பப் பெற (Refund): பில் எண்ணுடன் உங்கள் ஆர்டர் நிலையை பார்க்கவும் அல்லது புகார் பிரிவில் விவரத்தை அனுப்பவும். பணம் திரும்பும் விதிமுறைகளையும் கீழே காணலாம்.";
    return {
      lang,
      intent,
      replyText: lang === "ta" ? ta : en,
      spokenText: lang === "ta" ? ta : en,
      products: [],
      fishDetails: [],
      actions: [
        { labelEn: "Refund Policy", labelTa: "பணம் திரும்பும் விதி", href: "/refund-policy", variant: "primary" },
        { labelEn: "Lodge Complaint", labelTa: "புகார் பதிவு", href: "/grievance", variant: "secondary" },
        { labelEn: "My Orders", labelTa: "என் ஆர்டர்கள்", href: "/orders", variant: "secondary" },
      ],
      engine: "deterministic-catalog-rag",
    };
  }

  if (intent === "track_order") {
    const en = "To track your order or download your bill, tap Track Order below or visit My Orders to view all your active and past orders anytime.";
    const ta = "உங்கள் ஆர்டர் நிலையை பார்க்க அல்லது பில் பதிவிறக்கம் செய்ய கீழே உள்ள 'ஆர்டர் டிராக்' அல்லது 'என் ஆர்டர்கள்' பட்டனை அழுத்துங்கள்.";
    return {
      lang,
      intent,
      replyText: lang === "ta" ? ta : en,
      spokenText: lang === "ta" ? ta : en,
      products: [],
      fishDetails: [],
      actions: [
        { labelEn: "Track Order", labelTa: "ஆர்டர் டிராக்", href: "/track/search", variant: "primary" },
        { labelEn: "My Orders", labelTa: "என் ஆர்டர்கள்", href: "/orders", variant: "secondary" },
      ],
      engine: "deterministic-catalog-rag",
    };
  }

  if (intent === "offers") {
    const en = "You can view all live active coupons and promotions on our Offers page. Remember, partner-funded and platform-funded offers are clearly labeled.";
    const ta = "தற்போது செயல்பாட்டில் உள்ள அனைத்து சலுகைகள் மற்றும் கூப்பன்களை 'சலுகைகள்' பக்கத்தில் பார்க்கலாம்.";
    return {
      lang,
      intent,
      replyText: lang === "ta" ? ta : en,
      spokenText: lang === "ta" ? ta : en,
      products: [],
      fishDetails: [],
      actions: [
        { labelEn: "View Active Offers", labelTa: "சலுகைகளை காண்க", href: "/offers", variant: "primary" },
        { labelEn: "Rewards Wallet", labelTa: "ரிவார்ட்ஸ் வாலட்", href: "/rewards", variant: "secondary" },
      ],
      engine: "deterministic-catalog-rag",
    };
  }

  if (intent === "benefits" || (matchedFish.length > 0 && intent !== "order_product")) {
    if (matchedFish.length > 0) {
      const first = matchedFish[0];
      const en = `${first.name_en} (${first.name_ta}): ${first.nutrition_summary_en} Bone level: ${first.bone_level}. Best for: ${first.best_for_dishes.join(", ")}. Typical cleaned yield: ~${first.typical_cleaned_yield_pct}%.`;
      const ta = `${first.name_ta} (${first.name_en}): ${first.nutrition_summary_ta} முள் அளவு: ${first.bone_level === "Low" ? "குறைவு" : first.bone_level === "Medium" ? "நடுத்தரம்" : "அதிகம்"}. சுத்தம் செய்த பிறகு கிடைக்கும் எடை: ~${first.typical_cleaned_yield_pct}%.`;
      return {
        lang,
        intent: "benefits",
        replyText: lang === "ta" ? ta : en,
        spokenText: lang === "ta" ? ta : en,
        products: matchedProducts,
        fishDetails: matchedFish,
        actions: [
          { labelEn: "Full Fish Guide (20 Species)", labelTa: "முழு மீன் வழிகாட்டி", href: "/fish-guide", variant: "secondary" },
          { labelEn: "Shop Fish", labelTa: "மீன் வாங்க", href: "/category/fish", variant: "primary" },
        ],
        engine: "deterministic-catalog-rag",
      };
    }
    const en = "You can explore all 20 fish and seafood varieties with Tamil names, nutrition summaries, bone levels, best dishes, and typical cleaned yield in our Fish Guide.";
    const ta = "20 மீன் மற்றும் கடல் உணவு வகைகளின் தமிழ் பெயர், சத்துக்கள், முள் அளவு மற்றும் சமையல் விவரங்களை 'மீன் வழிகாட்டி' பக்கத்தில் பார்க்கலாம்.";
    return {
      lang,
      intent: "benefits",
      replyText: lang === "ta" ? ta : en,
      spokenText: lang === "ta" ? ta : en,
      products: matchedProducts,
      fishDetails: args.fishCatalog.slice(0, 3),
      actions: [
        { labelEn: "Open Fish Guide", labelTa: "மீன் வழிகாட்டி", href: "/fish-guide", variant: "primary" },
      ],
      engine: "deterministic-catalog-rag",
    };
  }

  if (matchedProducts.length > 0) {
    const first = matchedProducts[0];
    const en = `Found ${matchedProducts.length} live in-stock option(s). Top match: ${first.product.name} from ${first.shopName} at ₹${first.displayPrice}/${first.displayUnit} (est. ₹${first.estimatedLineTotal} for ${first.suggestedWeightGrams}g). Tap Add to Cart below!`;
    const ta = `${matchedProducts.length} நேரடி கையிருப்பு பொருட்கள் கிடைத்துள்ளன! முதல் தேர்வு: ${first.product.tamilName || first.product.name} (${first.shopName}) — ${first.suggestedWeightGrams}g சுமார் ₹${first.estimatedLineTotal}. கீழே 'கார்ட்டில் சேர்' அழுத்தவும்!`;
    return {
      lang,
      intent: "order_product",
      replyText: lang === "ta" ? ta : en,
      spokenText: lang === "ta" ? ta : en,
      products: matchedProducts,
      fishDetails: matchedFish,
      autoAddHint,
      actions: [
        { labelEn: "Open Cart", labelTa: "கார்ட் திற", href: "/cart", variant: "primary" },
        ...(matchedFish.length > 0
          ? [{ labelEn: "Fish Guide", labelTa: "மீன் வழிகாட்டி", href: "/fish-guide", variant: "secondary" as const }]
          : []),
      ],
      engine: "deterministic-catalog-rag",
    };
  }

  if (intent === "greeting" || intent === "help") {
    const en = "Hello! I am your FissoFish Voice & Text Assistant. Ask in English or Tamil to order items (e.g., \"500g Vanjaram curry cut\"), check fish details & benefits (e.g., \"Vanjaram benefits\" or \"low bone fish\"), track orders, view offers, or file a complaint.";
    const ta = "வணக்கம்! நான் FissoFish தமிழ் & ஆங்கில குரல் உதவியாளர். மீன்/சிக்கன் ஆர்டர் செய்ய (எ.கா: \"500 கிராம் வஞ்சரம்\"), மீன் சத்துக்கள் & முள் அளவு பார்க்க, ஆர்டர் டிராக் செய்ய அல்லது புகார் பதிவு செய்ய கேளுங்கள்!";
    return {
      lang,
      intent,
      replyText: lang === "ta" ? ta : en,
      spokenText: lang === "ta" ? ta : en,
      products: [],
      fishDetails: [],
      actions: [
        { labelEn: "Fish & Seafood", labelTa: "மீன் & கடல் உணவு", href: "/category/fish", variant: "secondary" },
        { labelEn: "Fish Guide", labelTa: "மீன் வழிகாட்டி", href: "/fish-guide", variant: "secondary" },
        { labelEn: "Track Order", labelTa: "ஆர்டர் டிராக்", href: "/track/search", variant: "secondary" },
        { labelEn: "File Complaint", labelTa: "புகார் பதிவு", href: "/grievance", variant: "secondary" },
      ],
      engine: "deterministic-catalog-rag",
    };
  }

  const fallbackEn = "I couldn't find an exact in-stock match right now. Try searching live shops, exploring our Fish Guide, or tapping a category below.";
  const fallbackTa = "தற்போது சரியான கையிருப்பு பொருள் கிடைக்கவில்லை. அனைத்து கடைகளையும் தேடி பார்க்கவும் அல்லது கீழே உள்ள பிரிவை தேர்வு செய்யவும்.";
  return {
    lang,
    intent: "browse_category",
    replyText: lang === "ta" ? fallbackTa : fallbackEn,
    spokenText: lang === "ta" ? fallbackTa : fallbackEn,
    products: [],
    fishDetails: matchedFish,
    actions: [
      { labelEn: "Search Marketplace", labelTa: "கடைகளில் தேடு", href: `/search?q=${encodeURIComponent(args.query.trim())}`, variant: "primary" },
      { labelEn: "Fish Guide", labelTa: "மீன் வழிகாட்டி", href: "/fish-guide", variant: "secondary" },
      { labelEn: "Chicken", labelTa: "சிக்கன்", href: "/category/chicken", variant: "secondary" },
      { labelEn: "Mutton", labelTa: "மட்டன்", href: "/category/mutton", variant: "secondary" },
    ],
    engine: "deterministic-catalog-rag",
  };
}
