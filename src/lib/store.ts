import fs from "node:fs/promises";
import path from "node:path";
import { getDataPath } from "./data-dir";
import {
  DEMO_ORDERS,
  DEMO_TV_DEVICES,
  SEAFOOD_CATALOG,
  SeafoodProduct,
  StockStatus,
  TvDevice,
} from "@/data/fishverse";

export interface LiveProductRecord {
  id: string; // RFC-4122 UUID
  sku: string;
  nameEn: string;
  nameTa: string;
  subtitle: string;
  category: SeafoodProduct["category"] | "Dam Fish";
  pricePerKg: number;
  stockGrams: number;
  available: boolean;
  catchOrigin: string;
  cutOptions: string[];
  description: string;
  image: string;
}

export interface LiveOfferBanner {
  title: string;
  subtitle: string;
  promoCode: string;
  discountPercent: number;
  minOrderINR: number;
  active: boolean;
}

export interface LiveShopBranding {
  slug: string;
  name: string;
  branch: string;
  city: string;
  hours: string;
  phone: string;
}

export interface LiveOrderRecord {
  id: string;
  customerName: string;
  phoneMasked: string;
  itemsSummary: string;
  estimatedTotalINR: number;
  finalWeightedTotalINR?: number;
  weighingApprovalRequired: boolean;
  weighingApproved: boolean;
  fulfillment: "Pickup" | "Delivery";
  paymentMethod: string;
  status: "Pending Weighing" | "Awaiting Approval" | "Ready" | "Completed";
  placedAt: string;
}

export interface LivePosTransaction {
  txId: string;
  itemsSummary: string;
  totalINR: number;
  method: string;
  offlineQueued: boolean;
  createdAt: string;
}

export interface LiveCampaignRecord {
  id: string;
  productId: string;
  productName: string;
  pricePerKg: number;
  offerText: string;
  language: "Tamil" | "English" | "Tamil + English";
  theme: "abyssal" | "cyan" | "emerald" | "gold";
  format: "Offer Poster" | "Offer Video Ad" | "TV Screen Ad" | "Voice-Over Reel";
  headline: string;
  subline: string;
  voiceScript: string;
  imageUrl: string;
  approved: boolean;
  pushedToTv: boolean;
  createdAt: string;
}

export interface LiveMediaAsset {
  filename: string;
  url: string;
  uploadedAt: string;
}

export interface LiveStoreState {
  updatedAt: string;
  branding: LiveShopBranding;
  offer: LiveOfferBanner;
  products: LiveProductRecord[];
  orders: LiveOrderRecord[];
  posTransactions: LivePosTransaction[];
  campaigns: LiveCampaignRecord[];
  tvDevices: TvDevice[];
  mediaAssets: LiveMediaAsset[];
}

const UUID_REGEX =
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$/;

export function isValidUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_REGEX.test(value);
}

const INITIAL_PRODUCTS: LiveProductRecord[] = [
  {
    id: "a1000001-1111-4111-8111-000000000001",
    sku: "FV-DAM-001",
    nameEn: "Catla",
    nameTa: "கட்லா",
    subtitle: "Dam Fish",
    category: "Dam Fish",
    pricePerKg: 400,
    stockGrams: 18000,
    available: true,
    catchOrigin: "Mettur Dam Fresh Landing",
    cutOptions: ["Curry Pieces", "Steak Cuts", "Whole Cleaned"],
    description:
      "Fresh sweet-water Catla harvested daily from Tamil Nadu reservoirs, clean-cut for homestyle meen kulambu.",
    image: "/images/prawns-snapper.webp",
  },
  {
    id: "a1000001-1111-4111-8111-000000000002",
    sku: "FV-DAM-002",
    nameEn: "Murrel",
    nameTa: "விரால்",
    subtitle: "Dam Fish",
    category: "Dam Fish",
    pricePerKg: 650,
    stockGrams: 12000,
    available: true,
    catchOrigin: "Bhavani & Cauvery Basin",
    cutOptions: ["Boneless Cubes", "Curry Pieces", "Whole Cleaned"],
    description:
      "Prized firm-fleshed Viral (Murrel) with mild flavor and low bone count, popular across Tamil Nadu households.",
    image: "/images/seer-fish.webp",
  },
  {
    id: "a1000001-1111-4111-8111-000000000003",
    sku: "FV-DAM-003",
    nameEn: "Rohu",
    nameTa: "ரோகு",
    subtitle: "Dam Fish",
    category: "Dam Fish",
    pricePerKg: 350,
    stockGrams: 20000,
    available: true,
    catchOrigin: "Mettur & Stanley Reservoir",
    cutOptions: ["Curry Pieces", "Fry Slices", "Whole Gutted"],
    description:
      "Everyday fresh Rohu cuts cleaned in chilled RO water—versatile for pan-roasting and tamarind fish curries.",
    image: "/images/pomfret-crab.webp",
  },
  {
    id: "a1000001-1111-4111-8111-000000000004",
    sku: "FV-DAM-004",
    nameEn: "Tilapia",
    nameTa: "திலாப்பியா",
    subtitle: "Dam Fish",
    category: "Dam Fish",
    pricePerKg: 300,
    stockGrams: 22000,
    available: true,
    catchOrigin: "Tamil Nadu Aqua Farms",
    cutOptions: ["Whole Scored", "Skinless Fillet", "Curry Cut"],
    description:
      "Light, flaky Tilapia portions trimmed fresh to order with high protein yield.",
    image: "/images/prawns-snapper.webp",
  },
  ...SEAFOOD_CATALOG.map((item, idx): LiveProductRecord => ({
    id: `b2000002-2222-4222-8222-00000000000${idx + 1}`,
    sku: item.sku,
    nameEn: item.nameEn,
    nameTa: item.nameTa,
    subtitle: item.category,
    category: item.category,
    pricePerKg: item.pricePerKg,
    stockGrams: Math.round(item.stockKg * 1000),
    available: item.status !== "out_of_stock",
    catchOrigin: item.catchOrigin,
    cutOptions: item.cutOptions,
    description: item.description,
    image: item.image,
  })),
];

