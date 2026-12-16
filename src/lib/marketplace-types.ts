export type WaterType = "DAM FISH" | "SEA FISH";
export type SpecialistType = "dam" | "sea" | "both";
export type DiscountType = "percent" | "flat" | "free_delivery";
export type OrderStatus =
  | "Order Received"
  | "Cleaning & Cutting"
  | "Out for Delivery"
  | "Delivered";

export interface MarketplaceShop {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  specialty: string;
  specialistType: SpecialistType;
  coverImage: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
  mapsUrl: string;
  phone: string;
  whatsapp: string;
  fssaiNumber: string;
  upiId: string;
  accentColor: string;
  hours: string;
  isOpen: boolean;
  rating: number;
  reviewCount: number;
  deliveryBaseFee: number;
  deliveryPerKmFee: number;
}

export interface MarketplaceProduct {
  id: string;
  shopId: string;
  name: string;
  tamilName: string;
  waterType: WaterType;
  categoryTags: string[];
  pricePerKg: number;
  stockGrams: number;
  inStock: boolean;
  caughtToday: boolean;
  rating: number;
  ratingCount: number;
  description: string;
  cutOptions: string[];
  imageUrl: string;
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
}

export interface OrderLineItem {
  productId: string;
  name: string;
  waterType: WaterType;
  cutStyle: string;
  weightGrams: number;
  ratePerKg: number;
  lineTotal: number;
}

export interface MarketplaceOrder {
  id: string;
  invoiceNumber: string;
  shopId: string;
  shopName: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  distanceKm: number;
  detectedEtaMins: number;
  deliverySlot: string;
  items: OrderLineItem[];
  subtotal: number;
  discountAmount: number;
  appliedOfferCode?: string;
  deliveryFee: number;
  gstAmount: number;
  grandTotal: number;
  paymentMethod: "PAYMENT_LINK" | "COD";
  paymentStatus: "PAID" | "COD" | "PENDING";
  paymentLinkUrl: string;
  orderStatus: OrderStatus;
  isWalkIn?: boolean;
  createdAt: string;
}

export interface MarketplaceReview {
  id: string;
  shopId: string;
  productId?: string;
  productName?: string;
  customerName: string;
  rating: number;
  tags: string[];
  comment: string;
  verifiedBuyer: boolean;
  createdAt: string;
}

export interface OwnerAccount {
  id: string;
  shopId: string;
  name: string;
  email: string;
  passwordHash: string;
}

export interface MarketplaceState {
  updatedAt: string;
  shops: MarketplaceShop[];
  products: MarketplaceProduct[];
  offers: MarketplaceOffer[];
  orders: MarketplaceOrder[];
  reviews: MarketplaceReview[];
  owners: OwnerAccount[];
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
  const d = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.max(0.8, Number(d.toFixed(1)));
}

export function calculateEtaAndFee(shop: MarketplaceShop, userLat: number, userLng: number) {
  const distanceKm = haversineKm(userLat, userLng, shop.lat, shop.lng);
  const etaMins = Math.min(65, Math.max(16, Math.round(14 + distanceKm * 4.5)));
  const deliveryFee = Math.round(
    shop.deliveryBaseFee + Math.max(0, distanceKm - 1) * shop.deliveryPerKmFee
  );
  return { distanceKm, etaMins, deliveryFee };
}
