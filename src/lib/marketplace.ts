import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { unstable_cache } from "next/cache";
import { getDataPath } from "./data-dir";
import { FishLibraryItem, MarketplaceState } from "./marketplace-types";
import {
  computeShopAvailability,
  DEFAULT_OPERATING_HOURS,
} from "./shop-availability";
import { createDefaultShopSlots } from "./time-slots";
import { normalizeIndianMobile } from "./phone";
import { resolveServerSecret } from "./server-secrets";
import {
  isNeonConfigured,
  mutateNeonMarketplaceState,
  readNeonMarketplaceState,
  writeNeonMarketplaceState,
} from "./neon-db";
import {
  filterAddressesForCustomer,
  filterOrdersForCustomer,
  filterSubscriptionsForCustomer,
  getCustomerSession,
} from "./customer-session";

export * from "./marketplace-types";

export const UUID_RE =
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$/;

export function isUuid(v: unknown): v is string {
  return typeof v === "string" && UUID_RE.test(v);
}

function toWebpImageUrl(url: string | undefined): string {
  if (!url) return "/images/seer-fish.webp";
  if (url.startsWith("/images/") && url.endsWith(".jpg")) {
    return url.replace(/\.jpg$/, ".webp");
  }
  return url;
}

export function signBillAccessToken(orderId: string, invoiceNumber: string): string {
  const secret = resolveServerSecret("bill-link", [
    process.env.BILL_TOKEN_SECRET,
    process.env.CUSTOMER_SESSION_SECRET,
    process.env.DATABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
  ]);
  return crypto
    .createHmac("sha256", secret)
    .update(`${orderId}:${invoiceNumber.toUpperCase()}`)
    .digest("hex")
    .slice(0, 24);
}

