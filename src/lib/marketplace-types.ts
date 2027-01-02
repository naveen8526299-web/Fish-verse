import type { OperatingHours, ShopOpenMode, ShopStatusLog } from "./shop-availability";
import type {
  FulfillmentType,
  PaymentPlan,
  PaymentStage,
  PriceBucket,
  ProductPriceHistoryEntry,
  ShopTimeSlot,
  SlotPeriodBucket,
  TomorrowPaymentMode,
  TomorrowTokenType,
} from "./time-slots";

export type WaterType = "DAM FISH" | "SEA FISH";
export type ItemCategory =
  | "fish"
  | "chicken"
  | "mutton"
  | "pork"
  | "pigeon"
  | "duck"
  | "quail"
  | "turkey"
  | "eggs_marinades";

export const ALL_ITEM_CATEGORIES: ItemCategory[] = [
  "fish",
  "chicken",
  "mutton",
  "pork",
  "pigeon",
  "duck",
  "quail",
  "turkey",
  "eggs_marinades",
];

export type SkinOption = "skinless" | "with_skin" | "not_applicable";
export type SpecialistType = "dam" | "sea" | "both";

/**
 * Returns true when an image URL is served by our dynamic `/api/media/` route.
 * Passing `unoptimized={isApiMediaUrl(src)}` to `next/image` prevents Next 16's
 * `/_next/image` optimizer rewrite bug (`nxtPfilename` / `_next/image.js`) on Vercel.
 */
export function isApiMediaUrl(src?: string | null): boolean {
  if (typeof src !== "string") return false;
  return src.startsWith("/api/media/") || src.includes("/api/media/");
}

export const ITEM_CATEGORY_META: Record<
  ItemCategory,
  {
    slug: string;
    labelEn: string;
    labelTa: string;
    emoji: string;
    imageUrl: string;
    accentColor: string;
    defaultYieldPct: number;
    defaultCuts: string[];
    defaultUnit: "250g" | "500g" | "1kg";
    badgeClass: string;
    requiresComplianceApproval?: boolean;
  }
