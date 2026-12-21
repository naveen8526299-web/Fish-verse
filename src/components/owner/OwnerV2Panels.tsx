"use client";

import { useState } from "react";
import { toast } from "sonner";
import { validateIndianMobileMessage } from "@/lib/phone";
import {
  MapPin,
  LocateFixed,
  Link2,
  Upload,
  CheckCircle2,
  AlertTriangle,
  Copy,
  Share2,
  ZoomIn,
  X,
  ShieldCheck,
  Wallet,
  QrCode,
  CreditCard,
  Banknote,
  Camera,
  ExternalLink,
  Loader2,
  Image as ImageIcon,
  Users,
  UserPlus,
  Trash2,
} from "lucide-react";
import type {
  MarketplaceOrder,
  MarketplaceShop,
  PaymentEventLog,
  StaffMember,
} from "@/lib/marketplace-types";
import {
  parseGoogleMapsCoords,
  toWaMeDigits,
} from "@/lib/marketplace-types";
import type { AppLang } from "@/lib/i18n";
import { OWNER_TEXT } from "@/lib/owner-i18n";
import { compressPhotoToWebp800, uploadCompressedPhoto } from "@/lib/image-compress";
import { InteractivePinMap } from "@/components/marketplace/InteractivePinMap";
import { paymentBadgeClasses } from "@/components/marketplace/InvoiceAndBillsModal";

