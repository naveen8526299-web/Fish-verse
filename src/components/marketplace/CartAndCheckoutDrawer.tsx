"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { trackPurchaseComplete } from "@/lib/analytics-client";
import {
  Tag,
  Copy,
  CheckCircle2,
  Share2,
  Plus,
  Minus,
  Trash2,
  ArrowRight,
  Clock,
  Upload,
  Smartphone,
  AlertTriangle,
  MapPin,
  ShieldCheck,
  LocateFixed,
  BookmarkCheck,
} from "lucide-react";
import type {
  CustomerSavedAddress,
  DeliverySettings,
  MarketplaceOffer,
  MarketplaceOrder,
  MarketplaceProduct,
  MarketplaceShop,
  PaymentMethod,
} from "@/lib/marketplace-types";
import {
  calculateEtaAndFee,
  CART_UPSELL_ADDONS,
  estimateNetYield,
  extractIndian10Digits,
  recommendProviderForDistance,
  toWaMeDigits,
} from "@/lib/marketplace-types";
import type { SelectedLocation } from "./LocationPickerModal";
import { useRouter } from "next/navigation";
import { computePackLineTotal } from "@/lib/cart-utils";
import { type AppLang, UI_TEXT } from "@/lib/i18n";
import { useHistoryOverlay } from "@/components/navigation/NavigationHistoryProvider";
import { AppBackBar } from "@/components/navigation/AppBackBar";
import { PolicyReaderModal } from "@/components/legal/PolicyReaderModal";
import { PlatformHelplineInline } from "@/components/legal/PlatformHelpline";
import { formatIndianPhone } from "@/lib/phone";
import { getOrCreateDeviceId } from "@/lib/legal-consent";
import { computeShopAvailability } from "@/lib/shop-availability";
import {
  computeTomorrowTokenPlan,
  getIstTodayAndTomorrowIso,
  resolveProductUnitPrice,
  type AvailableSlotResult,
  type PaymentPlan,
} from "@/lib/time-slots";
import { UpiQrCodeImage } from "./UpiQrCodeImage";
import { getOneTimeCurrentLocation } from "@/lib/browser-gps";
import { formatCustomerToShopWhatsAppUrl } from "./InvoiceAndBillsModal";

interface RazorpayHandlerResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

async function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  if (window.Razorpay) return true;
  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(true));
      existing.addEventListener("error", () => resolve(false));
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export interface CartEntry {
  product: MarketplaceProduct;
  cutStyle: string;
  cleaningNote?: string;
  weightGrams: number;
}

export function computeOfferDiscount(
  offer: MarketplaceOffer | undefined,
  subtotal: number,
  deliveryFee: number
): number {
  if (!offer || !offer.active || subtotal < offer.minBillAmount) return 0;
  if (offer.discountType === "percent") {
    const raw = Math.round((subtotal * offer.discountValue) / 100);
    return offer.maxDiscount ? Math.min(offer.maxDiscount, raw) : raw;
  }
  if (offer.discountType === "flat") {
    return Math.min(subtotal, offer.discountValue);
  }
  if (offer.discountType === "free_delivery") {
    return deliveryFee;
  }
  return 0;
}