> = {
  fish: {
    slug: "fish",
    labelEn: "Fish & Seafood",
    labelTa: "மீன் & கடல் உணவு",
    emoji: "🐟",
    imageUrl: "/images/seer-fish.webp",
    accentColor: "#0284C7",
    defaultYieldPct: 70,
    defaultCuts: [
      "Whole fish",
      "Cleaned fish",
      "Head removed",
      "Kulambu Cut (குழம்பு கட்)",
      "Fry Slices (வறுவல்)",
      "Biryani Cut (பிரியாணி)",
      "Fillet",
    ],
    defaultUnit: "1kg",
    badgeClass: "bg-sky-100 text-sky-900",
  },
  chicken: {
    slug: "chicken",
    labelEn: "Chicken",
    labelTa: "சிக்கன் & நாட்டுக்கோழி",
    emoji: "🍗",
    imageUrl: "/images/cat-chicken.webp",
    accentColor: "#D97706",
    defaultYieldPct: 95,
    defaultCuts: [
      "Curry Cut - Skinless (குழம்பு கட்)",
      "Curry Cut - With Skin",
      "Biryani Cut (பிரியாணி கட்)",
      "Boneless Cubes (போன்லெஸ்)",
      "Breast Pieces",
      "Drumsticks / Leg Piece",
      "Wings",
      "Whole Chicken",
    ],
    defaultUnit: "500g",
    badgeClass: "bg-amber-100 text-amber-950",
  },
  mutton: {
    slug: "mutton",
    labelEn: "Goat & Mutton",
    labelTa: "ஆட்டுக்கறி / மட்டன்",
    emoji: "🥩",
    imageUrl: "/images/cat-mutton.webp",
    accentColor: "#BE123C",
    defaultYieldPct: 96,
    defaultCuts: [
      "Bone-in Curry Cut (குழம்பு கட்)",
      "Boneless (போன்லெஸ்)",
      "Keema / Mince (கொத்துக்கறி)",
      "Chops",
      "Biryani Cut",
      "Soup Bones / Nalli (சூப் எலும்பு)",
      "Liver / Brain",
    ],
    defaultUnit: "500g",
    badgeClass: "bg-rose-100 text-rose-950",
  },
  pork: {
    slug: "pork",
    labelEn: "Pork",
    labelTa: "பன்றி இறைச்சி",
    emoji: "🥓",
    imageUrl: "/images/cat-pork.webp",
    accentColor: "#9F1239",
    defaultYieldPct: 96,
    defaultCuts: ["Bone-in", "Boneless", "Pork Belly", "Pork Ribs", "Pork Chops", "Curry Cut"],
    defaultUnit: "500g",
    badgeClass: "bg-pink-100 text-pink-950",
  },
  pigeon: {
    slug: "pigeon",
    labelEn: "Pigeon",
    labelTa: "புறா இறைச்சி",
    emoji: "🕊️",
    imageUrl: "/images/cat-pigeon.webp",
    accentColor: "#475569",
    defaultYieldPct: 82,
    defaultCuts: ["Whole Cleaned", "Curry Cut"],
    defaultUnit: "500g",
    badgeClass: "bg-slate-200 text-slate-900",
    requiresComplianceApproval: true,
  },
  duck: {
    slug: "duck",
    labelEn: "Duck",
    labelTa: "வாத்து இறைச்சி",
    emoji: "🦆",
    imageUrl: "/images/cat-duck.webp",
    accentColor: "#0F766E",
    defaultYieldPct: 88,
    defaultCuts: ["Whole Cleaned", "Curry Cut", "Skin-on Cuts", "Skinless Cuts"],
    defaultUnit: "1kg",
    badgeClass: "bg-teal-100 text-teal-950",
  },
  quail: {
    slug: "quail",
    labelEn: "Quail (Kaadai)",
    labelTa: "காடை இறைச்சி",
    emoji: "🐦",
    imageUrl: "/images/cat-quail.webp",
    accentColor: "#7C3AED",
    defaultYieldPct: 85,
    defaultCuts: ["Whole Cleaned", "Split Fry Cut", "Curry Cut"],
    defaultUnit: "500g",
    badgeClass: "bg-violet-100 text-violet-950",
  },
  turkey: {
    slug: "turkey",
    labelEn: "Turkey",
    labelTa: "வான்கோழி இறைச்சி",
    emoji: "🦃",
    imageUrl: "/images/cat-turkey.webp",
    accentColor: "#B45309",
    defaultYieldPct: 92,
    defaultCuts: ["Curry Cut", "Boneless Breast", "Drumsticks", "Whole Cleaned"],
    defaultUnit: "1kg",
    badgeClass: "bg-orange-100 text-orange-950",
  },
  eggs_marinades: {
    slug: "eggs",
    labelEn: "Eggs & More",
    labelTa: "முட்டை & மசாலா",
    emoji: "🥚",
    imageUrl: "/images/cat-eggs.webp",
    accentColor: "#15803D",
    defaultYieldPct: 100,
    defaultCuts: ["6 pcs", "12 pcs", "30 pcs", "Standard Pack", "Ready to Fry"],
    defaultUnit: "500g",
    badgeClass: "bg-emerald-100 text-emerald-950",
  },
};

export function inferProductCategory(p: { itemCategory?: ItemCategory; waterType?: string }): ItemCategory {
  if (p.itemCategory && p.itemCategory in ITEM_CATEGORY_META) return p.itemCategory;
  return "fish";
}

export function getShopCategoriesList(s: { shopCategories?: ItemCategory[] }): ItemCategory[] {
  return Array.isArray(s.shopCategories) && s.shopCategories.length > 0
    ? s.shopCategories
    : ["fish"];
}
export type DiscountType = "percent" | "flat" | "free_delivery";
export type OrderStatus =
  | "Order Received"
  | "Cleaning & Cutting"
  | "Sealed & Ready"
  | "Ready for Pickup"
  | "Out for Delivery"
  | "Delivered"
  | "Picked Up"
  | "Cancelled"
  | "Rejected";

export type PaymentMethod = "UPI_QR" | "RAZORPAY" | "RAZORPAY_LINK" | "COD" | "PAYMENT_LINK";
export type PaymentStatus =
  | "CREATED"
  | "UNPAID"
  | "PENDING_VERIFICATION"
  | "AUTHORIZED"
  | "PAID"
  | "FAILED"
  | "PARTIAL"
  | "REFUND_PENDING"
  | "PARTIALLY_REFUNDED"
  | "REFUNDED"
  | "COD"
  | "PENDING VERIFICATION"
  | "PAYMENT FAILED / RECHECK"
  | "PENDING";

export type DeliveryProvider =
  | "OWN_RIDER"
  | "RAPIDO_PARCEL"
  | "PORTER_2W"
  | "SHIPROCKET_QUICK";

export type DeliveryBookingStatus =
  | "PENDING"
  | "SEARCHING_RIDER"
  | "RIDER_ASSIGNED"
  | "PICKED_UP"
  | "IN_TRANSIT"
  | "DELIVERED"
  | "CANCELLED"
  | "FAILED_NO_RIDER";

