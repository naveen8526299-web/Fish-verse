"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bike,
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  PackageCheck,
  Phone,
  RefreshCw,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  Truck,
} from "lucide-react";
import {
  DeliveryBooking,
  hasValidCoords,
  MarketplaceOrder,
  MarketplaceShop,
  PROVIDER_DISPLAY,
} from "@/lib/marketplace-types";
import { paymentBadgeClasses } from "./InvoiceAndBillsModal";
import { usePlatformHelpline } from "@/components/legal/PlatformHelpline";
import { buildTelHref, buildWhatsAppHref, formatIndianPhone } from "@/lib/phone";

interface LiveTrackingClientProps {
  invoiceNumber: string;
}

const DELIVERY_STEPS = [
  { key: "confirmed", title: "Order Confirmed & Payment Checked", sub: "Shop received your itemized bill" },
  { key: "cutting", title: "Cleaning, Cutting & Ice-Packing", sub: "0–4°C hygienic station prep" },
  { key: "searching", title: "Finding Nearby Delivery Partner", sub: "Matching hyperlocal 2-wheeler" },
  { key: "assigned", title: "Rider Assigned", sub: "Partner heading to pick up sealed parcel" },
  { key: "transit", title: "Out for Delivery", sub: "On the fastest route with ice-pack" },
  { key: "delivered", title: "Delivered Fresh", sub: "Handover verified with OTP" },
] as const;

const PICKUP_STEPS = [
  { key: "confirmed", title: "Order Placed & Slot Reserved", sub: "Shop received your itemized bill" },
  { key: "accepted", title: "Accepted by Shop", sub: "Fresh stock set aside for your slot" },
  { key: "cutting", title: "Cleaning & Cutting", sub: "Prepared to your selected cut style" },
  { key: "packed", title: "Ice-Packed & Sealed", sub: "Double-sealed leak-proof bag" },
  { key: "ready", title: "Ready for Pickup", sub: "Show your 4-digit OTP at the counter" },
  { key: "picked", title: "Picked Up", sub: "Handover completed at shop" },
] as const;

function computeStepIndex(order: MarketplaceOrder, booking?: DeliveryBooking | null): number {
  const isPickup = order.fulfillmentType === "pickup" || order.orderType === "Pickup";
  if (isPickup) {
    if (order.orderStatus === "Picked Up" || order.orderStatus === "Delivered") return 5;
    if (order.orderStatus === "Ready for Pickup") return 4;
    if (order.orderStatus === "Sealed & Ready") return 3;
    if (order.orderStatus === "Cleaning & Cutting") return 2;
    return 0;
  }
  if (order.orderStatus === "Delivered" || booking?.bookingStatus === "DELIVERED") return 5;
  if (
    order.orderStatus === "Out for Delivery" ||
    booking?.bookingStatus === "PICKED_UP" ||
    booking?.bookingStatus === "IN_TRANSIT"
  ) {
    return 4;
  }
  if (booking?.bookingStatus === "RIDER_ASSIGNED") return 3;
  if (booking?.bookingStatus === "SEARCHING_RIDER") return 2;
  if (order.orderStatus === "Sealed & Ready") return 2;
  if (order.orderStatus === "Cleaning & Cutting") return 1;
  return 0;
}

function StarRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <span className="text-xs font-semibold text-slate-700">{label}</span>
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            aria-label={`${label} ${n} stars`}
            className="p-0.5 transition hover:scale-110"
          >
            <Star
              className={`h-5 w-5 ${
                n <= value ? "fill-amber-400 text-amber-400" : "text-slate-300"
              }`}
            />
          </button>
        ))}
      </div>
    </div>
  );
}