export function CartAndCheckoutDrawer({
  open,
  onClose,
  lang = "en",
  cart,
  shop,
  deliverySettings,
  location,
  savedAddresses = [],
  onAddressesUpdated,
  onSelectLocation,
  onOpenLocationPicker,
  offers,
  selectedCoupon,
  onSelectCoupon,
  onUpdateWeight,
  onRemoveItem,
  onClearCart,
  onOrderCreated,
  resumePaymentOrder,
  onClearResumePayment,
  onShopClosedRefresh,
}: {
  open: boolean;
  onClose: () => void;
  lang?: AppLang;
  cart: CartEntry[];
  shop?: MarketplaceShop;
  deliverySettings?: DeliverySettings;
  location: SelectedLocation;
  savedAddresses?: CustomerSavedAddress[];
  onAddressesUpdated?: (addrs: CustomerSavedAddress[]) => void;
  onSelectLocation?: (loc: SelectedLocation) => void;
  onOpenLocationPicker?: () => void;
  offers: MarketplaceOffer[];
  selectedCoupon: string;
  onSelectCoupon: (code: string) => void;
  onUpdateWeight: (productId: string, cutStyle: string, weightGrams: number) => void;
  onRemoveItem: (productId: string, cutStyle: string) => void;
  onClearCart: () => void;
  onOrderCreated: (order: MarketplaceOrder) => void;
  resumePaymentOrder?: MarketplaceOrder | null;
  onClearResumePayment?: () => void;
  onShopClosedRefresh?: () => void;
}) {
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [houseNo, setHouseNo] = useState(location.houseNo || "");
  const [street, setStreet] = useState(location.street || "");
  const [landmark, setLandmark] = useState(location.landmark || "");
  const [area, setArea] = useState(location.area || location.label || "");
  const [pincode, setPincode] = useState(location.pincode || "");
  const [instructions, setInstructions] = useState(location.instructions || "");
  const [addressLabel, setAddressLabel] = useState<"Home" | "Work" | "Other">(
    location.addressLabel || "Home"
  );
  const [pinLat, setPinLat] = useState(location.lat);
  const [pinLng, setPinLng] = useState(location.lng);
  const [pinMapsUrl, setPinMapsUrl] = useState(
    location.mapsUrl || `https://maps.google.com/?q=${location.lat.toFixed(6)},${location.lng.toFixed(6)}`
  );
  const [locatingPin, setLocatingPin] = useState(false);
  const [pinBlockedMsg, setPinBlockedMsg] = useState<string | null>(null);
  const [saveAddressToDb, setSaveAddressToDb] = useState(true);
  const [useAltWhatsapp, setUseAltWhatsapp] = useState(false);
  const [altWhatsapp, setAltWhatsapp] = useState("");
  const [orderType, setOrderType] = useState<"Delivery" | "Pickup">("Delivery");
  const router = useRouter();
  const [reviewStep, setReviewStep] = useState(false);
  const [policyGateOpen, setPolicyGateOpen] = useState(false);
  const [termsAcceptedVer, setTermsAcceptedVer] = useState<string | null>(null);
  const [activeTermsVer, setActiveTermsVer] = useState<string>("1.0.0");
  const [slotDay, setSlotDay] = useState<"today" | "tomorrow">("today");
  const [todaySlots, setTodaySlots] = useState<AvailableSlotResult[]>([]);
  const [tomorrowSlots, setTomorrowSlots] = useState<AvailableSlotResult[]>([]);
  const [selectedSlotId, setSelectedSlotId] = useState<string>("");
  const [selectedPaymentPlan, setSelectedPaymentPlan] = useState<PaymentPlan>("full");

  useEffect(() => {
    if (!open || !shop?.id) return;
    const f = shop.deliveryEnabled === false || orderType === "Pickup" ? "pickup" : "delivery";
    fetch(`/api/slots?shopId=${encodeURIComponent(shop.id)}&fulfillment=${f}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          setTodaySlots(d.todaySlots || []);
          setTomorrowSlots(d.tomorrowSlots || []);
        }
      })
      .catch(() => {});
  }, [open, shop?.id, shop?.deliveryEnabled, orderType]);

  useEffect(() => {
    if (!open) return;
    const guestId = getOrCreateDeviceId();
    fetch(`/api/legal/acceptance?guestSessionId=${encodeURIComponent(guestId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.activeVersions?.terms) setActiveTermsVer(d.activeVersions.terms);
        if (d?.acceptedVersions?.terms) setTermsAcceptedVer(d.acceptedVersions.terms);
      })
      .catch(() => {});
  }, [open]);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("UPI_QR");
  const [showOffersModal, setShowOffersModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const submitLockRef = useRef(false);
  const [selectedUpsells, setSelectedUpsells] = useState<string[]>([]);
  const [deliveryTip, setDeliveryTip] = useState<number>(0);
  const [referralInput, setReferralInput] = useState<string>("");
  const referralCodeToSend = referralInput.trim().toUpperCase();
  const [preOrderTomorrow, setPreOrderTomorrow] = useState(false);
  const [tomorrowSlot, setTomorrowSlot] = useState("Morning Catch (6:30 – 8:00 AM)");
  const [subFrequency, setSubFrequency] = useState<"" | "weekly_sunday" | "twice_weekly">("");
  const [tomorrowIso] = useState(() =>
    new Date(Date.now() + 86400000).toISOString().slice(0, 10)
  );
  const [liveDistanceOverride, setLiveDistanceOverride] = useState<{
    shopId: string;
    lat: number;
    lng: number;
    distanceKm: number;
    etaMins: number;
    source: string;
  } | null>(null);

  const t = UI_TEXT[lang];
  const isPickupOnlyShop = shop?.deliveryEnabled === false;
  const effectiveOrderType: "Delivery" | "Pickup" = isPickupOnlyShop ? "Pickup" : orderType;

  useEffect(() => {
    setPinLat(location.lat);
    setPinLng(location.lng);
    setPinMapsUrl(
      location.mapsUrl || `https://maps.google.com/?q=${location.lat.toFixed(6)},${location.lng.toFixed(6)}`
    );
    if (location.houseNo) setHouseNo(location.houseNo);
    if (location.street) setStreet(location.street);
    if (location.landmark) setLandmark(location.landmark);
    if (location.area || location.label) setArea(location.area || location.label);
    if (location.pincode) setPincode(location.pincode);
    if (location.instructions) setInstructions(location.instructions);
  }, [location]);

  useEffect(() => {
    if (!open || !shop || effectiveOrderType !== "Delivery") return;
    if (
      liveDistanceOverride &&
      liveDistanceOverride.shopId === shop.id &&
      liveDistanceOverride.lat === pinLat &&
      liveDistanceOverride.lng === pinLng
    ) {
      return;
    }
    let active = true;
    fetch(
      `/api/maps?action=distance_matrix&originLat=${shop.lat}&originLng=${shop.lng}&destLat=${pinLat}&destLng=${pinLng}`
    )
      .then((r) => r.json())
      .then((d: { distanceKm?: number; etaMins?: number; source?: string }) => {
        if (active && typeof d.distanceKm === "number" && typeof d.etaMins === "number") {
          setLiveDistanceOverride({
            shopId: shop.id,
            lat: pinLat,
            lng: pinLng,
            distanceKm: d.distanceKm,
            etaMins: d.etaMins,
            source: d.source || "haversine_fallback",
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [open, shop, effectiveOrderType, pinLat, pinLng, liveDistanceOverride]);

  // Payment Verification Modal state
  const [localPaymentOrder, setLocalPaymentOrder] = useState<MarketplaceOrder | null>(null);
  const [qrTab, setQrTab] = useState<"dynamic" | "custom">("dynamic");
  const [utrInput, setUtrInput] = useState("");
  const [paidAmountInput, setPaidAmountInput] = useState("");
  const [proofUrl, setProofUrl] = useState("");
  const [uploadingProof, setUploadingProof] = useState(false);
  const [submittingProof, setSubmittingProof] = useState(false);

  const paymentModalOrder = resumePaymentOrder || localPaymentOrder;
  const activePaymentShop =
    shop || undefined;

  useHistoryOverlay(
    Boolean(paymentModalOrder),
    () => {
      const ord = paymentModalOrder;
      setLocalPaymentOrder(null);
      onClearResumePayment?.();
      if (ord) onOrderCreated(ord);
      onClose();
    },
    "checkout-payment-modal",
    {
      isDirty: utrInput.trim().length > 0 && !submittingProof,
      confirmMessage:
        "You typed a UTR number that isn't submitted yet. Leave payment screen?\nUTR எண் சமர்ப்பிக்கப்படவில்லை. பின்செல்லவா?",
    }
  );
  useHistoryOverlay(
    open && reviewStep,
    () => setReviewStep(false),
    "checkout-review-step"
  );

  if (!open && !paymentModalOrder) return null;

  const subtotal = cart.reduce(
    (sum, item) => sum + computePackLineTotal(item.product, item.weightGrams),
    0
  );
  const upsellTotal = selectedUpsells.reduce((sum, id) => {
    const found = CART_UPSELL_ADDONS.find((u) => u.id === id);
    return sum + (found ? found.price : 0);
  }, 0);

  const baseEta =
    effectiveOrderType === "Pickup"
      ? { coordsAvailable: true, distanceKm: 0, etaMins: 15, deliveryFee: 0, outOfZone: false, freeDeliveryApplied: true, pickupOnly: isPickupOnlyShop }
      : shop
      ? calculateEtaAndFee(shop, pinLat, pinLng, subtotal)
      : { coordsAvailable: false, distanceKm: 2.5, etaMins: 28, deliveryFee: 35, outOfZone: false, freeDeliveryApplied: false, pickupOnly: false };

  const matchedOverride =
    effectiveOrderType === "Delivery" &&
    shop &&
    liveDistanceOverride &&
    liveDistanceOverride.shopId === shop.id &&
    liveDistanceOverride.lat === pinLat &&
    liveDistanceOverride.lng === pinLng &&
    liveDistanceOverride.source === "google_distance_matrix"
      ? liveDistanceOverride
      : null;

  const etaInfo = matchedOverride && shop
    ? {
        ...baseEta,
        distanceKm: matchedOverride.distanceKm,
        etaMins: matchedOverride.etaMins,
        outOfZone: matchedOverride.distanceKm > (shop.maxDeliveryRadiusKm || 12),
        deliveryFee: baseEta.freeDeliveryApplied
          ? 0
          : Math.round(
              shop.deliveryBaseFee +
                Math.max(0, matchedOverride.distanceKm - 1) * shop.deliveryPerKmFee
            ),
      }
    : baseEta;

  const activeOffer = offers.find(
    (o) =>
      o.active &&
      (!o.shopId || o.shopId === shop?.id) &&
      o.couponCode.toUpperCase() === selectedCoupon.toUpperCase()
  );
  const offerDiscount = computeOfferDiscount(activeOffer, subtotal, etaInfo.deliveryFee);
  // Referral & reward credits are verified strictly server-side (no unverified client deductions).
  const discountAmount = Math.min(subtotal, offerDiscount);
  const walletUsed = 0;
  const effectiveDelivery =
    effectiveOrderType === "Pickup" ||
    (activeOffer?.discountType === "free_delivery" && subtotal >= activeOffer.minBillAmount)
      ? 0
      : etaInfo.deliveryFee;
  const effectiveTip = effectiveOrderType === "Delivery" && shop?.deliveryEnabled !== false ? deliveryTip : 0;
  const grandTotal = Math.max(
    0,
    subtotal + upsellTotal - discountAmount + effectiveDelivery + effectiveTip
  );

  const validName = customerName.trim().length >= 2;
  const validPhoneDigits = extractIndian10Digits(customerPhone);
  const validAltDigits = !useAltWhatsapp || Boolean(extractIndian10Digits(altWhatsapp));
  const cleanPincode = pincode.replace(/\D/g, "").slice(0, 6);
  const validDeliveryAddress =
    effectiveOrderType !== "Delivery" ||
    (houseNo.trim().length > 0 &&
      street.trim().length > 0 &&
      landmark.trim().length > 0 &&
      area.trim().length > 0 &&
      /^\d{6}$/.test(cleanPincode));

  const formattedCheckoutAddress =
    effectiveOrderType === "Pickup"
      ? `Pickup — ${shop?.address || ""}`
      : [
          houseNo.trim(),
          street.trim(),
          area.trim(),
          cleanPincode ? `- ${cleanPincode}` : "",
          landmark.trim() ? `(Near ${landmark.trim()})` : "",
        ]
          .filter(Boolean)
          .join(", ");

  const handleUseCurrentPinInCheckout = async () => {
    setLocatingPin(true);
    setPinBlockedMsg(null);
    const gps = await getOneTimeCurrentLocation();
    if (!gps.ok) {
      setLocatingPin(false);
      setPinBlockedMsg(gps.message);
      return;
    }
    const mapsUrl = `https://maps.google.com/?q=${gps.lat.toFixed(6)},${gps.lng.toFixed(6)}`;
    setPinLat(gps.lat);
    setPinLng(gps.lng);
    setPinMapsUrl(mapsUrl);
    try {
      const rev = await fetch(
        `/api/maps?action=reverse_geocode&lat=${encodeURIComponent(gps.lat)}&lng=${encodeURIComponent(gps.lng)}`
      );
      if (rev.ok) {
        const d = (await rev.json()) as {
          result?: { street?: string; area?: string; city?: string; pincode?: string };
        };
        if (d.result?.street || d.result?.area) {
          setStreet((prev) => prev || `${d.result?.street || d.result?.area || ""}${d.result?.city ? `, ${d.result.city}` : ""}`);
          setArea((prev) => prev || d.result?.area || d.result?.street?.split(",")[0]?.trim() || "");
          if (d.result?.pincode) setPincode((prev) => prev || d.result?.pincode || "");
        }
      }
    } catch {
      // Reverse geocode hint only; written address remains manual
    } finally {
      setLocatingPin(false);
      toast.success("Map pin updated from live location! Confirm written address details below.");
    }
  };
  const routing = recommendProviderForDistance(etaInfo.distanceKm, deliverySettings);
  const codDisabledBy3pl =
    effectiveOrderType === "Delivery" && routing.requiresPrepaid;
  const codDisabledByLimit = Boolean(shop?.codMaxLimit && grandTotal > shop.codMaxLimit);
  const codBlocked = codDisabledByLimit || codDisabledBy3pl;
  const freeThreshold = shop?.freeDeliveryMinBill || 799;
  const freeProgressPct = Math.min(100, Math.round((subtotal / freeThreshold) * 100));

  const handleCheckout = async () => {
    if (!shop || cart.length === 0) return;
    if (!validName) {
      toast.error("Please enter customer full name (min 2 characters).");
      return;
    }
    if (!validPhoneDigits) {
      toast.error("Please enter a valid 10-digit Indian mobile / WhatsApp number.");
      return;
    }
    if (!validAltDigits) {
      toast.error("Alternate WhatsApp number must be 10 valid digits.");
      return;
    }
    if (effectiveOrderType === "Delivery" && !validDeliveryAddress) {
      toast.error(
        "Enter complete manual delivery address: House/Flat No., Street, Landmark, Area, and 6-digit Pincode."
      );
      return;
    }
    if (effectiveOrderType === "Delivery" && etaInfo.outOfZone) {
      toast.error(
        `Your pin is ${etaInfo.distanceKm} km away (max ${shop.maxDeliveryRadiusKm} km). Update location or choose Pickup.`
      );
      return;
    }

    if (submitLockRef.current) return;
    submitLockRef.current = true;
    setSubmitting(true);
    try {
      if (effectiveOrderType === "Delivery" && saveAddressToDb) {
        fetch("/api/marketplace", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "save_address",
            customerPhone: validPhoneDigits,
            label: addressLabel,
            houseNo: houseNo.trim(),
            street: street.trim(),
            landmark: landmark.trim(),
            area: area.trim(),
            pincode: cleanPincode,
            instructions: instructions.trim() || undefined,
            lat: pinLat,
            lng: pinLng,
            mapsUrl: pinMapsUrl,
            isDefault: true,
          }),
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => {
            if (d?.addresses) onAddressesUpdated?.(d.addresses);
          })
          .catch(() => {});
      }

      onSelectLocation?.({
        ...location,
        label: area.trim() || location.label,
        address: formattedCheckoutAddress,
        houseNo: houseNo.trim(),
        street: street.trim(),
        landmark: landmark.trim(),
        area: area.trim(),
        pincode: cleanPincode,
        instructions: instructions.trim() || undefined,
        addressLabel,
        lat: pinLat,
        lng: pinLng,
        mapsUrl: pinMapsUrl,
      });

      const res = await fetch("/api/marketplace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_order",
          shopId: shop.id,
          orderType: effectiveOrderType,
          customerName: customerName.trim(),
          customerPhone: validPhoneDigits,
          customerAltWhatsapp: useAltWhatsapp ? altWhatsapp : undefined,
          deliveryAddress: formattedCheckoutAddress,
          customerHouseNo: houseNo.trim(),
          customerStreet: street.trim(),
          customerLandmark: landmark.trim(),
          customerArea: area.trim(),
          customerPincode: cleanPincode,
          customerInstructions: instructions.trim() || undefined,
          customerAddressLabel: addressLabel,
          userLat: pinLat,
          userLng: pinLng,
          customerMapsUrl: pinMapsUrl,
          deliverySlot:
            effectiveOrderType === "Pickup"
              ? "Counter Pickup"
              : preOrderTomorrow || slotDay === "tomorrow"
              ? tomorrowSlot
              : location.slot,
          preOrderDate: preOrderTomorrow || slotDay === "tomorrow" ? tomorrowIso : undefined,
          fulfillmentType: effectiveOrderType === "Pickup" ? "pickup" : "delivery",
          scheduledDate:
            slotDay === "tomorrow" || preOrderTomorrow
              ? getIstTodayAndTomorrowIso().tomorrowIso
              : getIstTodayAndTomorrowIso().todayIso,
          slotId: selectedSlotId || undefined,
          paymentPlan: selectedPaymentPlan,
          couponCode: activeOffer ? activeOffer.couponCode : "",
          referralCode: referralCodeToSend || undefined,
          deliveryTip: effectiveTip,
          upsellAddonIds: selectedUpsells,
          subscriptionFrequency: subFrequency || undefined,
          paymentMethod,
          items: cart.map((c) => ({
            productId: c.product.id,
            cutStyle: c.cutStyle,
            cleaningNote: c.cleaningNote,
            weightGrams: c.weightGrams,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.code === "SHOP_CLOSED") {
          onShopClosedRefresh?.();
        }
        toast.error(data.error || "Could not place order.");
        return;
      }
      const order = data.order as MarketplaceOrder;
      trackPurchaseComplete({
        transactionId: order.invoiceNumber,
        shopId: order.shopId,
        value: Number(order.grandTotal || 0),
        shipping: Number(order.deliveryFee || 0),
        items: (order.items || []).map((it) => ({
          id: it.productId,
          name: it.name,
          price: Number(it.lineTotal || 0),
          weightGrams: it.weightGrams,
        })),
      });
      onClearCart();
      if (paymentMethod === "UPI_QR" || paymentMethod === "PAYMENT_LINK") {
        setPaidAmountInput(String(order.grandTotal));
        setUtrInput("");
        setProofUrl("");
        setQrTab(shop.customQrUrl ? "custom" : "dynamic");
        setLocalPaymentOrder(order);
        toast.success(`Invoice ${order.invoiceNumber} created — scan UPI QR & submit UTR.`);
      } else if (paymentMethod === "RAZORPAY") {
        const rzpInitRes = await fetch("/api/razorpay/create-order", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ order_id: order.id }),
        });
        const rzpData = await rzpInitRes.json();

        if (!rzpInitRes.ok || !rzpData.razorpay_order_id) {
          toast.info(
            rzpData.error ||
              "Razorpay secrets not configured yet — switched to Direct Shop UPI QR!"
          );
          setPaidAmountInput(String(order.grandTotal));
          setUtrInput("");
          setProofUrl("");
          setQrTab(shop.customQrUrl ? "custom" : "dynamic");
          setLocalPaymentOrder(order);
          return;
        }

        const loaded = await loadRazorpayCheckoutScript();
        if (!loaded || !window.Razorpay) {
          toast.error("Could not load Razorpay Checkout JS — use UPI QR instead.");
          setLocalPaymentOrder(order);
          return;
        }

        const rzp = new window.Razorpay({
          key: rzpData.key_id,
          amount: rzpData.amount,
          currency: rzpData.currency || "INR",
          name: shop.name,
          description: `Fisso Invoice ${order.invoiceNumber}`,
          order_id: rzpData.razorpay_order_id,
          prefill: {
            name: order.customerName,
            contact: `+91${validPhoneDigits}`,
          },
          theme: { color: "#205651" },
          modal: {
            ondismiss: () => {
              onOrderCreated(order);
              onClose();
              toast.info(`Order ${order.invoiceNumber} saved as UNPAID. Complete payment anytime from My Bills.`);
            },
          },
          handler: async (response: RazorpayHandlerResponse) => {
            try {
              const verifyRes = await fetch("/api/razorpay/verify-payment", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  order_id: order.id,
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_signature: response.razorpay_signature,
                }),
              });
              const verifyData = await verifyRes.json();
              const finalOrder = (verifyData.order as MarketplaceOrder) || order;
              onOrderCreated(finalOrder);
              onClose();
              if (verifyData.verified) {
                toast.success(`Payment verified! Invoice ${finalOrder.invoiceNumber} is PAID.`);
              } else {
                toast.error(verifyData.error || "Payment mismatch flagged for owner review.");
              }
            } catch {
              onOrderCreated(order);
              onClose();
              toast.info("Verification pending webhook sync.");
            }
          },
        });
        rzp.open();
      } else {
        onOrderCreated(order);
        onClose();
        toast.success(`Order ${order.invoiceNumber} placed (COD — Collect ₹${order.grandTotal})!`);
      }
    } catch {
      toast.error("Network error placing order.");
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  };

  const handleUploadProof = async (file: File) => {
    setUploadingProof(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("bucket", "payment-proofs");
      fd.append("shopId", paymentModalOrder?.shopId || "public");
      if (paymentModalOrder?.id) {
        fd.append("orderId", paymentModalOrder.id);
      }
      const res = await fetch("/api/media", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not upload screenshot.");
        return;
      }
      setProofUrl(data.url);
      toast.success("Payment screenshot attached!");
    } catch {
      toast.error("Failed to upload screenshot.");
    } finally {
      setUploadingProof(false);
    }
  };

  const handleSubmitUtrVerification = async () => {
    if (!paymentModalOrder) return;
    const cleanUtr = utrInput.trim().toUpperCase();
    if (cleanUtr.length < 8) {
      toast.error("Enter a valid 12-digit UTR / Transaction Ref ID.");
      return;
    }
    const amt = Math.max(1, Math.round(Number(paidAmountInput || paymentModalOrder.grandTotal)));
    setSubmittingProof(true);
    try {
      const res = await fetch("/api/marketplace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submit_payment_proof",
          orderId: paymentModalOrder.id,
          utrNumber: cleanUtr,
          claimedPaidAmount: amt,
          paymentProofUrl: proofUrl || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not submit payment proof.");
        return;
      }
      const updated = data.order as MarketplaceOrder;
      setLocalPaymentOrder(null);
      onClearResumePayment?.();
      onOrderCreated(updated);
      onClose();
      toast.success(
        `Submitted UTR ${cleanUtr}! Status: PENDING VERIFICATION. Send on Shop WhatsApp for fastest dispatch.`
      );
      // Replace history entry so Back from Tracking NEVER reopens the payment submit form
      router.replace(`/track/${encodeURIComponent(updated.invoiceNumber)}`);
    } catch {
      toast.error("Could not submit verification.");
    } finally {
      setSubmittingProof(false);
    }
  };

  return (
    <>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Cart and Checkout"
          className="fixed inset-0 z-50 flex justify-end bg-[#0F2942]/60 backdrop-blur-sm"
        >
          <div className="w-full max-w-md bg-[#F8FAFC] h-full flex flex-col shadow-2xl">
            <AppBackBar
              title={reviewStep ? t.reviewOrderStep : t.cartTitle}
              subtitle={
                shop
                  ? `${shop.name} • ${
                      effectiveOrderType === "Pickup"
                        ? t.selfPickup
                        : `${t.expressDelivery} • ${etaInfo.etaMins} mins`
                    }`
                  : "Select fresh catch"
              }
              backLabel={
                reviewStep
                  ? lang === "ta"
                    ? "கார்ட்"
                    : "Cart"
                  : lang === "ta"
                  ? "பின்செல்"
                  : "Back"
              }
              onBack={() => {
                if (reviewStep) {
                  setReviewStep(false);
                } else {
                  onClose();
                }
              }}
              lang={lang}
            />

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {cart.length === 0 ? (
                <div className="rounded-3xl bg-white p-8 text-center ring-1 ring-slate-200 space-y-2">
                  <p className="font-display text-base font-bold text-[#0F2942]">
                    Your Fisso basket is empty
                  </p>
                  <p className="text-xs text-slate-500">
                    Tap ADD + on any Dam Fish or Sea Fish to get started.
                  </p>
                  <button
                    type="button"
                    onClick={onClose}
                    className="mt-2 inline-flex min-h-[44px] items-center rounded-xl bg-[#0F2942] px-4 py-2 text-xs font-bold text-white cursor-pointer"
                  >
                    Browse Fresh Catch
                  </button>
                </div>
              ) : (
                <>
                  {/* Live Free Delivery Progress Bar (Delivery orders only) */}
                  {shop && effectiveOrderType === "Delivery" && shop.deliveryEnabled !== false && (
                    <div className="rounded-2xl bg-gradient-to-r from-emerald-50 to-teal-50 p-3.5 ring-1 ring-emerald-200/80 space-y-2">
                      <div className="flex items-center justify-between text-xs font-bold text-emerald-900">
                        <span>
                          {subtotal >= freeThreshold
                            ? "Free Express Delivery Unlocked!"
                            : `Add ₹${freeThreshold - subtotal} more for FREE Express Delivery`}
                        </span>
                        <span className="font-mono text-[11px]">{freeProgressPct}%</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-white/90 overflow-hidden ring-1 ring-emerald-200/60">
                        <div
                          className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                          style={{ width: `${freeProgressPct}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Fulfillment Toggle & Address Card */}
                  <div className="rounded-2xl bg-white p-3.5 ring-1 ring-slate-200/80 space-y-2.5 text-xs">
                    {isPickupOnlyShop && (
                      <p className="rounded-xl bg-amber-50 px-3 py-1.5 text-[11px] font-bold text-amber-900">
                        {shop?.name} is {t.pickupOnly} — Collect freshly cut seafood directly at the counter.
                      </p>
                    )}
                    <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
                      {(["Delivery", "Pickup"] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          disabled={mode === "Delivery" && isPickupOnlyShop}
                          onClick={() => setOrderType(mode)}
                          className={`min-h-[44px] rounded-lg py-2 text-xs font-bold transition-colors cursor-pointer disabled:opacity-40 ${
                            effectiveOrderType === mode
                              ? "bg-[#0F2942] text-white"
                              : "text-slate-600 hover:text-[#0F2942]"
                          }`}
                        >
                          {mode === "Delivery" ? t.doorstepDelivery : t.selfPickup}
                        </button>
                      ))}
                    </div>

                    {effectiveOrderType === "Delivery" ? (
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-bold text-[#0F2942] flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 text-[#C2410C] shrink-0" />
                            <span className="truncate">{location.label}</span>
                          </p>
                          <p className="text-[11px] text-slate-500 line-clamp-2 mt-0.5">
                            {location.address}
                          </p>
                          {(!location.houseNo || !location.landmark) && (
                            <p className="text-[10px] font-semibold text-[#C2410C] mt-0.5">
                              Add flat/landmark for faster rider drop
                            </p>
                          )}
                        </div>
                        <div className="flex flex-col items-end gap-1 shrink-0">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                              etaInfo.outOfZone
                                ? "bg-rose-100 text-rose-700"
                                : "bg-emerald-50 text-[#15803D]"
                            }`}
                          >
                            <Clock className="h-3 w-3" />
                            {etaInfo.outOfZone ? "Out of Zone" : `${etaInfo.etaMins}m`}
                          </span>
                          {onOpenLocationPicker && (
                            <button
                              type="button"
                              onClick={onOpenLocationPicker}
                              className="text-[11px] font-bold text-[#C2410C] hover:underline cursor-pointer"
                            >
                              Change Pin
                            </button>
                          )}
                        </div>
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-600">
                        Pickup directly from <strong>{shop?.name}</strong> ({shop?.address})
                      </p>
                    )}

                    {orderType === "Delivery" && etaInfo.outOfZone && shop && (
                      <div className="rounded-xl bg-rose-50 p-2.5 text-[11px] font-semibold text-rose-700 flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4 shrink-0" />
                        <span>
                          {etaInfo.distanceKm} km away exceeds {shop.name}&apos;s{" "}
                          {shop.maxDeliveryRadiusKm} km radius. Choose Self Pickup or another shop.
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Line Items with Gross & Net Yield Clarity */}
                  <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200/80 space-y-3">
                    {cart.map((item) => {
                      const lineTotal = computePackLineTotal(item.product, item.weightGrams);
                      const { netGrams, yieldPercent } = estimateNetYield(
                        item.cutStyle,
                        item.weightGrams
                      );
                      return (
                        <div
                          key={`${item.product.id}-${item.cutStyle}`}
                          className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100 last:border-0 last:pb-0"
                        >
                          <div className="min-w-0 space-y-1">
                            <span
                              className={`inline-block rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                                item.product.waterType === "DAM FISH"
                                  ? "bg-teal-50 text-teal-700"
                                  : "bg-slate-100 text-[#0F2942]"
                              }`}
                            >
                              {item.product.waterType}
                            </span>
                            <p className="font-display text-sm font-bold text-[#0F2942]">
                              {item.product.name}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {item.cutStyle || "No cut preference"}
                              {item.cleaningNote ? ` (${item.cleaningNote})` : ""} • ₹
                              {item.product.pricePerKg}/kg
                            </p>
                            <p className="text-[10px] font-semibold text-teal-700">
                              Gross {item.weightGrams}g → Est. cleaned yield ~{netGrams}g (
                              {yieldPercent}%)
                            </p>
                          </div>

                          <div className="flex flex-col items-end gap-1.5 shrink-0">
                            <div className="inline-flex items-center rounded-xl border border-[#16A34A]/30 bg-emerald-50/50">
                              <button
                                type="button"
                                aria-label="Decrease weight"
                                onClick={() =>
                                  item.weightGrams <= 250
                                    ? onRemoveItem(item.product.id, item.cutStyle)
                                    : onUpdateWeight(
                                        item.product.id,
                                        item.cutStyle,
                                        item.weightGrams - 250
                                      )
                                }
                                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-[#15803D] cursor-pointer"
                              >
                                <Minus className="h-4 w-4" />
                              </button>
                              <span className="px-1.5 font-mono text-xs font-bold text-[#15803D]">
                                {item.weightGrams >= 1000
                                  ? `${item.weightGrams / 1000}kg`
                                  : `${item.weightGrams}g`}
                              </span>
                              <button
                                type="button"
                                aria-label="Increase weight"
                                onClick={() =>
                                  onUpdateWeight(
                                    item.product.id,
                                    item.cutStyle,
                                    item.weightGrams + 250
                                  )
                                }
                                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-[#15803D] cursor-pointer"
                              >
                                <Plus className="h-4 w-4" />
                              </button>
                            </div>
                            <div className="flex items-center gap-1">
                              <span className="font-mono text-sm font-extrabold text-[#0F2942]">
                                ₹{lineTotal}
                              </span>
                              <button
                                type="button"
                                aria-label="Remove item"
                                onClick={() => onRemoveItem(item.product.id, item.cutStyle)}
                                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-[#2E4649] hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Value-Added Frequently Paired With Add-ons */}
                  <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200/80 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold text-[#0F2942]">
                        Frequently Paired With Your Catch
                      </p>
                      <span className="text-[10px] font-bold text-[#C2410C]">1-Tap Add</span>
                    </div>
                    <div className="flex gap-2 overflow-x-auto pb-1">
                      {CART_UPSELL_ADDONS.map((addon) => {
                        const added = selectedUpsells.includes(addon.id);
                        return (
                          <button
                            key={addon.id}
                            type="button"
                            onClick={() =>
                              setSelectedUpsells((prev) =>
                                prev.includes(addon.id)
                                  ? prev.filter((x) => x !== addon.id)
                                  : [...prev, addon.id]
                              )
                            }
                            className={`shrink-0 rounded-xl px-3 py-2 text-left text-[11px] ring-1 transition cursor-pointer ${
                              added
                                ? "bg-orange-50 ring-[#FC8019] text-[#0F2942]"
                                : "bg-slate-50 ring-slate-200 text-slate-700 hover:bg-slate-100"
                            }`}
                          >
                            <p className="font-bold">{addon.name}</p>
                            <p className="text-[10px] font-semibold text-[#C2410C]">
                              ₹{addon.price} • {added ? "Added ✓" : "+ Add"}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Pre-Order Tomorrow's Catch & Sunday Subscription */}
                  <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200/80 space-y-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-bold text-[#0F2942]">Reserve Morning Catch Slot</p>
                        <p className="text-[10px] text-slate-500">
                          Deliver right after 5:30 AM harbour unloading
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPreOrderTomorrow((v) => !v)}
                        className={`min-h-[44px] rounded-full px-4 py-2 text-xs font-bold cursor-pointer ${
                          preOrderTomorrow
                            ? "bg-[#102B2E] text-white"
                            : "bg-slate-100 text-[#102B2E]"
                        }`}
                      >
                        {preOrderTomorrow ? "Tomorrow Active" : "Pre-Order"}
                      </button>
                    </div>
                    {preOrderTomorrow && (
                      <select
                        value={tomorrowSlot}
                        onChange={(e) => setTomorrowSlot(e.target.value)}
                        className="w-full rounded-xl bg-slate-50 px-3 py-2 text-base sm:text-xs font-semibold text-[#0F2942] ring-1 ring-slate-200"
                      >
                        <option value="Morning Catch (6:30 – 8:00 AM)">Tomorrow 6:30 – 8:00 AM</option>
                        <option value="Morning Catch (8:00 – 10:00 AM)">Tomorrow 8:00 – 10:00 AM</option>
                        <option value="Morning Catch (10:00 – 12:00 PM)">Tomorrow 10:00 – 12:00 PM</option>
                      </select>
                    )}

                    <div className="border-t border-slate-100 pt-2.5">
                      <p className="font-bold text-[#0F2942] mb-1.5">
                        Weekly Family Catch Subscription (Optional 5% OFF Future Orders)
                      </p>
                      <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                        {[
                          { id: "", label: "One-Time" },
                          { id: "weekly_sunday", label: "Every Sunday" },
                          { id: "twice_weekly", label: "Twice a Week" },
                        ].map((opt) => (
                          <button
                            key={opt.label}
                            type="button"
                            onClick={() =>
                              setSubFrequency(opt.id as "" | "weekly_sunday" | "twice_weekly")
                            }
                            className={`min-h-[44px] rounded-xl px-1.5 py-2 text-xs font-bold cursor-pointer ${
                              subFrequency === opt.id
                                ? "bg-[#205651] text-white"
                                : "bg-slate-100 text-[#2E4649]"
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Rider Tip (Delivery orders only) & Referral Code */}
                  <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200/80 space-y-3 text-xs">
                    {effectiveOrderType === "Delivery" && shop?.deliveryEnabled !== false && (
                      <>
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-[#0F2942]">Tip Your Delivery Partner</span>
                          <span className="text-xs text-[#2E4649]">100% goes to rider</span>
                        </div>
                        <div className="flex gap-1.5">
                          {[0, 10, 20, 30, 50].map((tip) => (
                            <button
                              key={tip}
                              type="button"
                              onClick={() => setDeliveryTip(tip)}
                              className={`flex-1 rounded-xl py-1.5 text-xs font-bold ring-1 cursor-pointer ${
                                deliveryTip === tip
                                  ? "bg-[#FC8019] text-white ring-[#FC8019]"
                                  : "bg-slate-50 text-slate-700 ring-slate-200"
                              }`}
                            >
                              {tip === 0 ? "None" : `₹${tip}`}
                            </button>
                          ))}
                        </div>
                      </>
                    )}

                    <div className="space-y-1.5 pt-1">
                      <label className="block text-xs font-bold text-[#0F2942]">
                        Friend&apos;s Referral Code (optional)
                      </label>
                      <input
                        value={referralInput}
                        onChange={(e) => setReferralInput(e.target.value)}
                        placeholder="e.g. FISH-9840 (rewards credited after delivery)"
                        className="w-full rounded-xl bg-slate-50 px-3 py-2 text-base sm:text-xs font-mono text-[#0F2942] ring-1 ring-slate-200"
                      />
                    </div>
                  </div>

                  {/* Apply Offer / Coupon Card */}
                  <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200/80 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 text-xs font-bold text-[#0F2942]">
                        <Tag className="h-4 w-4 text-[#C2410C]" />
                        {activeOffer && discountAmount > 0
                          ? `Applied: ${activeOffer.couponCode} (-₹${discountAmount})`
                          : "Apply Early-Bird or Bill Offer"}
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowOffersModal((v) => !v)}
                        className="inline-flex min-h-[44px] items-center px-2 text-xs font-bold text-[#205651] hover:underline cursor-pointer"
                      >
                        {showOffersModal ? "Hide" : "Browse Offers"}
                      </button>
                    </div>

                    {showOffersModal && (
                      <div className="space-y-2 pt-2 border-t border-slate-100">
                        {offers
                          .filter((o) => o.active)
                          .map((off) => {
                            const eligible = subtotal >= off.minBillAmount;
                            const isSelected =
                              selectedCoupon.toUpperCase() === off.couponCode.toUpperCase();
                            return (
                              <button
                                key={off.id}
                                type="button"
                                onClick={() => {
                                  onSelectCoupon(isSelected ? "" : off.couponCode);
                                  setShowOffersModal(false);
                                }}
                                className={`w-full rounded-xl p-3 text-left ring-1 transition-colors cursor-pointer ${
                                  isSelected
                                    ? "bg-orange-50 ring-[#FC8019]"
                                    : "bg-slate-50 ring-slate-200 hover:bg-slate-100"
                                }`}
                              >
                                <div className="flex items-center justify-between">
                                  <span className="font-mono text-xs font-extrabold text-[#C2410C]">
                                    {off.couponCode}
                                  </span>
                                  <span className="text-[10px] font-semibold text-slate-500">
                                    {eligible
                                      ? isSelected
                                        ? "Applied"
                                        : "Tap to Apply"
                                      : `Add ₹${off.minBillAmount - subtotal} more`}
                                  </span>
                                </div>
                                <p className="mt-0.5 text-xs font-bold text-[#0F2942]">
                                  {off.title}
                                </p>
                                <p className="text-[11px] text-slate-500">{off.subtitle}</p>
                              </button>
                            );
                          })}
                      </div>
                    )}
                  </div>

                  {/* Mandatory Customer Details, Written Delivery Address & Payment Method */}
                  <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200/80 space-y-3">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#0F2942]">
                      Mandatory Buyer &amp; WhatsApp Bill Details
                    </p>
                    <div className="space-y-2">
                      <div>
                        <label className="text-[10px] font-bold text-slate-600">
                          Customer Full Name *
                        </label>
                        <input
                          value={customerName}
                          onChange={(e) => setCustomerName(e.target.value)}
                          placeholder="Enter your full name"
                          className={`mt-1 w-full rounded-xl bg-slate-50 px-3 py-2 text-base sm:text-xs text-[#0F2942] ring-1 ${
                            validName || !customerName ? "ring-slate-200" : "ring-rose-400"
                          }`}
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-600">
                          10-Digit Mobile / WhatsApp (+91) *
                        </label>
                        <div className="mt-1 flex items-center rounded-xl bg-slate-50 ring-1 ring-slate-200 overflow-hidden">
                          <span className="px-2.5 py-2 text-xs font-bold text-slate-600 bg-slate-100 border-r border-slate-200">
                            +91
                          </span>
                          <input
                            value={customerPhone}
                            onChange={(e) => setCustomerPhone(e.target.value)}
                            placeholder="10-digit mobile number"
                            inputMode="tel"
                            className="flex-1 bg-transparent px-3 py-2 text-base sm:text-xs text-[#0F2942] focus:outline-none"
                          />
                        </div>
                        {customerPhone && !validPhoneDigits && (
                          <p className="mt-1 text-[10px] font-semibold text-rose-600">
                            Enter a valid 10-digit Indian mobile number starting with 6–9
                          </p>
                        )}
                      </div>

                      {effectiveOrderType === "Delivery" && (
                        <div className="mt-2 rounded-2xl bg-[#F8FAFC] p-3 ring-1 ring-slate-200 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-[11px] font-extrabold text-[#0F2942]">
                              Delivery Address (Manual Entry Required *)
                            </p>
                            <button
                              type="button"
                              disabled={locatingPin}
                              onClick={handleUseCurrentPinInCheckout}
                              className="inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-[#FC8019]/12 px-2.5 py-1 text-[11px] font-bold text-[#C2410C] ring-1 ring-[#FC8019]/30 hover:bg-[#FC8019]/20 cursor-pointer"
                            >
                              <LocateFixed className="h-3.5 w-3.5" />
                              {locatingPin ? "Getting Pin..." : "Use my current location"}
                            </button>
                          </div>

                          <p className="text-[10px] text-slate-600 font-mono">
                            Map Pin: {pinLat.toFixed(5)}, {pinLng.toFixed(5)} (fills pin only — confirm written address below)
                          </p>

                          {pinBlockedMsg && (
                            <div className="rounded-xl bg-amber-50 border border-amber-300 p-2.5 text-[10px] text-amber-950 leading-relaxed">
                              {pinBlockedMsg}
                            </div>
                          )}

                          {savedAddresses.length > 0 && (
                            <div className="space-y-1">
                              <p className="text-[10px] font-bold text-slate-600">
                                Quick Fill from Saved Addresses ({savedAddresses.length}):
                              </p>
                              <div className="flex gap-1.5 overflow-x-auto pb-1">
                                {savedAddresses.map((addr) => (
                                  <button
                                    key={addr.id}
                                    type="button"
                                    onClick={() => {
                                      setHouseNo(addr.houseNo);
                                      setStreet(addr.street);
                                      setLandmark(addr.landmark);
                                      setArea(addr.area || addr.street.split(",")[0] || "");
                                      setPincode(addr.pincode || "");
                                      setInstructions(addr.instructions || "");
                                      setAddressLabel(addr.label);
                                      setPinLat(addr.lat);
                                      setPinLng(addr.lng);
                                      setPinMapsUrl(addr.mapsUrl);
                                    }}
                                    className="shrink-0 rounded-xl bg-white px-2.5 py-1.5 text-left text-[10px] font-bold text-[#0F2942] ring-1 ring-slate-200 hover:ring-[#FC8019] cursor-pointer"
                                  >
                                    {addr.label}: {addr.houseNo}, {addr.area || addr.street.slice(0, 16)}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}

                          <div className="grid grid-cols-2 gap-2">
                            <input
                              value={houseNo}
                              onChange={(e) => setHouseNo(e.target.value)}
                              placeholder="House / Flat No. *"
                              required
                              className="rounded-xl bg-white px-3 py-2 text-base sm:text-xs text-[#0F2942] ring-1 ring-slate-200"
                            />
                            <input
                              value={landmark}
                              onChange={(e) => setLandmark(e.target.value)}
                              placeholder="Landmark *"
                              required
                              className="rounded-xl bg-white px-3 py-2 text-base sm:text-xs text-[#0F2942] ring-1 ring-slate-200"
                            />
                          </div>
                          <input
                            value={street}
                            onChange={(e) => setStreet(e.target.value)}
                            placeholder="Street / Building *"
                            required
                            className="w-full rounded-xl bg-white px-3 py-2 text-base sm:text-xs text-[#0F2942] ring-1 ring-slate-200"
                          />
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              value={area}
                              onChange={(e) => setArea(e.target.value)}
                              placeholder="Area * (e.g. Adyar)"
                              required
                              className="rounded-xl bg-white px-3 py-2 text-base sm:text-xs text-[#0F2942] ring-1 ring-slate-200"
                            />
                            <input
                              value={pincode}
                              onChange={(e) =>
                                setPincode(e.target.value.replace(/\D/g, "").slice(0, 6))
                              }
                              placeholder="6-Digit Pincode *"
                              inputMode="numeric"
                              maxLength={6}
                              required
                              className="rounded-xl bg-white px-3 py-2 text-base sm:text-xs font-mono text-[#0F2942] ring-1 ring-slate-200"
                            />
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                            <div className="flex items-center gap-1">
                              {(["Home", "Work", "Other"] as const).map((tag) => (
                                <button
                                  key={tag}
                                  type="button"
                                  onClick={() => setAddressLabel(tag)}
                                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold cursor-pointer ${
                                    addressLabel === tag
                                      ? "bg-[#0F2942] text-white"
                                      : "bg-white text-slate-600 ring-1 ring-slate-200"
                                  }`}
                                >
                                  {tag}
                                </button>
                              ))}
                            </div>
                            <label className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-slate-700 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={saveAddressToDb}
                                onChange={(e) => setSaveAddressToDb(e.target.checked)}
                                className="accent-[#15803D]"
                              />
                              <BookmarkCheck className="h-3 w-3 text-[#15803D]" />
                              Save address for next time
                            </label>
                          </div>
                        </div>
                      )}

                      <label className="flex items-center gap-2 text-[11px] text-slate-600 cursor-pointer pt-0.5">
                        <input
                          type="checkbox"
                          checked={useAltWhatsapp}
                          onChange={(e) => setUseAltWhatsapp(e.target.checked)}
                          className="accent-[#FC8019]"
                        />
                        Send bill &amp; order updates on a different WhatsApp number
                      </label>

                      {useAltWhatsapp && (
                        <input
                          value={altWhatsapp}
                          onChange={(e) => setAltWhatsapp(e.target.value)}
                          placeholder="Alternate 10-digit WhatsApp number"
                          className="w-full rounded-xl bg-slate-50 px-3 py-2 text-base sm:text-xs text-[#0F2942] ring-1 ring-slate-200"
                        />
                      )}
                    </div>

                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 pt-1">
                      Select Day &amp; Time Slot (IST)
                    </p>
                    <div className="space-y-2 rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-200">
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSlotDay("today");
                            setPreOrderTomorrow(false);
                            setSelectedSlotId("");
                          }}
                          className={`min-h-[44px] rounded-xl text-xs font-extrabold cursor-pointer ${
                            slotDay === "today"
                              ? "bg-[#031628] text-white"
                              : "bg-white text-[#031628] ring-1 ring-slate-200"
                          }`}
                        >
                          Today / இன்று ({getIstTodayAndTomorrowIso().todayLabel})
                        </button>
                        <button
                          type="button"
                          disabled={shop?.allowTomorrowPreorder === false}
                          onClick={() => {
                            setSlotDay("tomorrow");
                            setPreOrderTomorrow(true);
                            setSelectedSlotId("");
                          }}
                          className={`min-h-[44px] rounded-xl text-xs font-extrabold cursor-pointer disabled:opacity-40 ${
                            slotDay === "tomorrow"
                              ? "bg-[#031628] text-white"
                              : "bg-white text-[#031628] ring-1 ring-slate-200"
                          }`}
                        >
                          Tomorrow / நாளை ({getIstTodayAndTomorrowIso().tomorrowLabel})
                        </button>
                      </div>

                      {(() => {
                        const list = slotDay === "tomorrow" ? tomorrowSlots : todaySlots;
                        const activeSlotObj = list.find((s) => s.id === selectedSlotId);
                        const priceDelta = cart.reduce((acc, c) => {
                          const { unitPrice } = resolveProductUnitPrice(
                            c.product,
                            activeSlotObj,
                            slotDay === "tomorrow"
                          );
                          return acc + Math.round(((unitPrice - c.product.pricePerKg) * c.weightGrams) / 1000);
                        }, 0);
                        const tmPlan =
                          slotDay === "tomorrow" && shop
                            ? computeTomorrowTokenPlan(shop, grandTotal)
                            : null;

                        return (
                          <div className="space-y-2">
                            <div className="grid grid-cols-2 gap-2">
                              {list.map((sl) => (
                                <button
                                  key={sl.id}
                                  type="button"
                                  disabled={!sl.isAvailable}
                                  onClick={() => setSelectedSlotId(sl.id)}
                                  className={`min-h-[48px] rounded-xl p-2 text-left text-[11px] ring-1 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                                    selectedSlotId === sl.id
                                      ? "bg-emerald-50 ring-2 ring-[#10B981] text-[#031628]"
                                      : "bg-white ring-slate-200 text-slate-700"
                                  }`}
                                >
                                  <p className="font-extrabold truncate">{sl.label}</p>
                                  <p className="font-mono text-[10px]">{sl.window12h}</p>
                                  <p className="text-[10px] font-bold text-slate-500">
                                    {!sl.isAvailable
                                      ? sl.unavailableReason || "Closed"
                                      : sl.remainingCount <= 2
                                      ? `${sl.remainingCount} left`
                                      : sl.extraFee > 0
                                      ? `+₹${sl.extraFee} slot fee`
                                      : "₹0 fee"}
                                  </p>
                                </button>
                              ))}
                            </div>

                            {selectedSlotId && priceDelta !== 0 && (
                              <p className="rounded-lg bg-sky-50 px-2.5 py-1.5 text-[11px] font-bold text-sky-900">
                                Prices updated for {activeSlotObj?.periodBucket} slot ({priceDelta < 0 ? `saved ₹${Math.abs(priceDelta)}` : `+₹${priceDelta}`})
                              </p>
                            )}

                            {tmPlan && tmPlan.paymentMode === "token_required" && (
                              <div className="rounded-xl bg-amber-50 p-3 ring-1 ring-amber-300 space-y-2 text-[11px]">
                                <p className="font-extrabold text-amber-950">
                                  Advance Token Required for Tomorrow Pre-Order (COD Disabled)
                                </p>
                                <div className="grid grid-cols-2 gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setSelectedPaymentPlan("advance_token")}
                                    className={`min-h-[40px] rounded-lg px-2 font-extrabold cursor-pointer ${
                                      selectedPaymentPlan === "advance_token"
                                        ? "bg-[#031628] text-white"
                                        : "bg-white text-[#031628] ring-1 ring-amber-300"
                                    }`}
                                  >
                                    Pay Token ₹{tmPlan.tokenAmount}
                                    <span className="block text-[9px] font-normal">
                                      Balance ₹{tmPlan.balanceAmount} at handover
                                    </span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setSelectedPaymentPlan("full")}
                                    className={`min-h-[40px] rounded-lg px-2 font-extrabold cursor-pointer ${
                                      selectedPaymentPlan === "full"
                                        ? "bg-[#031628] text-white"
                                        : "bg-white text-[#031628] ring-1 ring-amber-300"
                                    }`}
                                  >
                                    Pay Full ₹{grandTotal}
                                  </button>
                                </div>
                                <p className="text-[10px] text-amber-900 leading-snug">
                                  Free full token refund if shop cancels, stock is unavailable, or before{" "}
                                  <strong>{shop?.tomorrowCancelCutoffTime || "05:30"} AM IST</strong> on delivery day. Failed UPI auto-reversal per RBI rules (up to T+5 days).
                                </p>
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </div>

                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 pt-1">
                      Select Payment Method
                    </p>
                    <div className="space-y-2">
                      {(shop?.upiEnabled ?? true) && (
                        <button
                          type="button"
                          onClick={() => setPaymentMethod("UPI_QR")}
                          className={`w-full rounded-xl p-3 text-left text-xs ring-1 cursor-pointer ${
                            paymentMethod === "UPI_QR"
                              ? "bg-orange-50 ring-[#FC8019]"
                              : "bg-slate-50 ring-slate-200"
                          }`}
                        >
                          <div className="flex items-center justify-between font-bold text-[#0F2942]">
                            <span>Pay via Shop UPI / QR Code</span>
                            <span className="rounded bg-[#FC8019]/15 px-1.5 py-0.5 text-[10px] text-[#C2410C]">
                              GPay / PhonePe
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            Pay ₹{grandTotal} directly to {shop?.upiPayeeName || shop?.name} (
                            {shop?.upiId}) &amp; submit 12-digit UTR
                          </p>
                        </button>
                      )}

                      {shop?.razorpayEnabled && (
                        <button
                          type="button"
                          onClick={() => setPaymentMethod("RAZORPAY")}
                          className={`w-full rounded-xl p-3 text-left text-xs ring-1 cursor-pointer ${
                            paymentMethod === "RAZORPAY"
                              ? "bg-blue-50 ring-blue-500"
                              : "bg-slate-50 ring-slate-200"
                          }`}
                        >
                          <div className="flex items-center justify-between font-bold text-[#0F2942]">
                            <span>Pay Online with Razorpay</span>
                            <span className="rounded bg-blue-100 px-1.5 py-0.5 text-[10px] text-blue-700">
                              Cards / UPI / Wallets
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            Instant server-verified Razorpay Checkout ({shop.razorpayMode.toUpperCase()})
                            • Falls back cleanly to Shop UPI if keys not set
                          </p>
                        </button>
                      )}

                      {(shop?.codEnabled ?? true) && (
                        <button
                          type="button"
                          disabled={codBlocked}
                          onClick={() => setPaymentMethod("COD")}
                          className={`w-full rounded-xl p-3 text-left text-xs ring-1 cursor-pointer disabled:opacity-50 ${
                            paymentMethod === "COD"
                              ? "bg-emerald-50 ring-[#16A34A]"
                              : "bg-slate-50 ring-slate-200"
                          }`}
                        >
                          <div className="flex items-center justify-between font-bold text-[#0F2942]">
                            <span>Cash on Delivery (COD)</span>
                            {codDisabledBy3pl ? (
                              <span className="text-[10px] text-amber-700 font-bold">
                                3PL Prepaid Only
                              </span>
                            ) : (
                              shop?.codMaxLimit && (
                                <span className="text-[10px] text-slate-500">
                                  Max ₹{shop.codMaxLimit}
                                </span>
                              )
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {codDisabledBy3pl
                              ? `${etaInfo.distanceKm} km orders route via 3PL bike parcel (${routing.provider}), requiring prepaid UPI or Razorpay.`
                              : codDisabledByLimit
                              ? `Exceeds ₹${shop?.codMaxLimit} COD cap — pay via UPI QR`
                              : effectiveOrderType === "Pickup"
                              ? `Pay cash/UPI at shop counter on pickup (₹${grandTotal})`
                              : `Pay cash/UPI to rider upon delivery (₹${grandTotal})`}
                          </p>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Bill Breakdown */}
                  <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200/80 space-y-1.5 text-xs">
                    <div className="flex justify-between text-slate-600">
                      <span>Item Total</span>
                      <span className="font-mono">₹{subtotal}</span>
                    </div>
                    {upsellTotal > 0 && (
                      <div className="flex justify-between text-slate-600">
                        <span>Cooking Add-ons ({selectedUpsells.length})</span>
                        <span className="font-mono">₹{upsellTotal}</span>
                      </div>
                    )}
                    {discountAmount > 0 && (
                      <div className="flex justify-between text-[#15803D] font-semibold">
                        <span>Offers &amp; Referral Savings</span>
                        <span className="font-mono">-₹{discountAmount}</span>
                      </div>
                    )}
                    {walletUsed > 0 && (
                      <div className="flex justify-between text-emerald-700 font-semibold">
                        <span>Fisso Wallet Coins</span>
                        <span className="font-mono">-₹{walletUsed}</span>
                      </div>
                    )}
                    {deliveryTip > 0 && (
                      <div className="flex justify-between text-slate-600">
                        <span>Delivery Partner Tip</span>
                        <span className="font-mono">₹{deliveryTip}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-slate-600">
                      <span>
                        Delivery Fee (
                        {effectiveOrderType === "Pickup"
                          ? "Pickup"
                          : etaInfo.coordsAvailable
                          ? `${etaInfo.distanceKm} km`
                          : shop?.area || shop?.city || "Address"}
                        )
                      </span>
                      <span className="font-mono text-[#15803D] font-semibold">
                        {effectiveDelivery === 0 ? "FREE" : `₹${effectiveDelivery}`}
                      </span>
                    </div>
                    <p className="rounded-xl bg-amber-50 px-3 py-1.5 text-[11px] font-semibold text-amber-900">
                      {t.estimatedWeightNote}
                    </p>
                    {shop &&
                      effectiveOrderType === "Delivery" &&
                      !etaInfo.freeDeliveryApplied &&
                      shop.freeDeliveryMinBill > subtotal && (
                        <p className="text-[10px] text-[#C2410C] font-semibold">
                          Add ₹{shop.freeDeliveryMinBill - subtotal} more for FREE delivery!
                        </p>
                      )}
                    <div className="flex justify-between border-t border-slate-100 pt-2 text-base font-extrabold text-[#0F2942]">
                      <span>Estimated Total</span>
                      <span className="font-mono">₹{grandTotal}</span>
                    </div>
                    {shop && (
                      <div className="pt-2 border-t border-slate-100 text-[10px] text-slate-500 space-y-1">
                        <p className="font-bold text-[#0F2942]">
                          Seller: {shop.name}
                          {shop.fssaiNumber ? ` · FSSAI: ${shop.fssaiNumber}` : ""}
                        </p>
                        <p>{shop.address}</p>
                        <p className="font-bold text-emerald-800">
                          Order support for this order: {shop.name} (
                          {formatIndianPhone(shop.customerCarePhone || shop.phone)})
                        </p>
                        <PlatformHelplineInline theme="light" />
                        <a
                          href="/food-safety"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[44px] items-center font-bold text-[#102B2E] underline"
                        >
                          View Seller Disclosures &amp; Ranking Parameters →
                        </a>
                      </div>
                    )}
                  </div>

                  {/* Review Step Confirmation Panel */}
                  {reviewStep && (
                    <div className="rounded-2xl bg-slate-900 text-white p-4 space-y-2.5 text-xs">
                      <p className="font-display text-sm font-extrabold text-[#C2410C]">
                        {t.reviewOrderStep}
                      </p>
                      <p>
                        <strong>Shop:</strong> {shop?.name} ({effectiveOrderType})
                      </p>
                      <p>
                        <strong>Buyer:</strong> {customerName} (+91 {validPhoneDigits || customerPhone})
                      </p>
                      <p>
                        <strong>Items:</strong>{" "}
                        {cart.map((c) => `${c.product.name} ${(c.weightGrams / 1000).toFixed(2)}kg`).join(", ")}
                      </p>
                      <p>
                        <strong>Payment:</strong> {paymentMethod} • <strong>Est. Total: ₹{grandTotal}</strong>
                      </p>
                      <p className="text-[11px] text-amber-300 font-semibold">
                        {t.estimatedWeightNote}
                      </p>
                    </div>
                  )}
                </>
              )}
            </div>

            {cart.length > 0 && (() => {
              const shopAvail = shop ? computeShopAvailability(shop) : null;
              const canPreorderClosed = Boolean(
                shop &&
                  slotDay === "tomorrow" &&
                  shop.allowTomorrowPreorder !== false &&
                  shop.allowPreorderWhenClosed !== false
              );
              const isShopClosed = Boolean(shopAvail && !shopAvail.isOpen && !canPreorderClosed);
              return (
              <div className="bg-white border-t border-slate-200 p-4 space-y-2 pb-[calc(1rem+env(safe-area-inset-bottom))]">
                {isShopClosed && (
                  <div className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-extrabold text-rose-800 ring-1 ring-rose-300 text-center">
                    {shop?.name} is currently closed · {shopAvail?.nextOpenLabel}
                  </div>
                )}
                {reviewStep ? (
                  <div className="space-y-2">
                    <p className="text-center text-[11px] text-slate-500">
                      By placing this order you agree to Fisso{" "}
                      <a href="/terms" target="_blank" rel="noopener noreferrer" className="font-bold text-[#0F2942] underline">
                        Terms &amp; Conditions
                      </a>{" "}
                      and{" "}
                      <a href="/privacy" target="_blank" rel="noopener noreferrer" className="font-bold text-[#0F2942] underline">
                        Privacy Policy
                      </a>
                      .
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setReviewStep(false)}
                        className="min-h-[44px] rounded-2xl bg-slate-100 px-4 py-3 text-xs font-bold text-[#0F2942] cursor-pointer"
                      >
                        {t.backToEdit}
                      </button>
                      <button
                        type="button"
                        disabled={submitting || isShopClosed || (effectiveOrderType === "Delivery" && etaInfo.outOfZone)}
                        onClick={() => {
                          if (termsAcceptedVer !== activeTermsVer) {
                            setPolicyGateOpen(true);
                            return;
                          }
                          setReviewStep(false);
                          void handleCheckout();
                        }}
                        className="flex-1 min-h-[44px] flex items-center justify-center gap-2 rounded-2xl bg-[#16A34A] hover:bg-emerald-700 disabled:bg-slate-300 disabled:text-slate-600 disabled:cursor-not-allowed py-3 text-sm font-extrabold text-white shadow-lg cursor-pointer"
                      >
                        <span>
                          {isShopClosed
                            ? "Currently Closed"
                            : submitting
                            ? "Saving Order..."
                            : `${t.confirmPlaceOrder} • ₹${grandTotal}`}
                        </span>
                        {!isShopClosed && <ArrowRight className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={submitting || isShopClosed || (effectiveOrderType === "Delivery" && etaInfo.outOfZone)}
                    onClick={() => {
                      if (!validName || !validPhoneDigits || !validAltDigits || !validDeliveryAddress) {
                        void handleCheckout();
                        return;
                      }
                      setReviewStep(true);
                    }}
                    className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-2xl bg-[#C2410C] hover:bg-[#9A3412] disabled:bg-slate-300 disabled:text-slate-600 disabled:cursor-not-allowed py-3.5 text-sm font-extrabold text-white shadow-lg transition-colors cursor-pointer"
                  >
                    <span>
                      {isShopClosed ? "Currently Closed" : `${t.proceedToReview} (₹${grandTotal})`}
                    </span>
                    {!isShopClosed && <ArrowRight className="h-4 w-4" />}
                  </button>
                )}
              </div>
              );
            })()}
          </div>
        </div>
      )}

      <PolicyReaderModal
        open={policyGateOpen}
        docKey="terms"
        mode="customer"
        version={activeTermsVer}
        initialLang={lang === "ta" ? "ta" : "en"}
        shopId={shop?.id}
        onClose={() => setPolicyGateOpen(false)}
        onAccepted={(receipt) => {
          setTermsAcceptedVer(receipt.version);
          setPolicyGateOpen(false);
          setReviewStep(false);
          void handleCheckout();
        }}
      />

      {/* Direct Shop UPI / QR Code & UTR Verification Modal */}
      {paymentModalOrder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Shop UPI QR Payment & Verification"
          className="fixed inset-0 z-[60] flex items-center justify-center bg-[#0F2942]/75 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-3xl bg-white shadow-2xl">
            <AppBackBar
              title={paymentModalOrder.invoiceNumber}
              subtitle={paymentModalOrder.shopName}
              onBack={() => {
                const ord = paymentModalOrder;
                setLocalPaymentOrder(null);
                onClearResumePayment?.();
                onOrderCreated(ord);
                onClose();
              }}
              lang={lang}
              className="rounded-t-3xl"
            />
            <div className="p-6 space-y-4">

            <div className="text-center space-y-1">
              <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 px-3 py-1 text-[11px] font-bold text-[#C2410C]">
                Exact Amount Due: ₹{paymentModalOrder.grandTotal}
              </span>
              <h3 className="font-display text-xl font-bold text-[#0F2942]">
                Scan &amp; Pay via Shop UPI
              </h3>
              <p className="text-xs text-slate-500">
                Pay directly to{" "}
                <strong className="text-[#0F2942]">
                  {activePaymentShop?.upiPayeeName || paymentModalOrder.shopName}
                </strong>{" "}
                ({activePaymentShop?.upiId || "Shop UPI"})
              </p>
            </div>

            {activePaymentShop?.customQrUrl && (
              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1 text-xs">
                <button
                  type="button"
                  onClick={() => setQrTab("dynamic")}
                  className={`rounded-lg py-1.5 font-bold cursor-pointer ${
                    qrTab === "dynamic" ? "bg-[#0F2942] text-white" : "text-slate-600"
                  }`}
                >
                  Dynamic Amount QR
                </button>
                <button
                  type="button"
                  onClick={() => setQrTab("custom")}
                  className={`rounded-lg py-1.5 font-bold cursor-pointer ${
                    qrTab === "custom" ? "bg-[#0F2942] text-white" : "text-slate-600"
                  }`}
                >
                  Shop&apos;s Official QR
                </button>
              </div>
            )}

            <div className="flex flex-col items-center justify-center rounded-2xl bg-[#F8FAFC] p-4 ring-1 ring-slate-200">
              {qrTab === "custom" && activePaymentShop?.customQrUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={activePaymentShop.customQrUrl}
                  alt="Shop Official UPI QR Sticker"
                  className="max-h-52 w-auto rounded-xl object-contain"
                />
              ) : (
                <UpiQrCodeImage value={paymentModalOrder.paymentLinkUrl} size={184} />
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(
                    activePaymentShop?.upiId || paymentModalOrder.paymentLinkUrl
                  );
                  toast.success("UPI ID copied!");
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 py-2.5 text-xs font-bold text-[#0F2942] hover:bg-slate-200 cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5" /> Copy UPI ID
              </button>
              <a
                href={paymentModalOrder.paymentLinkUrl}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] py-2.5 text-xs font-bold text-white hover:bg-[#193b5c]"
              >
                <Smartphone className="h-3.5 w-3.5" /> Open GPay / PhonePe
              </a>
            </div>

            {/* UTR + Screenshot Verification Submission */}
            <div className="rounded-2xl bg-amber-50/70 p-4 ring-1 ring-amber-200 space-y-3 text-left">
              <p className="text-xs font-bold text-[#0F2942] flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-[#C2410C]" />
                Submit Payment Proof (Owner Verified)
              </p>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-slate-600">
                    12-Digit UTR / Ref No. *
                  </label>
                  <input
                    value={utrInput}
                    onChange={(e) => setUtrInput(e.target.value)}
                    placeholder="e.g. 435198204112"
                    className="mt-1 w-full rounded-xl bg-white px-3 py-2 text-base sm:text-xs font-mono text-[#0F2942] ring-1 ring-slate-200"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-600">
                    Amount Paid (₹) *
                  </label>
                  <input
                    type="number"
                    value={paidAmountInput || paymentModalOrder.grandTotal}
                    onChange={(e) => setPaidAmountInput(e.target.value)}
                    className="mt-1 w-full rounded-xl bg-white px-3 py-2 text-base sm:text-xs font-mono text-[#0F2942] ring-1 ring-slate-200"
                  />
                </div>
              </div>

              <div>
                <label className="inline-flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-base sm:text-xs font-semibold text-[#0F2942] ring-1 ring-slate-200 cursor-pointer hover:bg-slate-50 w-full justify-center">
                  <Upload className="h-3.5 w-3.5 text-[#C2410C]" />
                  {uploadingProof
                    ? "Uploading screenshot..."
                    : proofUrl
                    ? "Payment screenshot uploaded ✓"
                    : "Optional: Upload GPay / PhonePe Screenshot"}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadProof(f);
                    }}
                  />
                </label>
              </div>

              <button
                type="button"
                disabled={submittingProof}
                onClick={handleSubmitUtrVerification}
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#16A34A] py-3 text-xs font-extrabold text-white hover:bg-emerald-700 cursor-pointer"
              >
                <CheckCircle2 className="h-4 w-4" />
                {submittingProof
                  ? "Submitting for Verification..."
                  : "I Have Paid — Submit for Verification"}
              </button>
            </div>

            {activePaymentShop && (
              <a
                href={formatCustomerToShopWhatsAppUrl(
                  {
                    ...paymentModalOrder,
                    utrNumber: utrInput || paymentModalOrder.utrNumber,
                  },
                  activePaymentShop
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-600/10 py-2.5 text-xs font-bold text-emerald-700 hover:bg-emerald-600/20"
              >
                <Share2 className="h-3.5 w-3.5" />
                Send Order &amp; Bill to {toWaMeDigits(activePaymentShop.whatsapp)} (Shop WhatsApp)
              </a>
            )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