export interface DeliverySettings {
  shopId: string;
  band1MaxKm: number;
  band1Provider: DeliveryProvider;
  band2MaxKm: number;
  band2Waterfall: DeliveryProvider[];
  band2FallbackSeconds: number;
  band3MaxKm: number;
  band3Mode: "SCHEDULED_BATCH" | "PICKUP_ONLY";
  providerMode: "LIVE_API" | "MANUAL_SMART";
  feeMode: "LIVE_QUOTE" | "SHOP_RATE" | "FREE_DELIVERY";
  disableCodFor3pl: boolean;
  autoBookTrigger: "MANUAL" | "ON_ACCEPT" | "ON_PACKED";
  prepaidWalletBalance: number;
}

export interface DeliveryBooking {
  id: string;
  orderId: string;
  invoiceNumber: string;
  shopId: string;
  provider: DeliveryProvider;
  bookingStatus: DeliveryBookingStatus;
  quotedFare: number;
  finalFare: number;
  pickupLat: number;
  pickupLng: number;
  pickupAddress: string;
  dropLat: number;
  dropLng: number;
  dropAddress: string;
  riderName?: string;
  riderPhone?: string;
  vehicleNumber?: string;
  pickupOtp: string;
  dropOtp: string;
  externalBookingId?: string;
  liveTrackingUrl?: string;
  sealedParcelPhotoUrl?: string;
  cancellationReason?: string;
  bookedAt: string;
  pickedUpAt?: string;
  deliveredAt?: string;
}

export interface DeliveryEventLog {
  id: string;
  bookingId: string;
  orderId: string;
  shopId: string;
  provider: DeliveryProvider;
  eventType: string;
  bookingStatus: DeliveryBookingStatus;
  notes: string;
  createdAt: string;
}

export interface ParcelChecklist {
  doubleSealedPouch: boolean;
  iceGelPack: boolean;
  weightStickerAndBill: boolean;
}

export interface WholesaleProfitBatch {
  id: string;
  shopId: string;
  batchDate: string;
  fishName: string;
  boughtKg: number;
  wholesaleCostPerKg: number;
  icePackagingCost: number;
  wastageKg: number;
  createdAt: string;
}

export interface FreshnessClaim {
  id: string;
  orderId: string;
  shopId: string;
  invoiceNumber: string;
  customerName: string;
  customerPhone: string;
  issueType: string;
  notes: string;
  photoUrl?: string;
  status: "OPEN" | "REPLACED" | "WALLET_CREDITED" | "CLOSED";
  creditAmount: number;
  createdAt: string;
}

export interface BulkInquiry {
  id: string;
  shopId: string;
  businessName: string;
  contactName: string;
  contactPhone: string;
  estimatedKg: number;
  fishRequirements: string;
  eventDate?: string;
  quotedTotal?: number;
  status: "NEW" | "QUOTED" | "CONVERTED";
  createdAt: string;
}

export interface CatchSubscription {
  id: string;
  shopId: string;
  customerName: string;
  customerPhone: string;
  productId: string;
  productName: string;
  cutStyle: string;
  weightGrams: number;
  frequency: "Every Sunday" | "Twice a Week" | "Weekly";
  discountPercent: number;
  status: "ACTIVE" | "PAUSED";
  nextDeliveryDate: string;
  createdAt: string;
}

export interface StockAlertRequest {
  id: string;
  shopId: string;
  productId: string;
  productName: string;
  customerPhone: string;
  createdAt: string;
}

