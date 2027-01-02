import {
  buildAssistantReply,
  detectLanguage,
  extractPreferredCut,
  extractWeightGrams,
  parseShoppingIntent,
  type FishInfoItem,
} from "../src/lib/shopping-assistant";
import type { MarketplaceProduct, MarketplaceShop } from "../src/lib/marketplace-types";

interface TestResult {
  id: string;
  suite: string;
  title: string;
  status: "PASSED" | "FAILED";
  detail: string;
}

const SAMPLE_SHOP = {
  id: "shop_1",
  slug: "ar-fish-house",
  name: "AR FISH HOUSE",
  area: "Podanur",
  status: "active",
  isDemo: false,
} as MarketplaceShop;

const SAMPLE_PRODUCT = {
  id: "prod_vanj",
  shopId: "shop_1",
  name: "Vanjaram (Seer Fish)",
  tamilName: "வஞ்சரம்",
  itemCategory: "fish",
  waterType: "SEA FISH",
  pricePerKg: 1000,
  inStock: true,
  stockGrams: 5000,
  cutOptions: ["Curry Cut", "Fry Cut"],
} as MarketplaceProduct;

const SAMPLE_FISH: FishInfoItem = {
  id: "fish_vanjaram",
  name_en: "Vanjaram (Seer Fish)",
  name_ta: "வஞ்சிரம்",
  aliases: ["vanjaram", "seer", "வஞ்சிரம்"],
  category: "sea_fish",
  nutrition_summary_en: "Rich in protein and omega-3.",
  nutrition_summary_ta: "புரதம் மற்றும் ஒமேகா-3 நிறைந்தது.",
  best_for_dishes: ["Fry", "Kulambu"],
  bone_level: "Low",
  recommended_cuts: ["Fry Slices", "Curry Cut"],
  typical_cleaned_yield_pct: 75,
  cleaning_info_en: "Steaks cleaned.",
  cleaning_info_ta: "துண்டுகளாக சுத்தம் செய்யப்படும்.",
};

export function runVoiceAssistantTests(): TestResult[] {
  const results: TestResult[] = [];

  // VA-01: Language, weight, cut & intent parsing in EN + TA
  const okParse =
    detectLanguage("வஞ்சரம் 500 கிராம்") === "ta" &&
    detectLanguage("250g vanjaram fry cut") === "en" &&
    extractWeightGrams("அரை கிலோ வஞ்சரம்") === 500 &&
    extractWeightGrams("250g prawns") === 250 &&
    extractWeightGrams("1kg chicken") === 1000 &&
    extractPreferredCut("500g vanjaram curry cut") === "Curry Cut" &&
    parseShoppingIntent("புகார் பதிவு செய்ய வேண்டும்") === "complaint" &&
    parseShoppingIntent("where is my order") === "track_order" &&
    parseShoppingIntent("Vanjaram benefits") === "benefits";
  results.push({
    id: "VA-01",
    suite: "VOICE_ASSISTANT",
    title: "Bilingual EN/TA detection, weight/cut extraction & complaint/track/benefits intents",
    status: okParse ? "PASSED" : "FAILED",
    detail: okParse ? "all bilingual parsers verified" : "parser check failed",
  });

  // VA-02: Order reply returns live orderable product with computed line total
  const orderReply = buildAssistantReply({
    query: "500g vanjaram curry cut",
    langPref: "en",
    shops: [SAMPLE_SHOP],
    products: [SAMPLE_PRODUCT],
    fishCatalog: [SAMPLE_FISH],
  });
  const okOrder =
    orderReply.products.length === 1 &&
    orderReply.products[0].suggestedWeightGrams === 500 &&
    orderReply.products[0].estimatedLineTotal === 500 &&
    orderReply.products[0].suggestedCut === "Curry Cut";
  results.push({
    id: "VA-02",
    suite: "VOICE_ASSISTANT",
    title: "Order query returns live in-stock product with exact server-calculated estimate",
    status: okOrder ? "PASSED" : "FAILED",
    detail: `hits=${orderReply.products.length}, est=${orderReply.products[0]?.estimatedLineTotal}`,
  });

  // VA-03: Tamil benefits query returns Tamil spoken text + fish details
  const benefitReply = buildAssistantReply({
    query: "வஞ்சரம் சத்துக்கள்",
    langPref: "ta",
    shops: [SAMPLE_SHOP],
    products: [SAMPLE_PRODUCT],
    fishCatalog: [SAMPLE_FISH],
  });
  const complaintReply = buildAssistantReply({
    query: "I want to file a complaint",
    langPref: "en",
    shops: [SAMPLE_SHOP],
    products: [SAMPLE_PRODUCT],
    fishCatalog: [SAMPLE_FISH],
  });
  const okGuide =
    benefitReply.lang === "ta" &&
    benefitReply.fishDetails.length === 1 &&
    benefitReply.replyText.includes("வஞ்சிரம்") &&
    complaintReply.intent === "complaint" &&
    complaintReply.actions.some((a) => a.href === "/grievance");
  results.push({
    id: "VA-03",
    suite: "VOICE_ASSISTANT",
    title: "Tamil fish benefits & guided complaint navigation links verified",
    status: okGuide ? "PASSED" : "FAILED",
    detail: `benefitFish=${benefitReply.fishDetails.length}, complaintHref=${complaintReply.actions[0]?.href}`,
  });

  return results;
}