const DEFAULT_STATE: LiveStoreState = {
  updatedAt: new Date().toISOString(),
  branding: {
    slug: "marina-fresh-catch",
    name: "Marina Fresh Catch",
    branch: "Kasimedu Harbour & Besant Nagar, Chennai",
    city: "Chennai, Tamil Nadu",
    hours: "6:00 AM – 9:30 PM",
    phone: "+91 44 2491 0042",
  },
  offer: {
    title: "Morning Fresh Catch Offer",
    subtitle: "10% off on orders above ₹1,000 across Dam & Sea fish",
    promoCode: "FRESH10",
    discountPercent: 10,
    minOrderINR: 1000,
    active: true,
  },
  products: INITIAL_PRODUCTS,
  orders: DEMO_ORDERS,
  posTransactions: [
    {
      txId: "FV-POS-1041",
      itemsSummary: "Seer Fish (1 kg)",
      totalINR: 1180,
      method: "UPI",
      offlineQueued: false,
      createdAt: "10:05 AM",
    },
  ],
  campaigns: [
    {
      id: "cmp-default-01",
      productId: "b2000002-2222-4222-8222-000000000001",
      productName: "Seer Fish (Kingfish Steaks)",
      pricePerKg: 1180,
      offerText: "Weekend Fresh Catch • ₹110 Off/kg",
      language: "Tamil + English",
      theme: "cyan",
      format: "Offer Poster",
      headline: "Fresh Vanjaram • புதிய வஞ்சரம்",
      subline: "Center-Cut Steaks ₹1,180/kg · Kasimedu Morning Catch",
      voiceScript:
        "Fresh morning landing at Marina Fresh Catch! Seer Fish is available today at ₹1,180 per kg. Scan our QR to order.",
      imageUrl: "/images/seer-fish.webp",
      approved: true,
      pushedToTv: true,
      createdAt: "Today, 07:30 AM",
    },
  ],
  tvDevices: DEMO_TV_DEVICES,
  mediaAssets: [],
};

const DATA_FILE = getDataPath("storefront-live.json");

export async function readLiveStore(): Promise<LiveStoreState> {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<LiveStoreState>;
    if (Array.isArray(parsed.products) && parsed.products.every((p) => isValidUuid(p.id))) {
      // Backfill newly added collections smoothly if migrating from earlier Stage 1 JSON
      return {
        ...DEFAULT_STATE,
        ...parsed,
        orders: Array.isArray(parsed.orders) ? parsed.orders : DEFAULT_STATE.orders,
        posTransactions: Array.isArray(parsed.posTransactions)
          ? parsed.posTransactions
          : DEFAULT_STATE.posTransactions,
        campaigns: Array.isArray(parsed.campaigns) ? parsed.campaigns : DEFAULT_STATE.campaigns,
        tvDevices: Array.isArray(parsed.tvDevices) ? parsed.tvDevices : DEFAULT_STATE.tvDevices,
        mediaAssets: Array.isArray(parsed.mediaAssets) ? parsed.mediaAssets : [],
      };
    }
  } catch {
    // First run or missing file — seed clean UUID state below
  }
  await writeLiveStore(DEFAULT_STATE);
  return DEFAULT_STATE;
}

export async function writeLiveStore(state: LiveStoreState): Promise<LiveStoreState> {
  const next: LiveStoreState = {
    ...state,
    updatedAt: new Date().toISOString(),
  };
  await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
  await fs.writeFile(DATA_FILE, JSON.stringify(next, null, 2), "utf8");
  return next;
}

export function deriveStockStatus(p: LiveProductRecord): StockStatus {
  if (!p.available || p.stockGrams <= 0) return "out_of_stock";
  if (p.stockGrams <= 7000) return "low_stock";
  return "in_stock";
}