export interface MarketplaceShop {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  specialty: string;
  specialistType: SpecialistType;
  coverImage: string;
  address: string;
  area?: string;
  landmark: string;
  city: string;
  pincode: string;
  lat: number;
  lng: number;
  mapsUrl: string;
  phone: string;
  whatsapp: string;
  customerCarePhone?: string;
  customerCareWhatsapp?: string;
  customerCareHours?: string;
  fssaiNumber: string;
  gstNumber?: string;
  upiId: string;
  upiPayeeName: string;
  upiBankNote?: string;
  upiEnabled: boolean;
  customQrUrl?: string;
  razorpayEnabled: boolean;
  razorpayMode: "test" | "live";
  razorpayKeyId?: string;
  codEnabled: boolean;
  codMaxLimit?: number;
  accentColor: string;
  hours: string;
  isOpen: boolean;
  openMode?: ShopOpenMode;
  autoReopenAt?: string | null;
  closedReason?: string | null;
  operatingHours?: OperatingHours;
  lastStatusChangedAt?: string;
  lastStatusChangedBy?: string;
  deliveryEnabled?: boolean;
  isVerified?: boolean;
  isSample?: boolean;
  isDemo?: boolean;
  subscriptionExpired?: boolean;
  shopCategories?: ItemCategory[];
  halalCertified?: boolean;
  seoTitle?: string;
  seoDescription?: string;
  googleBusinessProfileUrl?: string;
  status?: "pending" | "active" | "suspended" | "rejected";
  rushModeUntil?: string;
  hourlySlotCap: number;
  rating: number;
  reviewCount: number;
  maxDeliveryRadiusKm: number;
  deliveryBaseFee: number;
  deliveryPerKmFee: number;
  freeDeliveryMinBill: number;
  expressEtaNote: string;
  slotTimings: string;
  // Selective Time Slots, Tomorrow Pre-Order & Advance Token Controls
  allowDelivery?: boolean;
  allowPickup?: boolean;
  allowTomorrowPreorder?: boolean;
  allowPreorderWhenClosed?: boolean;
  slotCutoffMinutes?: number;
  tomorrowBookingCutoffTime?: string | null;
  pickupInstructions?: string | null;
  tomorrowPaymentMode?: TomorrowPaymentMode;
  tomorrowTokenType?: TomorrowTokenType;
  tomorrowTokenValue?: number;
  tomorrowTokenMinAmount?: number;
  tomorrowTokenMaxAmount?: number | null;
  tomorrowTokenOrderThreshold?: number;
  tomorrowCancelCutoffTime?: string;
  tokenHoldMinutes?: number;
  timeSlots?: ShopTimeSlot[];
}

export interface FishLibraryItem {
  id: string;
  name: string;
  tamilName: string;
  waterType: WaterType;
  categoryTags: string[];
  defaultCutOptions: string[];
  suggestedPricePerKg: number;
  description: string;
  imageUrl: string;
  status: "APPROVED" | "PENDING" | "REJECTED";
  submittedByShopId?: string;
  submittedByShopName?: string;
  createdAt: string;
}

export interface CustomPackPrice {
  grams: number;
  label: string;
  price: number;
  enabled: boolean;
}

export interface MarketplaceProduct {
  id: string;
  shopId: string;
  name: string;
  tamilName: string;
  waterType: WaterType;
  categoryTags: string[];
  catchOrigin?: string;
  caughtTimeNote?: string;
  pricePerKg: number;
  itemCategory?: ItemCategory;
  subType?: string | null;
  skinOption?: SkinOption;
  cleanedYieldPct?: number;
  pricingMode?: "per_kg" | "custom_packs";
  allow250g?: boolean;
  allow500g?: boolean;
  allow1kg?: boolean;
  price250g?: number | null;
  price500g?: number | null;
  price1kg?: number | null;
  displayUnit?: "250g" | "500g" | "1kg";
  customPacks?: CustomPackPrice[];
  morningPricePerKg?: number | null;
  eveningPricePerKg?: number | null;
  tomorrowPricePerKg?: number | null;
  slotPricingNote?: string | null;
  stockGrams: number;
  inStock: boolean;
  caughtToday: boolean;
  isMarinated?: boolean;
  rating: number;
  ratingCount: number;
  description: string;
  cutOptions: string[];
  requireCutSelection?: boolean;
  imageUrl: string;
  isSample?: boolean;
  libraryApprovalStatus?: "APPROVED" | "PENDING" | "REJECTED";
  libraryItemId?: string;
}

export interface MarketplaceOffer {
  id: string;
  shopId: string;
  title: string;
  subtitle: string;
  couponCode: string;
  discountType: DiscountType;
  discountValue: number;
  maxDiscount?: number;
  minBillAmount: number;
  timeWindow?: string;
  active: boolean;
  /** Who pays for the discount so FissoFish never absorbs partner-funded promos */
  fundingSource?: "partner_funded" | "platform_funded";
  campaignType?: string;
  categorySlug?: string;
  appliesToProductIds?: string[];
  firstOrderOnly?: boolean;
  stackable?: boolean;
  validUntil?: string;
  termsText?: string;
}

export interface OrderLineItem {
  productId: string;
  name: string;
  waterType: WaterType;
  itemCategory?: ItemCategory;
  cutStyle: string;
  cleaningNote?: string;
  weightGrams: number;
  estimatedNetGrams: number;
  netYieldPercent: number;
  ratePerKg: number;
  lineTotal: number;
  appliedPriceBucket?: PriceBucket;
  appliedPricePerKg?: number;
  prior30dLowestPrice?: number | null;
}

export interface CustomerSavedAddress {
  id: string;
  customerPhone: string;
  label: "Home" | "Work" | "Other";
  houseNo: string;
  street: string;
  landmark: string;
  area?: string;
  pincode?: string;
  instructions?: string;
  fullAddress: string;
  lat: number;
  lng: number;
  mapsUrl: string;
  isDefault?: boolean;
  createdAt: string;
}