export function OwnerVerifyPaymentsTab({
  shop,
  orders,
  paymentEvents = [],
  onOrdersUpdated,
}: {
  shop?: MarketplaceShop;
  orders: MarketplaceOrder[];
  paymentEvents?: PaymentEventLog[];
  onOrdersUpdated: (orders: MarketplaceOrder[]) => void;
}) {
  const [filter, setFilter] = useState<"pending" | "all" | "issues">("pending");
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("UTR not found in bank statement");
  const [zoomImg, setZoomImg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const isPendingStatus = (st: string) =>
    st === "PENDING_VERIFICATION" || st === "PENDING VERIFICATION";
  const isIssueStatus = (st: string) =>
    st === "FAILED" || st === "PARTIAL" || st === "PAYMENT FAILED / RECHECK";

  const totalExpected = orders.reduce((s, o) => s + o.grandTotal, 0);
  const confirmedPaid = orders
    .filter((o) => o.paymentStatus === "PAID")
    .reduce((s, o) => s + (o.amountPaid || o.grandTotal), 0);
  const pendingOrders = orders.filter((o) => isPendingStatus(o.paymentStatus));
  const pendingTotal = pendingOrders.reduce((s, o) => s + o.grandTotal, 0);
  const codPendingTotal = orders
    .filter((o) => o.paymentMethod === "COD" && o.paymentStatus !== "PAID")
    .reduce((s, o) => s + o.grandTotal, 0);

  const visible = orders.filter((o) => {
    if (filter === "pending") return isPendingStatus(o.paymentStatus);
    if (filter === "issues") return isIssueStatus(o.paymentStatus);
    return true;
  });

  const handleDecision = async (
    order: MarketplaceOrder,
    decision: "confirm" | "reject",
    reason?: string
  ) => {
    setBusyId(order.id);
    try {
      const res = await fetch("/api/marketplace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "verify_payment",
          orderId: order.id,
          decision,
          amountPaid: decision === "confirm" ? order.claimedPaidAmount ?? order.grandTotal : 0,
          reason,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not verify payment.");
        return;
      }
      onOrdersUpdated(data.orders || []);
      setRejectingId(null);
      if (decision === "confirm") {
        toast.success(`Confirmed ₹${data.order.amountPaid} received for ${order.invoiceNumber}!`);
      } else {
        toast.info(`Marked ${order.invoiceNumber} as PAYMENT FAILED / RECHECK.`);
      }
    } catch {
      toast.error("Network error updating verification.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Daily Payment Reconciliation Summary */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl bg-white p-5 ring-1 ring-slate-200 shadow-xs">
          <p className="text-xs font-semibold text-slate-500">Total Expected (Orders)</p>
          <p className="mt-2 font-mono text-2xl font-extrabold text-[#0F2942]">
            ₹{totalExpected.toLocaleString("en-IN")}
          </p>
        </div>
        <div className="rounded-2xl bg-emerald-50 p-5 ring-1 ring-emerald-200 shadow-xs">
          <p className="text-xs font-semibold text-emerald-700">Confirmed Paid (Verified)</p>
          <p className="mt-2 font-mono text-2xl font-extrabold text-[#16A34A]">
            ₹{confirmedPaid.toLocaleString("en-IN")}
          </p>
        </div>
        <div className="rounded-2xl bg-amber-50 p-5 ring-1 ring-amber-200 shadow-xs">
          <p className="text-xs font-semibold text-amber-800">
            Pending Verification ({pendingOrders.length})
          </p>
          <p className="mt-2 font-mono text-2xl font-extrabold text-[#C2410C]">
            ₹{pendingTotal.toLocaleString("en-IN")}
          </p>
        </div>
        <div className="rounded-2xl bg-sky-50 p-5 ring-1 ring-sky-200 shadow-xs">
          <p className="text-xs font-semibold text-sky-800">COD Pending Collection</p>
          <p className="mt-2 font-mono text-2xl font-extrabold text-sky-700">
            ₹{codPendingTotal.toLocaleString("en-IN")}
          </p>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-lg font-bold text-[#0F2942] flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-[#C2410C]" />
          UPI / QR Payment Verification Queue
        </h2>
        <div className="flex gap-2">
          {[
            { id: "pending", label: `Pending (${pendingOrders.length})` },
            { id: "issues", label: "Mismatches / Rejected" },
            { id: "all", label: `All (${orders.length})` },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id as typeof filter)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold cursor-pointer ${
                filter === f.id
                  ? "bg-[#0F2942] text-white"
                  : "bg-white text-slate-600 ring-1 ring-slate-200"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="rounded-3xl bg-white p-8 text-center ring-1 ring-slate-200 text-sm text-slate-500">
          No payments in this queue right now.
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {visible.map((ord) => {
            const expected = ord.grandTotal;
            const claimed = ord.claimedPaidAmount ?? expected;
            const mismatch = ord.claimedPaidAmount !== undefined && claimed !== expected;
            const waNumber = toWaMeDigits(ord.customerAltWhatsapp || ord.customerPhone);
            const confirmWaText = `Hello ${ord.customerName}, your payment of ₹${
              ord.amountPaid || expected
            } (UTR: ${ord.utrNumber || "verified"}) for ${shop?.name ?? ord.shopName} Invoice ${
              ord.invoiceNumber
            } is CONFIRMED! Your fish cut is being prepared.`;
            const rejectWaText = `Hello ${ord.customerName}, we could not verify ₹${expected} for Invoice ${ord.invoiceNumber} (${
              ord.rejectionReason || "UTR / amount mismatch"
            }). Please reply with your UPI screenshot or re-check UTR: ${ord.utrNumber || "N/A"}.`;

            return (
              <div
                key={ord.id}
                className="rounded-3xl bg-white p-5 ring-1 ring-slate-200 shadow-xs space-y-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-extrabold text-[#C2410C]">
                      {ord.invoiceNumber}
                    </span>
                    <h3 className="font-display text-base font-bold text-[#0F2942]">
                      {ord.customerName}
                    </h3>
                    <p className="text-xs text-slate-500">{ord.customerPhone}</p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-[10px] font-bold ${paymentBadgeClasses(
                      ord.paymentStatus
                    )}`}
                  >
                    {ord.paymentStatus}
                  </span>
                </div>

                {/* Expected vs Claimed Amount Comparison */}
                <div
                  className={`grid grid-cols-2 gap-3 rounded-2xl p-3.5 ring-1 ${
                    mismatch ? "bg-rose-50 ring-rose-300" : "bg-[#F8FAFC] ring-slate-200"
                  }`}
                >
                  <div>
                    <p className="text-[11px] font-bold uppercase text-slate-600">Expected Bill</p>
                    <p className="font-mono text-lg font-extrabold text-[#0F2942]">₹{expected}</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase text-slate-600">
                      Customer Claimed
                    </p>
                    <p
                      className={`font-mono text-lg font-extrabold ${
                        mismatch ? "text-rose-600" : "text-[#16A34A]"
                      }`}
                    >
                      ₹{claimed}
                    </p>
                  </div>
                </div>

                {mismatch && (
                  <p className="text-xs font-bold text-rose-600 flex items-center gap-1.5">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    Warning: Amount difference of ₹{Math.abs(expected - claimed)} detected!
                  </p>
                )}

                {ord.utrNumber && (
                  <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 ring-1 ring-slate-200">
                    <div>
                      <span className="text-[11px] font-bold uppercase text-slate-600 block">
                        Submitted UTR / Ref
                      </span>
                      <span className="font-mono text-xs font-bold text-[#0F2942]">
                        {ord.utrNumber}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(ord.utrNumber || "");
                        toast.success("UTR copied!");
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-[#0F2942] ring-1 ring-slate-200 cursor-pointer"
                    >
                      <Copy className="h-3 w-3" /> Copy
                    </button>
                  </div>
                )}

                {ord.paymentProofUrl && (
                  <button
                    type="button"
                    onClick={() => setZoomImg(ord.paymentProofUrl || null)}
                    className="group relative flex items-center gap-3 w-full rounded-2xl bg-slate-50 p-2.5 ring-1 ring-slate-200 hover:ring-[#FC8019] cursor-pointer text-left"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={ord.paymentProofUrl}
                      alt={`Payment proof ${ord.invoiceNumber}`}
                      className="h-14 w-14 rounded-xl object-cover ring-1 ring-slate-200"
                    />
                    <div className="flex-1">
                      <p className="text-xs font-bold text-[#0F2942]">
                        Payment Screenshot Attached
                      </p>
                      <p className="text-[11px] text-[#C2410C] font-semibold flex items-center gap-1">
                        <ZoomIn className="h-3 w-3" /> Tap to inspect fullscreen
                      </p>
                    </div>
                  </button>
                )}

                {/* Action Buttons */}
                {ord.paymentStatus !== "PAID" && (
                  <div className="space-y-2 pt-1">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busyId === ord.id}
                        onClick={() => handleDecision(ord, "confirm")}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#16A34A] px-4 py-2.5 text-xs font-extrabold text-white hover:bg-emerald-700 cursor-pointer"
                      >
                        <CheckCircle2 className="h-4 w-4" /> Confirm ₹{claimed} Received (Mark PAID)
                      </button>
                      <button
                        type="button"
                        disabled={busyId === ord.id}
                        onClick={() => setRejectingId(rejectingId === ord.id ? null : ord.id)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-700 ring-1 ring-rose-200 hover:bg-rose-100 cursor-pointer"
                      >
                        <AlertTriangle className="h-3.5 w-3.5" /> Reject / Mismatch
                      </button>
                    </div>

                    {rejectingId === ord.id && (
                      <div className="rounded-xl bg-rose-50 p-3 ring-1 ring-rose-200 space-y-2">
                        <input
                          value={rejectReason}
                          onChange={(e) => setRejectReason(e.target.value)}
                          placeholder="Reason (e.g. Amount short by ₹50 / UTR not found)"
                          className="w-full rounded-lg bg-white px-3 py-1.5 text-xs text-[#0F2942] ring-1 ring-rose-200"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleDecision(ord, "reject", rejectReason)}
                            className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                          >
                            Mark Failed / Recheck
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                  <a
                    href={`https://wa.me/${waNumber}?text=${encodeURIComponent(
                      isIssueStatus(ord.paymentStatus)
                        ? rejectWaText
                        : confirmWaText
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    {isIssueStatus(ord.paymentStatus)
                      ? "Notify Mismatch on WhatsApp"
                      : "Send Payment Confirmation on WhatsApp"}
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Payment Events Audit Log */}
      <div className="rounded-3xl bg-white p-6 ring-1 ring-slate-200 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm font-bold text-[#0F2942]">
            Payment Events Audit Log ({paymentEvents.length})
          </h3>
          <span className="text-[11px] text-slate-500">
            HMAC checks, webhooks, UTR submissions &amp; mismatches
          </span>
        </div>
        {paymentEvents.length === 0 ? (
          <p className="text-xs text-slate-500">No payment events recorded yet.</p>
        ) : (
          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {paymentEvents.slice(0, 20).map((ev) => (
              <div
                key={ev.id}
                className={`rounded-2xl p-3 text-xs ring-1 flex flex-wrap items-center justify-between gap-2 ${
                  ev.mismatchFlag
                    ? "bg-rose-50 ring-rose-200"
                    : "bg-[#F8FAFC] ring-slate-200"
                }`}
              >
                <div>
                  <span className="font-mono font-bold text-[#C2410C]">
                    {ev.invoiceNumber || ev.orderId.slice(0, 8)}
                  </span>{" "}
                  <span className="font-bold text-[#0F2942]">• {ev.eventType}</span>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    {ev.notes || ev.actor}
                    {ev.providerRef ? ` (Ref: ${ev.providerRef})` : ""}
                  </p>
                </div>
                <div className="text-right">
                  <span className="font-mono text-[11px] font-bold text-[#0F2942]">
                    ₹{(ev.receivedAmountPaise / 100).toFixed(0)} / ₹
                    {(ev.expectedAmountPaise / 100).toFixed(0)}
                  </span>
                  <p className="text-[11px] text-slate-600">
                    {new Date(ev.createdAt).toLocaleTimeString("en-IN")}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {zoomImg && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setZoomImg(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-6"
        >
          <button
            type="button"
            aria-label="Close zoom"
            onClick={() => setZoomImg(null)}
            className="fixed top-5 right-5 rounded-full bg-white p-2 text-[#0F2942] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={zoomImg}
            alt="Payment screenshot preview"
            className="max-h-[85vh] max-w-full rounded-2xl shadow-2xl"
          />
        </div>
      )}
    </div>
  );
}

export function OwnerShopLocationTab({
  shop,
  customDraft,
  setCustomDraft,
  onSave,
  lang = "en",
}: {
  shop?: MarketplaceShop;
  customDraft: Partial<MarketplaceShop>;
  setCustomDraft: React.Dispatch<React.SetStateAction<Partial<MarketplaceShop>>>;
  onSave: (e: React.FormEvent) => void;
  lang?: AppLang;
}) {
  const t = OWNER_TEXT[lang];
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [resolvingLink, setResolvingLink] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [linkSuccess, setLinkSuccess] = useState<string | null>(null);

  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoProgress, setPhotoProgress] = useState(0);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [photoCompressionNote, setPhotoCompressionNote] = useState("");

  const lat = customDraft.lat ?? shop?.lat ?? 11.01827;
  const lng = customDraft.lng ?? shop?.lng ?? 76.96777;
  const radiusKm = customDraft.maxDeliveryRadiusKm ?? shop?.maxDeliveryRadiusKm ?? 12;
  const viewMapsHref = `https://www.google.com/maps?q=${lat},${lng}`;

  const detectGps = () => {
    setLocationError(null);
    if (!navigator.geolocation) {
      setLocationError("Your browser cannot detect GPS. Please drag the map pin below instead.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextLat = Number(pos.coords.latitude.toFixed(6));
        const nextLng = Number(pos.coords.longitude.toFixed(6));
        setCustomDraft((c) => ({
          ...c,
          lat: nextLat,
          lng: nextLng,
          mapsUrl: `https://www.google.com/maps?q=${nextLat},${nextLng}`,
        }));
        setLocating(false);
        toast.success("Detected shop location! Check the pin below and tap Save.");
      },
      (err) => {
        setLocating(false);
        const denied = err.code === 1;
        setLocationError(
          denied
            ? "Location permission is blocked. Allow location access in your browser settings, OR simply drag the map pin below."
            : "Could not get GPS signal. Please drag the map pin below to mark your shop."
        );
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleResolveMapsLink = async () => {
    const raw = (customDraft.mapsUrl ?? "").trim();
    setLinkError(null);
    setLinkSuccess(null);
    if (!raw) {
      setLinkError("Paste a Google Maps link first, or drag the map pin below.");
      return;
    }
    const direct = parseGoogleMapsCoords(raw);
    if (direct) {
      setCustomDraft((c) => ({
        ...c,
        lat: direct.lat,
        lng: direct.lng,
        mapsUrl: raw,
      }));
      setLinkSuccess(
        `Location found: ${direct.lat.toFixed(5)}, ${direct.lng.toFixed(5)}. Tap Save below.`
      );
      return;
    }
    setResolvingLink(true);
    try {
      const res = await fetch(
        `/api/maps?action=resolve_link&url=${encodeURIComponent(raw)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setLinkError(
          data.error ||
            "Could not read coordinates from that link. Please drag the map pin below to set your shop location."
        );
        return;
      }
      setCustomDraft((c) => ({
        ...c,
        lat: data.lat,
        lng: data.lng,
        mapsUrl: data.resolvedUrl || raw,
        ...(data.address && !c.address ? { address: data.address } : {}),
        ...(data.city && !c.city ? { city: data.city } : {}),
      }));
      setLinkSuccess(
        `Link read! Pin moved to ${Number(data.lat).toFixed(5)}, ${Number(data.lng).toFixed(5)}. Tap Save below.`
      );
    } catch {
      setLinkError(
        "Could not connect to check that link. Please drag the map pin below instead."
      );
    } finally {
      setResolvingLink(false);
    }
  };

  const handlePhotoUpload = async (file: File) => {
    setPhotoError(null);
    setPhotoProgress(5);
    setUploadingPhoto(true);
    try {
      const { compressedFile, originalBytes, compressedBytes } =
        await compressPhotoToWebp800(file);
      const origKb = Math.round(originalBytes / 1024);
      const nextKb = Math.round(compressedBytes / 1024);
      setPhotoCompressionNote(`Compressed ${origKb} KB → ${nextKb} KB (WebP, max 800 px)`);
      const uploaded = await uploadCompressedPhoto({
        file: compressedFile,
        bucket: "shop-assets",
        shopId: shop?.id || "public",
        onProgress: (pct) => setPhotoProgress(pct),
      });
      setCustomDraft((c) => ({ ...c, coverImage: uploaded.url }));
      toast.success("Shop photo saved! Tap Save below to keep changes.");
    } catch (err) {
      setPhotoError(
        err instanceof Error
          ? err.message
          : "Photo upload failed. Choose a JPG, PNG, or WebP photo under 12 MB."
      );
      setPhotoProgress(0);
    } finally {
      setUploadingPhoto(false);
    }
  };

  return (
    <form
      onSubmit={onSave}
      className="rounded-3xl bg-white p-5 sm:p-8 ring-2 ring-slate-200 shadow-xs space-y-6 max-w-5xl"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#0F2942] flex items-center gap-2.5">
            <MapPin className="h-6 w-6 text-[#C2410C]" />
            Shop Location &amp; Details
          </h2>
          <p className="text-base sm:text-lg text-slate-600 mt-1">
            Set your shop pin so nearby customers can see distance and order from you.
          </p>
        </div>
        <button
          type="button"
          onClick={detectGps}
          disabled={locating}
          className="inline-flex min-h-[54px] items-center justify-center gap-2.5 rounded-2xl bg-[#C2410C] px-5 py-3 text-base sm:text-lg font-extrabold text-white shadow-sm hover:bg-[#9A3412] disabled:opacity-60 cursor-pointer"
        >
          <LocateFixed className="h-5 w-5" />
          {locating ? "Finding location..." : t.detectShopLocation}
        </button>
      </div>

      {locationError && (
        <div
          role="alert"
          className="rounded-2xl bg-amber-50 p-4 ring-2 ring-amber-300 text-amber-950 text-base sm:text-lg font-bold flex items-start gap-3"
        >
          <AlertTriangle className="h-6 w-6 text-amber-700 shrink-0 mt-0.5" />
          <span>{locationError}</span>
        </div>
      )}

      {/* Draggable Map Pin for Shop Coordinates + Radius Circle */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-base font-bold text-[#0F2942]">
          <span>Drag the orange pin to your exact shop entrance ({radiusKm} km delivery circle)</span>
          <a
            href={viewMapsHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-slate-100 px-4 py-2 text-base font-extrabold text-[#0F2942] ring-1 ring-slate-300 hover:bg-slate-200"
          >
            <ExternalLink className="h-4 w-4 text-[#C2410C]" />
            {t.viewOnGoogleMaps}
          </a>
        </div>
        <InteractivePinMap
          lat={lat}
          lng={lng}
          pinLabel={customDraft.name || shop?.name || "Shop Pin"}
          radiusKm={radiusKm}
          heightClass="h-72"
          onChange={(newLat, newLng) =>
            setCustomDraft((c) => ({
              ...c,
              lat: newLat,
              lng: newLng,
              mapsUrl: `https://www.google.com/maps?q=${newLat},${newLng}`,
            }))
          }
        />
        <p className="font-mono text-base font-bold text-slate-600">
          Saved Coordinates: {lat.toFixed(5)}, {lng.toFixed(5)}
        </p>
      </div>

      {/* Google Maps Link + Shop Photo Upload */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200 space-y-3">
          <label
            htmlFor="shop-maps-link-input"
            className="block text-base sm:text-lg font-extrabold text-[#0F2942]"
          >
            Or Paste a Google Maps Link (supports maps.app.goo.gl)
          </label>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Link2 className="absolute left-3.5 top-4 h-5 w-5 text-slate-500" />
              <input
                id="shop-maps-link-input"
                value={customDraft.mapsUrl ?? ""}
                onChange={(e) => {
                  const val = e.target.value;
                  setLinkError(null);
                  setLinkSuccess(null);
                  const parsed = parseGoogleMapsCoords(val);
                  setCustomDraft((c) => ({
                    ...c,
                    mapsUrl: val,
                    ...(parsed ? { lat: parsed.lat, lng: parsed.lng } : {}),
                  }));
                }}
                placeholder="https://maps.app.goo.gl/... or @13.00,80.26"
                className="w-full min-h-[52px] rounded-xl bg-white pl-11 pr-3 py-2.5 text-base font-semibold text-[#0F2942] ring-1 ring-slate-300"
              />
            </div>
            <button
              type="button"
              onClick={handleResolveMapsLink}
              disabled={resolvingLink}
              className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-5 py-2.5 text-base font-extrabold text-white hover:bg-[#1a3b5c] disabled:opacity-60 cursor-pointer shrink-0"
            >
              {resolvingLink ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" /> Checking...
                </>
              ) : (
                t.readMapLinkBtn
              )}
            </button>
          </div>
          {linkError && (
            <p role="alert" className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-base font-bold text-rose-800 ring-1 ring-rose-300">
              {linkError}
            </p>
          )}
          {linkSuccess && (
            <p className="rounded-xl bg-emerald-50 px-3.5 py-2.5 text-base font-bold text-emerald-800 ring-1 ring-emerald-300">
              {linkSuccess}
            </p>
          )}
        </div>

        <div className="rounded-2xl bg-emerald-50/70 p-4 ring-1 ring-emerald-200 space-y-3">
          <p className="font-display text-base sm:text-lg font-extrabold text-[#031628]">
            Shop Customer Care Phone (Tier 1 Order Support)
          </p>
          <p className="text-xs text-slate-700">
            Shown on your shop page, customer checkout, bills &amp; live tracking for cutting, weight, pickup, or delivery questions.
          </p>
          <div className="grid gap-3 sm:grid-cols-3 text-xs">
            <label className="block space-y-1">
              <span className="font-bold text-slate-700">Customer Care Phone (10 digits) *</span>
              <input
                value={customDraft.customerCarePhone ?? ""}
                onChange={(e) =>
                  setCustomDraft((c) => ({ ...c, customerCarePhone: e.target.value }))
                }
                placeholder="e.g., 9840012345"
                className="w-full min-h-[48px] rounded-xl bg-white px-3 text-sm font-mono font-bold text-[#031628] ring-1 ring-slate-300"
              />
              {customDraft.customerCarePhone &&
                validateIndianMobileMessage(customDraft.customerCarePhone, false) && (
                  <span className="text-[11px] font-bold text-rose-700 block">
                    {validateIndianMobileMessage(customDraft.customerCarePhone, false)}
                  </span>
                )}
            </label>
            <label className="block space-y-1">
              <span className="font-bold text-slate-700">Care WhatsApp (optional)</span>
              <input
                value={customDraft.customerCareWhatsapp ?? ""}
                onChange={(e) =>
                  setCustomDraft((c) => ({ ...c, customerCareWhatsapp: e.target.value }))
                }
                placeholder="Same as care phone"
                className="w-full min-h-[48px] rounded-xl bg-white px-3 text-sm font-mono font-bold text-[#031628] ring-1 ring-slate-300"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-bold text-slate-700">Support Call Hours</span>
              <input
                value={customDraft.customerCareHours ?? "6:30 AM – 8:30 PM IST"}
                onChange={(e) =>
                  setCustomDraft((c) => ({ ...c, customerCareHours: e.target.value }))
                }
                placeholder="6:30 AM – 8:30 PM IST"
                className="w-full min-h-[48px] rounded-xl bg-white px-3 text-sm font-bold text-[#031628] ring-1 ring-slate-300"
              />
            </label>
          </div>
          <p className="text-[11px] font-semibold text-slate-600">
            Major unresolved disputes escalate to FissoFish Support (+91 93632 28912).
          </p>
        </div>

        <div className="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200 space-y-3">
          <span className="block text-base sm:text-lg font-extrabold text-[#0F2942]">
            Shop Front Photo / Board (Compressed automatically)
          </span>
          <div className="flex flex-wrap items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={customDraft.coverImage || shop?.coverImage || "/images/seer-fish.webp"}
              alt="Shop front preview"
              className="h-16 w-20 rounded-xl object-cover ring-2 ring-slate-300 shrink-0"
            />
            <label className="flex-1 min-h-[52px] inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-base font-extrabold text-[#0F2942] ring-2 ring-slate-300 hover:bg-slate-100 cursor-pointer">
              <Camera className="h-5 w-5 text-[#C2410C]" />
              Take Photo
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/heic"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handlePhotoUpload(f);
                }}
              />
            </label>
            <label className="flex-1 min-h-[52px] inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-base font-extrabold text-[#0F2942] ring-2 ring-slate-300 hover:bg-slate-100 cursor-pointer">
              <ImageIcon className="h-5 w-5 text-[#16A34A]" />
              Gallery
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/heic"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handlePhotoUpload(f);
                }}
              />
            </label>
          </div>
          {(uploadingPhoto || photoProgress > 0) && (
            <div className="space-y-1">
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full bg-[#16A34A] transition-all"
                  style={{ width: `${photoProgress}%` }}
                />
              </div>
              <p className="text-sm font-bold text-slate-700">
                {uploadingPhoto ? `Uploading ${photoProgress}%...` : photoCompressionNote || "Photo uploaded!"}
              </p>
            </div>
          )}
          {photoError && (
            <p role="alert" className="rounded-xl bg-rose-50 px-3.5 py-2 text-base font-bold text-rose-800 ring-1 ring-rose-300">
              {photoError}
            </p>
          )}
        </div>
      </div>

      {/* Shop Identity & Address Fields */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label className="block text-base font-bold text-[#0F2942] mb-1.5">Shop Name</label>
          <input
            value={customDraft.name ?? ""}
            onChange={(e) => setCustomDraft((c) => ({ ...c, name: e.target.value }))}
            className="w-full min-h-[50px] rounded-xl bg-slate-50 px-3.5 py-2.5 text-lg font-bold text-[#0F2942] ring-1 ring-slate-300"
          />
        </div>
        <div className="lg:col-span-2">
          <label className="block text-base font-bold text-[#0F2942] mb-1.5">Tagline</label>
          <input
            value={customDraft.tagline ?? ""}
            onChange={(e) => setCustomDraft((c) => ({ ...c, tagline: e.target.value }))}
            className="w-full min-h-[50px] rounded-xl bg-slate-50 px-3.5 py-2.5 text-lg font-semibold text-[#0F2942] ring-1 ring-slate-300"
          />
        </div>
        <div className="lg:col-span-2">
          <label className="block text-base font-bold text-[#0F2942] mb-1.5">Full Shop Address</label>
          <input
            value={customDraft.address ?? ""}
            onChange={(e) => setCustomDraft((c) => ({ ...c, address: e.target.value }))}
            className="w-full min-h-[50px] rounded-xl bg-slate-50 px-3.5 py-2.5 text-lg font-semibold text-[#0F2942] ring-1 ring-slate-300"
          />
        </div>
        <div>
          <label className="block text-base font-bold text-[#0F2942] mb-1.5">Nearby Landmark</label>
          <input
            value={customDraft.landmark ?? ""}
            onChange={(e) => setCustomDraft((c) => ({ ...c, landmark: e.target.value }))}
            className="w-full min-h-[50px] rounded-xl bg-slate-50 px-3.5 py-2.5 text-lg font-semibold text-[#0F2942] ring-1 ring-slate-300"
          />
        </div>
        <div>
          <label className="block text-base font-bold text-[#0F2942] mb-1.5">City / Area</label>
          <input
            value={customDraft.city ?? "Coimbatore"}
            onChange={(e) => setCustomDraft((c) => ({ ...c, city: e.target.value }))}
            className="w-full min-h-[50px] rounded-xl bg-slate-50 px-3.5 py-2.5 text-lg font-semibold text-[#0F2942] ring-1 ring-slate-300"
          />
        </div>
        <div>
          <label className="block text-base font-bold text-[#0F2942] mb-1.5">Pincode</label>
          <input
            value={customDraft.pincode ?? "641012"}
            onChange={(e) => setCustomDraft((c) => ({ ...c, pincode: e.target.value }))}
            className="w-full min-h-[50px] rounded-xl bg-slate-50 px-3.5 py-2.5 font-mono text-lg font-bold text-[#0F2942] ring-1 ring-slate-300"
          />
        </div>
        <div>
          <label className="block text-base font-bold text-[#0F2942] mb-1.5">Opening Hours</label>
          <input
            value={customDraft.hours ?? "6:00 AM – 9:30 PM"}
            onChange={(e) => setCustomDraft((c) => ({ ...c, hours: e.target.value }))}
            className="w-full min-h-[50px] rounded-xl bg-slate-50 px-3.5 py-2.5 text-lg font-semibold text-[#0F2942] ring-1 ring-slate-300"
          />
        </div>
        <div>
          <label className="block text-base font-bold text-[#0F2942] mb-1.5">
            WhatsApp Number (+91)
          </label>
          <input
            value={customDraft.whatsapp ?? ""}
            onChange={(e) => setCustomDraft((c) => ({ ...c, whatsapp: e.target.value }))}
            className="w-full min-h-[50px] rounded-xl bg-slate-50 px-3.5 py-2.5 font-mono text-lg font-bold text-[#0F2942] ring-1 ring-slate-300"
          />
        </div>
        <div>
          <label className="block text-base font-bold text-[#0F2942] mb-1.5">FSSAI No. (if any)</label>
          <input
            value={customDraft.fssaiNumber ?? ""}
            onChange={(e) => setCustomDraft((c) => ({ ...c, fssaiNumber: e.target.value }))}
            className="w-full min-h-[50px] rounded-xl bg-slate-50 px-3.5 py-2.5 font-mono text-lg font-semibold text-[#0F2942] ring-1 ring-slate-300"
          />
        </div>
        <div>
          <label className="block text-base font-bold text-[#0F2942] mb-1.5">GST No. (Optional)</label>
          <input
            value={customDraft.gstNumber ?? ""}
            onChange={(e) => setCustomDraft((c) => ({ ...c, gstNumber: e.target.value }))}
            placeholder="33AABFM4812K1Z5"
            className="w-full min-h-[50px] rounded-xl bg-slate-50 px-3.5 py-2.5 font-mono text-lg font-semibold text-[#0F2942] ring-1 ring-slate-300"
          />
        </div>
      </div>

      {/* Delivery Configuration */}
      <div className="rounded-2xl bg-[#F8FAFC] p-5 ring-1 ring-slate-200 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-base sm:text-lg font-extrabold text-[#0F2942]">
            Delivery Radius &amp; Charge Rules
          </p>
          <label className="inline-flex min-h-[48px] items-center gap-3 text-base font-bold text-[#0F2942] cursor-pointer">
            <input
              type="checkbox"
              checked={customDraft.deliveryEnabled ?? shop?.deliveryEnabled ?? true}
              onChange={(e) =>
                setCustomDraft((c) => ({ ...c, deliveryEnabled: e.target.checked }))
              }
              className="accent-[#16A34A] h-6 w-6"
            />
            Home Delivery Enabled (uncheck for Pickup only)
          </label>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="block text-base font-bold text-slate-700 mb-1">
              Max Radius (km)
            </label>
            <input
              type="number"
              min={1}
              max={50}
              value={customDraft.maxDeliveryRadiusKm ?? 12}
              onChange={(e) =>
                setCustomDraft((c) => ({
                  ...c,
                  maxDeliveryRadiusKm: Number(e.target.value) || 12,
                }))
              }
              className="w-full min-h-[48px] rounded-xl bg-white px-3.5 py-2 font-mono text-lg font-bold text-[#0F2942] ring-1 ring-slate-300"
            />
          </div>
          <div>
            <label className="block text-base font-bold text-slate-700 mb-1">
              Base Delivery Fee (₹)
            </label>
            <input
              type="number"
              value={customDraft.deliveryBaseFee ?? 25}
              onChange={(e) =>
                setCustomDraft((c) => ({ ...c, deliveryBaseFee: Number(e.target.value) || 0 }))
              }
              className="w-full min-h-[48px] rounded-xl bg-white px-3.5 py-2 font-mono text-lg font-bold text-[#0F2942] ring-1 ring-slate-300"
            />
          </div>
          <div>
            <label className="block text-base font-bold text-slate-700 mb-1">
              Per-km Fee (₹)
            </label>
            <input
              type="number"
              value={customDraft.deliveryPerKmFee ?? 8}
              onChange={(e) =>
                setCustomDraft((c) => ({ ...c, deliveryPerKmFee: Number(e.target.value) || 0 }))
              }
              className="w-full min-h-[48px] rounded-xl bg-white px-3.5 py-2 font-mono text-lg font-bold text-[#0F2942] ring-1 ring-slate-300"
            />
          </div>
          <div>
            <label className="block text-base font-bold text-slate-700 mb-1">
              Free Delivery Above (₹)
            </label>
            <input
              type="number"
              value={customDraft.freeDeliveryMinBill ?? 699}
              onChange={(e) =>
                setCustomDraft((c) => ({
                  ...c,
                  freeDeliveryMinBill: Number(e.target.value) || 0,
                }))
              }
              className="w-full min-h-[48px] rounded-xl bg-white px-3.5 py-2 font-mono text-lg font-bold text-[#0F2942] ring-1 ring-slate-300"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="block text-base font-bold text-slate-700 mb-1">
              Delivery ETA Note
            </label>
            <input
              value={customDraft.expressEtaNote ?? ""}
              onChange={(e) => setCustomDraft((c) => ({ ...c, expressEtaNote: e.target.value }))}
              className="w-full min-h-[48px] rounded-xl bg-white px-3.5 py-2 text-base font-semibold text-[#0F2942] ring-1 ring-slate-300"
            />
          </div>
          <div>
            <label className="block text-base font-bold text-slate-700 mb-1">Slot Timings</label>
            <input
              value={customDraft.slotTimings ?? ""}
              onChange={(e) => setCustomDraft((c) => ({ ...c, slotTimings: e.target.value }))}
              className="w-full min-h-[48px] rounded-xl bg-white px-3.5 py-2 text-base font-semibold text-[#0F2942] ring-1 ring-slate-300"
            />
          </div>
          <div>
            <label className="block text-base font-bold text-slate-700 mb-1">
              Max Orders Per Hour
            </label>
            <input
              type="number"
              min={1}
              max={100}
              value={customDraft.hourlySlotCap ?? shop?.hourlySlotCap ?? 12}
              onChange={(e) =>
                setCustomDraft((c) => ({
                  ...c,
                  hourlySlotCap: Math.max(1, Number(e.target.value) || 10),
                }))
              }
              className="w-full min-h-[48px] rounded-xl bg-white px-3.5 py-2 font-mono text-lg font-bold text-[#0F2942] ring-1 ring-slate-300"
            />
          </div>
        </div>
      </div>

      <button
        type="submit"
        className="w-full sm:w-auto min-h-[56px] rounded-2xl bg-[#16A34A] px-8 py-3.5 text-lg font-extrabold text-white shadow-md hover:bg-[#15803d] cursor-pointer"
      >
        {t.saveShopBtn}
      </button>
    </form>
  );
}

export function OwnerPaymentSettingsTab({
  shop,
  customDraft,
  setCustomDraft,
  onSave,
}: {
  shop?: MarketplaceShop;
  customDraft: Partial<MarketplaceShop>;
  setCustomDraft: React.Dispatch<React.SetStateAction<Partial<MarketplaceShop>>>;
  onSave: (e: React.FormEvent) => void;
}) {
  const [uploadingQr, setUploadingQr] = useState(false);
  const [checkingRzp, setCheckingRzp] = useState(false);
  const [rzpStatus, setRzpStatus] = useState<{
    configured: boolean;
    hasKeyId: boolean;
    hasKeySecret: boolean;
    hasWebhookSecret: boolean;
    supabaseEdgeReady: boolean;
    mode: "test" | "live";
  } | null>(null);

  const checkRazorpayConnection = async () => {
    setCheckingRzp(true);
    try {
      const res = await fetch(`/api/razorpay/status?shopId=${shop?.id || ""}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setRzpStatus(data);
        if (data.configured) {
          toast.success(`Razorpay ${data.mode.toUpperCase()} keys detected on server!`);
        } else {
          toast.info("Razorpay server secrets not added yet — Direct Shop UPI QR is active.");
        }
      }
    } catch {
      toast.error("Could not check Razorpay server status.");
    } finally {
      setCheckingRzp(false);
    }
  };

  const handleQrUpload = async (file: File) => {
    setUploadingQr(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("bucket", "shop-assets");
      fd.append("shopId", shop?.id || "public");
      const res = await fetch("/api/media", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "QR upload failed.");
        return;
      }
      setCustomDraft((c) => ({ ...c, customQrUrl: data.url }));
      toast.success("Custom GPay/PhonePe QR sticker uploaded!");
    } catch {
      toast.error("Failed to upload QR sticker.");
    } finally {
      setUploadingQr(false);
    }
  };

  return (
    <form onSubmit={onSave} className="space-y-6 max-w-5xl">
      <div className="grid gap-6 lg:grid-cols-2">
        {/* 1. Direct UPI Setup */}
        <div className="rounded-3xl bg-white p-6 ring-1 ring-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#0F2942] flex items-center gap-2">
              <Wallet className="h-5 w-5 text-[#C2410C]" />
              Direct Shop UPI Setup
            </h2>
            <label className="inline-flex items-center gap-2 text-xs font-bold text-[#16A34A] cursor-pointer">
              <input
                type="checkbox"
                checked={customDraft.upiEnabled ?? true}
                onChange={(e) => setCustomDraft((c) => ({ ...c, upiEnabled: e.target.checked }))}
                className="accent-[#16A34A]"
              />
              Enabled
            </label>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Shop UPI ID (GPay / PhonePe / Paytm)
              </label>
              <input
                value={customDraft.upiId ?? ""}
                onChange={(e) => setCustomDraft((c) => ({ ...c, upiId: e.target.value }))}
                placeholder="marinafresh@okicici"
                className="w-full rounded-xl bg-slate-50 px-3 py-2.5 font-mono text-xs ring-1 ring-slate-200"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Verified Payee / Business Name
              </label>
              <input
                value={customDraft.upiPayeeName ?? ""}
                onChange={(e) => setCustomDraft((c) => ({ ...c, upiPayeeName: e.target.value }))}
                placeholder="Marina Fresh Catch Seafoods"
                className="w-full rounded-xl bg-slate-50 px-3 py-2.5 text-xs ring-1 ring-slate-200"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Bank Name Note</label>
              <input
                value={customDraft.upiBankNote ?? ""}
                onChange={(e) => setCustomDraft((c) => ({ ...c, upiBankNote: e.target.value }))}
                placeholder="ICICI Bank • Gandhipuram, Coimbatore"
                className="w-full rounded-xl bg-slate-50 px-3 py-2.5 text-xs ring-1 ring-slate-200"
              />
            </div>
          </div>
        </div>

        {/* 2. Custom QR Image Upload */}
        <div className="rounded-3xl bg-white p-6 ring-1 ring-slate-200 shadow-xs space-y-4">
          <h2 className="font-display text-base font-bold text-[#0F2942] flex items-center gap-2">
            <QrCode className="h-5 w-5 text-[#C2410C]" />
            Custom Shop QR Code Sticker
          </h2>
          <p className="text-xs text-slate-500">
            Upload your physical GPay / PhonePe / Paytm business QR image into{" "}
            <code>shop-assets</code> so customers can toggle between Dynamic Amount QR and your
            official sticker.
          </p>

          <div className="flex items-center gap-4">
            <div className="h-28 w-28 rounded-2xl bg-[#F8FAFC] ring-1 ring-slate-200 flex items-center justify-center overflow-hidden shrink-0">
              {customDraft.customQrUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={customDraft.customQrUrl}
                  alt="Custom shop QR preview"
                  className="h-full w-full object-contain"
                />
              ) : (
                <QrCode className="h-10 w-10 text-slate-300" />
              )}
            </div>
            <div className="space-y-2 flex-1">
              <label className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-4 py-2.5 text-xs font-bold text-white cursor-pointer hover:bg-[#193b5c]">
                <Upload className="h-3.5 w-3.5" />
                {uploadingQr ? "Uploading..." : "Upload QR Sticker"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleQrUpload(f);
                  }}
                />
              </label>
              {customDraft.customQrUrl && (
                <button
                  type="button"
                  onClick={() => setCustomDraft((c) => ({ ...c, customQrUrl: "" }))}
                  className="block text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
                >
                  Remove custom QR
                </button>
              )}
            </div>
          </div>
        </div>

        {/* 3. Razorpay Setup Panel */}
        <div className="rounded-3xl bg-white p-6 ring-1 ring-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#0F2942] flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-blue-600" />
              Razorpay Online Gateway
            </h2>
            <label className="inline-flex items-center gap-2 text-xs font-bold text-blue-700 cursor-pointer">
              <input
                type="checkbox"
                checked={customDraft.razorpayEnabled ?? false}
                onChange={(e) =>
                  setCustomDraft((c) => ({ ...c, razorpayEnabled: e.target.checked }))
                }
                className="accent-blue-600"
              />
              Enable
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {(["test", "live"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setCustomDraft((c) => ({ ...c, razorpayMode: mode }))}
                className={`rounded-xl py-2 text-xs font-bold uppercase cursor-pointer ${
                  (customDraft.razorpayMode ?? "test") === mode
                    ? "bg-blue-600 text-white"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                {mode} mode
              </button>
            ))}
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              Razorpay Public Key ID
            </label>
            <input
              value={customDraft.razorpayKeyId ?? ""}
              onChange={(e) => setCustomDraft((c) => ({ ...c, razorpayKeyId: e.target.value }))}
              placeholder="rzp_test_xxxxxxxxxxxx"
              className="w-full rounded-xl bg-slate-50 px-3 py-2.5 font-mono text-xs ring-1 ring-slate-200"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              disabled={checkingRzp}
              onClick={checkRazorpayConnection}
              className="rounded-xl bg-[#0F2942] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#193b5c] cursor-pointer"
            >
              {checkingRzp ? "Checking..." : "Check Razorpay Connection"}
            </button>
            {rzpStatus && (
              <span
                className={`rounded-full px-3 py-1 text-[10px] font-bold ${
                  rzpStatus.configured
                    ? "bg-emerald-100 text-[#16A34A]"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                {rzpStatus.configured
                  ? `Connected (${rzpStatus.mode.toUpperCase()})`
                  : "Secrets Pending — Use Direct Shop UPI QR"}
              </span>
            )}
          </div>

          {rzpStatus && (
            <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200 text-[11px] space-y-1">
              <p>Key ID: {rzpStatus.hasKeyId ? "Configured ✓" : "Missing (Optional in Shop)"}</p>
              <p>
                Key Secret (Server Env):{" "}
                {rzpStatus.hasKeySecret ? "Configured ✓" : "Missing (RAZORPAY_KEY_SECRET)"}
              </p>
              <p>
                Webhook Secret:{" "}
                {rzpStatus.hasWebhookSecret ? "Configured ✓" : "Missing (RAZORPAY_WEBHOOK_SECRET)"}
              </p>
              {!rzpStatus.configured && (
                <p className="text-amber-800 font-semibold pt-1">
                  Fallback active: Customers can pay seamlessly via your Direct Shop UPI ID &amp;
                  Custom QR sticker while Razorpay secrets are added.
                </p>
              )}
            </div>
          )}

          <div className="rounded-xl bg-blue-50 p-3 text-[11px] text-blue-900 ring-1 ring-blue-200">
            <strong>Security note:</strong> Keep <code>RAZORPAY_KEY_SECRET</code> and{" "}
            <code>RAZORPAY_WEBHOOK_SECRET</code> strictly inside server/Supabase Edge Function
            secrets, never in browser code. Webhook URL:{" "}
            <code>https://fissofish.vercel.app/api/razorpay/webhook</code>
          </div>
        </div>

        {/* 4. Cash on Delivery Settings */}
        <div className="rounded-3xl bg-white p-6 ring-1 ring-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#0F2942] flex items-center gap-2">
              <Banknote className="h-5 w-5 text-[#16A34A]" />
              Cash on Delivery (COD)
            </h2>
            <label className="inline-flex items-center gap-2 text-xs font-bold text-[#16A34A] cursor-pointer">
              <input
                type="checkbox"
                checked={customDraft.codEnabled ?? true}
                onChange={(e) => setCustomDraft((c) => ({ ...c, codEnabled: e.target.checked }))}
                className="accent-[#16A34A]"
              />
              Allow COD
            </label>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              Maximum COD Bill Limit (₹)
            </label>
            <input
              type="number"
              value={customDraft.codMaxLimit ?? 2500}
              onChange={(e) =>
                setCustomDraft((c) => ({
                  ...c,
                  codMaxLimit: Number(e.target.value) || 0,
                }))
              }
              className="w-full rounded-xl bg-slate-50 px-3 py-2.5 font-mono text-xs ring-1 ring-slate-200"
            />
            <p className="mt-1.5 text-[11px] text-slate-500">
              Orders above this cap prompt the customer to pay via Direct UPI / QR Code.
            </p>
          </div>

          <button
            type="submit"
            className="w-full rounded-2xl bg-[#C2410C] py-3 text-sm font-extrabold text-white shadow hover:bg-[#9A3412] cursor-pointer"
          >
            Save Payment Settings Live
          </button>
        </div>
      </div>
    </form>
  );
}

const ROLE_LABELS: Record<StaffMember["role"], { title: string; desc: string }> = {
  MANAGER: {
    title: "Shop Manager",
    desc: "Can edit prices, items, orders, bills, shop details, and team.",
  },
  BILLING: {
    title: "Billing & POS Desk",
    desc: "Can update today's rates, create walk-in bills, and verify UPI payments.",
  },
  CUTTING_DESK: {
    title: "Cutting Counter Staff",
    desc: "Can mark fish Available/Sold Out and advance orders (Cutting -> Packed).",
  },
  DISPATCH: {
    title: "Dispatch & Rider Desk",
    desc: "Can book Rapido/Porter/Own riders and verify Pickup/Drop OTP.",
  },
};

export function OwnerStaffTeamTab({
  shopId,
  staffMembers,
  currentRole,
  onUpdated,
}: {
  shopId?: string;
  staffMembers: Array<Omit<StaffMember, "passwordHash">>;
  currentRole?: string;
  onUpdated: (nextStaff: Array<Omit<StaffMember, "passwordHash">>) => void;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<StaffMember["role"]>("BILLING");
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const canManageTeam = !currentRole || currentRole === "OWNER" || currentRole === "MANAGER";

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopId) return;
    setErrorMsg(null);
    setSaving(true);
    try {
      const res = await fetch("/api/owner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "add_staff",
          shopId,
          name,
          email,
          phone,
          password,
          role,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not create staff login.");
        return;
      }
      onUpdated(data.staffMembers || []);
      setName("");
      setEmail("");
      setPhone("");
      setPassword("");
      toast.success("Staff account created! They can log in simultaneously at /owner.");
    } catch {
      setErrorMsg("Network error creating staff account. Try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (staffId: string) => {
    if (!shopId) return;
    const res = await fetch("/api/owner", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle_staff", shopId, staffId }),
    });
    const data = await res.json();
    if (res.ok) {
      onUpdated(data.staffMembers || []);
      toast.success("Staff status updated.");
    }
  };

  const handleDelete = async (staffId: string) => {
    if (!shopId) return;
    const res = await fetch("/api/owner", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "delete_staff", shopId, staffId }),
    });
    const data = await res.json();
    if (res.ok) {
      onUpdated(data.staffMembers || []);
      toast.info("Staff account removed.");
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12 max-w-5xl">
      <div className="lg:col-span-5 rounded-3xl bg-white p-6 ring-2 ring-slate-200 shadow-xs space-y-4">
        <h2 className="font-display text-xl font-extrabold text-[#0F2942] flex items-center gap-2">
          <UserPlus className="h-6 w-6 text-[#C2410C]" />
          Add Shop Staff Login (Up to 50)
        </h2>
        <p className="text-base text-slate-600">
          Each staff member logs in on their own phone at /owner simultaneously without overwriting each other&apos;s work.
        </p>

        {!canManageTeam ? (
          <div className="rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-300 text-base font-bold text-amber-950">
            Signed in as {currentRole}. Only the Shop Owner or Manager can add or remove staff accounts.
          </div>
        ) : (
          <form onSubmit={handleAddStaff} className="space-y-3">
            {errorMsg && (
              <p role="alert" className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-base font-bold text-rose-800 ring-1 ring-rose-300">
                {errorMsg}
              </p>
            )}
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Staff Full Name (e.g., Murugan)"
              className="w-full min-h-[50px] rounded-xl bg-slate-50 px-3.5 py-2 text-lg ring-1 ring-slate-300"
            />
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Login Email (e.g., billing@myshop.in)"
              className="w-full min-h-[50px] rounded-xl bg-slate-50 px-3.5 py-2 text-lg ring-1 ring-slate-300"
            />
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Phone (+91 Optional)"
              className="w-full min-h-[50px] rounded-xl bg-slate-50 px-3.5 py-2 font-mono text-lg ring-1 ring-slate-300"
            />
            <input
              required
              type="password"
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password (min 6 characters)"
              className="w-full min-h-[50px] rounded-xl bg-slate-50 px-3.5 py-2 text-lg ring-1 ring-slate-300"
            />
            <div>
              <label className="block text-base font-bold text-[#0F2942] mb-1">Staff Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as StaffMember["role"])}
                className="w-full min-h-[50px] rounded-xl bg-slate-50 px-3.5 py-2 text-base font-bold ring-1 ring-slate-300"
              >
                <option value="BILLING">Billing &amp; POS Desk</option>
                <option value="CUTTING_DESK">Cutting Counter Staff</option>
                <option value="DISPATCH">Dispatch &amp; Rider Desk</option>
                <option value="MANAGER">Shop Manager</option>
              </select>
              <p className="text-sm text-slate-600 mt-1">{ROLE_LABELS[role].desc}</p>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="w-full min-h-[54px] rounded-2xl bg-[#16A34A] py-3 text-lg font-extrabold text-white hover:bg-[#15803d] disabled:opacity-60 cursor-pointer"
            >
              {saving ? "Creating..." : "Create Staff Account"}
            </button>
          </form>
        )}
      </div>

      <div className="lg:col-span-7 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-xl font-extrabold text-[#0F2942] flex items-center gap-2">
            <Users className="h-5 w-5 text-[#C2410C]" />
            Active Shop Team ({staffMembers.length} / 50)
          </h3>
        </div>
        {staffMembers.length === 0 ? (
          <div className="rounded-3xl bg-white p-6 ring-2 ring-slate-200 text-lg text-slate-600">
            No extra staff accounts added yet. Add separate logins for your billing counter, cutting table, or delivery staff.
          </div>
        ) : (
          staffMembers.map((st) => (
            <div
              key={st.id}
              className="rounded-3xl bg-white p-5 ring-2 ring-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#0F2942] px-3 py-0.5 text-xs font-extrabold text-white">
                    {ROLE_LABELS[st.role].title}
                  </span>
                  <span
                    className={`rounded-full px-3 py-0.5 text-xs font-extrabold ${
                      st.active ? "bg-emerald-50 text-[#16A34A]" : "bg-rose-50 text-rose-700"
                    }`}
                  >
                    {st.active ? "Active" : "Paused"}
                  </span>
                </div>
                <p className="font-display text-lg font-extrabold text-[#0F2942] mt-1">{st.name}</p>
                <p className="text-base text-slate-600 font-mono">{st.email}</p>
              </div>
              {canManageTeam && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleToggle(st.id)}
                    className="min-h-[48px] rounded-xl bg-slate-100 px-4 py-2 text-base font-extrabold text-[#0F2942] ring-1 ring-slate-300 cursor-pointer"
                  >
                    {st.active ? "Pause" : "Activate"}
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${st.name}`}
                    onClick={() => void handleDelete(st.id)}
                    className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl bg-rose-50 text-rose-700 ring-1 ring-rose-200 cursor-pointer"
                  >
                    <Trash2 className="h-5 w-5" />
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
