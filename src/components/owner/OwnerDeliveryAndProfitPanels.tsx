"use client";

import React, { useEffect, useState } from "react";
import { toast } from "sonner";
import { escapeHtml } from "@/lib/sanitize";
import {
  Bike,
  CheckCircle2,
  ChefHat,
  Copy,
  Download,
  ExternalLink,
  MapPin,
  Megaphone,
  PackageCheck,
  RefreshCw,
  Share2,
  ShieldAlert,
  TrendingUp,
  Truck,
  Upload,
  Wallet,
  X,
} from "lucide-react";
import {
  BulkInquiry,
  DeliveryBooking,
  DeliveryEventLog,
  DeliveryProvider,
  DeliverySettings,
  FreshnessClaim,
  LIVE_SITE_URL,
  MarketplaceOffer,
  MarketplaceOrder,
  MarketplaceProduct,
  MarketplaceShop,
  PROVIDER_DISPLAY,
  recommendProviderForDistance,
  toWaMeDigits,
  WholesaleProfitBatch,
} from "@/lib/marketplace-types";

export function printCuttingStationSlip(
  order: MarketplaceOrder,
  shop?: MarketplaceShop
) {
  const popup = window.open("", "_blank", "width=420,height=640");
  if (!popup) return;
  const rows = order.items
    .map(
      (i) => `
      <div style="border-bottom:1px dashed #334155;padding:10px 0;">
        <div style="font-size:18px;font-weight:900;">${escapeHtml(i.name)} (${escapeHtml(i.waterType)})</div>
        <div style="font-size:15px;font-weight:700;margin-top:4px;">
          GROSS: ${(Number(i.weightGrams || 0) / 1000).toFixed(2)} kg | EST. NET: ~${escapeHtml(i.estimatedNetGrams)}g
        </div>
        <div style="font-size:16px;font-weight:800;margin-top:4px;background:#0F2942;color:#fff;display:inline-block;padding:3px 8px;border-radius:6px;">
          CUT: ${escapeHtml(i.cutStyle)}${i.cleaningNote ? ` • ${escapeHtml(i.cleaningNote)}` : ""}
        </div>
      </div>`
    )
    .join("");
  popup.document.write(`
    <!doctype html>
    <html>
      <head><title>Cutting Slip - ${escapeHtml(order.invoiceNumber)}</title></head>
      <body style="font-family:monospace;padding:16px;max-width:360px;margin:auto;color:#0F172A;">
        <div style="text-align:center;border-bottom:2px solid #000;padding-bottom:8px;">
          <div style="font-size:14px;font-weight:700;">${escapeHtml(shop?.name || "Fisso")} — CUTTING STATION SLIP</div>
          <div style="font-size:22px;font-weight:900;">${escapeHtml(order.invoiceNumber)}</div>
          <div style="font-size:13px;">${escapeHtml(order.customerName)} • ${escapeHtml(order.deliverySlot)}</div>
        </div>
        ${rows}
        <div style="margin-top:12px;font-size:13px;font-weight:700;">
          Instructions: ${escapeHtml(order.customerInstructions || "Standard 0–4°C ice-pack + double leak-proof pouch")}
        </div>
        <div style="margin-top:14px;text-align:center;">
          <button onclick="window.print()" style="padding:10px 18px;font-weight:800;font-size:14px;">PRINT SLIP</button>
        </div>
      </body>
    </html>
  `);
  popup.document.close();
}