export interface MarketplaceOrder {
  id: string;
  invoiceNumber: string;
  orderType: "Delivery" | "Walk-In" | "Pickup";
  shopId: string;
  shopName: string;
  customerAccountKey?: string;
  customerName: string;
  customerPhone: string;
  customerAltWhatsapp?: string;
  deliveryAddress: string;
  customerHouseNo?: string;
  customerStreet?: string;
  customerLandmark?: string;
  customerArea?: string;
  customerPincode?: string;
  customerInstructions?: string;
  customerAddressLabel?: "Home" | "Work" | "Other";
  customerLat?: number;
  customerLng?: number;
  customerMapsUrl?: string;
  distanceKm: number;
  detectedEtaMins: number;
  deliverySlot: string;
  items: OrderLineItem[];
  upsellAddons?: Array<{ id: string; name: string; price: number }>;
  subtotal: number;
  discountAmount: number;
  referralDiscount?: number;
  walletUsed?: number;
  deliveryTip?: number;
  appliedOfferCode?: string;
  deliveryFee: number;
  gstAmount: number;
  grandTotal: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentLinkUrl: string;
  expectedAmountPaise: number;
  paidAmountPaise: number;
  razorpayOrderId?: string;
  razorpayPaymentLinkId?: string;
  razorpayShortUrl?: string;
  razorpaySignature?: string;
  utrNumber?: string;
  claimedPaidAmount?: number;
  amountPaid: number;
  paymentProofUrl?: string;
  razorpayPaymentId?: string;
  verifiedBy?: string;
  verifiedAt?: string;
  rejectionReason?: string;
  cancellationReason?: string;
  cancelledByRole?: "OWNER" | "ADMIN";
  cancelledByName?: string;
  cancelledAt?: string;
  orderStatus: OrderStatus;
  parcelChecklist?: ParcelChecklist;
  sealedParcelPhotoUrl?: string;
  freshnessRating?: number;
  cuttingRating?: number;
  speedRating?: number;
  isWalkIn?: boolean;
  billToken?: string;
  createdAt: string;
  // Scheduled Slot & Fulfillment
  fulfillmentType?: FulfillmentType;
  orderTiming?: "asap" | "scheduled_today" | "scheduled_tomorrow";
  scheduledDate?: string;
  slotId?: string;
  slotLabel?: string;
  slotPeriodBucket?: SlotPeriodBucket;
  slotStartTime?: string;
  slotEndTime?: string;
  slotExtraFee?: number;
  isPreorder?: boolean;
  readyForPickupAt?: string;
  // Advance Token & Split Payment
  paymentPlan?: PaymentPlan;
  paymentStage?: PaymentStage;
  amountDueNow?: number;
  advanceTokenAmount?: number;
  advancePaidAmount?: number;
  balanceDueAmount?: number;
  tokenPaymentMethod?: "razorpay" | "upi_qr" | "cod";
  tokenHoldExpiresAt?: string | null;
  balancePaymentMethod?: "cash" | "upi_qr" | "razorpay";
  balanceCollectedAt?: string;
  balanceCollectedBy?: string;
  cancellationPolicySnapshot?: {
    cancelCutoffTimeIst: string;
    tokenRefundOnShopCancel: boolean;
    slotDateIso?: string;
  };
  // Immutable Two-Tier Support Phone Snapshots
  shopCarePhoneSnapshot?: string | null;
  shopCareWhatsappSnapshot?: string | null;
  platformEscalationPhoneSnapshot?: string;
}

export interface MarketplaceReview {
  id: string;
  shopId: string;
  productId?: string;
  productName?: string;
  customerName: string;
  rating: number;
  freshnessRating?: number;
  cuttingRating?: number;
  speedRating?: number;
  tags: string[];
  comment: string;
  verifiedBuyer: boolean;
  isSample?: boolean;
  createdAt: string;
}

export type StaffRole = "OWNER" | "MANAGER" | "BILLING" | "CUTTING_DESK" | "DISPATCH";

export interface OwnerAccount {
  id: string;
  shopId: string;
  name: string;
  email: string;
  passwordHash: string;
  role?: StaffRole;
  emailVerified?: boolean;
  emailVerifiedAt?: string;
  passwordUpdatedAt?: string;
}

export interface StaffMember {
  id: string;
  shopId: string;
  name: string;
  email: string;
  phone?: string;
  passwordHash: string;
  role: Exclude<StaffRole, "OWNER">;
  active: boolean;
  createdAt: string;
}