export function verifyBillAccessToken(
  orderId: string,
  invoiceNumber: string,
  token: string
): boolean {
  if (!token) return false;
  const expected = signBillAccessToken(orderId, invoiceNumber);
  const a = Buffer.from(expected);
  const b = Buffer.from(token.trim());
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${hash}`;
}

export function verifyPassword(
  password: string,
  storedHash: string
): { valid: boolean; needsRehash: boolean } {
  if (!password || !storedHash) return { valid: false, needsRehash: false };
  if (storedHash.startsWith("scrypt:")) {
    const parts = storedHash.split(":");
    if (parts.length !== 3) return { valid: false, needsRehash: false };
    const [, salt, hex] = parts;
    if (!salt || !hex) return { valid: false, needsRehash: false };
    const computed = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(hex, "hex");
    const valid =
      computed.length === expected.length && crypto.timingSafeEqual(computed, expected);
    return { valid, needsRehash: false };
  }
  // Legacy single-salt SHA-256 fallback (auto-upgraded to scrypt on login)
  const legacy = crypto.createHash("sha256").update(`fv-salt:${password}`).digest("hex");
  const a = Buffer.from(legacy);
  const b = Buffer.from(storedHash);
  const valid = a.length === b.length && crypto.timingSafeEqual(a, b);
  return { valid, needsRehash: valid };
}

const SHOP_MARINA = "11111111-1111-4111-8111-000000000001";
const SHOP_CAUVERY = "11111111-1111-4111-8111-000000000002";
const SHOP_PEARL = "11111111-1111-4111-8111-000000000003";
const SHOP_BAY = "11111111-1111-4111-8111-000000000004";

const INITIAL_MARKETPLACE: MarketplaceState = {
  updatedAt: new Date().toISOString(),
  shops: [
    {
      id: SHOP_MARINA,
      slug: "marina-fresh-catch",
      name: "Marina Fresh Catch",
      tagline: "Zero-chemical coastal & dam catch cut fresh to order",
      specialty: "Dam Fish • Sea Fish • Hygienic Cut",
      specialistType: "both",
      coverImage: "/images/seer-fish.webp",
      address: "24 Elliot's Beach Road, Besant Nagar, Chennai 600090",
      landmark: "Opp. Karl Schmidt Memorial",
      city: "Chennai",
      pincode: "600090",
      lat: 13.0002,
      lng: 80.2668,
      mapsUrl: "https://maps.google.com/?q=13.0002,80.2668",
      phone: "+91 98401 22410",
      whatsapp: "919840122410",
      fssaiNumber: "12426008001942",
      gstNumber: "33AABFM4812K1Z5",
      upiId: "marinafresh@okicici",
      upiPayeeName: "Marina Fresh Catch Seafoods",
      upiBankNote: "ICICI Bank • Besant Nagar Branch",
      upiEnabled: true,
      razorpayEnabled: false,
      razorpayMode: "test",
      codEnabled: true,
      codMaxLimit: 2500,
      accentColor: "#FC8019",
      hours: "6:00 AM – 9:30 PM",
      isOpen: true,
      deliveryEnabled: true,
      isVerified: false,
      isSample: true,
      hourlySlotCap: 12,
      rating: 4.8,
      reviewCount: 342,
      maxDeliveryRadiusKm: 12,
      deliveryBaseFee: 25,
      deliveryPerKmFee: 8,
      freeDeliveryMinBill: 699,
      expressEtaNote: "22–32 mins insulated chill-box delivery",
      slotTimings: "Morning 6–9 AM • Evening 5–8 PM",
    },
    {
      id: SHOP_CAUVERY,
      slug: "cauvery-dam-fresh",
      name: "Cauvery Dam Fresh",
      tagline: "Daily reservoir Rohu, Catla & live-chilled Viral",
      specialty: "Dam Fish Specialist • Curry Cut • Boneless",
      specialistType: "dam",
      coverImage: "/images/dam-fish-rohu.webp",
      address: "118 Lattice Bridge Road, Adyar, Chennai 600020",
      landmark: "Near Adyar Bakery Signal",
      city: "Chennai",
      pincode: "600020",
      lat: 13.0067,
      lng: 80.2571,
      mapsUrl: "https://maps.google.com/?q=13.0067,80.2571",
      phone: "+91 98407 88912",
      whatsapp: "919840788912",
      fssaiNumber: "12426008002118",
      upiId: "cauverydam@okhdfcbank",
      upiPayeeName: "Cauvery Dam Fresh Aqua",
      upiBankNote: "HDFC Bank • Adyar",
      upiEnabled: true,
      razorpayEnabled: false,
      razorpayMode: "test",
      codEnabled: true,
      codMaxLimit: 2000,
      accentColor: "#0F766E",
      hours: "5:45 AM – 9:00 PM",
      isOpen: true,
      deliveryEnabled: true,
      isVerified: false,
      isSample: true,
      hourlySlotCap: 12,
      rating: 4.7,
      reviewCount: 218,
      maxDeliveryRadiusKm: 10,
      deliveryBaseFee: 20,
      deliveryPerKmFee: 7,
      freeDeliveryMinBill: 599,
      expressEtaNote: "25–35 mins direct reservoir chill pack",
      slotTimings: "Morning 6–9 AM • Evening 5–8 PM",
    },
    {
      id: SHOP_PEARL,
      slug: "pearl-coast-seafoods",
      name: "Pearl Coast Seafoods",
      tagline: "Direct Kasimedu & Tuticorin boat-landed marine catch",
      specialty: "Sea Fish Specialist • Prawns & Crabs • Steaks",
      specialistType: "sea",
      coverImage: "/images/pomfret-crab.webp",
      address: "42 Kutchery Road, Mylapore, Chennai 600004",
      landmark: "Next to Kapaleeshwarar Tank East",
      city: "Chennai",
      pincode: "600004",
      lat: 13.0338,
      lng: 80.2687,
      mapsUrl: "https://maps.google.com/?q=13.0338,80.2687",
      phone: "+91 94440 55109",
      whatsapp: "919444055109",
      fssaiNumber: "12426008003405",
      upiId: "pearlcoast@ybl",
      upiPayeeName: "Pearl Coast Seafoods",
      upiBankNote: "Yes Bank • Mylapore",
      upiEnabled: true,
      razorpayEnabled: false,
      razorpayMode: "test",
      codEnabled: true,
      codMaxLimit: 3000,
      accentColor: "#0F2942",
      hours: "6:00 AM – 10:00 PM",
      isOpen: true,
      deliveryEnabled: true,
      isVerified: false,
      isSample: true,
      hourlySlotCap: 14,
      rating: 4.9,
      reviewCount: 419,
      maxDeliveryRadiusKm: 14,
      deliveryBaseFee: 29,
      deliveryPerKmFee: 9,
      freeDeliveryMinBill: 799,
      expressEtaNote: "25–40 mins coastal ice-sealed delivery",
      slotTimings: "Morning 6–9:30 AM • Evening 5–8:30 PM",
    },
    {
      id: SHOP_BAY,
      slug: "bay-harbour-mart",
      name: "Bay Harbour Fish Mart",
      tagline: "Cleaned, weighed & sealed in 20 minutes",
      specialty: "Dam Fish • Sea Fish • Fry Slices",
      specialistType: "both",
      coverImage: "/images/prawns-snapper.webp",
      address: "19 Bypass Road, Velachery, Chennai 600042",
      landmark: "Opp. Grand Square Mall",
      city: "Chennai",
      pincode: "600042",
      lat: 12.9792,
      lng: 80.2209,
      mapsUrl: "https://maps.google.com/?q=12.9792,80.2209",
      phone: "+91 97909 44218",
      whatsapp: "919790944218",
      fssaiNumber: "12426008004811",
      upiId: "bayharbour@oksbi",
      upiPayeeName: "Bay Harbour Fish Mart",
      upiBankNote: "SBI • Velachery Main",
      upiEnabled: true,
      razorpayEnabled: false,
      razorpayMode: "test",
      codEnabled: true,
      codMaxLimit: 2500,
      accentColor: "#FC8019",
      hours: "6:30 AM – 9:30 PM",
      isOpen: true,
      deliveryEnabled: false,
      isVerified: false,
      isSample: true,
      hourlySlotCap: 10,
      rating: 4.6,
      reviewCount: 164,
      maxDeliveryRadiusKm: 11,
      deliveryBaseFee: 20,
      deliveryPerKmFee: 8,
      freeDeliveryMinBill: 599,
      expressEtaNote: "20–30 mins hygienic pack delivery",
      slotTimings: "Morning 6:30–9:30 AM • Evening 5–8 PM",
    },
  ],
  products: [
    {
      id: "22222222-1111-4111-8111-000000000001",
      shopId: SHOP_MARINA,
      name: "Vanjaram (Seer Fish)",
      tamilName: "வஞ்சரம் மீன்",
      waterType: "SEA FISH",
      categoryTags: ["Sea Fish", "Fry Slices", "Curry Cut"],
      catchOrigin: "Kasimedu / Tuticorin Coastal Catch",
      caughtTimeNote: "Caught Today 5:15 AM • 0–4°C Ice-Packed • Zero Chemicals",
      pricePerKg: 1180,
      stockGrams: 28000,
      inStock: true,
      caughtToday: true,
      rating: 4.9,
      ratingCount: 148,
      description: "Firm, single-bone center-cut steaks cut fresh over chilled steel counters.",
      cutOptions: ["Fry Slices", "Curry Cut", "Boneless Cubes"],
      imageUrl: "/images/seer-fish.webp",
    },
    {
      id: "22222222-1111-4111-8111-000000000002",
      shopId: SHOP_MARINA,
      name: "Rohu (Dam Fresh)",
      tamilName: "ரோகு மீன்",
      waterType: "DAM FISH",
      categoryTags: ["Dam Fish", "Curry Cut", "Fry Slices", "Whole Cleaned"],
      catchOrigin: "Mettur / Aliyar Dam Reservoir",
      caughtTimeNote: "Harvested 5:30 AM • 0–4°C Chilled • Zero Formalin",
      pricePerKg: 360,
      stockGrams: 24000,
      inStock: true,
      caughtToday: true,
      rating: 4.7,
      ratingCount: 94,
      description: "Daily Mettur reservoir Rohu cleaned in RO water, ideal for kulambu & tawa fry.",
      cutOptions: ["Curry Cut", "Fry Slices", "Whole Cleaned"],
      imageUrl: "/images/dam-fish-rohu.webp",
    },
    {
      id: "22222222-1111-4111-8111-000000000007",
      shopId: SHOP_MARINA,
      name: "Chennai Masala Marinated Seer Steaks",
      tamilName: "மசாலா வஞ்சரம் (Ready-to-Cook)",
      waterType: "SEA FISH",
      categoryTags: ["Sea Fish", "Marinated Packs", "Fry Slices"],
      catchOrigin: "Kasimedu Coastal Boat + Fresh Stone-Ground Spice Coat",
      caughtTimeNote: "Ready-to-Cook 0–4°C Vacuum Pack • Pan-Fry in 6 Mins",
      pricePerKg: 1290,
      stockGrams: 2500,
      inStock: true,
      caughtToday: true,
      isMarinated: true,
      rating: 4.9,
      ratingCount: 61,
      description: "Chef-marinated Vanjaram steaks coated in cold-pressed gingelly oil, shallots & pepper.",
      cutOptions: ["Ready-to-Fry Marinated", "Chettinad Spicy Coat"],
      imageUrl: "/images/fish-fillets-cut.webp",
    },
    {
      id: "22222222-1111-4111-8111-000000000003",
      shopId: SHOP_MARINA,
      name: "Catla",
      tamilName: "கட்லா",
      waterType: "DAM FISH",
      categoryTags: ["Dam Fish", "Curry Cut", "Whole Cleaned"],
      pricePerKg: 400,
      stockGrams: 18000,
      inStock: true,
      caughtToday: true,
      rating: 4.8,
      ratingCount: 76,
      description: "Meaty freshwater Catla cuts with rich traditional flavor and zero preservatives.",
      cutOptions: ["Curry Cut", "Fry Slices", "Whole Cleaned"],
      imageUrl: "/images/dam-fish-rohu.webp",
    },
    {
      id: "22222222-1111-4111-8111-000000000004",
      shopId: SHOP_MARINA,
      name: "Murrel (Viral)",
      tamilName: "விரால் மீன்",
      waterType: "DAM FISH",
      categoryTags: ["Dam Fish", "Boneless Fillets", "Curry Cut"],
      pricePerKg: 650,
      stockGrams: 12000,
      inStock: true,
      caughtToday: true,
      rating: 4.8,
      ratingCount: 83,
      description: "Tender, boneless-friendly Murrel steaks prized for Tamil pepper varuval.",
      cutOptions: ["Boneless Fillets", "Curry Cut", "Fry Slices"],
      imageUrl: "/images/fish-fillets-cut.webp",
    },
    {
      id: "22222222-1111-4111-8111-000000000005",
      shopId: SHOP_MARINA,
      name: "White Silver Pomfret",
      tamilName: "வெள்ளை வாவல்",
      waterType: "SEA FISH",
      categoryTags: ["Sea Fish", "Whole Cleaned", "Fry Slices"],
      pricePerKg: 1320,
      stockGrams: 14000,
      inStock: true,
      caughtToday: true,
      rating: 4.9,
      ratingCount: 112,
      description: "Sweet, delicate Palk Bay Silver Pomfret scored and cleaned for pan roasting.",
      cutOptions: ["Whole Cleaned", "Fry Slices", "Curry Cut"],
      imageUrl: "/images/pomfret-crab.webp",
    },
    {
      id: "22222222-1111-4111-8111-000000000006",
      shopId: SHOP_MARINA,
      name: "Jumbo Tiger Prawns",
      tamilName: "வரி இறால்",
      waterType: "SEA FISH",
      categoryTags: ["Sea Fish", "Prawns & Crabs", "Boneless Fillets"],
      pricePerKg: 880,
      stockGrams: 15000,
      inStock: true,
      caughtToday: true,
      rating: 4.8,
      ratingCount: 129,
      description: "Deveined, tail-on wild Tiger Prawns packed in food-grade ice pouches.",
      cutOptions: ["Deveined Tail-On", "Peeled & Cleaned", "Shell-On Whole"],
      imageUrl: "/images/prawns-snapper.webp",
    },
    {
      id: "22222222-2222-4222-8222-000000000001",
      shopId: SHOP_CAUVERY,
      name: "Rohu Curry Cut",
      tamilName: "ரோகு கறி துண்டுகள்",
      waterType: "DAM FISH",
      categoryTags: ["Dam Fish", "Curry Cut"],
      pricePerKg: 340,
      stockGrams: 30000,
      inStock: true,
      caughtToday: true,
      rating: 4.8,
      ratingCount: 108,
      description: "Freshwater Rohu trimmed into even curry-ready pieces with head & tail options.",
      cutOptions: ["Curry Cut", "Fry Slices", "Whole Cleaned"],
      imageUrl: "/images/dam-fish-rohu.webp",
    },
    {
      id: "22222222-2222-4222-8222-000000000002",
      shopId: SHOP_CAUVERY,
      name: "Tilapia Boneless Fillets",
      tamilName: "திலாப்பியா ஃபில்லட்",
      waterType: "DAM FISH",
      categoryTags: ["Dam Fish", "Boneless Fillets", "Fry Slices"],
      pricePerKg: 420,
      stockGrams: 16000,
      inStock: true,
      caughtToday: true,
      rating: 4.6,
      ratingCount: 64,
      description: "100% skinless, pin-bone-free Tilapia fillets ready for air-fryer or pan sear.",
      cutOptions: ["Boneless Fillets", "Finger Strips", "Whole Cleaned"],
      imageUrl: "/images/fish-fillets-cut.webp",
    },
    {
      id: "22222222-2222-4222-8222-000000000003",
      shopId: SHOP_CAUVERY,
      name: "Catla Family Pack",
      tamilName: "கட்லா மீன்",
      waterType: "DAM FISH",
      categoryTags: ["Dam Fish", "Curry Cut", "Whole Cleaned"],
      pricePerKg: 390,
      stockGrams: 22000,
      inStock: true,
      caughtToday: true,
      rating: 4.7,
      ratingCount: 72,
      description: "Harvested this morning from Mettur waters, custom-cut to your preference.",
      cutOptions: ["Curry Cut", "Fry Slices", "Whole Cleaned"],
      imageUrl: "/images/dam-fish-rohu.webp",
    },
    {
      id: "22222222-3333-4333-8333-000000000001",
      shopId: SHOP_PEARL,
      name: "King Mackerel Steaks",
      tamilName: "நெய்மீன் / வஞ்சரம்",
      waterType: "SEA FISH",
      categoryTags: ["Sea Fish", "Fry Slices", "Curry Cut"],
      pricePerKg: 1120,
      stockGrams: 25000,
      inStock: true,
      caughtToday: true,
      rating: 4.9,
      ratingCount: 184,
      description: "Boat-fresh King Mackerel center steaks, crisp skin and high omega-3 richness.",
      cutOptions: ["Fry Slices", "Curry Cut", "Boneless Fillets"],
      imageUrl: "/images/seer-fish.webp",
    },
    {
      id: "22222222-3333-4333-8333-000000000002",
      shopId: SHOP_PEARL,
      name: "Blue Swimmer Crab",
      tamilName: "நீலக்கால் நண்டு",
      waterType: "SEA FISH",
      categoryTags: ["Sea Fish", "Prawns & Crabs"],
      pricePerKg: 740,
      stockGrams: 11000,
      inStock: true,
      caughtToday: true,
      rating: 4.8,
      ratingCount: 91,
      description: "Sweet-meat Palk Strait Blue Crabs cleaned, cracked & halved for masala roast.",
      cutOptions: ["Halved & Cleaned", "Whole Cleaned"],
      imageUrl: "/images/pomfret-crab.webp",
    },
    {
      id: "22222222-3333-4333-8333-000000000003",
      shopId: SHOP_PEARL,
      name: "Red Snapper (Sankara)",
      tamilName: "சங்கரா மீன்",
      waterType: "SEA FISH",
      categoryTags: ["Sea Fish", "Curry Cut", "Whole Cleaned"],
      pricePerKg: 610,
      stockGrams: 19000,
      inStock: true,
      caughtToday: true,
      rating: 4.8,
      ratingCount: 115,
      description: "Vibrant coastal reef Sankara ideal for Chennai-style tamarind fish curry.",
      cutOptions: ["Curry Cut", "Whole Cleaned", "Boneless Fillets"],
      imageUrl: "/images/prawns-snapper.webp",
    },
    {
      id: "22222222-4444-4444-8444-000000000001",
      shopId: SHOP_BAY,
      name: "Murrel Steaks (Viral)",
      tamilName: "விரால் துண்டுகள்",
      waterType: "DAM FISH",
      categoryTags: ["Dam Fish", "Fry Slices", "Boneless Fillets"],
      pricePerKg: 640,
      stockGrams: 14000,
      inStock: true,
      caughtToday: true,
      rating: 4.7,
      ratingCount: 57,
      description: "Clean boneless & steak-cut freshwater Viral delivered chilled in 25 mins.",
      cutOptions: ["Fry Slices", "Boneless Fillets", "Curry Cut"],
      imageUrl: "/images/fish-fillets-cut.webp",
    },
    {
      id: "22222222-4444-4444-8444-000000000002",
      shopId: SHOP_BAY,
      name: "Coastal Tiger Prawns",
      tamilName: "இறால்",
      waterType: "SEA FISH",
      categoryTags: ["Sea Fish", "Prawns & Crabs"],
      pricePerKg: 850,
      stockGrams: 13000,
      inStock: true,
      caughtToday: true,
      rating: 4.6,
      ratingCount: 68,
      description: "Deveined jumbo prawns weighed accurately before vacuum sealing.",
      cutOptions: ["Deveined Tail-On", "Peeled Clean"],
      imageUrl: "/images/prawns-snapper.webp",
    },
  ],
  offers: [
    {
      id: "33333333-1111-4111-8111-000000000001",
      shopId: SHOP_MARINA,
      title: "EARLY BIRD CATCH: 15% OFF",
      subtitle: "Valid on orders before 10:00 AM • Upto ₹120",
      couponCode: "EARLY15",
      discountType: "percent",
      discountValue: 15,
      maxDiscount: 120,
      minBillAmount: 499,
      timeWindow: "6:00 AM – 10:00 AM",
      active: true,
    },
    {
      id: "33333333-1111-4111-8111-000000000002",
      shopId: SHOP_CAUVERY,
      title: "FLAT ₹100 OFF on Bills Above ₹699",
      subtitle: "Fresh Dam Fish Feast • Auto-applied in Cart",
      couponCode: "DAM100",
      discountType: "flat",
      discountValue: 100,
      minBillAmount: 699,
      timeWindow: "All Day",
      active: true,
    },
    {
      id: "33333333-1111-4111-8111-000000000003",
      shopId: SHOP_PEARL,
      title: "FREE EXPRESS DELIVERY",
      subtitle: "Zero delivery fee on Today's Sea Catch above ₹599",
      couponCode: "FREEDEL",
      discountType: "free_delivery",
      discountValue: 100,
      minBillAmount: 599,
      timeWindow: "All Day",
      active: true,
    },
    {
      id: "33333333-1111-4111-8111-000000000004",
      shopId: SHOP_BAY,
      title: "WEEKEND CATCH: ₹75 OFF",
      subtitle: "Valid on Dam & Sea combos above ₹549",
      couponCode: "CATCH75",
      discountType: "flat",
      discountValue: 75,
      minBillAmount: 549,
      timeWindow: "All Day",
      active: true,
    },
  ],
  orders: [
    {
      id: "44444444-1111-4111-8111-000000000001",
      invoiceNumber: "FV-INV-2041",
      orderType: "Delivery",
      shopId: SHOP_MARINA,
      shopName: "Marina Fresh Catch",
      customerName: "Aravind Subramanian",
      customerPhone: "+91 98401 55214",
      deliveryAddress: "Flat 3B, 14 Kalakshetra Road, Thiruvanmiyur, Chennai",
      customerHouseNo: "Flat 3B, No. 14",
      customerStreet: "Kalakshetra Road, Thiruvanmiyur",
      customerLandmark: "Near Pamban Swamigal Temple",
      customerInstructions: "Ring bell twice; leave ice box at security if busy",
      customerAddressLabel: "Home",
      customerLat: 12.9876,
      customerLng: 80.2598,
      customerMapsUrl: "https://maps.google.com/?q=12.9876,80.2598",
      distanceKm: 2.4,
      detectedEtaMins: 25,
      deliverySlot: "Express Delivery",
      items: [
        {
          productId: "22222222-1111-4111-8111-000000000001",
          name: "Vanjaram (Seer Fish)",
          waterType: "SEA FISH",
          cutStyle: "Fry Slices",
          cleaningNote: "Medium steaks, skin-on",
          weightGrams: 500,
          estimatedNetGrams: 375,
          netYieldPercent: 75,
          ratePerKg: 1180,
          lineTotal: 590,
        },
        {
          productId: "22222222-1111-4111-8111-000000000002",
          name: "Rohu (Dam Fresh)",
          waterType: "DAM FISH",
          cutStyle: "Curry Cut",
          cleaningNote: "Include head & tail",
          weightGrams: 500,
          estimatedNetGrams: 360,
          netYieldPercent: 72,
          ratePerKg: 360,
          lineTotal: 180,
        },
      ],
      subtotal: 770,
      discountAmount: 116,
      appliedOfferCode: "EARLY15",
      deliveryFee: 0,
      gstAmount: 0,
      grandTotal: 654,
      paymentMethod: "UPI_QR",
      paymentStatus: "PAID",
      paymentLinkUrl: "upi://pay?pa=marinafresh@okicici&pn=Marina%20Fresh%20Catch&am=654&cu=INR&tn=FV-INV-2041",
      expectedAmountPaise: 65400,
      paidAmountPaise: 65400,
      utrNumber: "435109847211",
      claimedPaidAmount: 654,
      amountPaid: 654,
      verifiedBy: "Karthik (Marina Fresh Catch)",
      verifiedAt: new Date(Date.now() - 18 * 60000).toISOString(),
      orderStatus: "Cleaning & Cutting",
      createdAt: new Date(Date.now() - 25 * 60000).toISOString(),
    },
    {
      id: "44444444-1111-4111-8111-000000000002",
      invoiceNumber: "FV-INV-2042",
      orderType: "Delivery",
      shopId: SHOP_MARINA,
      shopName: "Marina Fresh Catch",
      customerName: "Meenakshi Sundaram",
      customerPhone: "+91 98409 33120",
      deliveryAddress: "12B, 4th Main Road, Besant Nagar, Chennai",
      customerHouseNo: "12B",
      customerStreet: "4th Main Road, Besant Nagar",
      customerLandmark: "Opp. Velankanni Church Arch",
      customerAddressLabel: "Home",
      customerLat: 13.0014,
      customerLng: 80.2689,
      customerMapsUrl: "https://maps.google.com/?q=13.0014,80.2689",
      distanceKm: 1.1,
      detectedEtaMins: 19,
      deliverySlot: "Express Delivery",
      items: [
        {
          productId: "22222222-1111-4111-8111-000000000006",
          name: "Jumbo Tiger Prawns",
          waterType: "SEA FISH",
          cutStyle: "Deveined Tail-On",
          cleaningNote: "Deveined & washed twice",
          weightGrams: 500,
          estimatedNetGrams: 325,
          netYieldPercent: 65,
          ratePerKg: 880,
          lineTotal: 440,
        },
      ],
      subtotal: 440,
      discountAmount: 0,
      deliveryFee: 26,
      gstAmount: 0,
      grandTotal: 466,
      paymentMethod: "UPI_QR",
      paymentStatus: "PENDING_VERIFICATION",
      paymentLinkUrl: "upi://pay?pa=marinafresh@okicici&pn=Marina%20Fresh%20Catch&am=466&cu=INR&tn=FV-INV-2042",
      expectedAmountPaise: 46600,
      paidAmountPaise: 0,
      utrNumber: "435199204518",
      claimedPaidAmount: 466,
      amountPaid: 0,
      paymentProofUrl: "/icons/customer-logo.png",
      orderStatus: "Order Received",
      createdAt: new Date(Date.now() - 8 * 60000).toISOString(),
    },
  ],
  reviews: [
    {
      id: "55555555-1111-4111-8111-000000000001",
      shopId: SHOP_MARINA,
      productId: "22222222-1111-4111-8111-000000000001",
      productName: "Vanjaram (Seer Fish)",
      customerName: "Priya Narayanan",
      rating: 5,
      tags: ["Super Fresh", "Clean Cut", "On-Time Delivery"],
      comment: "Center-cut Vanjaram steaks arrived chilled in 22 mins. Zero odour and neat fry slices.",
      verifiedBuyer: false,
      isSample: true,
      createdAt: "Today, 9:15 AM",
    },
    {
      id: "55555555-1111-4111-8111-000000000002",
      shopId: SHOP_CAUVERY,
      productId: "22222222-2222-4222-8222-000000000001",
      productName: "Rohu Curry Cut",
      customerName: "Senthil Kumar",
      rating: 5,
      tags: ["Super Fresh", "Clean Cut"],
      comment: "Authentic Dam Rohu with super clean curry pieces. Early-bird discount worked automatically.",
      verifiedBuyer: false,
      isSample: true,
      createdAt: "Yesterday",
    },
    {
      id: "55555555-1111-4111-8111-000000000003",
      shopId: SHOP_PEARL,
      productId: "22222222-3333-4333-8333-000000000002",
      productName: "Blue Swimmer Crab",
      customerName: "Deepa Krishnan",
      rating: 5,
      tags: ["Super Fresh", "On-Time Delivery"],
      comment: "Meaty blue crabs cleaned thoroughly and delivered right on time for Sunday lunch.",
      verifiedBuyer: false,
      isSample: true,
      createdAt: "2 days ago",
    },
  ],
  owners: [
    {
      id: "99999999-1111-4111-8111-000000000001",
      shopId: SHOP_MARINA,
      name: "Karthik (Marina Fresh Catch)",
      email: "owner@marinafresh.in",
      passwordHash: hashPassword(crypto.randomBytes(24).toString("hex")),
      role: "OWNER",
    },
    {
      id: "99999999-1111-4111-8111-000000000002",
      shopId: SHOP_CAUVERY,
      name: "Anand (Cauvery Dam Fresh)",
      email: "owner@cauverydam.in",
      passwordHash: hashPassword(crypto.randomBytes(24).toString("hex")),
      role: "OWNER",
    },
  ],
  staffMembers: [],
  addresses: [
    {
      id: "77777777-1111-4111-8111-000000000001",
      customerPhone: "+91 98401 55214",
      label: "Home",
      houseNo: "Flat 3B, No. 14",
      street: "Kalakshetra Road, Thiruvanmiyur",
      landmark: "Near Pamban Swamigal Temple",
      instructions: "Ring bell twice; leave with security if unreachable",
      fullAddress: "Flat 3B, No. 14, Kalakshetra Road, Thiruvanmiyur, Chennai",
      lat: 12.9876,
      lng: 80.2598,
      mapsUrl: "https://maps.google.com/?q=12.9876,80.2598",
      isDefault: true,
      createdAt: new Date().toISOString(),
    },
  ],
  paymentEvents: [
    {
      id: "88888888-1111-4111-8111-000000000001",
      orderId: "44444444-1111-4111-8111-000000000001",
      shopId: SHOP_MARINA,
      invoiceNumber: "FV-INV-2041",
      eventType: "manual_upi_verified",
      paymentMethod: "UPI_QR",
      status: "PAID",
      expectedAmountPaise: 65400,
      receivedAmountPaise: 65400,
      mismatchFlag: false,
      providerRef: "435109847211",
      actor: "Karthik (Marina Fresh Catch)",
      notes: "Exact ₹654 UPI transfer verified in bank app.",
      createdAt: new Date(Date.now() - 18 * 60000).toISOString(),
    },
    {
      id: "88888888-1111-4111-8111-000000000002",
      orderId: "44444444-1111-4111-8111-000000000002",
      shopId: SHOP_MARINA,
      invoiceNumber: "FV-INV-2042",
      eventType: "manual_upi_submitted",
      paymentMethod: "UPI_QR",
      status: "PENDING_VERIFICATION",
      expectedAmountPaise: 46600,
      receivedAmountPaise: 46600,
      mismatchFlag: false,
      providerRef: "435199204518",
      actor: "Meenakshi Sundaram",
      notes: "Customer submitted 12-digit UTR & screenshot awaiting owner confirmation.",
      createdAt: new Date(Date.now() - 8 * 60000).toISOString(),
    },
  ],
  deliverySettings: [
    {
      shopId: SHOP_MARINA,
      band1MaxKm: 2,
      band1Provider: "OWN_RIDER",
      band2MaxKm: 8,
      band2Waterfall: ["RAPIDO_PARCEL", "PORTER_2W", "SHIPROCKET_QUICK"],
      band2FallbackSeconds: 90,
      band3MaxKm: 15,
      band3Mode: "SCHEDULED_BATCH",
      providerMode: "MANUAL_SMART",
      feeMode: "SHOP_RATE",
      disableCodFor3pl: true,
      autoBookTrigger: "MANUAL",
      prepaidWalletBalance: 1850,
    },
  ],
  deliveryBookings: [
    {
      id: "90000000-1111-4111-8111-000000000001",
      orderId: "44444444-1111-4111-8111-000000000001",
      invoiceNumber: "FV-INV-2041",
      shopId: SHOP_MARINA,
      provider: "RAPIDO_PARCEL",
      bookingStatus: "RIDER_ASSIGNED",
      quotedFare: 48,
      finalFare: 48,
      pickupLat: 13.0002,
      pickupLng: 80.2668,
      pickupAddress: "24 Elliot's Beach Road, Besant Nagar, Chennai 600090",
      dropLat: 12.9876,
      dropLng: 80.2598,
      dropAddress: "Flat 3B, 14 Kalakshetra Road, Thiruvanmiyur, Chennai",
      riderName: "Suresh Babu",
      riderPhone: "+91 98404 77190",
      vehicleNumber: "TN 07 CT 4921",
      pickupOtp: "4812",
      dropOtp: "7394",
      externalBookingId: "RPD-984210",
      liveTrackingUrl: "https://rapido.bike/track/RPD-984210",
      sealedParcelPhotoUrl: "/images/fish-fillets-cut.webp",
      bookedAt: new Date(Date.now() - 12 * 60000).toISOString(),
    },
  ],
  deliveryEvents: [
    {
      id: "91000000-1111-4111-8111-000000000001",
      bookingId: "90000000-1111-4111-8111-000000000001",
      orderId: "44444444-1111-4111-8111-000000000001",
      shopId: SHOP_MARINA,
      provider: "RAPIDO_PARCEL",
      eventType: "rider_assigned",
      bookingStatus: "RIDER_ASSIGNED",
      notes: "Rider Suresh Babu (TN 07 CT 4921) assigned for 2.4 km insulated fish parcel.",
      createdAt: new Date(Date.now() - 10 * 60000).toISOString(),
    },
  ],
  wholesaleBatches: [
    {
      id: "92000000-1111-4111-8111-000000000001",
      shopId: SHOP_MARINA,
      batchDate: new Date().toISOString().slice(0, 10),
      fishName: "Vanjaram (Seer Fish)",
      boughtKg: 14,
      wholesaleCostPerKg: 760,
      icePackagingCost: 420,
      wastageKg: 0.8,
      createdAt: new Date().toISOString(),
    },
    {
      id: "92000000-1111-4111-8111-000000000002",
      shopId: SHOP_MARINA,
      batchDate: new Date().toISOString().slice(0, 10),
      fishName: "Rohu (Mettur Dam)",
      boughtKg: 20,
      wholesaleCostPerKg: 220,
      icePackagingCost: 180,
      wastageKg: 0.5,
      createdAt: new Date().toISOString(),
    },
  ],
  freshnessClaims: [],
  bulkInquiries: [
    {
      id: "93000000-1111-4111-8111-000000000001",
      shopId: SHOP_MARINA,
      businessName: "Anjappar Coastal Mess, Adyar",
      contactName: "Velmurugan",
      contactPhone: "+91 98412 66401",
      estimatedKg: 18,
      fishRequirements: "10 kg Vanjaram Curry Cut + 8 kg Sankara Fry Slices",
      eventDate: "This Sunday, 7:00 AM",
      status: "NEW",
      createdAt: new Date(Date.now() - 45 * 60000).toISOString(),
    },
  ],
  subscriptions: [
    {
      id: "94000000-1111-4111-8111-000000000001",
      shopId: SHOP_MARINA,
      customerName: "Aravind Subramanian",
      customerPhone: "+91 98401 55214",
      productId: "22222222-1111-4111-8111-000000000001",
      productName: "Vanjaram (Seer Fish)",
      cutStyle: "Fry Slices",
      weightGrams: 1000,
      frequency: "Every Sunday",
      discountPercent: 5,
      status: "ACTIVE",
      nextDeliveryDate: "Next Sunday • 7:00–8:30 AM",
      createdAt: new Date().toISOString(),
    },
  ],
  stockAlerts: [],
  fishLibrary: [
    {
      id: "lib-vanjaram",
      name: "Vanjaram (Seer Fish)",
      tamilName: "வஞ்சரம் (நெய்மீன்)",
      waterType: "SEA FISH",
      categoryTags: ["Sea Fish", "Fry Slices", "Curry Cut"],
      defaultCutOptions: ["Fry Slices", "Curry Cut", "Whole Cleaned"],
      suggestedPricePerKg: 1180,
      description: "Line-caught king seer fish steaks ideal for tawa fry and kulambu.",
      imageUrl: "/images/seer-fish.webp",
      status: "APPROVED",
      createdAt: "2026-12-01T06:00:00.000Z",
    },
    {
      id: "lib-rohu",
      name: "Rohu (Dam Fresh)",
      tamilName: "ரோகு (கெண்டை)",
      waterType: "DAM FISH",
      categoryTags: ["Dam Fish", "Curry Cut", "Fry Slices"],
      defaultCutOptions: ["Curry Cut", "Fry Slices", "Whole Cleaned"],
      suggestedPricePerKg: 340,
      description: "Sweet freshwater reservoir rohu cleaned and cut to order.",
      imageUrl: "/images/dam-fish-rohu.webp",
      status: "APPROVED",
      createdAt: "2026-12-01T06:00:00.000Z",
    },
    {
      id: "lib-catla",
      name: "Catla (Theppam)",
      tamilName: "கட்லா",
      waterType: "DAM FISH",
      categoryTags: ["Dam Fish", "Curry Cut", "Whole Cleaned"],
      defaultCutOptions: ["Curry Cut", "Fry Slices", "Whole Cleaned"],
      suggestedPricePerKg: 360,
      description: "Plump river/dam catla ideal for traditional Tamil fish kulambu.",
      imageUrl: "/images/cat-curry-cut.webp",
      status: "APPROVED",
      createdAt: "2026-12-01T06:00:00.000Z",
    },
    {
      id: "lib-murrel",
      name: "Murrel (Viral Meen)",
      tamilName: "விரால் மீன்",
      waterType: "DAM FISH",
      categoryTags: ["Dam Fish", "Boneless Fillets", "Curry Cut"],
      defaultCutOptions: ["Curry Cut", "Boneless Fillets", "Fry Slices"],
      suggestedPricePerKg: 720,
      description: "Prized freshwater murrel — mild, firm white flesh loved by families.",
      imageUrl: "/images/fish-fillets-cut.webp",
      status: "APPROVED",
      createdAt: "2026-12-01T06:00:00.000Z",
    },
    {
      id: "lib-pomfret",
      name: "White Pomfret (Vaval)",
      tamilName: "வெள்ளை வாவல்",
      waterType: "SEA FISH",
      categoryTags: ["Sea Fish", "Whole Cleaned", "Fry Slices"],
      defaultCutOptions: ["Whole Cleaned", "Fry Slices", "Curry Cut"],
      suggestedPricePerKg: 1290,
      description: "Silver pomfret scored for whole tawa roast or neat masala fry.",
      imageUrl: "/images/pomfret-crab.webp",
      status: "APPROVED",
      createdAt: "2026-12-01T06:00:00.000Z",
    },
    {
      id: "lib-prawns",
      name: "Tiger Prawns (Iral)",
      tamilName: "புலி இறால்",
      waterType: "SEA FISH",
      categoryTags: ["Sea Fish", "Prawns & Crabs"],
      defaultCutOptions: ["Deveined & Cleaned", "Shell-On Fresh"],
      suggestedPricePerKg: 820,
      description: "Jumbo wild-caught tiger prawns deveined cleanly and packed on ice.",
      imageUrl: "/images/prawns-snapper.webp",
      status: "APPROVED",
      createdAt: "2026-12-01T06:00:00.000Z",
    },
    {
      id: "lib-crab",
      name: "Blue Swimmer Crab",
      tamilName: "நண்டு",
      waterType: "SEA FISH",
      categoryTags: ["Sea Fish", "Prawns & Crabs"],
      defaultCutOptions: ["Halved & Cleaned", "Whole Fresh"],
      suggestedPricePerKg: 640,
      description: "Fresh coastal blue crabs halved and cleaned ready for pepper roast.",
      imageUrl: "/images/pomfret-crab.webp",
      status: "APPROVED",
      createdAt: "2026-12-01T06:00:00.000Z",
    },
    {
      id: "lib-tilapia",
      name: "Tilapia Boneless Fillets",
      tamilName: "திலாப்பியா ஃபில்லெட்",
      waterType: "DAM FISH",
      categoryTags: ["Dam Fish", "Boneless Fillets"],
      defaultCutOptions: ["Boneless Fillets", "Curry Cut"],
      suggestedPricePerKg: 460,
      description: "Skinless zero-bone fillets from clean freshwater dams.",
      imageUrl: "/images/fish-fillets-cut.webp",
      status: "APPROVED",
      createdAt: "2026-12-01T06:00:00.000Z",
    },
    {
      id: "lib-ayala",
      name: "Indian Mackerel (Ayala)",
      tamilName: "அயிலை மீன்",
      waterType: "SEA FISH",
      categoryTags: ["Sea Fish", "Whole Cleaned", "Curry Cut"],
      defaultCutOptions: ["Whole Cleaned", "Curry Cut"],
      suggestedPricePerKg: 320,
      description: "Daily boat-landing mackerel ideal for spicy pan fry or coconut curry.",
      imageUrl: "/images/cat-fry-slices.webp",
      status: "APPROVED",
      createdAt: "2026-12-01T06:00:00.000Z",
    },
    {
      id: "lib-sankara",
      name: "Red Snapper (Sankara)",
      tamilName: "சங்கரா மீன்",
      waterType: "SEA FISH",
      categoryTags: ["Sea Fish", "Curry Cut", "Fry Slices"],
      defaultCutOptions: ["Curry Cut", "Fry Slices", "Whole Cleaned"],
      suggestedPricePerKg: 540,
      description: "Tender reef snapper cut into even curry and fry pieces.",
      imageUrl: "/images/cat-marinated-pack.webp",
      status: "APPROVED",
      createdAt: "2026-12-01T06:00:00.000Z",
    },
  ],
};

const DATA_PATH = getDataPath("marketplace.json");

function normalizeMarketplace(parsed: MarketplaceState): MarketplaceState {
  // Strictly exclude all legacy demo/seeded shops, products, offers, orders, reviews & owners.
  const realShops = (parsed.shops || [])
    .filter((s) => !s.id.startsWith("11111111-") && !s.isDemo && !s.isSample)
    .map((s) => ({
      ...s,
      landmark: s.landmark ?? "",
      area: s.area ?? "",
      pincode: s.pincode ?? "",
      coverImage: toWebpImageUrl(s.coverImage),
      deliveryEnabled: s.deliveryEnabled ?? true,
      isVerified: s.isVerified ?? false,
      isSample: false,
      isDemo: false,
      status: s.status ?? ("active" as const),
      openMode: s.openMode ?? (s.isOpen === false ? "force_closed" : "auto"),
      autoReopenAt: s.autoReopenAt ?? null,
      closedReason: s.closedReason ?? null,
      operatingHours: s.operatingHours ?? DEFAULT_OPERATING_HOURS,
      isOpen: computeShopAvailability({
        status: s.status ?? "active",
        isOpen: s.isOpen ?? true,
        openMode: s.openMode ?? (s.isOpen === false ? "force_closed" : "auto"),
        autoReopenAt: s.autoReopenAt ?? null,
        closedReason: s.closedReason ?? null,
        operatingHours: s.operatingHours ?? DEFAULT_OPERATING_HOURS,
      }).isOpen,
      allowDelivery: s.allowDelivery ?? (s.deliveryEnabled !== false),
      allowPickup: s.allowPickup ?? true,
      allowTomorrowPreorder: s.allowTomorrowPreorder ?? true,
      allowPreorderWhenClosed: s.allowPreorderWhenClosed ?? true,
      slotCutoffMinutes: s.slotCutoffMinutes ?? 45,
      tomorrowBookingCutoffTime: s.tomorrowBookingCutoffTime ?? null,
      pickupInstructions: s.pickupInstructions ?? null,
      tomorrowPaymentMode: s.tomorrowPaymentMode ?? "cod_allowed",
      tomorrowTokenType: s.tomorrowTokenType ?? "percent",
      tomorrowTokenValue: s.tomorrowTokenValue ?? 30,
      tomorrowTokenMinAmount: s.tomorrowTokenMinAmount ?? 50,
      tomorrowTokenMaxAmount: s.tomorrowTokenMaxAmount ?? null,
      tomorrowTokenOrderThreshold: s.tomorrowTokenOrderThreshold ?? 0,
      tomorrowCancelCutoffTime: s.tomorrowCancelCutoffTime ?? "05:30",
      tokenHoldMinutes: s.tokenHoldMinutes ?? 20,
      timeSlots:
        Array.isArray(s.timeSlots) && s.timeSlots.length > 0
          ? s.timeSlots
          : createDefaultShopSlots(s.id),
      upiPayeeName: s.upiPayeeName ?? s.name,
      customerCarePhone:
        normalizeIndianMobile(s.customerCarePhone) ||
        normalizeIndianMobile(s.phone) ||
        undefined,
      customerCareWhatsapp:
        normalizeIndianMobile(s.customerCareWhatsapp) ||
        normalizeIndianMobile(s.customerCarePhone) ||
        normalizeIndianMobile(s.whatsapp) ||
        normalizeIndianMobile(s.phone) ||
        undefined,
      customerCareHours: s.customerCareHours || "6:30 AM – 8:30 PM IST",
      upiEnabled: s.upiEnabled ?? true,
      razorpayEnabled: s.razorpayEnabled ?? false,
      razorpayMode: s.razorpayMode ?? ("test" as const),
      codEnabled: s.codEnabled ?? true,
      codMaxLimit: s.codMaxLimit ?? 2500,
      hourlySlotCap: s.hourlySlotCap ?? 12,
      maxDeliveryRadiusKm: s.maxDeliveryRadiusKm ?? 12,
      freeDeliveryMinBill: s.freeDeliveryMinBill ?? 699,
      expressEtaNote: s.expressEtaNote ?? "25–35 mins chill-box delivery",
      slotTimings: s.slotTimings ?? "Morning 6–9 AM • Evening 5–8 PM",
    }));
  const realShopIds = new Set(realShops.map((s) => s.id));

  return {
    ...INITIAL_MARKETPLACE,
    ...parsed,
    shops: realShops,
    products: (parsed.products || [])
      .filter((p) => !p.id.startsWith("22222222-") && !p.isSample && (realShopIds.size === 0 || realShopIds.has(p.shopId)))
      .map((p) => {
        const legacyNotes = new Set([
          "Caught Today 5:30 AM • 0–4°C Ice-Packed • Zero Chemicals",
          "Caught Today 5:15 AM • 0–4°C Ice-Packed • Zero Chemicals",
        ]);
        const legacyOrigins = new Set([
          "Mettur / Aliyar Dam Reservoir",
          "Kasimedu / Tuticorin Coastal Catch",
        ]);
        const rawNote = p.caughtTimeNote?.trim();
        const rawOrigin = p.catchOrigin?.trim();
        const cleanNote = rawNote && !legacyNotes.has(rawNote) ? rawNote : undefined;
        const cleanOrigin = rawOrigin && !legacyOrigins.has(rawOrigin) ? rawOrigin : undefined;
        return {
          ...p,
          imageUrl: toWebpImageUrl(p.imageUrl),
          isSample: false,
          // Never surface legacy auto-filled freshness claims or catch origins — show only seller-entered values.
          catchOrigin: cleanOrigin,
          caughtTimeNote: cleanNote,
        };
      }),
    offers: (parsed.offers || []).filter(
      (o) => !o.id.startsWith("33333333-") && !o.shopId.startsWith("11111111-")
    ),
    reviews: (parsed.reviews || [])
      .filter((r) => !r.id.startsWith("55555555-") && !r.isSample && !r.shopId.startsWith("11111111-"))
      .map((r) => ({
        ...r,
        isSample: false,
        verifiedBuyer: Boolean(r.verifiedBuyer),
      })),
    owners: (Array.isArray(parsed.owners) ? parsed.owners : [])
      .filter((o) => !o.id.startsWith("99999999-") && !o.email.endsWith("@marinafresh.in") && !o.email.endsWith("@cauverydam.in"))
      .map((o) => ({ ...o, role: o.role || ("OWNER" as const) })),
    staffMembers: Array.isArray(parsed.staffMembers)
      ? parsed.staffMembers.filter((st) => !st.shopId.startsWith("11111111-"))
      : [],
    orders: (parsed.orders || [])
      .filter((o) => !o.id.startsWith("44444444-") && !o.shopId.startsWith("11111111-"))
      .map((o) => ({
        ...o,
        orderType: o.orderType ?? (o.isWalkIn ? ("Walk-In" as const) : ("Delivery" as const)),
        amountPaid: o.amountPaid ?? (o.paymentStatus === "PAID" ? o.grandTotal : 0),
        expectedAmountPaise: o.expectedAmountPaise ?? Math.round((o.grandTotal || 0) * 100),
        paidAmountPaise:
          o.paidAmountPaise ??
          (o.paymentStatus === "PAID" ? Math.round((o.amountPaid || o.grandTotal || 0) * 100) : 0),
        billToken: o.billToken || signBillAccessToken(o.id, o.invoiceNumber),
        items: (o.items || []).map((i) => ({
          ...i,
          netYieldPercent: i.netYieldPercent ?? 72,
          estimatedNetGrams: i.estimatedNetGrams ?? Math.round(i.weightGrams * 0.72),
        })),
      })),
    addresses: Array.isArray(parsed.addresses) ? parsed.addresses : [],
    paymentEvents: Array.isArray(parsed.paymentEvents)
      ? parsed.paymentEvents.filter((e) => !e.shopId.startsWith("11111111-"))
      : [],
    deliverySettings: Array.isArray(parsed.deliverySettings)
      ? parsed.deliverySettings.filter((d) => !d.shopId.startsWith("11111111-"))
      : [],
    deliveryBookings: Array.isArray(parsed.deliveryBookings)
      ? parsed.deliveryBookings.filter((b) => !b.shopId.startsWith("11111111-"))
      : [],
    deliveryEvents: Array.isArray(parsed.deliveryEvents) ? parsed.deliveryEvents : [],
    wholesaleBatches: Array.isArray(parsed.wholesaleBatches)
      ? parsed.wholesaleBatches.filter((w) => !w.shopId.startsWith("11111111-"))
      : [],
    freshnessClaims: Array.isArray(parsed.freshnessClaims)
      ? parsed.freshnessClaims.filter((c) => !c.shopId.startsWith("11111111-"))
      : [],
    bulkInquiries: Array.isArray(parsed.bulkInquiries)
      ? parsed.bulkInquiries
      : INITIAL_MARKETPLACE.bulkInquiries,
    subscriptions: Array.isArray(parsed.subscriptions)
      ? parsed.subscriptions
      : INITIAL_MARKETPLACE.subscriptions,
    stockAlerts: Array.isArray(parsed.stockAlerts)
      ? parsed.stockAlerts
      : INITIAL_MARKETPLACE.stockAlerts,
    fishLibrary: (Array.isArray(parsed.fishLibrary) && parsed.fishLibrary.length > 0
      ? parsed.fishLibrary
      : INITIAL_MARKETPLACE.fishLibrary
    ).map((item: FishLibraryItem) => ({
      ...item,
      imageUrl: toWebpImageUrl(item.imageUrl),
    })),
  };
}

let marketplaceMemCache: { state: MarketplaceState; expiresAt: number } | null = null;
const MEMORY_CACHE_TTL_MS = 30_000;
export const DEFAULT_MARKETPLACE_PAGE_SIZE = 20;

export async function readMarketplace(): Promise<MarketplaceState> {
  if (marketplaceMemCache && marketplaceMemCache.expiresAt > Date.now()) {
    return marketplaceMemCache.state;
  }

  if (isNeonConfigured()) {
    try {
      const neonState = await readNeonMarketplaceState();
      if (
        neonState &&
        Array.isArray(neonState.shops) &&
        neonState.shops.length > 0 &&
        Array.isArray(neonState.products)
      ) {
        const normalized = normalizeMarketplace(neonState);
        marketplaceMemCache = { state: normalized, expiresAt: Date.now() + MEMORY_CACHE_TTL_MS };
        return normalized;
      }
      await writeNeonMarketplaceState(INITIAL_MARKETPLACE);
      marketplaceMemCache = { state: INITIAL_MARKETPLACE, expiresAt: Date.now() + MEMORY_CACHE_TTL_MS };
      return INITIAL_MARKETPLACE;
    } catch {
      // Fallback to file storage only if Neon connection fails transiently
    }
  }

  try {
    const raw = await fs.readFile(DATA_PATH, "utf8");
    const parsed = JSON.parse(raw) as MarketplaceState;
    if (Array.isArray(parsed.shops) && parsed.shops.length > 0 && Array.isArray(parsed.products)) {
      const normalized = normalizeMarketplace(parsed);
      marketplaceMemCache = { state: normalized, expiresAt: Date.now() + MEMORY_CACHE_TTL_MS };
      return normalized;
    }
  } catch {
    // Seed initial marketplace on first read
  }
  await writeMarketplace(INITIAL_MARKETPLACE);
  return INITIAL_MARKETPLACE;
}

/**
 * Edge-cacheable, strictly anonymous public catalog (ZERO cookies, ZERO private customer data).
 * Strips lastStatusChangedBy and filters products/offers/reviews/deliverySettings to active non-demo shops.
 */
export const readCachedFullPublicMarketplace = unstable_cache(
  async () => {
    const state = await readMarketplace();
    const activeShops = state.shops.filter((s) => s.status === "active" && !s.isDemo);
    const liveShopIds = new Set(activeShops.map((s) => s.id));

    const expiredShopIds = new Set<string>();
    try {
      const { getAdminSql } = await import("@/lib/admin-db");
      const { deriveSubStatus } = await import("@/lib/partner-ops-db");
      const sql = getAdminSql();
      const subRows = await sql`
        SELECT id, is_lifetime_access, sub_status, current_period_end, grace_days
        FROM admin_ops_shops
        WHERE is_demo = FALSE
      `;
      for (const r of subRows) {
        const eff = deriveSubStatus({
          is_lifetime_access: Boolean(r.is_lifetime_access),
          sub_status: String(r.sub_status || "trial"),
          current_period_end: r.current_period_end ? String(r.current_period_end) : null,
          grace_days: Number(r.grace_days ?? 2),
        });
        if (eff === "expired") expiredShopIds.add(String(r.id));
      }
    } catch {
      // Gracefully skip if Neon ops table isn't initialized yet
    }

    const publicReviewStats = new Map<string, { sum: number; count: number }>();
    for (const r of state.reviews) {
      if (r.isSample || !liveShopIds.has(r.shopId) || !r.rating || r.rating <= 0) continue;
      const cur = publicReviewStats.get(r.shopId) || { sum: 0, count: 0 };
      cur.sum += Number(r.rating);
      cur.count += 1;
      publicReviewStats.set(r.shopId, cur);
    }

    const publicShops = activeShops.map(({ lastStatusChangedBy: _by, ...s }) => {
      const rs = publicReviewStats.get(s.id);
      const genuineRating = rs && rs.count > 0 ? Math.round((rs.sum / rs.count) * 10) / 10 : 0;
      const genuineCount = rs ? rs.count : 0;
      const normalized = { ...s, rating: genuineRating, reviewCount: genuineCount };
      return expiredShopIds.has(s.id) ? { ...normalized, subscriptionExpired: true } : normalized;
    });

    return {
      updatedAt: state.updatedAt,
      shops: publicShops,
      products: state.products.filter((p) => liveShopIds.has(p.shopId)),
      offers: state.offers.filter((o) => liveShopIds.has(o.shopId)),
      reviews: state.reviews.filter((r) => liveShopIds.has(r.shopId)),
      deliverySettings: state.deliverySettings.filter((d) => liveShopIds.has(d.shopId)),
    };
  },
  ["marketplace-public-catalog-v1"],
  { revalidate: 30, tags: ["marketplace-catalog"] }
);

export async function readAnonymousPublicCatalog(opts?: {
  shopPage?: number;
  productPage?: number;
  limit?: number;
}) {
  const pub = await readCachedFullPublicMarketplace();
  const limit = Math.min(50, Math.max(1, opts?.limit ?? DEFAULT_MARKETPLACE_PAGE_SIZE));
  const shopCount = Math.max(1, opts?.shopPage ?? 1) * limit;
  const productCount = Math.max(1, opts?.productPage ?? 1) * limit;
  const pagedShops = pub.shops.slice(0, shopCount);
  const pagedProducts = pub.products.slice(0, productCount);

  return {
    shops: pagedShops,
    products: pagedProducts,
    offers: pub.offers,
    orders: [],
    reviews: pub.reviews,
    addresses: [],
    deliverySettings: pub.deliverySettings,
    subscriptions: [],
    shopsTotal: pub.shops.length,
    productsTotal: pub.products.length,
    pageLimit: limit,
    shopsHasMore: pagedShops.length < pub.shops.length,
    productsHasMore: pagedProducts.length < pub.products.length,
    isPublicCachedSnapshot: true,
  };
}

export async function readPublicMarketplaceSnapshot(opts?: {
  shopPage?: number;
  productPage?: number;
  limit?: number;
}) {
  const [state, session] = await Promise.all([readMarketplace(), getCustomerSession()]);
  const limit = Math.min(50, Math.max(1, opts?.limit ?? DEFAULT_MARKETPLACE_PAGE_SIZE));
  const shopCount = Math.max(1, opts?.shopPage ?? 1) * limit;
  const productCount = Math.max(1, opts?.productPage ?? 1) * limit;

  const liveShops = state.shops.filter((s) => s.status === "active" && !s.isDemo);
  const liveShopIds = new Set(liveShops.map((s) => s.id));
  const liveProducts = state.products.filter((p) => liveShopIds.has(p.shopId));
  const pagedShops = liveShops.slice(0, shopCount);
  const pagedProducts = liveProducts.slice(0, productCount);

  return {
    shops: pagedShops,
    products: pagedProducts,
    offers: state.offers.filter((o) => liveShopIds.has(o.shopId)),
    orders: filterOrdersForCustomer(state.orders, session),
    reviews: state.reviews.filter((r) => liveShopIds.has(r.shopId)),
    addresses: filterAddressesForCustomer(state.addresses, session),
    deliverySettings: state.deliverySettings.filter((d) => liveShopIds.has(d.shopId)),
    subscriptions: filterSubscriptionsForCustomer(state.subscriptions, session),
    shopsTotal: liveShops.length,
    productsTotal: liveProducts.length,
    pageLimit: limit,
    shopsHasMore: pagedShops.length < liveShops.length,
    productsHasMore: pagedProducts.length < liveProducts.length,
    customerPrefs: {
      lang: session.lang === "ta" ? ("ta" as const) : ("en" as const),
      locationPrompted: Boolean(session.locationPrompted),
      areaLabel: session.areaLabel,
      lat: session.lat,
      lng: session.lng,
      pincode: session.pincode,
    },
  };
}

let localMutationQueue: Promise<unknown> = Promise.resolve();

/**
 * Concurrency-safe marketplace state updater:
 * Uses Postgres versioned Compare-And-Swap when Neon is configured,
 * and an in-process async mutex queue in local file mode.
 */
export async function mutateMarketplace(
  mutator: (latest: MarketplaceState) => Promise<MarketplaceState> | MarketplaceState
): Promise<MarketplaceState> {
  if (isNeonConfigured()) {
    const committed = await mutateNeonMarketplaceState(INITIAL_MARKETPLACE, async (raw) => {
      const normalized = normalizeMarketplace(raw);
      const next = await mutator(normalized);
      return normalizeMarketplace(next);
    });
    marketplaceMemCache = { state: committed, expiresAt: Date.now() + MEMORY_CACHE_TTL_MS };
    return committed;
  }

  let out!: MarketplaceState;
  const run = localMutationQueue.then(async () => {
    marketplaceMemCache = null;
    const latest = await readMarketplace();
    const next = await mutator(latest);
    out = await writeMarketplace(normalizeMarketplace(next));
  });
  localMutationQueue = run.catch(() => {});
  await run;
  return out;
}

export async function writeMarketplace(next: MarketplaceState): Promise<MarketplaceState> {
  const updated: MarketplaceState = {
    ...next,
    updatedAt: new Date().toISOString(),
  };
  marketplaceMemCache = { state: updated, expiresAt: Date.now() + MEMORY_CACHE_TTL_MS };
  if (isNeonConfigured()) {
    await writeNeonMarketplaceState(updated);
    return updated;
  }
  await fs.mkdir(path.dirname(DATA_PATH), { recursive: true });
  await fs.writeFile(DATA_PATH, JSON.stringify(updated, null, 2), "utf8");
  return updated;
}
