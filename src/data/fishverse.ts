export type StockStatus = "in_stock" | "low_stock" | "out_of_stock";

export interface SeafoodProduct {
  id: string;
  sku: string;
  nameEn: string;
  nameTa: string;
  scientificName: string;
  category: "Seawater Fish" | "Prawns & Crabs" | "Steaks & Fillets" | "Whole Catch";
  pricePerKg: number;
  compareAtPerKg?: number;
  stockKg: number;
  status: StockStatus;
  catchOrigin: string;
  cutOptions: string[];
  weightBased: boolean;
  description: string;
  image: string;
}

export interface SeafoodSpeciesIntel {
  id: string;
  nameEn: string;
  nameTa: string;
  scientificName: string;
  habitat: string;
  biology: string;
  cookingMethods: string[];
  tamilRecipe: string;
  storageGuidance: string;
  allergenNotice: string;
  ediblePortionNote: string;
  nutritionPer100gRaw: {
    calories: number;
    proteinG: number;
    fatG: number;
    omega3Mg: number;
    vitaminD_IU: number;
    seleniumMcg: number;
    sodiumMg: number;
  };
  cookedAdjustmentFactor: number;
  sourceCitation: string;
  image: string;
}

export interface SubscriptionPlan {
  id: "starter" | "professional" | "elite";
  name: string;
  priceMonthlyINR: number;
  badge?: string;
  tagline: string;
  features: string[];
  highlighted?: boolean;
}

export interface TvDevice {
  id: string;
  name: string;
  branch: string;
  resolution: string;
  status: "online" | "cached_offline";
  activePlaylist: string;
  lastHeartbeat: string;
  uptimePercent: number;
}

export interface DemoOrder {
  id: string;
  customerName: string;
  phoneMasked: string;
  itemsSummary: string;
  estimatedTotalINR: number;
  finalWeightedTotalINR?: number;
  weighingApprovalRequired: boolean;
  weighingApproved: boolean;
  fulfillment: "Pickup" | "Delivery";
  paymentMethod: "Cash on Pickup" | "UPI (Demo)" | "Card (Demo)";
  status: "Pending Weighing" | "Awaiting Approval" | "Ready" | "Completed";
  placedAt: string;
}

export const DEMO_SHOPS = [
  {
    slug: "marina-fresh-catch",
    name: "Marina Fresh Catch",
    branch: "Kasimedu Harbour & Besant Nagar, Chennai",
    city: "Chennai, Tamil Nadu",
    hours: "6:00 AM – 9:30 PM",
    phone: "+91 44 2491 0042 (Demo)",
    plan: "Professional",
    rating: "4.9",
  },
  {
    slug: "bay-harbor-tuticorin",
    name: "Bay Harbor Seafoods",
    branch: "Thoothukudi Pearl Coast Flagship",
    city: "Tuticorin, Tamil Nadu",
    hours: "5:45 AM – 9:00 PM",
    phone: "+91 461 232 0198 (Demo)",
    plan: "Elite",
    rating: "4.8",
  },
];