export interface CapacityMetrics {
  customersCount: number;
  ordersIndexedCount: number;
  addressesIndexedCount: number;
  shopsCount: number;
  ownersCount: number;
  staffMembersCount: number;
  activeStaffCount: number;
  productsCount: number;
  mediaAssetsCount: number;
  mediaTotalBytes: number;
  storageBackend: "supabase" | "neon-postgres" | "local";
  concurrencyMode: "pg-optimistic-cas" | "local-queue";
  stateVersion: number;
}

export interface PaymentEventLog {
  id: string;
  orderId: string;
  shopId: string;
  invoiceNumber?: string;
  eventType: string;
  paymentMethod?: PaymentMethod | string;
  status: string;
  expectedAmountPaise: number;
  receivedAmountPaise: number;
  mismatchFlag: boolean;
  providerRef?: string;
  actor: string;
  notes?: string;
  createdAt: string;
}

export interface MarketplaceState {
  updatedAt: string;
  shops: MarketplaceShop[];
  products: MarketplaceProduct[];
  offers: MarketplaceOffer[];
  orders: MarketplaceOrder[];
  reviews: MarketplaceReview[];
  owners: OwnerAccount[];
  staffMembers: StaffMember[];
  addresses: CustomerSavedAddress[];
  paymentEvents: PaymentEventLog[];
  deliverySettings: DeliverySettings[];
  deliveryBookings: DeliveryBooking[];
  deliveryEvents: DeliveryEventLog[];
  wholesaleBatches: WholesaleProfitBatch[];
  freshnessClaims: FreshnessClaim[];
  bulkInquiries: BulkInquiry[];
  subscriptions: CatchSubscription[];
  stockAlerts: StockAlertRequest[];
  fishLibrary: FishLibraryItem[];
  shopStatusLogs?: ShopStatusLog[];
  productPriceHistory?: ProductPriceHistoryEntry[];
}

export interface CustomerPrefs {
  lang: "en" | "ta";
  locationPrompted: boolean;
  areaLabel?: string;
  lat?: number;
  lng?: number;
  pincode?: string;
}

export interface PublicMarketplaceSnapshot {
  shops: MarketplaceShop[];
  products: MarketplaceProduct[];
  offers: MarketplaceOffer[];
  orders: MarketplaceOrder[];
  reviews: MarketplaceReview[];
  addresses: CustomerSavedAddress[];
  deliverySettings: DeliverySettings[];
  subscriptions: CatchSubscription[];
  shopsTotal?: number;
  productsTotal?: number;
  pageLimit?: number;
  shopsHasMore?: boolean;
  productsHasMore?: boolean;
  customerPrefs?: CustomerPrefs;
  isPublicCachedSnapshot?: boolean;
}

export const DEFAULT_LOCATION = {
  areaLabel: "Gandhipuram, Coimbatore, Tamil Nadu 641012",
  shortLabel: "Gandhipuram, Coimbatore",
  city: "Coimbatore",
  pincode: "641012",
  lat: 11.01827,
  lng: 76.96777,
} as const;

export const LIVE_SITE_URL = "https://fissofish.in";

export const CART_UPSELL_ADDONS = [
  { id: "addon-masala", name: "Homemade Fish Fry Masala (100g)", price: 40 },
  { id: "addon-tamarind", name: "Tamarind & Kulambu Curry Pack", price: 35 },
  { id: "addon-ice", name: "Extra Food-Grade Ice Gel Pack", price: 20 },
  { id: "addon-banana-leaf", name: "Fresh Banana Leaf Wrap (2 pcs)", price: 15 },
  { id: "addon-lemon-onion", name: "Lemon + Small Shallots Combo", price: 30 },
] as const;

export const PROVIDER_DISPLAY: Record<
  DeliveryProvider,
  { label: string; short: string; badgeClass: string }
> = {
  OWN_RIDER: {
    label: "Own Shop Rider",
    short: "Own Rider",
    badgeClass: "bg-emerald-100 text-[#16A34A]",
  },
  RAPIDO_PARCEL: {
    label: "Rapido Parcel",
    short: "Rapido",
    badgeClass: "bg-amber-100 text-amber-800",
  },
  PORTER_2W: {
    label: "Porter 2-Wheeler",
    short: "Porter 2W",
    badgeClass: "bg-blue-100 text-blue-800",
  },
  SHIPROCKET_QUICK: {
    label: "Shiprocket Quick",
    short: "Shiprocket",
    badgeClass: "bg-purple-100 text-purple-800",
  },
};

/** Validates an Indian 10-digit mobile number and returns raw 10 digits or null. */
export function extractIndian10Digits(input: string): string | null {
  const digits = input.replace(/\D/g, "");
  if (digits.length === 10 && /^[6-9]/.test(digits)) return digits;
  if (digits.length === 12 && digits.startsWith("91") && /^[6-9]/.test(digits.slice(2))) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith("0") && /^[6-9]/.test(digits.slice(1))) {
    return digits.slice(1);
  }
  return null;
}