export function LiveTrackingClient({ invoiceNumber }: LiveTrackingClientProps) {
  const helpline = usePlatformHelpline();
  const [order, setOrder] = useState<MarketplaceOrder | null>(null);
  const [shop, setShop] = useState<MarketplaceShop | null>(null);
  const [booking, setBooking] = useState<DeliveryBooking | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);

  const [freshnessRating, setFreshnessRating] = useState(5);
  const [cuttingRating, setCuttingRating] = useState(5);
  const [deliveryRating, setDeliveryRating] = useState(5);
  const [ratingNote, setRatingNote] = useState("");
  const [ratingBusy, setRatingBusy] = useState(false);

  const [claimOpen, setClaimOpen] = useState(false);
  const [claimIssue, setClaimIssue] = useState("Freshness Concern");
  const [claimDesc, setClaimDesc] = useState("");
  const [claimPhotoUrl, setClaimPhotoUrl] = useState("");
  const [claimBusy, setClaimBusy] = useState(false);
  const [claimDoneMsg, setClaimDoneMsg] = useState<string | null>(null);

  const loadTracking = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      else setRefreshing(true);
      try {
        const res = await fetch(
          `/api/marketplace?invoice=${encodeURIComponent(invoiceNumber)}`,
          { cache: "no-store" }
        );
        const data = await res.json();
        const foundOrder =
          (data.trackingOrder as MarketplaceOrder | undefined) ||
          (data.lookupOrders?.[0] as MarketplaceOrder | undefined) ||
          null;
        setOrder(foundOrder);
        setBooking((data.trackingBooking as DeliveryBooking | null) || null);
        if (foundOrder && Array.isArray(data.shops)) {
          setShop(
            data.shops.find((s: MarketplaceShop) => s.id === foundOrder.shopId) || null
          );
        }
      } catch {
        // retain state on offline poll
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [invoiceNumber]
  );

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const res = await fetch(
          `/api/marketplace?invoice=${encodeURIComponent(invoiceNumber)}`,
          { cache: "no-store" }
        );
        const data = await res.json();
        if (!active) return;
        const foundOrder =
          (data.trackingOrder as MarketplaceOrder | undefined) ||
          (data.lookupOrders?.[0] as MarketplaceOrder | undefined) ||
          null;
        setOrder(foundOrder);
        setBooking((data.trackingBooking as DeliveryBooking | null) || null);
        if (foundOrder && Array.isArray(data.shops)) {
          setShop(
            data.shops.find((s: MarketplaceShop) => s.id === foundOrder.shopId) || null
          );
        }
      } catch {
        // ignore offline
      } finally {
        if (active) setLoading(false);
      }
    }
    void init();
    const id = setInterval(() => {
      void loadTracking(true);
    }, 8000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [invoiceNumber, loadTracking]);

  async function handleShareTracking() {
    const shareUrl = window.location.href;
    const text = `Track my fresh fish order ${invoiceNumber} live on Fisso: ${shareUrl}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: `Track ${invoiceNumber}`, text, url: shareUrl });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedMsg("Tracking link copied!");
      setTimeout(() => setCopiedMsg(null), 2500);
    } catch {
      setCopiedMsg(shareUrl);
    }
  }

  async function handleSubmitSplitRating(e: React.FormEvent) {
    e.preventDefault();
    if (!order) return;
    setRatingBusy(true);
    try {
      const res = await fetch("/api/marketplace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submit_split_rating",
          orderId: order.id,
          freshnessRating,
          cuttingRating,
          speedRating: deliveryRating,
          ratingNote,
        }),
      });
      if (res.ok) {
        await loadTracking(true);
      }
    } finally {
      setRatingBusy(false);
    }
  }

  async function handleUploadClaimPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    fd.append("bucket", "quality-claims");
    const res = await fetch("/api/media", { method: "POST", body: fd });
    const data = await res.json();
    if (data.url) setClaimPhotoUrl(data.url);
  }

  async function handleSubmitClaim(e: React.FormEvent) {
    e.preventDefault();
    if (!order) return;
    setClaimBusy(true);
    try {
      const res = await fetch("/api/marketplace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_quality_claim",
          orderId: order.id,
          issueType: claimIssue,
          description: claimDesc,
          photoUrl: claimPhotoUrl || undefined,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setClaimDoneMsg(
          `2-Hour Freshness Guarantee Claim #${String(data.claim?.id || "").slice(0, 6).toUpperCase()} sent to ${order.shopName}.`
        );
        setClaimOpen(false);
      }
    } finally {
      setClaimBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 max-w-md w-full text-center shadow-sm">
          <div className="w-10 h-10 rounded-full border-4 border-[#FC8019] border-t-transparent animate-spin mx-auto mb-3" />
          <p className="text-sm font-bold text-[#0F2942]">
            Loading live order tracker for {invoiceNumber}...
          </p>
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] p-4 sm:p-8 flex items-center justify-center">
        <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 p-6 text-center shadow-sm">
          <ShieldAlert className="h-10 w-10 text-amber-500 mx-auto mb-3" />
          <h1 className="text-lg font-extrabold text-[#0F2942]">Order Not Found</h1>
          <p className="text-sm text-slate-500 mt-1">
            No live order matched invoice <span className="font-mono font-bold">{invoiceNumber}</span>.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#FC8019] px-4 py-2.5 text-sm font-bold text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Storefront
          </Link>
        </div>
      </div>
    );
  }

  const activeStep = computeStepIndex(order, booking);
  const sealedPhoto = order.sealedParcelPhotoUrl || booking?.sealedParcelPhotoUrl;
  const providerMeta = booking ? PROVIDER_DISPLAY[booking.provider] : null;
  const routeMapsUrl =
    shop &&
    hasValidCoords(shop.lat, shop.lng) &&
    hasValidCoords(order.customerLat, order.customerLng)
      ? `https://www.google.com/maps/dir/?api=1&origin=${shop.lat},${shop.lng}&destination=${order.customerLat},${order.customerLng}`
      : shop && hasValidCoords(shop.lat, shop.lng)
      ? `https://www.google.com/maps?q=${shop.lat},${shop.lng}`
      : order.customerMapsUrl;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 overflow-x-hidden pb-12">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              href="/"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50"
              aria-label="Back to storefront"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-sm font-extrabold text-[#0F2942] truncate">
                  {order.invoiceNumber}
                </span>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${paymentBadgeClasses(
                    order.paymentStatus
                  )}`}
                >
                  {order.paymentStatus.replaceAll("_", " ")}
                </span>
              </div>
              <p className="text-xs text-slate-500 truncate">
                {order.shopName} • ₹{order.grandTotal}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void loadTracking(true)}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">Live Poll</span>
            </button>
            <button
              type="button"
              onClick={() => void handleShareTracking()}
              className="inline-flex items-center gap-1 rounded-xl bg-[#0F2942] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#163959]"
            >
              <Share2 className="h-3.5 w-3.5" />
              Share
            </button>
          </div>
        </div>
        {copiedMsg && (
          <div className="bg-emerald-600 text-white text-xs font-bold text-center py-1">
            {copiedMsg}
          </div>
        )}
      </header>

      <main className="max-w-4xl mx-auto px-4 pt-5 space-y-5">
        {/* Hero ETA + Courier Card */}
        <section className="rounded-3xl bg-gradient-to-br from-[#0F2942] via-[#13385A] to-[#0A2238] p-5 sm:p-6 text-white shadow-lg">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-bold text-cyan-200">
                <Clock className="h-3.5 w-3.5" />
                {activeStep === 5
                  ? "Delivered Fresh to Doorstep"
                  : `Live ETA: ${order.detectedEtaMins} mins (${order.distanceKm} km)`}
              </div>
              <h1 className="mt-2.5 text-xl sm:text-2xl font-extrabold tracking-tight">
                {(order.fulfillmentType === "pickup" || order.orderType === "Pickup"
                  ? PICKUP_STEPS
                  : DELIVERY_STEPS)[activeStep].title}
              </h1>
              <p className="text-xs sm:text-sm text-cyan-100/80 mt-0.5">
                {order.deliverySlot}
              </p>
            </div>

            {booking && (
              <div className="rounded-2xl bg-white/10 border border-white/15 px-4 py-3 text-left sm:text-right shrink-0">
                <p className="text-[10px] uppercase tracking-wider text-cyan-200 font-bold">
                  Delivery Partner
                </p>
                <p className="text-sm font-extrabold text-white mt-0.5">
                  {providerMeta?.label || booking.provider}
                </p>
                <p className="text-[11px] text-cyan-100">
                  {booking.bookingStatus.replaceAll("_", " ")} •{" "}
                  {booking.externalBookingId?.startsWith("MAN-") ? "Manual Dispatch" : "Adapter Verified"}
                </p>
              </div>
            )}
          </div>

          {booking?.riderName && (
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-2xl bg-white/10 border border-white/15 p-3.5">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-[#FC8019] flex items-center justify-center shrink-0">
                  <Bike className="h-5 w-5 text-white" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white truncate">{booking.riderName}</p>
                  <p className="text-[11px] text-cyan-100 font-mono">
                    {booking.vehicleNumber || "Two-Wheeler Cold Box"}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-center gap-2 rounded-xl bg-black/25 px-3 py-2">
                <span className="text-[11px] text-cyan-200 font-semibold">Delivery OTP</span>
                <span className="font-mono text-lg font-extrabold tracking-widest text-amber-300">
                  {booking.dropOtp}
                </span>
              </div>

              <div className="flex items-center gap-2 sm:justify-end">
                {booking.riderPhone && (
                  <a
                    href={`tel:${booking.riderPhone.replace(/\s+/g, "")}`}
                    className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-600"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    Call Rider
                  </a>
                )}
                <a
                  href={booking.liveTrackingUrl || routeMapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 rounded-xl bg-white text-[#0F2942] px-3 py-2 text-xs font-bold hover:bg-slate-100"
                >
                  <MapPin className="h-3.5 w-3.5 text-[#FC8019]" />
                  Live Map
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          )}
        </section>

        {/* 6-Step Progress + Sealed Parcel Photo */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-5">
          <section className="md:col-span-3 rounded-3xl bg-white border border-slate-200 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-extrabold text-[#0F2942] flex items-center gap-2">
                <Truck className="h-4 w-4 text-[#FC8019]" />
                {order.fulfillmentType === "pickup" || order.orderType === "Pickup"
                  ? "6-Stage Self-Pickup Progress"
                  : "6-Stage Live Catch Progress"}
              </h2>
              <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full">
                Stage {activeStep + 1} of 6
              </span>
            </div>

            {order.paymentPlan === "advance_token" && (
              <div className="mb-4 rounded-2xl bg-amber-50 p-3 ring-1 ring-amber-200 text-xs flex flex-wrap items-center justify-between gap-2">
                <span className="font-extrabold text-amber-900">
                  {order.paymentStage === "token_paid"
                    ? `Token Paid (₹${order.advancePaidAmount ?? order.advanceTokenAmount})`
                    : order.paymentStage === "fully_paid"
                    ? "Fully Paid ✓"
                    : `Token Verification Pending (₹${order.advanceTokenAmount})`}
                </span>
                {(order.balanceDueAmount ?? 0) > 0 && order.paymentStage !== "fully_paid" && (
                  <span className="font-mono font-extrabold text-[#031628]">
                    Balance Due at Handover: ₹{order.balanceDueAmount}
                  </span>
                )}
              </div>
            )}

            {(order.fulfillmentType === "pickup" || order.orderType === "Pickup") && shop && (
              <div className="mb-4 rounded-2xl bg-emerald-50 p-3 ring-1 ring-emerald-200 text-xs space-y-1">
                <p className="font-extrabold text-emerald-900">
                  🏪 Self-Pickup at {shop.name}
                  {order.slotLabel ? ` · ${order.slotLabel}` : ""}
                </p>
                <p className="text-emerald-950">{shop.address}</p>
                {shop.pickupInstructions && (
                  <p className="text-[11px] text-emerald-800">{shop.pickupInstructions}</p>
                )}
              </div>
            )}

            <ol className="space-y-4">
              {(order.fulfillmentType === "pickup" || order.orderType === "Pickup"
                ? PICKUP_STEPS
                : DELIVERY_STEPS
              ).map((step, idx) => {
                const done = idx < activeStep || (idx === 5 && activeStep === 5);
                const current = idx === activeStep && activeStep < 5;
                return (
                  <li key={step.key} className="flex items-start gap-3">
                    <div
                      className={`mt-0.5 h-6 w-6 rounded-full flex items-center justify-center shrink-0 text-xs font-bold ${
                        done
                          ? "bg-emerald-600 text-white"
                          : current
                          ? "bg-[#FC8019] text-white ring-4 ring-orange-100"
                          : "bg-slate-100 text-slate-400"
                      }`}
                    >
                      {done ? <CheckCircle2 className="h-3.5 w-3.5" /> : idx + 1}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-xs sm:text-sm font-bold ${
                          done || current ? "text-[#0F2942]" : "text-slate-400"
                        }`}
                      >
                        {step.title}
                      </p>
                      <p className="text-[11px] text-slate-500">{step.sub}</p>
                    </div>
                  </li>
                );
              })}
            </ol>

            {/* Drop address */}
            <div className="mt-5 pt-4 border-t border-slate-100 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Delivering To ({order.customerAddressLabel || "Address"})
                </p>
                <p className="text-xs font-semibold text-slate-800 mt-0.5">
                  {order.customerName} • {order.customerPhone}
                </p>
                <p className="text-xs text-slate-600">{order.deliveryAddress}</p>
              </div>
              <a
                href={routeMapsUrl}
                target="_blank"
                rel="noreferrer"
                className="shrink-0 inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-[11px] font-bold text-[#0F2942] hover:bg-slate-50"
              >
                <MapPin className="h-3.5 w-3.5 text-[#FC8019]" />
                Route
              </a>
            </div>
          </section>

          {/* Sealed Parcel Photo & Cold Chain Card */}
          <section className="md:col-span-2 rounded-3xl bg-white border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-4">
            <div>
              <h2 className="text-sm font-extrabold text-[#0F2942] flex items-center gap-2">
                <PackageCheck className="h-4 w-4 text-emerald-600" />
                Cold-Chain Seal Proof
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Shop owners tick 3 safety checks & optionally snap your sealed fish box before bike handover.
              </p>

              {sealedPhoto ? (
                <div className="mt-3 rounded-2xl overflow-hidden border border-emerald-200 bg-slate-100">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={sealedPhoto}
                    alt="Sealed Ice-Packed Fish Parcel"
                    className="w-full h-40 object-cover"
                  />
                  <div className="bg-emerald-50 px-3 py-1.5 text-[11px] font-bold text-emerald-800">
                    0–4°C Leak-Proof Parcel Verified
                  </div>
                </div>
              ) : (
                <div className="mt-3 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center">
                  <ShieldCheck className="h-7 w-7 text-teal-600 mx-auto mb-1.5" />
                  <p className="text-xs font-semibold text-slate-700">
                    {order.parcelChecklist?.doubleSealedPouch
                      ? "3-Tick Hygiene Seal Completed"
                      : "Parcel photo will appear once packed & sealed"}
                  </p>
                </div>
              )}

              <ul className="mt-3 space-y-1.5 text-[11px] text-slate-700">
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  Double-sealed pouch + absorbent pad
                </li>
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  Ice gel pack included (0–4°C)
                </li>
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  Gross vs Cleaned Net weight slip attached
                </li>
              </ul>
            </div>

            <div className="border-t border-slate-100 pt-3">
              <p className="text-[11px] font-bold text-slate-400 uppercase mb-1.5">
                Items in Parcel
              </p>
              <div className="space-y-1">
                {order.items.map((it, i) => (
                  <div key={`${it.productId}-${i}`} className="flex justify-between text-xs">
                    <span className="text-slate-700 font-medium truncate pr-2">
                      {it.name} ({it.cutStyle}, {(it.weightGrams / 1000).toFixed(2)}kg)
                    </span>
                    <span className="font-bold text-slate-900 shrink-0">₹{it.lineTotal}</span>
                  </div>
                ))}
                {order.deliveryTip ? (
                  <div className="flex justify-between text-xs text-emerald-700">
                    <span>Rider Delivery Tip</span>
                    <span className="font-bold">₹{order.deliveryTip}</span>
                  </div>
                ) : null}
              </div>
            </div>
          </section>
        </div>

        {/* Split Rating & 2-Hour Freshness Guarantee */}
        <section className="rounded-3xl bg-white border border-slate-200 p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-extrabold text-[#0F2942] flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-[#FC8019]" />
                Rate Your Catch & 2-Hour Freshness Guarantee
              </h2>
              <p className="text-xs text-slate-500">
                Help neighbors know how fresh the fish arrived. Issues within 2 hours get instant resolution.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setClaimOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              Report Quality Issue
            </button>
          </div>

          {claimDoneMsg && (
            <div className="mt-3 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-bold text-emerald-800">
              {claimDoneMsg}
            </div>
          )}

          {claimOpen && (
            <form
              onSubmit={handleSubmitClaim}
              className="mt-4 rounded-2xl bg-rose-50/60 border border-rose-200 p-4 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block text-xs font-bold text-slate-700">
                  Issue Type
                  <select
                    value={claimIssue}
                    onChange={(e) => setClaimIssue(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
                  >
                    <option value="Freshness Concern">Freshness Concern</option>
                    <option value="Wrong Cut">Wrong Cut / Cleaning</option>
                    <option value="Weight Shortage">Weight Shortage</option>
                    <option value="Spillage / Packing">Spillage / Packing</option>
                    <option value="Late Delivery">Late Delivery</option>
                  </select>
                </label>
                <label className="block text-xs font-bold text-slate-700">
                  Upload Proof Photo (Optional)
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handleUploadClaimPhoto(e)}
                    className="mt-1 w-full text-xs text-slate-600"
                  />
                </label>
              </div>
              <textarea
                rows={2}
                required
                placeholder="Tell us what went wrong so we can issue a replacement or wallet credit..."
                value={claimDesc}
                onChange={(e) => setClaimDesc(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={claimBusy}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {claimBusy ? "Submitting Guarantee Claim..." : "Submit 2-Hour Guarantee Claim"}
              </button>
            </form>
          )}

          {order.freshnessRating ? (
            <div className="mt-4 rounded-2xl bg-emerald-50 border border-emerald-200 p-3.5 text-xs text-emerald-900">
              <p className="font-bold">Thank you for rating {order.invoiceNumber}!</p>
              <p className="mt-1">
                Freshness: ★ {order.freshnessRating}/5 • Cutting Hygiene: ★{" "}
                {order.cuttingRating}/5 • Delivery Speed: ★ {order.speedRating}/5
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmitSplitRating} className="mt-4 border-t border-slate-100 pt-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-6">
                <StarRow
                  label="Fish Freshness"
                  value={freshnessRating}
                  onChange={setFreshnessRating}
                />
                <StarRow
                  label="Cutting Hygiene"
                  value={cuttingRating}
                  onChange={setCuttingRating}
                />
                <StarRow
                  label="Delivery Speed"
                  value={deliveryRating}
                  onChange={setDeliveryRating}
                />
              </div>
              <div className="mt-2 flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  placeholder="Quick feedback note (optional)..."
                  value={ratingNote}
                  onChange={(e) => setRatingNote(e.target.value)}
                  className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  disabled={ratingBusy}
                  className="rounded-xl bg-[#FC8019] px-4 py-2 text-xs font-bold text-white hover:bg-[#e5700e] disabled:opacity-60"
                >
                  {ratingBusy ? "Saving..." : "Submit Delivery Rating"}
                </button>
              </div>
            </form>
          )}
        </section>

        {/* Two-Tier Customer Support: Card 1 (Shop Order Support) & Card 2 (Big Issue Escalation) */}
        <div className="grid gap-4 md:grid-cols-2">
          {/* Card 1: Tier 1 — This Shop's Order Support */}
          <section className="rounded-3xl bg-white border-2 border-emerald-200 p-5 shadow-sm space-y-3">
            <div>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-800 uppercase">
                Tier 1 · Order Help
              </span>
              <h2 className="font-display text-base font-extrabold text-[#031628] mt-1.5">
                Call This Shop First / முதலில் கடையை அழைக்கவும்
              </h2>
              <p className="text-xs text-slate-600">
                For cutting instructions, fish weight, pickup directions, or exact timing from{" "}
                <strong>{order.shopName}</strong>.
              </p>
            </div>
            <p className="font-mono text-lg font-extrabold text-[#031628]">
              {formatIndianPhone(
                order.shopCarePhoneSnapshot || shop?.customerCarePhone || shop?.phone
              )}
              {shop?.customerCareHours && (
                <span className="block font-sans text-[11px] font-semibold text-slate-500">
                  {shop.customerCareHours}
                </span>
              )}
            </p>
            <div className="flex flex-wrap gap-2">
              <a
                href={buildTelHref(
                  order.shopCarePhoneSnapshot || shop?.customerCarePhone || shop?.phone
                )}
                className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#031628] px-4 text-xs font-extrabold text-white"
              >
                <Phone className="h-4 w-4" /> Call Shop
              </a>
              <a
                href={buildWhatsAppHref(
                  order.shopCareWhatsappSnapshot ||
                    order.shopCarePhoneSnapshot ||
                    shop?.customerCareWhatsapp ||
                    shop?.customerCarePhone ||
                    shop?.phone,
                  `Hi ${order.shopName}, I have a question about FissoFish Order #${order.invoiceNumber} (${order.customerName}).`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#10B981] px-4 text-xs font-extrabold text-white"
              >
                <Share2 className="h-4 w-4" /> WhatsApp Shop
              </a>
            </div>
          </section>

          {/* Card 2: Tier 2 — FissoFish Big Issue / Escalation Helpline */}
          <section className="rounded-3xl bg-rose-50/60 border-2 border-rose-200 p-5 shadow-sm space-y-3">
            <div>
              <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-extrabold text-rose-800 uppercase">
                Tier 2 · Major Issues Only
              </span>
              <h2 className="font-display text-base font-extrabold text-[#031628] mt-1.5">
                Big Issue? Escalate to FissoFish / பெரிய பிரச்சனை
              </h2>
              <p className="text-xs text-slate-700">
                Spoiled/wrong fish, payment/refund dispute, safety concern, or shop not responding?
              </p>
            </div>
            <p className="font-mono text-lg font-extrabold text-rose-800">
              {formatIndianPhone(
                order.platformEscalationPhoneSnapshot || helpline.phone
              )}
              <span className="block font-sans text-[11px] font-semibold text-slate-600">
                {helpline.hours}
              </span>
            </p>
            <div className="flex flex-wrap gap-2">
              <a
                href={buildTelHref(order.platformEscalationPhoneSnapshot || helpline.phone)}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-2xl bg-rose-700 px-3.5 text-xs font-extrabold text-white"
              >
                <Phone className="h-4 w-4" /> Call Helpline
              </a>
              <a
                href={buildWhatsAppHref(
                  helpline.whatsapp,
                  `*FissoFish Big Issue / Escalation*\nOrder: #${order.invoiceNumber}\nShop: ${order.shopName}\nCustomer: ${order.customerName} (${order.customerPhone})\nIssue: `
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-2xl bg-white px-3.5 text-xs font-extrabold text-[#031628] ring-1 ring-rose-300"
              >
                WhatsApp Escalation
              </a>
              <Link
                href={`/grievance?order_id=${encodeURIComponent(order.id)}&invoice=${encodeURIComponent(order.invoiceNumber)}`}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#031628] px-3.5 text-xs font-extrabold text-white"
              >
                Lodge Official Complaint
              </Link>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