export const SEAFOOD_CATALOG: SeafoodProduct[] = [
  {
    id: "vanjaram-steaks",
    sku: "FV-TN-001",
    nameEn: "Seer Fish (Kingfish Steaks)",
    nameTa: "வஞ்சரம் மீன் (Vanjaram)",
    scientificName: "Scomberomorus commerson",
    category: "Steaks & Fillets",
    pricePerKg: 1180,
    compareAtPerKg: 1290,
    stockKg: 34.5,
    status: "in_stock",
    catchOrigin: "Kasimedu Coastal Fleet, Chennai",
    cutOptions: ["Center-Cut Steaks", "Curry Cubes", "Whole Cleaned"],
    weightBased: true,
    description:
      "Firm, buttery wild-caught Seer Fish steaks cut fresh to order on chilled stainless tables. Ideal for Tawa fry and Tamil Meen Kulambu.",
    image: "/images/seer-fish.webp",
  },
  {
    id: "silver-pomfret",
    sku: "FV-TN-002",
    nameEn: "White Silver Pomfret",
    nameTa: "வெள்ளை வாவல் (Vellai Vaval)",
    scientificName: "Pampus argenteus",
    category: "Whole Catch",
    pricePerKg: 1340,
    compareAtPerKg: 1450,
    stockKg: 14.0,
    status: "in_stock",
    catchOrigin: "Rameswaram Palk Bay",
    cutOptions: ["Whole Scored (Fry)", "Curry Cut", "Fillet"],
    weightBased: true,
    description:
      "Delicate, single-bone coastal Silver Pomfret prized across South Indian kitchens for crisp pan-searing and mild coconut curries.",
    image: "/images/pomfret-crab.webp",
  },
  {
    id: "jumbo-tiger-prawns",
    sku: "FV-TN-003",
    nameEn: "Wild Jumbo Tiger Prawns",
    nameTa: "கருப்பு வரி இறால் (Karuvadu/Tiger Prawn)",
    scientificName: "Penaeus monodon",
    category: "Prawns & Crabs",
    pricePerKg: 890,
    compareAtPerKg: 980,
    stockKg: 6.5,
    status: "low_stock",
    catchOrigin: "Nagapattinam Coast",
    cutOptions: ["Deveined & Tail-On", "Shell-On Whole", "Peeled Clean"],
    weightBased: true,
    description:
      "Sweet, firm-textured wild Tiger Prawns cleaned in chilled RO water. High yield for prawn masala, grills, and coastal biriyani.",
    image: "/images/prawns-snapper.webp",
  },
  {
    id: "red-snapper-sankara",
    sku: "FV-TN-004",
    nameEn: "Coastal Red Snapper",
    nameTa: "சங்கரா மீன் (Sankara)",
    scientificName: "Lutjanus campechanus",
    category: "Seawater Fish",
    pricePerKg: 620,
    stockKg: 42.0,
    status: "in_stock",
    catchOrigin: "Tuticorin Deep Reef",
    cutOptions: ["Curry Pieces", "Whole Gutted", "Skin-On Fillet"],
    weightBased: true,
    description:
      "Vibrant coral-pink reef snapper with clean, sweet white flakes. A staple everyday catch for Chennai & Madurai homes.",
    image: "/images/prawns-snapper.webp",
  },
  {
    id: "blue-swimmer-crab",
    sku: "FV-TN-005",
    nameEn: "Blue Swimmer Crab",
    nameTa: "நீலக்கால் நண்டு (Nandu)",
    scientificName: "Portunus pelagicus",
    category: "Prawns & Crabs",
    pricePerKg: 740,
    stockKg: 4.2,
    status: "low_stock",
    catchOrigin: "Palk Strait Morning Landing",
    cutOptions: ["Halved & Cleaned", "Whole Live/Chilled"],
    weightBased: true,
    description:
      "Sweet-fleshed coastal Blue Swimmer Crabs ideal for Chettinad Nandu Masala and pepper roast.",
    image: "/images/pomfret-crab.webp",
  },
  {
    id: "yellowfin-tuna-kera",
    sku: "FV-TN-006",
    nameEn: "Yellowfin Tuna Loin",
    nameTa: "சூரை / கேரா மீன் (Soorai)",
    scientificName: "Thunnus albacares",
    category: "Steaks & Fillets",
    pricePerKg: 540,
    stockKg: 0,
    status: "out_of_stock",
    catchOrigin: "Kanyakumari Deep Sea",
    cutOptions: ["Sashimi-Trimmed Loin", "Steak Cuts"],
    weightBased: true,
    description:
      "Lean, high-protein oceanic Tuna loin. Next vessel landing scheduled at 5:30 AM — live stock alerts enabled.",
    image: "/images/seer-fish.webp",
  },
];