export function ParcelGateAndDispatchModal({
  order,
  shop,
  settings,
  existingBooking,
  onClose,
  onUpdated,
}: {
  order: MarketplaceOrder | null;
  shop?: MarketplaceShop;
  settings?: DeliverySettings;
  existingBooking?: DeliveryBooking | null;
  onClose: () => void;
  onUpdated: () => Promise<void> | void;
}) {
  const [tick1, setTick1] = useState(Boolean(order?.parcelChecklist?.doubleSealedPouch));
  const [tick2, setTick2] = useState(Boolean(order?.parcelChecklist?.iceGelPack));
  const [tick3, setTick3] = useState(Boolean(order?.parcelChecklist?.weightStickerAndBill));
  const [parcelPhotoUrl, setParcelPhotoUrl] = useState(order?.sealedParcelPhotoUrl || "");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const routing = order
    ? recommendProviderForDistance(order.distanceKm, settings)
    : { provider: "RAPIDO_PARCEL" as DeliveryProvider, band: "BAND_2" as const, requiresPrepaid: true };
  const [selectedProvider, setSelectedProvider] = useState<DeliveryProvider>(
    existingBooking?.provider || routing.provider
  );

  // Manual Smart Dispatch fields
  const [riderName, setRiderName] = useState(existingBooking?.riderName || "");
  const [riderPhone, setRiderPhone] = useState(existingBooking?.riderPhone || "");
  const [vehicleNumber, setVehicleNumber] = useState(existingBooking?.vehicleNumber || "");
  const [paidFare, setPaidFare] = useState(String(existingBooking?.finalFare || existingBooking?.quotedFare || 45));
  const [trackingUrl, setTrackingUrl] = useState(existingBooking?.liveTrackingUrl || "");
  const [pickupOtp, setPickupOtp] = useState(existingBooking?.pickupOtp || "");
  const [dropOtp, setDropOtp] = useState(existingBooking?.dropOtp || "");
  const [busy, setBusy] = useState(false);
  const [quotes, setQuotes] = useState<
    Array<{ provider: DeliveryProvider; fareINR: number; etaMins: number; mode: string }>
  >([]);

  if (!order || !shop) return null;

  const totalKg = Math.max(
    0.5,
    order.items.reduce((s, i) => s + i.weightGrams, 0) / 1000
  );
  const checklistOk = tick1 && tick2 && tick3;
  const custWa = toWaMeDigits(order.customerAltWhatsapp || order.customerPhone);
  const dispatchCopyBlock = `FISSO HYPERLOCAL PICKUP (${order.invoiceNumber})
Shop: ${shop.name} (${shop.phone})
Pickup: ${shop.address} | Pin: ${shop.mapsUrl}
Customer: ${order.customerName} (${order.customerPhone})
Drop: ${order.deliveryAddress} | Pin: ${order.customerMapsUrl}
Weight: ${totalKg.toFixed(2)} kg
Note: Perishable ice-packed fresh fish — keep upright & avoid tilt.`;

  const trackPageUrl = `${LIVE_SITE_URL}/track/${encodeURIComponent(order.invoiceNumber)}`;
  const custTrackWaMsg = `Hello ${order.customerName}! Your fresh fish from ${shop.name} (${order.invoiceNumber}) is sealed at 0–4°C and dispatched via ${
    PROVIDER_DISPLAY[existingBooking?.provider || selectedProvider].label
  }.${riderName ? ` Rider: ${riderName} (${vehicleNumber || "Bike"}), Tel: ${riderPhone}.` : ""} Handover OTP: ${
    dropOtp || existingBooking?.dropOtp || "on tracker"
  }. Live Track: ${trackingUrl || trackPageUrl}`;

  async function handleUploadParcelPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !shop) return;
    setUploadingPhoto(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("bucket", "parcel-proofs");
      fd.append("shopId", shop.id);
      const res = await fetch("/api/media", { method: "POST", body: fd });
      const data = await res.json();
      if (data.url) {
        setParcelPhotoUrl(data.url);
        toast.success("Sealed parcel photo uploaded!");
      } else {
        toast.error(data.error || "Could not upload photo.");
      }
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function saveChecklistGate() {
    if (!order) return false;
    const res = await fetch("/api/marketplace", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "save_sealed_parcel",
        orderId: order.id,
        parcelPhotoUrl: parcelPhotoUrl || undefined,
        parcelChecklist: {
          doubleSealedPouch: tick1,
          iceGelPackAdded: tick2,
          weightStickerAttached: tick3,
        },
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Tick all 3 safety checks first.");
      return false;
    }
    return true;
  }

  async function handleGetQuotes() {
    if (!order || !shop) return;
    const res = await fetch("/api/delivery/quote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        shopId: shop.id,
        dropLat: order.customerLat || shop.lat,
        dropLng: order.customerLng || shop.lng,
        weightKg: totalKg,
      }),
    });
    const data = await res.json();
    if (res.ok && Array.isArray(data.quotes)) {
      setQuotes(data.quotes);
      toast.success(
        `Quotes refreshed (${data.distanceKm} km via ${
          data.etaSource === "google_distance_matrix" ? "Google Distance Matrix" : "Haversine ETA"
        }${data.porterLiveQuoteUsed ? " + Live Porter Fare" : ""})`
      );
    }
  }

  async function handleAutoBook(simulateFallback = false) {
    if (!order) return;
    if (!checklistOk) {
      toast.error("Please verify all 3 Leak-Proof Parcel safety ticks first!");
      return;
    }
    setBusy(true);
    try {
      const ok = await saveChecklistGate();
      if (!ok) return;
      const res = await fetch("/api/delivery/book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: order.id,
          provider: selectedProvider,
          parcelChecklist: {
            doubleSealedPouch: tick1,
            iceGelPack: tick2,
            weightStickerAndBill: tick3,
          },
          sealedParcelPhotoUrl: parcelPhotoUrl || undefined,
          simulateNoRider: simulateFallback,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Booking failed.");
        return;
      }
      const b = data.booking as DeliveryBooking;
      setRiderName(b.riderName || "");
      setRiderPhone(b.riderPhone || "");
      setVehicleNumber(b.vehicleNumber || "");
      setPickupOtp(b.pickupOtp || "");
      setDropOtp(b.dropOtp || "");
      setTrackingUrl(b.liveTrackingUrl || "");
      setPaidFare(String(b.quotedFare || 45));
      toast.success(
        data.usedLiveApi
          ? `Porter Live API booked (${b.externalBookingId})!`
          : `${PROVIDER_DISPLAY[b.provider].label} assigned! Drop OTP: ${b.dropOtp}`
      );
      await onUpdated();
    } finally {
      setBusy(false);
    }
  }

  async function handleSyncPorterStatus() {
    if (!existingBooking) return;
    setBusy(true);
    try {
      const res = await fetch("/api/delivery/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId: existingBooking.id }),
      });
      const data = await res.json();
      if (!res.ok || !data.synced) {
        toast.info(data.error || "Porter status unchanged (live key needed for live trips).");
        return;
      }
      toast.success(`Synced live Porter status: ${data.booking.bookingStatus}`);
      await onUpdated();
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveManualDispatch(e: React.FormEvent) {
    e.preventDefault();
    if (!order) return;
    if (!checklistOk) {
      toast.error("Complete the 3 Leak-Proof Parcel safety ticks above first.");
      return;
    }
    setBusy(true);
    try {
      await saveChecklistGate();
      const res = await fetch("/api/delivery/manual", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: order.id,
          provider: selectedProvider,
          riderName,
          riderPhone,
          vehicleNumber,
          paidFare: Number(paidFare || 45),
          liveTrackingUrl: trackingUrl,
          pickupOtp: pickupOtp || undefined,
          dropOtp: dropOtp || undefined,
          parcelPhotoUrl: parcelPhotoUrl || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not save rider details.");
        return;
      }
      toast.success("Rider tracking updated! Live customer screen synced.");
      await onUpdated();
    } finally {
      setBusy(false);
    }
  }

  async function handleCancelBooking() {
    if (!existingBooking) return;
    setBusy(true);
    try {
      const res = await fetch("/api/delivery/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId: existingBooking.id,
          reason: "Reassigning rider from shop desk",
        }),
      });
      if (res.ok) {
        toast.info("Delivery booking cancelled.");
        await onUpdated();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Leak-Proof Fish Parcel Gate and Rider Dispatch"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2942]/70 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-2xl max-h-[92dvh] overflow-y-auto rounded-3xl bg-white p-5 sm:p-6 shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <span className="font-mono text-xs font-extrabold text-[#C2410C]">
              {order.invoiceNumber} • {order.distanceKm} km • {totalKg.toFixed(2)} kg
            </span>
            <h3 className="font-display text-lg font-extrabold text-[#0F2942]">
              Leak-Proof Parcel Gate &amp; 3PL Rider Dispatch
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dispatch drawer"
            className="rounded-full bg-slate-100 p-1.5 text-slate-600 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 3-Tick Seafood Hygiene Safety Gate */}
        <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-4 space-y-2.5 text-xs">
          <p className="font-extrabold text-emerald-950 flex items-center gap-1.5">
            <PackageCheck className="h-4 w-4 text-emerald-700" />
            Mandatory Leak-Proof Fish Parcel Gate (All 3 required before rider booking)
          </p>
          <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-800">
            <input
              type="checkbox"
              checked={tick1}
              onChange={(e) => setTick1(e.target.checked)}
              className="accent-emerald-600 h-4 w-4"
            />
            Double-sealed leak-proof pouch / tray + absorbent pad
          </label>
          <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-800">
            <input
              type="checkbox"
              checked={tick2}
              onChange={(e) => setTick2(e.target.checked)}
              className="accent-emerald-600 h-4 w-4"
            />
            Ice gel pack added (0–4°C cold chain)
          </label>
          <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-800">
            <input
              type="checkbox"
              checked={tick3}
              onChange={(e) => setTick3(e.target.checked)}
              className="accent-emerald-600 h-4 w-4"
            />
            Gross vs. Cleaned Net Weight sticker + printed bill attached
          </label>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-[#0F2942] ring-1 ring-slate-200 cursor-pointer hover:bg-slate-50">
              <Upload className="h-3.5 w-3.5 text-[#C2410C]" />
              {uploadingPhoto ? "Uploading..." : "Snap Sealed Parcel Photo (Optional)"}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => void handleUploadParcelPhoto(e)}
              />
            </label>
            {parcelPhotoUrl && (
              <span className="text-[11px] font-bold text-emerald-700">
                ✓ Sealed box photo attached (visible to buyer!)
              </span>
            )}
          </div>
        </div>

        {/* Provider Selector + Live Quotes */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-extrabold text-[#0F2942]">
              Select Partner (Recommended for {order.distanceKm} km:{" "}
              {PROVIDER_DISPLAY[routing.provider].label})
            </p>
            <button
              type="button"
              onClick={() => void handleGetQuotes()}
              className="text-xs font-bold text-[#C2410C] hover:underline cursor-pointer"
            >
              Check Live Fare Quotes
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            {(["RAPIDO_PARCEL", "PORTER_2W", "SHIPROCKET_QUICK", "OWN_RIDER"] as DeliveryProvider[]).map(
              (prov) => {
                const quote = quotes.find((q) => q.provider === prov);
                return (
                  <button
                    key={prov}
                    type="button"
                    onClick={() => setSelectedProvider(prov)}
                    className={`rounded-xl p-2.5 text-left ring-1 cursor-pointer ${
                      selectedProvider === prov
                        ? "bg-[#0F2942] text-white ring-[#0F2942]"
                        : "bg-slate-50 text-slate-800 ring-slate-200"
                    }`}
                  >
                    <p className="font-bold text-[11px]">{PROVIDER_DISPLAY[prov].label}</p>
                    <p
                      className={`text-[10px] ${
                        selectedProvider === prov ? "text-cyan-200" : "text-slate-500"
                      }`}
                    >
                      {quote ? `₹${quote.fareINR} • ${quote.etaMins}m` : PROVIDER_DISPLAY[prov].short}
                    </p>
                  </button>
                );
              }
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy || !checklistOk}
              onClick={() => void handleAutoBook(false)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#C2410C] px-4 py-2 text-xs font-extrabold text-white disabled:opacity-50 cursor-pointer"
            >
              <Bike className="h-3.5 w-3.5" />
              {busy ? "Booking..." : `Book ${PROVIDER_DISPLAY[selectedProvider].label} Now`}
            </button>
            <button
              type="button"
              disabled={busy || !checklistOk}
              onClick={() => void handleAutoBook(true)}
              className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800 ring-1 ring-amber-200 disabled:opacity-50 cursor-pointer"
            >
              Test Auto-Fallback Waterfall
            </button>
            {existingBooking && existingBooking.bookingStatus !== "CANCELLED" && (
              <>
                {existingBooking.provider === "PORTER_2W" && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleSyncPorterStatus()}
                    className="inline-flex items-center gap-1 rounded-xl bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 ring-1 ring-blue-200 cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Sync Porter Status
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleCancelBooking()}
                  className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 ring-1 ring-rose-200 cursor-pointer"
                >
                  Cancel Booking
                </button>
              </>
            )}
          </div>
        </div>

        {/* 1-Tap Smart Manual Dispatch Card */}
        <form
          onSubmit={handleSaveManualDispatch}
          className="rounded-2xl bg-[#F8FAFC] ring-1 ring-slate-200 p-4 space-y-3 text-xs"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <p className="font-extrabold text-[#0F2942]">
              1-Tap Smart Manual Dispatch Card (Rapido / Porter App)
            </p>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(dispatchCopyBlock);
                toast.success("Pickup & Drop dispatch block copied for Rapido / Porter!");
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-[#0F2942] px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
            >
              <Copy className="h-3 w-3" /> Copy Dispatch Block
            </button>
          </div>

          <pre className="rounded-xl bg-white p-3 text-[11px] text-slate-600 ring-1 ring-slate-200 whitespace-pre-wrap font-sans">
            {dispatchCopyBlock}
          </pre>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              placeholder="Rider Name"
              value={riderName}
              onChange={(e) => setRiderName(e.target.value)}
              className="rounded-xl bg-white px-3 py-2 ring-1 ring-slate-200"
            />
            <input
              placeholder="Rider Phone"
              value={riderPhone}
              onChange={(e) => setRiderPhone(e.target.value)}
              className="rounded-xl bg-white px-3 py-2 ring-1 ring-slate-200"
            />
            <input
              placeholder="Bike No. (TN 09...)"
              value={vehicleNumber}
              onChange={(e) => setVehicleNumber(e.target.value)}
              className="rounded-xl bg-white px-3 py-2 ring-1 ring-slate-200"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <input
              placeholder="Courier Fare ₹"
              type="number"
              value={paidFare}
              onChange={(e) => setPaidFare(e.target.value)}
              className="rounded-xl bg-white px-3 py-2 ring-1 ring-slate-200"
            />
            <input
              placeholder="4-digit Pickup OTP"
              value={pickupOtp}
              onChange={(e) => setPickupOtp(e.target.value)}
              className="rounded-xl bg-white px-3 py-2 font-mono ring-1 ring-slate-200"
            />
            <input
              placeholder="4-digit Drop OTP"
              value={dropOtp}
              onChange={(e) => setDropOtp(e.target.value)}
              className="rounded-xl bg-white px-3 py-2 font-mono ring-1 ring-slate-200"
            />
            <input
              placeholder="Paste Live Tracking URL"
              value={trackingUrl}
              onChange={(e) => setTrackingUrl(e.target.value)}
              className="rounded-xl bg-white px-3 py-2 ring-1 ring-slate-200"
            />
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="submit"
              disabled={busy || !checklistOk}
              className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white disabled:opacity-50 cursor-pointer"
            >
              Save Rider &amp; Sync Customer Tracker
            </button>
            <a
              href={`https://wa.me/${custWa}?text=${encodeURIComponent(custTrackWaMsg)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-xl bg-[#0F2942] px-4 py-2 text-xs font-bold text-white"
            >
              <Share2 className="h-3.5 w-3.5" /> Send Live Tracking Link on WhatsApp
            </a>
          </div>
        </form>
      </div>
    </div>
  );
}

export function OwnerDeliveryPartnersTab({
  shop,
  settings,
  bookings,
  events,
  onSaved,
}: {
  shop?: MarketplaceShop;
  settings?: DeliverySettings;
  bookings: DeliveryBooking[];
  events: DeliveryEventLog[];
  onSaved: () => Promise<void> | void;
}) {
  const [band1MaxKm, setBand1MaxKm] = useState(settings?.band1MaxKm ?? 2);
  const [band2MaxKm, setBand2MaxKm] = useState(settings?.band2MaxKm ?? 8);
  const [band3MaxKm, setBand3MaxKm] = useState(settings?.band3MaxKm ?? 15);
  const [providerMode, setProviderMode] = useState<"LIVE_API" | "MANUAL_SMART">(
    settings?.providerMode ?? "MANUAL_SMART"
  );
  const [feeMode, setFeeMode] = useState<"LIVE_QUOTE" | "SHOP_RATE" | "FREE_DELIVERY">(
    settings?.feeMode ?? "SHOP_RATE"
  );
  const [disableCodFor3pl, setDisableCodFor3pl] = useState(
    settings?.disableCodFor3pl ?? true
  );
  const [autoBookTrigger, setAutoBookTrigger] = useState<
    "MANUAL" | "ON_ACCEPT" | "ON_PACKED"
  >(settings?.autoBookTrigger ?? "MANUAL");
  const [walletBalance, setWalletBalance] = useState(settings?.prepaidWalletBalance ?? 2500);
  const [waterfall, setWaterfall] = useState<DeliveryProvider[]>(
    settings?.band2Waterfall ?? ["RAPIDO_PARCEL", "PORTER_2W", "SHIPROCKET_QUICK"]
  );
  const [fallbackWaitSeconds, setFallbackWaitSeconds] = useState(
    settings?.band2FallbackSeconds ?? 90
  );
  const [saving, setSaving] = useState(false);
  const [integrationStatus, setIntegrationStatus] = useState<{
    googleMaps?: { clientKeyConfigured: boolean; serverKeyConfigured: boolean; activeMode: string };
    porter?: {
      apiKeyConfigured: boolean;
      env: string;
      baseUrl: string;
      webhookSecretConfigured: boolean;
      webhookUrl: string;
      activeMode: string;
    };
  } | null>(null);
  const [testingApis, setTestingApis] = useState(false);
  const [apiTestResult, setApiTestResult] = useState<{
    googleMapsTest?: { distanceKm: number; etaMins: number; source: string };
    porterQuoteTest?: { ok: boolean; fareINR?: number; etaMins?: number; error?: string };
  } | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/integrations/status", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (active) setIntegrationStatus(d);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function runLiveConnectivityTest() {
    setTestingApis(true);
    try {
      const res = await fetch("/api/integrations/status", { method: "POST" });
      const data = await res.json();
      setApiTestResult(data);
      if (data.porterQuoteTest?.ok || data.googleMapsTest?.source === "google_distance_matrix") {
        toast.success("Live external API connectivity check succeeded!");
      } else {
        toast.info("Checked connections — add Vercel env keys below to flip from fallback to Live API.");
      }
    } finally {
      setTestingApis(false);
    }
  }

  if (!shop) return null;

  async function saveSettings() {
    if (!shop) return;
    setSaving(true);
    try {
      const res = await fetch("/api/marketplace", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_delivery_settings",
          shopId: shop.id,
          band1MaxKm,
          band2MaxKm,
          band3MaxKm,
          band2FallbackSeconds: fallbackWaitSeconds,
          band2Waterfall: waterfall,
          providerMode,
          feeMode,
          disableCodFor3pl,
          autoBookTrigger,
          prepaidWalletBalance: walletBalance,
        }),
      });
      if (res.ok) {
        toast.success("Distance-Band Auto-Dispatch settings saved!");
        await onSaved();
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-3xl bg-white p-6 ring-1 ring-slate-200 shadow-xs space-y-4 text-xs">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-extrabold text-[#0F2942] flex items-center gap-2">
              <Truck className="h-5 w-5 text-[#C2410C]" />
              Distance-Band Auto-Routing &amp; 3PL Dispatch Rules
            </h2>
            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700">
              {providerMode === "LIVE_API" ? "Live API Mode" : "Smart 1-Tap Dispatch"}
            </span>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <label className="rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-200 font-bold text-[#0F2942]">
              Band 1: Own Rider (km)
              <input
                type="number"
                step={0.5}
                value={band1MaxKm}
                onChange={(e) => setBand1MaxKm(Number(e.target.value))}
                className="mt-1.5 w-full rounded-xl bg-white px-3 py-1.5 font-mono ring-1 ring-slate-200"
              />
              <span className="block text-[10px] text-slate-500 mt-1">
                0–{band1MaxKm} km (COD allowed)
              </span>
            </label>
            <label className="rounded-2xl bg-orange-50/70 p-3 ring-1 ring-[#FC8019]/30 font-bold text-[#0F2942]">
              Band 2: 3PL Two-Wheeler (km)
              <input
                type="number"
                step={0.5}
                value={band2MaxKm}
                onChange={(e) => setBand2MaxKm(Number(e.target.value))}
                className="mt-1.5 w-full rounded-xl bg-white px-3 py-1.5 font-mono ring-1 ring-slate-200"
              />
              <span className="block text-[10px] text-slate-500 mt-1">
                {band1MaxKm}–{band2MaxKm} km (Rapido/Porter)
              </span>
            </label>
            <label className="rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-200 font-bold text-[#0F2942]">
              Band 3: Scheduled Slot (km)
              <input
                type="number"
                step={1}
                value={band3MaxKm}
                onChange={(e) => setBand3MaxKm(Number(e.target.value))}
                className="mt-1.5 w-full rounded-xl bg-white px-3 py-1.5 font-mono ring-1 ring-slate-200"
              />
              <span className="block text-[10px] text-slate-500 mt-1">
                {band2MaxKm}–{band3MaxKm} km Batch Slot
              </span>
            </label>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <label className="font-bold text-slate-700">
              Partner Dispatch Mode
              <select
                value={providerMode}
                onChange={(e) => setProviderMode(e.target.value as "LIVE_API" | "MANUAL_SMART")}
                className="mt-1 w-full rounded-xl bg-slate-50 px-3 py-2 font-semibold text-[#0F2942] ring-1 ring-slate-200"
              >
                <option value="MANUAL_SMART">Smart 1-Tap Manual Dispatch (Zero Wait)</option>
                <option value="LIVE_API">Live API Connected (Porter / Shiprocket / Aggregator)</option>
              </select>
            </label>

            <label className="font-bold text-slate-700">
              Customer Delivery Fee Mode
              <select
                value={feeMode}
                onChange={(e) =>
                  setFeeMode(e.target.value as "LIVE_QUOTE" | "SHOP_RATE" | "FREE_DELIVERY")
                }
                className="mt-1 w-full rounded-xl bg-slate-50 px-3 py-2 font-semibold text-[#0F2942] ring-1 ring-slate-200"
              >
                <option value="SHOP_RATE">Shop Flat + Per-km Rate</option>
                <option value="LIVE_QUOTE">Pass Live Courier Fare Quote</option>
                <option value="FREE_DELIVERY">Free Delivery (Shop Absorbs Courier Cost)</option>
              </select>
            </label>

            <label className="font-bold text-slate-700">
              Auto-Book Trigger
              <select
                value={autoBookTrigger}
                onChange={(e) =>
                  setAutoBookTrigger(e.target.value as "MANUAL" | "ON_ACCEPT" | "ON_PACKED")
                }
                className="mt-1 w-full rounded-xl bg-slate-50 px-3 py-2 font-semibold text-[#0F2942] ring-1 ring-slate-200"
              >
                <option value="MANUAL">Manual (&quot;Book Rider&quot; button)</option>
                <option value="ON_ACCEPT">Automatic on &quot;Accept / Start Cutting&quot;</option>
                <option value="ON_PACKED">Automatic on &quot;Sealed &amp; Ready&quot;</option>
              </select>
            </label>

            <label className="font-bold text-slate-700">
              Waterfall Fallback Wait (seconds)
              <input
                type="number"
                min={30}
                value={fallbackWaitSeconds}
                onChange={(e) => setFallbackWaitSeconds(Number(e.target.value))}
                className="mt-1 w-full rounded-xl bg-slate-50 px-3 py-2 font-mono ring-1 ring-slate-200"
              />
            </label>
          </div>

          <div className="space-y-1.5">
            <p className="font-bold text-slate-700">3PL Waterfall Order (Tap to move top)</p>
            <div className="flex flex-wrap gap-2">
              {(["RAPIDO_PARCEL", "PORTER_2W", "SHIPROCKET_QUICK"] as DeliveryProvider[]).map(
                (p) => {
                  const idx = waterfall.indexOf(p);
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => {
                        setWaterfall([p, ...waterfall.filter((x) => x !== p)]);
                      }}
                      className={`rounded-xl px-3 py-1.5 font-bold ring-1 cursor-pointer ${
                        idx === 0
                          ? "bg-[#C2410C] text-white ring-[#C2410C]"
                          : "bg-slate-50 text-slate-700 ring-slate-200"
                      }`}
                    >
                      #{idx >= 0 ? idx + 1 : 3} {PROVIDER_DISPLAY[p].label}
                    </button>
                  );
                }
              )}
            </div>
          </div>

          <label className="flex items-center gap-2 rounded-2xl bg-amber-50/70 p-3 ring-1 ring-amber-200 cursor-pointer font-semibold text-amber-950">
            <input
              type="checkbox"
              checked={disableCodFor3pl}
              onChange={(e) => setDisableCodFor3pl(e.target.checked)}
              className="accent-[#FC8019] h-4 w-4"
            />
            Automatically disable Cash on Delivery (COD) for 3PL bike parcels &amp; require UPI/Razorpay prepaid
          </label>

          <button
            type="button"
            disabled={saving}
            onClick={() => void saveSettings()}
            className="w-full rounded-2xl bg-[#0F2942] py-3 text-sm font-extrabold text-white hover:bg-[#163a5c] cursor-pointer"
          >
            {saving ? "Saving Rules..." : "Save Delivery Partners & Auto-Dispatch"}
          </button>
        </div>

        {/* Prepaid Delivery Wallet & Trip Ledger */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-3xl bg-gradient-to-br from-[#0F2942] to-[#0F766E] p-6 text-white space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-cyan-200">
                Prepaid Delivery Wallet
              </p>
              <Wallet className="h-5 w-5 text-[#C2410C]" />
            </div>
            <p className="font-mono text-3xl font-extrabold">
              ₹{walletBalance.toLocaleString("en-IN")}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setWalletBalance((b) => b + 1000)}
                className="rounded-xl bg-[#C2410C] px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
              >
                + Top Up ₹1,000
              </button>
            </div>
          </div>

          <div className="rounded-3xl bg-white p-5 ring-1 ring-slate-200 shadow-xs space-y-3">
            <h3 className="font-display text-sm font-extrabold text-[#0F2942]">
              Recent Trips &amp; Webhook Events ({bookings.length})
            </h3>
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {bookings.map((b) => (
                <div
                  key={b.id}
                  className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200/80 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between font-bold text-[#0F2942]">
                    <span>
                      {b.invoiceNumber} • {PROVIDER_DISPLAY[b.provider].label}
                    </span>
                    <span className="font-mono text-[#C2410C]">₹{b.finalFare ?? b.quotedFare}</span>
                  </div>
                  <p className="text-[11px] text-slate-600">
                    {b.bookingStatus} • {b.riderName || "Awaiting Rider"} • Drop OTP:{" "}
                    <span className="font-mono font-bold">{b.dropOtp}</span>
                  </p>
                </div>
              ))}
              {events.slice(0, 6).map((ev) => (
                <div
                  key={ev.id}
                  className="rounded-lg bg-slate-50/70 px-3 py-1.5 text-[10px] text-slate-500 border border-slate-100"
                >
                  <strong className="text-[#0F2942]">{ev.bookingStatus}</strong> — {ev.notes}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Google Maps & Porter Parcel API Live Connection Panel */}
      <div className="rounded-3xl bg-white p-6 ring-1 ring-slate-200 shadow-xs space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-extrabold text-[#0F2942] flex items-center gap-2">
              <MapPin className="h-4 w-4 text-[#C2410C]" />
              Google Maps Platform &amp; Porter Parcel API Connection
            </h3>
            <p className="text-[11px] text-slate-500">
              Secrets stay server-side in Vercel Environment Variables — never exposed to browsers.
            </p>
          </div>
          <button
            type="button"
            disabled={testingApis}
            onClick={() => void runLiveConnectivityTest()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F2942] px-4 py-2 text-xs font-bold text-white hover:bg-[#163a5c] cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${testingApis ? "animate-spin" : ""}`} />
            {testingApis ? "Testing APIs..." : "Test Live Google Maps & Porter APIs"}
          </button>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl bg-[#F8FAFC] p-4 ring-1 ring-slate-200 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-[#0F2942]">Google Maps API (Places + Distance Matrix + JS Pin)</span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                  integrationStatus?.googleMaps?.serverKeyConfigured &&
                  integrationStatus?.googleMaps?.clientKeyConfigured
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                {integrationStatus?.googleMaps?.activeMode || "CHECKING..."}
              </span>
            </div>
            <p className="text-[11px] text-slate-600">
              Required Vercel Env Vars: <code className="font-mono bg-white px-1 rounded">NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> (map pin &amp; JS) and{" "}
              <code className="font-mono bg-white px-1 rounded">GOOGLE_MAPS_API_KEY</code> (Places Autocomplete &amp; Live Traffic Distance Matrix).
            </p>
            {apiTestResult?.googleMapsTest && (
              <p className="rounded-lg bg-white px-3 py-1.5 text-[11px] font-semibold text-[#0F2942] ring-1 ring-slate-200">
                Test Route: {apiTestResult.googleMapsTest.distanceKm} km • ETA {apiTestResult.googleMapsTest.etaMins} mins (
                {apiTestResult.googleMapsTest.source})
              </p>
            )}
          </div>

          <div className="rounded-2xl bg-[#F8FAFC] p-4 ring-1 ring-slate-200 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-[#0F2942]">Porter Parcel Enterprise API v1</span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                  integrationStatus?.porter?.apiKeyConfigured
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                {integrationStatus?.porter?.activeMode || "CHECKING..."}
              </span>
            </div>
            <p className="text-[11px] text-slate-600">
              Required Vercel Env Vars: <code className="font-mono bg-white px-1 rounded">PORTER_API_KEY</code>, optional{" "}
              <code className="font-mono bg-white px-1 rounded">PORTER_ENV=uat</code> or <code className="font-mono bg-white px-1 rounded">production</code>, and{" "}
              <code className="font-mono bg-white px-1 rounded">DELIVERY_WEBHOOK_SECRET</code>.
            </p>
            <p className="text-[11px] text-slate-600 break-all">
              Webhook URL:{" "}
              <code className="font-mono bg-white px-1 rounded">
                {integrationStatus?.porter?.webhookUrl || `${LIVE_SITE_URL}/api/delivery/webhook`}
              </code>
            </p>
            {apiTestResult?.porterQuoteTest && (
              <p className="rounded-lg bg-white px-3 py-1.5 text-[11px] font-semibold text-[#0F2942] ring-1 ring-slate-200">
                Porter Quote Check:{" "}
                {apiTestResult.porterQuoteTest.ok
                  ? `LIVE ₹${apiTestResult.porterQuoteTest.fareINR} • ${apiTestResult.porterQuoteTest.etaMins} mins`
                  : apiTestResult.porterQuoteTest.error}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function OwnerProfitLedgerTab({
  shop,
  orders,
  bookings,
  batches,
  onUpdated,
}: {
  shop?: MarketplaceShop;
  orders: MarketplaceOrder[];
  bookings: DeliveryBooking[];
  batches: WholesaleProfitBatch[];
  onUpdated: () => Promise<void> | void;
}) {
  const [fishName, setFishName] = useState("Vanjaram Harbour Crate");
  const [purchasedKg, setPurchasedKg] = useState(25);
  const [costPerKg, setCostPerKg] = useState(620);
  const [iceCost, setIceCost] = useState(320);
  const [wastageKg, setWastageKg] = useState(0.5);
  const [saving, setSaving] = useState(false);

  if (!shop) return null;

  const grossRevenue = orders.reduce((s, o) => s + o.grandTotal, 0);
  const offerDiscounts = orders.reduce((s, o) => s + (o.discountAmount || 0), 0);
  const courierCost = bookings
    .filter((b) => b.bookingStatus !== "CANCELLED")
    .reduce((s, b) => s + (b.finalFare ?? b.quotedFare ?? 0), 0);
  const wholesaleCost = batches.reduce(
    (s, b) => s + Math.round(b.boughtKg * b.wholesaleCostPerKg) + b.icePackagingCost,
    0
  );
  const wastageCost = batches.reduce(
    (s, b) => s + Math.round(b.wastageKg * b.wholesaleCostPerKg),
    0
  );
  const netProfit = grossRevenue - wholesaleCost - offerDiscounts - courierCost - wastageCost;

  const maxBar = Math.max(grossRevenue, wholesaleCost + courierCost, 100);
  const waReport = `*${shop.name} — Daily Net Profit Summary*
Revenue (Online + Walk-In): ₹${grossRevenue}
Wholesale & Ice Cost: -₹${wholesaleCost}
Offer Discounts: -₹${offerDiscounts}
Courier Cost (Rapido/Porter): -₹${courierCost}
Wastage Loss: -₹${wastageCost}
*NET DAILY PROFIT: ₹${netProfit}*`;

  async function handleAddBatch(e: React.FormEvent) {
    e.preventDefault();
    if (!shop) return;
    setSaving(true);
    try {
      const res = await fetch("/api/marketplace", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "add_wholesale_batch",
          shopId: shop.id,
          fishName,
          purchasedKg,
          wholesaleCostPerKg: costPerKg,
          iceAndPackagingCost: iceCost,
          wastageKg,
        }),
      });
      if (res.ok) {
        toast.success("Wholesale catch batch logged to Profit Ledger!");
        await onUpdated();
      }
    } finally {
      setSaving(false);
    }
  }

  function exportCsv() {
    const lines = [
      "Metric,Amount (INR)",
      `Revenue (Online + Walk-In),${grossRevenue}`,
      `Wholesale + Ice Cost,-${wholesaleCost}`,
      `Offer Discounts,-${offerDiscounts}`,
      `Courier Delivery Cost,-${courierCost}`,
      `Wastage Loss,-${wastageCost}`,
      `Net Daily Profit,${netProfit}`,
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `fisso-profit-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {/* Net Profit KPI Banner */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
          <p className="text-[11px] font-semibold text-slate-500">Revenue (Online + POS)</p>
          <p className="mt-1 font-mono text-xl font-extrabold text-[#0F2942]">₹{grossRevenue}</p>
        </div>
        <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
          <p className="text-[11px] font-semibold text-slate-500">Wholesale &amp; Ice</p>
          <p className="mt-1 font-mono text-xl font-extrabold text-rose-600">-₹{wholesaleCost}</p>
        </div>
        <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
          <p className="text-[11px] font-semibold text-slate-500">Discounts + Courier</p>
          <p className="mt-1 font-mono text-xl font-extrabold text-amber-700">
            -₹{offerDiscounts + courierCost}
          </p>
        </div>
        <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
          <p className="text-[11px] font-semibold text-slate-500">Wastage Loss</p>
          <p className="mt-1 font-mono text-xl font-extrabold text-slate-600">-₹{wastageCost}</p>
        </div>
        <div className="rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 p-4 text-white">
          <p className="text-[11px] font-bold text-emerald-100">Net Daily Profit</p>
          <p className="mt-1 font-mono text-2xl font-extrabold">₹{netProfit}</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Log Morning Purchase Batch */}
        <form
          onSubmit={handleAddBatch}
          className="lg:col-span-5 rounded-3xl bg-white p-6 ring-1 ring-slate-200 shadow-xs space-y-3 text-xs"
        >
          <h2 className="font-display text-lg font-extrabold text-[#0F2942] flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-[#C2410C]" />
            Log Harbour / Dam Wholesale Batch
          </h2>
          <input
            required
            placeholder="Catch Batch Name"
            value={fishName}
            onChange={(e) => setFishName(e.target.value)}
            className="w-full rounded-xl bg-slate-50 px-3 py-2 ring-1 ring-slate-200"
          />
          <div className="grid grid-cols-2 gap-2.5">
            <label className="font-bold text-slate-600">
              Bought Qty (kg)
              <input
                type="number"
                step={0.5}
                value={purchasedKg}
                onChange={(e) => setPurchasedKg(Number(e.target.value))}
                className="mt-1 w-full rounded-xl bg-slate-50 px-3 py-2 font-mono ring-1 ring-slate-200"
              />
            </label>
            <label className="font-bold text-slate-600">
              Wholesale ₹/kg
              <input
                type="number"
                value={costPerKg}
                onChange={(e) => setCostPerKg(Number(e.target.value))}
                className="mt-1 w-full rounded-xl bg-slate-50 px-3 py-2 font-mono ring-1 ring-slate-200"
              />
            </label>
            <label className="font-bold text-slate-600">
              Ice &amp; Packaging ₹
              <input
                type="number"
                value={iceCost}
                onChange={(e) => setIceCost(Number(e.target.value))}
                className="mt-1 w-full rounded-xl bg-slate-50 px-3 py-2 font-mono ring-1 ring-slate-200"
              />
            </label>
            <label className="font-bold text-slate-600">
              Leftover Wastage (kg)
              <input
                type="number"
                step={0.25}
                value={wastageKg}
                onChange={(e) => setWastageKg(Number(e.target.value))}
                className="mt-1 w-full rounded-xl bg-slate-50 px-3 py-2 font-mono ring-1 ring-slate-200"
              />
            </label>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-[#0F2942] py-2.5 text-xs font-extrabold text-white cursor-pointer"
          >
            {saving ? "Saving..." : "+ Add Batch to Daily Ledger"}
          </button>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex items-center justify-center gap-1 rounded-xl bg-slate-100 py-2 text-xs font-bold text-[#0F2942] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </button>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(waReport)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1 rounded-xl bg-emerald-600 py-2 text-xs font-bold text-white"
            >
              <Share2 className="h-3.5 w-3.5" /> WhatsApp Report
            </a>
          </div>
        </form>

        {/* Breakdown Bar Chart + Batches */}
        <div className="lg:col-span-7 rounded-3xl bg-white p-6 ring-1 ring-slate-200 shadow-xs space-y-4">
          <h3 className="font-display text-base font-extrabold text-[#0F2942]">
            Daily Cashflow Breakdown
          </h3>
          <div className="space-y-2.5 text-xs">
            {[
              { label: "Gross Sales Revenue", val: grossRevenue, color: "bg-[#0F2942]" },
              { label: "Wholesale Fish + Ice Cost", val: wholesaleCost, color: "bg-rose-500" },
              { label: "Courier Delivery (Rapido/Porter)", val: courierCost, color: "bg-amber-500" },
              { label: "Offer Discounts + Wastage", val: offerDiscounts + wastageCost, color: "bg-slate-400" },
              { label: "Net Daily Profit", val: Math.max(0, netProfit), color: "bg-emerald-600" },
            ].map((bar) => (
              <div key={bar.label} className="space-y-1">
                <div className="flex justify-between font-bold text-slate-700">
                  <span>{bar.label}</span>
                  <span className="font-mono">₹{bar.val.toLocaleString("en-IN")}</span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${bar.color}`}
                    style={{ width: `${Math.min(100, Math.round((bar.val / maxBar) * 100))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="border-t border-slate-100 pt-3 space-y-2">
            {batches.map((b) => (
              <div
                key={b.id}
                className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs"
              >
                <div>
                  <p className="font-bold text-[#0F2942]">{b.fishName}</p>
                  <p className="text-[10px] text-slate-500">
                    {b.boughtKg}kg @ ₹{b.wholesaleCostPerKg}/kg + Ice ₹{b.icePackagingCost} • Wastage{" "}
                    {b.wastageKg}kg
                  </p>
                </div>
                <span className="font-mono font-bold text-rose-600">
                  -₹{Math.round(b.boughtKg * b.wholesaleCostPerKg) + b.icePackagingCost}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function OwnerBulkAndClaimsTab({
  shop,
  inquiries,
  claims,
  onUpdated,
}: {
  shop?: MarketplaceShop;
  inquiries: BulkInquiry[];
  claims: FreshnessClaim[];
  onUpdated: () => Promise<void> | void;
}) {
  const [quoteInputs, setQuoteInputs] = useState<Record<string, string>>({});
  if (!shop) return null;

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Bulk Catering Leads */}
      <div className="rounded-3xl bg-white p-6 ring-1 ring-slate-200 shadow-xs space-y-4">
        <h2 className="font-display text-lg font-extrabold text-[#0F2942] flex items-center gap-2">
          <ChefHat className="h-5 w-5 text-[#C2410C]" />
          Bulk, Hotel &amp; Event Catering Leads ({inquiries.length})
        </h2>
        {inquiries.map((q) => {
          const waDigits = toWaMeDigits(q.contactPhone);
          const qVal = quoteInputs[q.id] ?? String(q.quotedTotal || q.estimatedKg * 550);
          return (
            <div key={q.id} className="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#0F2942]">{q.businessName}</span>
                <span className="rounded-full bg-orange-100 px-2.5 py-0.5 text-xs font-bold text-[#9A3412]">
                  {q.status} • {q.estimatedKg} kg
                </span>
              </div>
              <p className="text-slate-600">
                {q.contactName} ({q.contactPhone}) • Event: {q.eventDate || "Upcoming"}
              </p>
              <p className="font-semibold text-teal-700">{q.fishRequirements}</p>
              <div className="flex gap-2">
                <input
                  type="number"
                  value={qVal}
                  onChange={(e) => setQuoteInputs((p) => ({ ...p, [q.id]: e.target.value }))}
                  className="w-32 rounded-xl bg-white px-2.5 py-1.5 font-mono ring-1 ring-slate-200"
                />
                <button
                  type="button"
                  onClick={async () => {
                    const res = await fetch("/api/marketplace", {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        action: "quote_bulk_inquiry",
                        inquiryId: q.id,
                        quotedTotal: Number(qVal),
                        status: "QUOTED",
                      }),
                    });
                    if (res.ok) {
                      toast.success("Wholesale quote saved!");
                      await onUpdated();
                    }
                  }}
                  className="rounded-xl bg-[#0F2942] px-3 py-1.5 font-bold text-white cursor-pointer"
                >
                  Save Quote ₹
                </button>
                <a
                  href={`https://wa.me/${waDigits}?text=${encodeURIComponent(
                    `Hello ${q.contactName}, here is your wholesale seafood quote from ${shop.name} for ${q.estimatedKg}kg (${q.fishRequirements}): Total *₹${qVal}* including 0–4°C ice-box packing. Pay via UPI ${shop.upiId} to confirm.`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 font-bold text-white"
                >
                  <Share2 className="h-3 w-3" /> Send WhatsApp Quote
                </a>
              </div>
            </div>
          );
        })}
      </div>

      {/* 2-Hour Freshness Claims */}
      <div className="rounded-3xl bg-white p-6 ring-1 ring-slate-200 shadow-xs space-y-4">
        <h2 className="font-display text-lg font-extrabold text-[#0F2942] flex items-center gap-2">
          <ShieldAlert className="h-5 w-5 text-rose-600" />
          2-Hour Freshness Guarantee Claims ({claims.length})
        </h2>
        {claims.length === 0 ? (
          <p className="text-xs text-slate-500 py-8 text-center">
            No quality claims reported yet — keep up the 0–4°C cold chain!
          </p>
        ) : (
          claims.map((c) => (
            <div key={c.id} className="rounded-2xl bg-rose-50/60 p-4 ring-1 ring-rose-200 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono font-bold text-rose-800">
                  {c.invoiceNumber} • {c.issueType}
                </span>
                <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold text-[#0F2942]">
                  {c.status.replace("_", " ")}
                </span>
              </div>
              <p className="text-slate-700">{c.notes}</p>
              {c.photoUrl && (
                <a href={c.photoUrl} target="_blank" rel="noreferrer" className="text-blue-700 underline">
                  View Uploaded Claim Photo <ExternalLink className="inline h-3 w-3" />
                </a>
              )}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {(["REPLACED", "WALLET_CREDITED", "CLOSED"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={async () => {
                      const res = await fetch("/api/marketplace", {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ action: "resolve_quality_claim", claimId: c.id, status: st }),
                      });
                      if (res.ok) {
                        toast.success("Claim status updated!");
                        await onUpdated();
                      }
                    }}
                    className="rounded-lg bg-[#0F2942] px-2.5 py-1 text-[10px] font-bold text-white cursor-pointer"
                  >
                    <CheckCircle2 className="inline h-3 w-3 mr-1" />
                    {st.replace("APPROVED_", "Approve ").replace("_", " ")}
                  </button>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function MorningCatchBroadcastModal({
  open,
  onClose,
  shop,
  products,
  offers,
}: {
  open: boolean;
  onClose: () => void;
  shop?: MarketplaceShop;
  products: MarketplaceProduct[];
  offers: MarketplaceOffer[];
}) {
  if (!open || !shop) return null;
  const inStockLines = products
    .filter((p) => p.inStock)
    .slice(0, 8)
    .map((p) => `• ${p.name} (${p.tamilName}): ₹${p.pricePerKg}/kg`)
    .join("\n");
  const topOffer = offers.find((o) => o.active);
  const broadcastText = `*${shop.name} — Morning Catch Just Arrived!* 🐟
Ice-packed 0–4°C • Zero Chemicals • Cleaned & Cut to Order

*Today's Live Rates:*
${inStockLines}

${topOffer ? `*Special Offer:* ${topOffer.title} (Use code: ${topOffer.couponCode})\n` : ""}Order Online Now: ${LIVE_SITE_URL}/s/${shop.slug}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Morning Catch WhatsApp Broadcast"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2942]/70 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-extrabold text-[#0F2942] flex items-center gap-2">
            <Megaphone className="h-5 w-5 text-[#C2410C]" />
            Morning Catch WhatsApp Broadcast
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-slate-100 p-1.5 text-slate-600 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <textarea
          readOnly
          rows={11}
          value={broadcastText}
          className="w-full rounded-2xl bg-slate-50 p-3.5 text-xs text-slate-800 ring-1 ring-slate-200"
        />

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(broadcastText);
              toast.success("Broadcast message copied for WhatsApp Status / Groups!");
            }}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] py-2.5 text-xs font-bold text-white cursor-pointer"
          >
            <Copy className="h-3.5 w-3.5" /> Copy Message
          </button>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(broadcastText)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white"
          >
            <Share2 className="h-3.5 w-3.5" /> Send to WhatsApp
          </a>
        </div>
      </div>
    </div>
  );
}