export function formatIndianPhone(input: string): string {
  const ten = extractIndian10Digits(input);
  if (!ten) return input.trim();
  return `+91 ${ten.slice(0, 5)} ${ten.slice(5)}`;
}

export function toWaMeDigits(input: string): string {
  const trimmed = input.trim();
  const ten = extractIndian10Digits(trimmed);
  if (ten) return `91${ten}`;
  const digits = trimmed.replace(/\D/g, "");
  if (!digits) return "";
  if (trimmed.startsWith("+") && digits.length > 10) return digits;
  if (digits.length === 10) return `91${digits}`;
  return digits.startsWith("91") ? digits : `91${digits}`;
}

export function hasValidCoords(lat: unknown, lng: unknown): lat is number {
  if (lat === null || lat === undefined || lat === "" || lng === null || lng === undefined || lng === "") {
    return false;
  }
  const nLat = Number(lat);
  const nLng = Number(lng);
  return (
    Number.isFinite(nLat) &&
    Number.isFinite(nLng) &&
    Math.abs(nLat) > 0.001 &&
    Math.abs(nLng) > 0.001 &&
    nLat >= -90 &&
    nLat <= 90 &&
    nLng >= -180 &&
    nLng <= 180
  );
}

export function parseGoogleMapsCoords(
  urlOrText: string
): { lat: number; lng: number; mapsUrl: string } | null {
  const text = urlOrText.trim();
  if (!text) return null;

  const patterns = [
    /@(-?\d+\.\d+),(-?\d+\.\d+)/,
    /[?&](?:q|ll|query|destination|center)=(-?\d+\.\d+)(?:%2C|,)(-?\d+\.\d+)/i,
    /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/,
    /^\s*(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)\s*$/,
  ];

  for (const re of patterns) {
    const m = text.match(re);
    if (m) {
      const lat = Number(m[1]);
      const lng = Number(m[2]);
      if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
        const mapsUrl = text.startsWith("http")
          ? text
          : `https://www.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}`;
        return { lat, lng, mapsUrl };
      }
    }
  }
  return null;
}

export function sanitizeCutOptions(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const clean = String(item || "").trim().slice(0, 60);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= 20) break;
  }
  return out;
}

export function getRecommendedCutsForItem(
  category: ItemCategory,
  itemName?: string
): string[] {
  const n = (itemName || "").toLowerCase();
  if (category === "fish") {
    if (n.includes("prawn") || n.includes("shrimp") || n.includes("இறால்")) {
      return [
        "Deveined Tail-On (நரம்பு நீக்கியது)",
        "Fully Peeled & Deveined",
        "Whole Cleaned (முழு இறால்)",
        "Butterfly Cut",
        "Head-On Cleaned",
      ];
    }
    if (n.includes("crab") || n.includes("நண்டு")) {
      return [
        "Cleaned Halves (நண்டு பாதியாக)",
        "Curry Cut Pieces",
        "Whole Cleaned (முழு நண்டு)",
        "Cracked Claws Only",
      ];
    }
    if (n.includes("squid") || n.includes("calamari") || n.includes("கணவாய்")) {
      return [
        "Rings Cut (வளையம்)",
        "Cleaned Whole Tube",
        "Stuffing Ready",
        "Fry Pieces",
      ];
    }
    return [
      "Curry Cut (குழம்பு கட்)",
      "Fry Slices (வறுவல் துண்டு)",
      "Steaks / Center Cut (நடு துண்டு)",
      "Whole Cleaned (முழு மீன் சுத்தம்)",
      "Whole Cleaned with Head & Tail",
      "Head & Tail Removed",
      "Boneless Fillet (முள் இல்லா துண்டு)",
      "Biryani Pieces (பிரியாணி துண்டு)",
      "Thin Fry Slice (மெல்லிய வறுவல்)",
    ];
  }
  if (category === "chicken") {
    return [
      "Curry Cut - Skinless (குழம்பு கட்)",
      "Curry Cut - With Skin",
      "Biryani Cut (பிரியாணி கட்)",
      "Boneless Cubes (போன்லெஸ்)",
      "Breast Pieces",
      "Drumsticks / Leg Piece",
      "Wings",
      "Whole Chicken (முழு கோழி)",
      "Lollipop Cut",
    ];
  }
  if (category === "mutton") {
    return [
      "Curry Cut (குழம்பு கட்)",
      "Biryani Cut (பிரியாணி கட்)",
      "Boneless Mutton (போன்லெஸ்)",
      "Chops / Ribs",
      "Keema / Minced",
      "Soup Bones (எலும்பு)",
      "Liver Pieces (ஈரல்)",
    ];
  }
  return [...(ITEM_CATEGORY_META[category]?.defaultCuts || [])];
}