export const SEAFOOD_INTEL_SPECIES: SeafoodSpeciesIntel[] = [
  {
    id: "vanjaram",
    nameEn: "Indo-Pacific King Mackerel (Seer Fish)",
    nameTa: "வஞ்சரம் (Vanjaram)",
    scientificName: "Scomberomorus commerson",
    habitat: "Pelagic coastal waters across the Bay of Bengal, Gulf of Mannar & Indian Ocean (10–70m depth).",
    biology:
      "Fast-swimming predatory mackerel with dense, low-pin-bone white muscle fibers and natural marine lipid marbling.",
    cookingMethods: ["Cast-iron Tawa Sear", "Meen Kulambu Simmer", "Banana-leaf Steam"],
    tamilRecipe:
      "Chettinad Vanjaram Varuval: Marinate 2cm steaks in shallots, crushed black pepper, turmeric, fennel, and cold-pressed gingelly oil; sear 3 mins per side.",
    storageGuidance:
      "Keep between 0°C and 2°C over flaked ice in perforated trays. Use within 36 hours fresh or vacuum-seal at -18°C.",
    allergenNotice: "Finfish allergen (Tropomyosin/Parvalbumin). Cross-contact precautions apply in shared cutting counters.",
    ediblePortionNote: "Center-cut steaks yield ~78% edible flesh excluding center spine & skin.",
    nutritionPer100gRaw: {
      calories: 134,
      proteinG: 20.4,
      fatG: 5.2,
      omega3Mg: 980,
      vitaminD_IU: 290,
      seleniumMcg: 36.5,
      sodiumMg: 59,
    },
    cookedAdjustmentFactor: 1.18,
    sourceCitation: "ICMR-NIN Indian Food Composition Tables (IFCT 2017) & USDA FoodData Central Ref. 15051 (Verified Demo Dataset)",
    image: "/images/seer-fish.webp",
  },
  {
    id: "pomfret",
    nameEn: "Silver Pomfret",
    nameTa: "வெள்ளை வாவல் (Vellai Vaval)",
    scientificName: "Pampus argenteus",
    habitat: "Muddy and sandy coastal shelves of the Indo-West Pacific & Coromandel Coast.",
    biology:
      "Deep-bodied flatfish with fine silvery scales, delicate collagen structure, and mild sweet marine flavor.",
    cookingMethods: ["Whole Scored Pan Fry", "Coconut Tamarind Curry", "Tandoor Grill"],
    tamilRecipe:
      "Coromandel Vaval Roast: Score both flanks diagonally, coat with Kashmiri chilli, curry leaf paste, and lemon; shallow-fry in coconut oil.",
    storageGuidance:
      "Highly delicate skin — wrap in parchment over crushed ice (0–2°C) and consume within 24–30 hours.",
    allergenNotice: "Finfish allergen.",
    ediblePortionNote: "Whole gutted pomfret yields ~64% edible portion after head & central bone.",
    nutritionPer100gRaw: {
      calories: 121,
      proteinG: 19.1,
      fatG: 4.3,
      omega3Mg: 740,
      vitaminD_IU: 185,
      seleniumMcg: 34.0,
      sodiumMg: 68,
    },
    cookedAdjustmentFactor: 1.16,
    sourceCitation: "ICMR-NIN IFCT 2017 & FAO Marine Finfish Reference (Verified Demo Dataset)",
    image: "/images/pomfret-crab.webp",
  },
  {
    id: "tiger-prawn",
    nameEn: "Giant Tiger Prawn",
    nameTa: "கருப்பு வரி இறால் (Tiger Prawn)",
    scientificName: "Penaeus monodon",
    habitat: "Estuarine and coastal marine waters of Tamil Nadu, Palk Bay & Andhra coast.",
    biology:
      "Largest commercial penaeid prawn species, recognized by dark-amber carapace bands and firm sweet tail muscle.",
    cookingMethods: ["Quick High-Heat Garlic Butter", "Pepper Thokku", "Charcoal Skewer"],
    tamilRecipe:
      "Thoothukudi Eral Thokku: Slow-caramelize small onions and tomatoes with freshly ground pepper-cumin, toss deveined prawns for 4 minutes.",
    storageGuidance:
      "Devein before chilling if holding >12 hours; store at 0–2°C in sealed food-grade containers.",
    allergenNotice: "Crustacean shellfish allergen — strict allergen labeling required on storefronts & POS receipts.",
    ediblePortionNote: "Shell-on prawns yield ~55–60% edible tail meat; deveined tail-on yields ~85%.",
    nutritionPer100gRaw: {
      calories: 85,
      proteinG: 18.6,
      fatG: 0.9,
      omega3Mg: 310,
      vitaminD_IU: 12,
      seleniumMcg: 38.0,
      sodiumMg: 148,
    },
    cookedAdjustmentFactor: 1.24,
    sourceCitation: "USDA FoodData Central Ref. 15149 & CIFT India Reference (Verified Demo Dataset)",
    image: "/images/prawns-snapper.webp",
  },
];

export const PRICING_PLANS: SubscriptionPlan[] = [
  {
    id: "starter",
    name: "Starter",
    priceMonthlyINR: 499,
    tagline: "Essential digital storefront & catalog for single-location seafood shops.",
    features: [
      "Unique QR storefront (fissofish.vercel.app/s/your-shop)",
      "Shop profile, timings & branding",
      "Live seafood catalog with stock badges",
      "Weight-based pricing (250g, 500g, 1kg, custom)",
      "Basic offers, festive discounts & view stats",
    ],
  },
  {
    id: "professional",
    name: "Professional",
    priceMonthlyINR: 999,
    badge: "Most Popular",
    highlighted: true,
    tagline: "Complete retail OS with smart inventory, orders, POS & 1 connected TV screen.",
    features: [
      "Everything in Starter",
      "Real-time inventory & low-stock alerts",
      "Order management + final-weight approval flow",
      "1 connected Fisso TV digital signage screen",
      "Advertisement scheduling & limited AI ad credits",
      "Advanced revenue vs enquiry analytics",
    ],
  },
  {
    id: "elite",
    name: "Elite",
    priceMonthlyINR: 1999,
    tagline: "Multi-branch seafood command center with multi-TV fleet & team access.",
    features: [
      "Everything in Professional",
      "Multiple TV screens across branches",
      "Higher monthly AI Ad Studio credits (Tamil & English)",
      "Multi-branch reporting & margin intelligence",
      "Multiple staff & cashier accounts with audit logs",
      "Priority onboarding & dedicated support",
    ],
  },
];

export const DEMO_TV_DEVICES: TvDevice[] = [
  {
    id: "TV-CHN-01",
    name: "Kasimedu Counter Display 55\"",
    branch: "Besant Nagar Flagship",
    resolution: "3840 × 2160 (4K UHD)",
    status: "online",
    activePlaylist: "Morning Vanjaram & Pomfret Specials",
    lastHeartbeat: "14s ago",
    uptimePercent: 99.6,
  },
  {
    id: "TV-CHN-02",
    name: "Entrance QR Promo Screen 43\"",
    branch: "Besant Nagar Flagship",
    resolution: "1920 × 1080 (FHD)",
    status: "online",
    activePlaylist: "Weekend Prawn Combo + QR Scan",
    lastHeartbeat: "28s ago",
    uptimePercent: 99.2,
  },
  {
    id: "TV-TUT-01",
    name: "Harbour Cold-Room Wall 50\"",
    branch: "Tuticorin Branch",
    resolution: "3840 × 2160 (4K UHD)",
    status: "cached_offline",
    activePlaylist: "Offline Cached Morning Loop",
    lastHeartbeat: "6m ago (Local Cache Active)",
    uptimePercent: 97.4,
  },
];

export const DEMO_ORDERS: DemoOrder[] = [
  {
    id: "ORD-8421",
    customerName: "Aravind Subramanian",
    phoneMasked: "+91 9840• ••214",
    itemsSummary: "Seer Fish Steaks (1 kg) + Silver Pomfret (500 g)",
    estimatedTotalINR: 1850,
    finalWeightedTotalINR: 1924,
    weighingApprovalRequired: true,
    weighingApproved: false,
    fulfillment: "Pickup",
    paymentMethod: "Cash on Pickup",
    status: "Awaiting Approval",
    placedAt: "10:18 AM",
  },
  {
    id: "ORD-8420",
    customerName: "Priya Narayanan",
    phoneMasked: "+91 9841• ••891",
    itemsSummary: "Jumbo Tiger Prawns (750 g, Deveined)",
    estimatedTotalINR: 668,
    finalWeightedTotalINR: 668,
    weighingApprovalRequired: false,
    weighingApproved: true,
    fulfillment: "Delivery",
    paymentMethod: "UPI (Demo)",
    status: "Ready",
    placedAt: "09:52 AM",
  },
  {
    id: "ORD-8419",
    customerName: "Karthik Sundaram",
    phoneMasked: "+91 9443• ••509",
    itemsSummary: "Red Snapper Curry Cut (1.5 kg)",
    estimatedTotalINR: 930,
    finalWeightedTotalINR: 912,
    weighingApprovalRequired: true,
    weighingApproved: true,
    fulfillment: "Pickup",
    paymentMethod: "Cash on Pickup",
    status: "Completed",
    placedAt: "09:10 AM",
  },
  {
    id: "ORD-8418",
    customerName: "Meenakshi Restaurant",
    phoneMasked: "+91 9790• ••330",
    itemsSummary: "Seer Fish Steaks (4 kg) + Blue Swimmer Crab (2 kg)",
    estimatedTotalINR: 6200,
    weighingApprovalRequired: true,
    weighingApproved: false,
    fulfillment: "Delivery",
    paymentMethod: "UPI (Demo)",
    status: "Pending Weighing",
    placedAt: "08:44 AM",
  },
];

export const REVENUE_SERIES_DEMO = [
  { day: "Mon", salesINR: 18400, enquiries: 64 },
  { day: "Tue", salesINR: 21200, enquiries: 78 },
  { day: "Wed", salesINR: 24900, enquiries: 92 },
  { day: "Thu", salesINR: 22600, enquiries: 85 },
  { day: "Fri", salesINR: 31800, enquiries: 118 },
  { day: "Sat", salesINR: 46500, enquiries: 168 },
  { day: "Sun", salesINR: 54200, enquiries: 194 },
];