export function estimateNetYield(
  cutStyle: string,
  grossGrams: number
): { netGrams: number; yieldPercent: number } {
  const lower = (cutStyle || "").toLowerCase();
  let yieldPercent = 72;
  if (lower.includes("boneless") || lower.includes("fillet")) {
    yieldPercent = 58;
  } else if (lower.includes("head") || lower.includes("whole")) {
    yieldPercent = 82;
  } else if (lower.includes("fry") || lower.includes("steak") || lower.includes("marinat")) {
    yieldPercent = 75;
  } else if (lower.includes("prawn") || lower.includes("devein")) {
    yieldPercent = 65;
  }
  return {
    yieldPercent,
    netGrams: Math.round((grossGrams * yieldPercent) / 100),
  };
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  const straightKm = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const roadKm = straightKm * 1.22;
  return Math.max(0.6, Number(roadKm.toFixed(1)));
}

export function calculateEtaAndFee(
  shop: MarketplaceShop,
  userLat: number,
  userLng: number,
  subtotal = 0
) {
  const coordsAvailable = hasValidCoords(shop.lat, shop.lng) && hasValidCoords(userLat, userLng);
  if (!coordsAvailable) {
    const freeMin = shop.freeDeliveryMinBill || 0;
    const freeDeliveryApplied = freeMin > 0 && subtotal >= freeMin;
    return {
      coordsAvailable: false,
      distanceKm: 0,
      etaMins: 30,
      deliveryFee: shop.deliveryEnabled === false ? 0 : freeDeliveryApplied ? 0 : Math.round(shop.deliveryBaseFee || 0),
      outOfZone: shop.deliveryEnabled === false,
      freeDeliveryApplied,
      pickupOnly: shop.deliveryEnabled === false,
    };
  }
  const distanceKm = haversineKm(userLat, userLng, shop.lat, shop.lng);
  if (shop.deliveryEnabled === false) {
    return {
      coordsAvailable: true,
      distanceKm,
      etaMins: 0,
      deliveryFee: 0,
      outOfZone: true,
      freeDeliveryApplied: false,
      pickupOnly: true,
    };
  }
  const etaMins = Math.min(75, Math.max(16, Math.round(14 + distanceKm * 4.2)));
  const maxRadius = shop.maxDeliveryRadiusKm || 12;
  const outOfZone = distanceKm > maxRadius;
  const freeMin = shop.freeDeliveryMinBill || 0;
  const freeDeliveryApplied = freeMin > 0 && subtotal >= freeMin;
  const deliveryFee = freeDeliveryApplied
    ? 0
    : Math.round(shop.deliveryBaseFee + Math.max(0, distanceKm - 1) * shop.deliveryPerKmFee);
  return { coordsAvailable: true, distanceKm, etaMins, deliveryFee, outOfZone, freeDeliveryApplied, pickupOnly: false };
}

export function recommendProviderForDistance(
  distanceKm: number,
  settings?: DeliverySettings
): { band: "BAND_1" | "BAND_2" | "BAND_3"; provider: DeliveryProvider; requiresPrepaid: boolean } {
  const s = settings ?? {
    shopId: "",
    band1MaxKm: 2,
    band1Provider: "OWN_RIDER" as DeliveryProvider,
    band2MaxKm: 8,
    band2Waterfall: ["RAPIDO_PARCEL", "PORTER_2W", "SHIPROCKET_QUICK"] as DeliveryProvider[],
    band2FallbackSeconds: 90,
    band3MaxKm: 15,
    band3Mode: "SCHEDULED_BATCH" as const,
    providerMode: "MANUAL_SMART" as const,
    feeMode: "SHOP_RATE" as const,
    disableCodFor3pl: true,
    autoBookTrigger: "MANUAL" as const,
    prepaidWalletBalance: 1500,
  };

  if (distanceKm <= s.band1MaxKm) {
    return { band: "BAND_1", provider: s.band1Provider, requiresPrepaid: false };
  }
  if (distanceKm <= s.band2MaxKm) {
    const provider = s.band2Waterfall[0] || "RAPIDO_PARCEL";
    return {
      band: "BAND_2",
      provider,
      requiresPrepaid: s.disableCodFor3pl && provider !== "OWN_RIDER",
    };
  }
  return {
    band: "BAND_3",
    provider: s.band2Waterfall[1] || "PORTER_2W",
    requiresPrepaid: s.disableCodFor3pl,
  };
}
