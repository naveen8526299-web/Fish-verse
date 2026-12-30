"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { escapeHtml, sanitizeHttpsUrl } from "@/lib/sanitize";
import { isApiMediaUrl, ITEM_CATEGORY_META } from "@/lib/marketplace-types";
import {
  Printer,
  Download,
  Share2,
  X,
  FileText,
  CheckCircle2,
  MapPin,
  Search,
  AlertTriangle,
  QrCode,
  Navigation,
  ShieldAlert,
  CalendarClock,
  RotateCcw,
} from "lucide-react";
import type {
  CatchSubscription,
  MarketplaceOrder,
  MarketplaceShop,
} from "@/lib/marketplace-types";
import { LIVE_SITE_URL, toWaMeDigits } from "@/lib/marketplace-types";
import { type AppLang, getLocalizedOrderStatus, UI_TEXT } from "@/lib/i18n";

export function paymentBadgeClasses(status: MarketplaceOrder["paymentStatus"]): string {
  switch (status) {
    case "PAID":
      return "bg-emerald-100 text-[#16A34A]";
    case "PENDING_VERIFICATION":
    case "PENDING VERIFICATION":
      return "bg-amber-100 text-amber-800";
    case "PARTIAL":
      return "bg-orange-100 text-orange-800";
    case "FAILED":
    case "PAYMENT FAILED / RECHECK":
      return "bg-rose-100 text-rose-700";
    case "REFUNDED":
      return "bg-slate-200 text-slate-700";
    case "COD":
      return "bg-sky-100 text-sky-800";
    default:
      return "bg-orange-100 text-[#FC8019]";
  }
}

export function formatCustomerToShopWhatsAppUrl(
  order: MarketplaceOrder,
  shop?: MarketplaceShop
): string {
  const lines = order.items
    .map(
      (i) =>
        `• ${i.name} [${i.waterType === "DAM FISH" ? "Dam" : "Sea"}] (${i.cutStyle || "Standard"}${
          i.cleaningNote ? `, ${i.cleaningNote}` : ""
        }) — ${(i.weightGrams / 1000).toFixed(2)}kg gross → ~${i.estimatedNetGrams}g net = ₹${
          i.lineTotal
        }`
    )
    .join("\n");

  const target = shop?.whatsapp ? toWaMeDigits(shop.whatsapp) : "";
  const custDigits = toWaMeDigits(order.customerPhone);
  const custDisplay = custDigits.startsWith("91") ? `+${custDigits}` : order.customerPhone;
  const pinUrl =
    order.customerMapsUrl ||
    (typeof order.customerLat === "number" && typeof order.customerLng === "number"
      ? `https://maps.google.com/?q=${order.customerLat},${order.customerLng}`
      : "");
  const utrLine = order.utrNumber ? `\nUTR / Ref: ${order.utrNumber}` : "";
  const ts = new Date(order.createdAt).toLocaleString("en-IN");

  const orderTag = order.isPreorder
    ? "🗓️ *TOMORROW PRE-ORDER*"
    : "⚡ *TODAY SCHEDULED ORDER*";
  const fulfillmentLabel =
    order.fulfillmentType === "pickup" || order.orderType === "Pickup"
      ? "🏪 SELF-PICKUP AT SHOP"
      : "🛵 HOME DELIVERY";
  const slotLine = order.scheduledDate
    ? `\nDate: ${order.scheduledDate}${order.slotLabel ? `\nTime Slot: ${order.slotLabel}${order.slotStartTime && order.slotEndTime ? ` (${order.slotStartTime} – ${order.slotEndTime} IST)` : ""}` : ""}`
    : "";
  const tokenBlock =
    order.paymentPlan === "advance_token" && (order.advanceTokenAmount ?? 0) > 0
      ? `\nAdvance Token: ₹${order.advanceTokenAmount} (${order.paymentStage || order.paymentStatus})\nBalance Due at Handover: ₹${order.balanceDueAmount ?? Math.max(0, order.grandTotal - (order.advancePaidAmount ?? 0))}`
      : `\nPayment: ${order.paymentMethod} (${order.paymentStage || order.paymentStatus})`;

  const msg =
    `*New FissoFish Order #${order.invoiceNumber}*\n` +
    `${orderTag}\n\n` +
    `Customer: ${order.customerName}\n` +
    `Phone: ${custDisplay}\n` +
    `Call / WhatsApp: https://wa.me/${custDigits}\n\n` +
    `Type: ${fulfillmentLabel}${slotLine}\n` +
    (order.fulfillmentType === "pickup"
      ? ""
      : `Address: ${order.deliveryAddress}${order.customerLandmark ? ` (${order.customerLandmark})` : ""}` +
        (pinUrl ? `\nPin: ${pinUrl}` : "") +
        (typeof order.distanceKm === "number" ? `\nDistance: ${order.distanceKm} km` : "")) +
    `\n\n*Items:*\n${lines}\n\n` +
    `Subtotal: ₹${order.subtotal}\n` +
    `Delivery Fee: ₹${order.deliveryFee}\n` +
    ((order.slotExtraFee ?? 0) > 0 ? `Slot Fee: ₹${order.slotExtraFee}\n` : "") +
    `Discount: -₹${order.discountAmount}` +
    `${order.appliedOfferCode && order.discountAmount > 0 ? ` (${order.appliedOfferCode})` : ""}\n` +
    `*Total: ₹${order.grandTotal}*` +
    `${tokenBlock}${utrLine}\n` +
    `${ts}\n` +
    `Shop Support (${order.shopName}): ${order.shopCarePhoneSnapshot || shop?.customerCarePhone || shop?.phone || ""}\n` +
    `Big Issue Helpline (FissoFish): +91 ${order.platformEscalationPhoneSnapshot || "9363228912"}\n` +
    `Manage in FissoFish Partner`;

  return target
    ? `https://wa.me/${target}?text=${encodeURIComponent(msg)}`
    : `https://wa.me/?text=${encodeURIComponent(msg)}`;
}

export function buildSecureBillUrl(order: MarketplaceOrder): string {
  const token = order.billToken || "";
  return `${LIVE_SITE_URL}/bill/${encodeURIComponent(order.invoiceNumber)}${
    token ? `?t=${encodeURIComponent(token)}` : ""
  }`;
}

export function buildBillSummaryText(
  order: MarketplaceOrder,
  billUrl?: string,
  lang: "en" | "ta" = "en"
): string {
  const link = billUrl || buildSecureBillUrl(order);
  const dateStr = new Date(order.createdAt).toLocaleString("en-IN");
  const lines = order.items
    .map(
      (i) =>
        `• ${i.name}${i.cutStyle ? ` (${i.cutStyle})` : ""} — ${(i.weightGrams / 1000).toFixed(2)}kg @ ₹${i.ratePerKg}/kg = ₹${i.lineTotal}`
    )
    .join("\n");
  if (lang === "ta") {
    return (
      `*${order.shopName} — மீன் பில் ${order.invoiceNumber}*\n` +
      `தேதி: ${dateStr}\n` +
      `வாடிக்கையாளர்: ${order.customerName} (${order.customerPhone})\n` +
      `வகை: ${order.orderType}${order.orderType === "Delivery" ? `\nமுகவரி: ${order.deliveryAddress}` : ""}\n\n` +
      `${lines}\n\n` +
      `உப மொத்தம்: ₹${order.subtotal}` +
      (order.discountAmount > 0 ? `\nதள்ளுபடி: -₹${order.discountAmount}` : "") +
      `\nடெலிவரி கட்டணம்: ₹${order.deliveryFee}\n` +
      `*மொத்த தொகை: ₹${order.grandTotal}*\n` +
      `கட்டண நிலை: ${order.paymentMethod} (${order.paymentStatus})\n\n` +
      `📄 பில் / PDF பார்க்க & பதிவிறக்க:\n${link}\n` +
      `நன்றி! — Fisso`
    );
  }
  return (
    `*${order.shopName} — மீன் பில் / Bill ${order.invoiceNumber}*\n` +
    `Date: ${dateStr}\n` +
    `Customer: ${order.customerName} (${order.customerPhone})\n` +
    `Type: ${order.orderType}${order.orderType === "Delivery" ? `\nAddress: ${order.deliveryAddress}` : ""}\n\n` +
    `${lines}\n\n` +
    `Subtotal: ₹${order.subtotal}` +
    (order.discountAmount > 0 ? `\nDiscount: -₹${order.discountAmount}` : "") +
    `\nDelivery: ₹${order.deliveryFee}\n` +
    `*Total: ₹${order.grandTotal}*\n` +
    `Payment: ${order.paymentMethod} (${order.paymentStatus})\n\n` +
    `📄 பில் / View & Download PDF Bill:\n${link}\n` +
    `நன்றி! Thank you for choosing fresh catch.`
  );
}

export function formatWhatsAppBillUrl(
  order: MarketplaceOrder,
  toCustomer = false,
  billUrl?: string,
  lang: "en" | "ta" = "en"
): string {
  const target = toCustomer
    ? toWaMeDigits(order.customerAltWhatsapp || order.customerPhone)
    : "";
  const msg = buildBillSummaryText(order, billUrl, lang);
  return target
    ? `https://wa.me/${target}?text=${encodeURIComponent(msg)}`
    : `https://wa.me/?text=${encodeURIComponent(msg)}`;
}

export async function shareOrderBill(
  order: MarketplaceOrder,
  shop?: MarketplaceShop,
  billUrl?: string,
  lang: "en" | "ta" = "en"
): Promise<"shared" | "copied" | "cancelled"> {
  const link = billUrl || buildSecureBillUrl(order);
  const text = buildBillSummaryText(order, link, lang);
  const title = `${shop?.name || order.shopName} — Bill ${order.invoiceNumber}`;
  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({ title, text, url: link });
      return "shared";
    } catch {
      return "cancelled";
    }
  }
  if (typeof navigator !== "undefined" && navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(text);
      return "copied";
    } catch {
      // Ignore clipboard failure
    }
  }
  return "cancelled";
}

export function printOrDownloadBill(order: MarketplaceOrder, shop?: MarketplaceShop) {
  const win = window.open("", "_blank", "width=860,height=960");
  if (!win) {
    window.print();
    return;
  }

  const hasMixedCategories =
    new Set(order.items.map((i) => i.itemCategory || "fish")).size > 1;
  const rowsHtml = order.items
    .map(
      (item) => {
        const catMeta = ITEM_CATEGORY_META[item.itemCategory || "fish"];
        return `
      <tr>
        <td style="padding:10px 8px;border-bottom:1px solid #e2e8f0;">
          <strong>${catMeta.emoji} ${escapeHtml(item.name)}</strong><br/>
          <span style="font-size:11px;color:#0f766e;">${escapeHtml(catMeta.labelEn)}${item.cutStyle ? ` • ${escapeHtml(item.cutStyle)}` : ""}${
        item.cleaningNote ? ` (${escapeHtml(item.cleaningNote)})` : ""
      }</span>
        </td>
        <td style="padding:10px 8px;border-bottom:1px solid #e2e8f0;text-align:right;">
          ${(Number(item.weightGrams || 0) / 1000).toFixed(2)} kg gross<br/>
          <span style="font-size:10px;color:#64748b;">~${escapeHtml(item.estimatedNetGrams)}g net</span>
        </td>
        <td style="padding:10px 8px;border-bottom:1px solid #e2e8f0;text-align:right;">₹${escapeHtml(
          item.ratePerKg
        )}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:700;">₹${escapeHtml(
          item.lineTotal
        )}</td>
      </tr>`;
      }
    )
    .join("");

  const balanceDue = Math.max(0, Number(order.grandTotal || 0) - Number(order.amountPaid || 0));
  const safeMapsUrl = sanitizeHttpsUrl(order.customerMapsUrl);

  win.document.write(`<!doctype html>
  <html>
    <head>
      <title>Invoice ${escapeHtml(order.invoiceNumber)} — ${escapeHtml(order.shopName)}</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, sans-serif; color: #0F2942; padding: 32px; max-width: 760px; margin: 0 auto; }
        .top { display:flex; justify-content:space-between; border-bottom:2px solid #0F2942; padding-bottom:16px; }
        .badge { display:inline-block; padding:4px 10px; border-radius:999px; font-size:11px; font-weight:700; background:${
          order.paymentStatus === "PAID" ? "#dcfce7" : "#ffedd5"
        }; color:${order.paymentStatus === "PAID" ? "#166534" : "#9a3412"}; }
        table { width:100%; border-collapse:collapse; margin-top:20px; font-size:13px; }
        th { background:#f8fafc; text-align:left; padding:10px 8px; border-bottom:1px solid #cbd5e1; font-size:11px; text-transform:uppercase; }
        .grid { display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-top:16px; font-size:12px; }
        .box { background:#f8fafc; padding:12px; border-radius:10px; border:1px solid #e2e8f0; }
        .totals { margin-top:18px; width:300px; margin-left:auto; font-size:13px; }
        .totals div { display:flex; justify-content:space-between; padding:5px 0; }
        .grand { border-top:2px solid #0F2942; font-size:16px; font-weight:800; margin-top:6px; padding-top:8px !important; }
      </style>
    </head>
    <body>
      <div class="top">
        <div>
          <h1 style="margin:0;font-size:22px;">${escapeHtml(order.shopName)}</h1>
          <p style="margin:4px 0;font-size:12px;color:#475569;">${escapeHtml(
            shop?.address ?? "Coimbatore, Tamil Nadu"
          )}</p>
          <p style="margin:2px 0;font-size:12px;color:#475569;">Phone: ${escapeHtml(
            shop?.phone ?? ""
          )}${shop?.fssaiNumber ? ` • FSSAI: ${escapeHtml(shop.fssaiNumber)}` : ""}${
    shop?.gstNumber ? ` • GST: ${escapeHtml(shop.gstNumber)}` : ""
  }</p>
        </div>
        <div style="text-align:right;">
          <div style="font-size:18px;font-weight:800;">TAX INVOICE</div>
          <div style="font-size:12px;margin:4px 0;">${escapeHtml(order.invoiceNumber)} (${escapeHtml(order.orderType)})</div>
          <div style="font-size:11px;color:#64748b;">${escapeHtml(
            new Date(order.createdAt).toLocaleString("en-IN")
          )}</div>
          <div style="margin-top:6px;"><span class="badge">${escapeHtml(order.paymentStatus)}</span></div>
        </div>
      </div>

      <div class="grid">
        <div class="box">
          <strong>Billed To:</strong> ${escapeHtml(order.customerName)}<br/>
          <strong>Mobile:</strong> ${escapeHtml(order.customerPhone)}<br/>
          <strong>Address:</strong> ${escapeHtml(order.deliveryAddress)}<br/>
          ${order.customerLandmark ? `<strong>Landmark:</strong> ${escapeHtml(order.customerLandmark)}<br/>` : ""}
          ${safeMapsUrl ? `<strong>Map Pin:</strong> ${escapeHtml(safeMapsUrl)}<br/>` : ""}
          <strong>Slot &amp; ETA:</strong> ${escapeHtml(order.deliverySlot)} (${
    order.isWalkIn ? "Walk-In" : `${escapeHtml(order.detectedEtaMins)} mins • ${escapeHtml(order.distanceKm)} km`
  })
        </div>
        <div class="box">
          <strong>Payment Method:</strong> ${escapeHtml(order.paymentMethod)}<br/>
          <strong>Status:</strong> ${escapeHtml(order.paymentStatus)}<br/>
          <strong>Paid Amount:</strong> ₹${escapeHtml(order.amountPaid || 0)}<br/>
          <strong>Balance Due:</strong> ₹${escapeHtml(balanceDue)}<br/>
          ${order.utrNumber ? `<strong>UTR / Ref ID:</strong> ${escapeHtml(order.utrNumber)}<br/>` : ""}
          ${order.razorpayPaymentId ? `<strong>Razorpay Payment ID:</strong> ${escapeHtml(order.razorpayPaymentId)}<br/>` : ""}
          ${order.razorpayOrderId ? `<strong>Razorpay Order ID:</strong> ${escapeHtml(order.razorpayOrderId)}<br/>` : ""}
          ${
            order.verifiedAt
              ? `<strong>Verified:</strong> ${escapeHtml(new Date(order.verifiedAt).toLocaleString("en-IN"))} (${escapeHtml(
                  order.verifiedBy || "Owner"
                )})`
              : ""
          }
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>Item &amp; Cut Preference</th>
            <th style="text-align:right;">Gross / Est. Net</th>
            <th style="text-align:right;">Rate/kg</th>
            <th style="text-align:right;">Total</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      ${
        hasMixedCategories
          ? `<p style="margin-top:10px;padding:8px 12px;background:#fef3c7;color:#78350f;border-radius:8px;font-size:11px;font-weight:700;">Packing Note: Pack Fish &amp; Seafood separately from Chicken / Mutton in sealed leak-proof bags.</p>`
          : ""
      }

      <div class="totals">
        <div><span>Item Subtotal</span><span>₹${escapeHtml(order.subtotal)}</span></div>
        ${
          order.discountAmount > 0
            ? `<div style="color:#16a34a;"><span>Offer (${escapeHtml(
                order.appliedOfferCode || "DISCOUNT"
              )})</span><span>-₹${escapeHtml(order.discountAmount)}</span></div>`
            : ""
        }
        <div><span>Delivery Fee</span><span>₹${escapeHtml(order.deliveryFee)}</span></div>
        <div><span>GST (Fresh Seafood 0%)</span><span>₹${escapeHtml(order.gstAmount)}</span></div>
        <div class="grand"><span>Grand Total</span><span>₹${escapeHtml(order.grandTotal)}</span></div>
      </div>

      <p style="margin-top:24px;font-size:11px;color:#0f2942;text-align:center;font-weight:700;">
        Shop Care (${escapeHtml(order.shopName)}): ${escapeHtml(order.shopCarePhoneSnapshot || shop?.customerCarePhone || shop?.phone || "")}
      </p>
      <p style="margin-top:6px;font-size:11px;color:#b91c1c;text-align:center;font-weight:700;">
        Big Issue / Grievance Helpline (FissoFish): +91 ${escapeHtml(order.platformEscalationPhoneSnapshot || "9363228912")} • fissofish.in/grievance
      </p>
      <p style="margin-top:8px;font-size:10px;color:#64748b;text-align:center;">
        Powered by FissoFish (VABNEX Innovations) • fissofish.in
      </p>
      <script>window.onload = function(){ window.print(); };</script>
    </body>
  </html>`);
  win.document.close();
}

export function InvoiceModal({
  order,
  shop,
  onClose,
  onPayOrSubmitUtr,
}: {
  order: MarketplaceOrder | null;
  shop?: MarketplaceShop;
  onClose: () => void;
  onPayOrSubmitUtr?: (order: MarketplaceOrder) => void;
}) {
  if (!order) return null;

  const balanceDue = Math.max(0, order.grandTotal - (order.amountPaid || 0));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Invoice ${order.invoiceNumber}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2942]/65 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-2xl overflow-hidden rounded-3xl bg-white shadow-2xl ring-1 ring-slate-200 max-h-[92dvh] flex flex-col">
        <div className="flex items-center justify-between border-b border-slate-100 bg-[#0F2942] px-6 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="relative h-9 w-9 overflow-hidden rounded-xl ring-1 ring-white/25">
              <Image
                src={shop?.coverImage || "/icons/customer-logo.webp"}
                alt={order.shopName}
                fill
                unoptimized={isApiMediaUrl(shop?.coverImage)}
                className="object-cover"
              />
            </div>
            <div>
              <h2 className="font-display text-base font-bold">
                Invoice {order.invoiceNumber} • {order.orderType}
              </h2>
              <p className="text-[11px] text-slate-300">{order.shopName}</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close invoice"
            onClick={onClose}
            className="rounded-full bg-white/10 p-2 text-white hover:bg-white/20 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-6 space-y-5 text-sm">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <p className="font-display text-lg font-bold text-[#0F2942]">{order.shopName}</p>
              <p className="text-xs text-slate-500">{shop?.address ?? "Chennai, Tamil Nadu"}</p>
              <p className="text-xs text-slate-500">
                FSSAI: {shop?.fssaiNumber ?? "12426008001942"} • {shop?.phone}
                {shop?.gstNumber ? ` • GST: ${shop.gstNumber}` : ""}
              </p>
            </div>
            <div className="text-right">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${paymentBadgeClasses(
                  order.paymentStatus
                )}`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {order.paymentStatus}
              </span>
              <p className="mt-1 text-[11px] text-slate-500">
                {new Date(order.createdAt).toLocaleString("en-IN")}
              </p>
            </div>
          </div>

          {order.rejectionReason && (
            <div className="rounded-2xl bg-rose-50 p-3.5 ring-1 ring-rose-200 text-xs text-rose-700 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Payment Verification Note:</p>
                <p>{order.rejectionReason}</p>
              </div>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl bg-[#F8FAFC] p-4 ring-1 ring-slate-200/70 text-xs space-y-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Customer &amp; Delivery
              </p>
              <p>
                <strong className="text-[#0F2942]">Name:</strong> {order.customerName}
              </p>
              <p>
                <strong className="text-[#0F2942]">Phone:</strong> {order.customerPhone}
              </p>
              <p>
                <strong className="text-[#0F2942]">Address:</strong> {order.deliveryAddress}
              </p>
              {order.customerLandmark && (
                <p>
                  <strong className="text-[#0F2942]">Landmark:</strong> {order.customerLandmark}
                </p>
              )}
              {order.customerMapsUrl && (
                <a
                  href={order.customerMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-bold text-[#FC8019] hover:underline pt-0.5"
                >
                  <MapPin className="h-3 w-3" /> Open Google Maps Pin
                </a>
              )}
              <p className="text-[#16A34A] font-semibold">
                {order.isWalkIn
                  ? "Counter Walk-in Purchase"
                  : `ETA: ${order.detectedEtaMins} mins (${order.distanceKm} km) • ${order.deliverySlot}`}
              </p>
            </div>

            <div className="rounded-2xl bg-[#F8FAFC] p-4 ring-1 ring-slate-200/70 text-xs space-y-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Payment Summary
              </p>
              <p>
                <strong className="text-[#0F2942]">Method:</strong> {order.paymentMethod}
              </p>
              <p>
                <strong className="text-[#0F2942]">Paid Amount:</strong> ₹{order.amountPaid || 0}
              </p>
              <p>
                <strong className="text-[#0F2942]">Balance Due:</strong> ₹{balanceDue}
              </p>
              {order.utrNumber && (
                <p className="font-mono">
                  <strong className="text-[#0F2942] font-sans">UTR / Ref:</strong>{" "}
                  {order.utrNumber}
                </p>
              )}
              {order.razorpayPaymentId && (
                <p className="font-mono text-[11px]">
                  <strong className="text-[#0F2942] font-sans">Razorpay ID:</strong>{" "}
                  {order.razorpayPaymentId}
                </p>
              )}
              {order.razorpayShortUrl && order.paymentStatus !== "PAID" && (
                <a
                  href={order.razorpayShortUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block font-bold text-blue-600 hover:underline"
                >
                  Open Razorpay Payment Link ↗
                </a>
              )}
              {order.verifiedAt && (
                <p className="text-[11px] text-[#16A34A] font-semibold">
                  Verified: {new Date(order.verifiedAt).toLocaleString("en-IN")} (
                  {order.verifiedBy || "Owner"})
                </p>
              )}
              {(order.orderStatus === "Cancelled" || order.orderStatus === "Rejected") && (
                <p className="mt-1 rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold text-rose-800 ring-1 ring-rose-200">
                  Cancelled by {order.cancelledByRole === "ADMIN" ? "Admin" : "Shop Owner"}:{" "}
                  {order.cancellationReason || order.rejectionReason || "Contact shop for details."}
                </p>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-500">
                  <th className="py-2">Fish &amp; Cut Preference</th>
                  <th className="py-2 text-right">Gross / Net Yield</th>
                  <th className="py-2 text-right">Rate/kg</th>
                  <th className="py-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {order.items.map((item, idx) => (
                  <tr key={`${item.productId}-${idx}`}>
                    <td className="py-3 pr-2">
                      <p className="font-bold text-[#0F2942]">{item.name}</p>
                      <p className="text-[11px] text-slate-500">
                        {item.waterType}
                        {item.cutStyle ? ` • ${item.cutStyle}` : ""}
                        {item.cleaningNote ? ` (${item.cleaningNote})` : ""}
                      </p>
                    </td>
                    <td className="py-3 text-right font-mono">
                      <div>{(item.weightGrams / 1000).toFixed(2)} kg</div>
                      <div className="text-[10px] text-teal-700">
                        ~{item.estimatedNetGrams}g net
                      </div>
                    </td>
                    <td className="py-3 text-right font-mono">₹{item.ratePerKg}</td>
                    <td className="py-3 text-right font-mono font-bold text-[#0F2942]">
                      ₹{item.lineTotal}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="rounded-2xl bg-[#F8FAFC] p-4 space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Item Subtotal</span>
              <span className="font-mono">₹{order.subtotal}</span>
            </div>
            {order.upsellAddons && order.upsellAddons.length > 0 ? (
              <div className="flex justify-between text-slate-600">
                <span>Cooking Add-ons ({order.upsellAddons.length})</span>
                <span className="font-mono">
                  ₹{order.upsellAddons.reduce((s, a) => s + a.price, 0)}
                </span>
              </div>
            ) : null}
            {order.discountAmount > 0 && (
              <div className="flex justify-between text-[#16A34A] font-semibold">
                <span>
                  Offer / Referral ({order.appliedOfferCode || (order.referralDiscount ? "REFERRAL" : "SAVINGS")})
                </span>
                <span className="font-mono">-₹{order.discountAmount}</span>
              </div>
            )}
            {order.walletUsed ? (
              <div className="flex justify-between text-emerald-700 font-semibold">
                <span>Fisso Wallet Coins</span>
                <span className="font-mono">-₹{order.walletUsed}</span>
              </div>
            ) : null}
            <div className="flex justify-between text-slate-600">
              <span>Delivery Fee</span>
              <span className="font-mono">
                {order.deliveryFee === 0 ? "FREE" : `₹${order.deliveryFee}`}
              </span>
            </div>
            {order.deliveryTip ? (
              <div className="flex justify-between text-slate-600">
                <span>Rider Delivery Tip</span>
                <span className="font-mono">₹{order.deliveryTip}</span>
              </div>
            ) : null}
            <div className="flex justify-between text-slate-600">
              <span>GST (Fresh Seafood 0%)</span>
              <span className="font-mono">₹{order.gstAmount}</span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-extrabold text-[#0F2942]">
              <span>Grand Total</span>
              <span className="font-mono">₹{order.grandTotal}</span>
            </div>
            <p className="text-[11px] font-semibold text-amber-800 pt-1">
              Weight-based seafood note: Estimated price, final amount confirmed after weighing.
            </p>
          </div>
        </div>

        <div className="border-t border-slate-100 bg-slate-50 px-6 py-4 flex flex-wrap gap-2 justify-end">
          {onPayOrSubmitUtr &&
            (order.paymentStatus === "UNPAID" ||
              order.paymentStatus === "PENDING" ||
              order.paymentStatus === "FAILED" ||
              order.paymentStatus === "PARTIAL" ||
              order.paymentStatus === "PAYMENT FAILED / RECHECK") && (
              <button
                type="button"
                onClick={() => onPayOrSubmitUtr(order)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F2942] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#193b5c] cursor-pointer"
              >
                <QrCode className="h-3.5 w-3.5" /> Pay / Submit UTR
              </button>
            )}
          <Link
            href={`/track/${encodeURIComponent(order.invoiceNumber)}`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-teal-800"
          >
            <Navigation className="h-3.5 w-3.5" /> Track Live Order
          </Link>
          <a
            href={formatCustomerToShopWhatsAppUrl(order, shop)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
          >
            <Share2 className="h-3.5 w-3.5" /> Send Order on Shop WhatsApp
          </a>
          <button
            type="button"
            onClick={() => printOrDownloadBill(order, shop)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-200 px-4 py-2.5 text-xs font-bold text-[#0F2942] hover:bg-slate-300 cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" /> Print Receipt
          </button>
          <button
            type="button"
            onClick={() => printOrDownloadBill(order, shop)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#FC8019] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#e5700e] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" /> Download PDF Bill
          </button>
        </div>
      </div>
    </div>
  );
}

export function MyBillsModal({
  open,
  onClose,
  lang = "en",
  orders,
  shops,
  subscriptions = [],
  onToggleSubscription,
  onCreateClaim,
  onOpenInvoice,
  onPayOrder,
  onReorder,
  onUnlockedOrder,
}: {
  open: boolean;
  onClose: () => void;
  lang?: AppLang;
  orders: MarketplaceOrder[];
  shops: MarketplaceShop[];
  subscriptions?: CatchSubscription[];
  onToggleSubscription?: (id: string, status: CatchSubscription["status"]) => Promise<void>;
  onCreateClaim?: (payload: {
    orderId: string;
    issueType: string;
    description: string;
    photoUrl?: string;
  }) => Promise<void>;
  onOpenInvoice: (order: MarketplaceOrder) => void;
  onPayOrder?: (order: MarketplaceOrder) => void;
  onReorder?: (order: MarketplaceOrder) => void;
  onUnlockedOrder?: (order: MarketplaceOrder) => void;
}) {
  const t = UI_TEXT[lang];
  const [lookupInvoice, setLookupInvoice] = useState("");
  const [lookupPhone, setLookupPhone] = useState("");
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupMsg, setLookupMsg] = useState<string | null>(null);
  const [claimOrderId, setClaimOrderId] = useState<string | null>(null);
  const [claimIssue, setClaimIssue] = useState("Freshness Concern");
  const [claimDesc, setClaimDesc] = useState("");
  const [claimPhotoUrl, setClaimPhotoUrl] = useState("");
  const [claimBusy, setClaimBusy] = useState(false);

  if (!open) return null;

  const qInv = lookupInvoice.trim().toUpperCase();
  const qPhoneDigits = lookupPhone.replace(/\D/g, "").slice(-10);

  const visibleOrders = orders.filter((ord) => {
    const invOk = qInv ? ord.invoiceNumber.toUpperCase().includes(qInv) : true;
    const phoneOk = qPhoneDigits
      ? ord.customerPhone.replace(/\D/g, "").includes(qPhoneDigits)
      : true;
    return invOk && phoneOk;
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="My Bills and Order History"
      className="fixed inset-0 z-50 flex justify-end bg-[#0F2942]/60 backdrop-blur-sm"
    >
      <div className="w-full max-w-md bg-white h-full flex flex-col shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-[#FC8019]" />
            <h2 className="font-display text-lg font-bold text-[#0F2942]">
              My Bills &amp; Orders ({visibleOrders.length})
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close bills drawer"
            onClick={onClose}
            className="rounded-full bg-slate-100 p-2 text-slate-600 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Invoice + Phone Verification Filter */}
        <div className="border-b border-slate-100 bg-slate-50 px-5 py-3 space-y-2">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
            <Search className="h-3 w-3 text-[#FC8019]" /> Find Bill by Invoice No. &amp; Phone
          </p>
          <div className="grid grid-cols-2 gap-2">
            <input
              value={lookupInvoice}
              onChange={(e) => setLookupInvoice(e.target.value)}
              placeholder="Invoice (e.g. FF-INV-2042)"
              className="rounded-xl bg-white px-3 py-1.5 text-xs text-[#0F2942] ring-1 ring-slate-200"
            />
            <input
              value={lookupPhone}
              onChange={(e) => setLookupPhone(e.target.value)}
              placeholder="10-digit Mobile"
              className="rounded-xl bg-white px-3 py-1.5 text-xs text-[#0F2942] ring-1 ring-slate-200"
            />
          </div>
          {qInv.length >= 4 && qPhoneDigits.length === 10 && (
            <button
              type="button"
              disabled={lookupBusy}
              onClick={async () => {
                setLookupBusy(true);
                setLookupMsg(null);
                try {
                  const res = await fetch(
                    `/api/marketplace?invoice=${encodeURIComponent(qInv)}&phone=${encodeURIComponent(qPhoneDigits)}`,
                    { cache: "no-store" }
                  );
                  const data = await res.json();
                  const found = Array.isArray(data.lookupOrders) ? data.lookupOrders[0] : undefined;
                  if (found) {
                    onUnlockedOrder?.(found);
                    setLookupMsg(`Unlocked ${found.invoiceNumber} for this device.`);
                  } else {
                    setLookupMsg("No matching order found for that Invoice No. + Phone.");
                  }
                } finally {
                  setLookupBusy(false);
                }
              }}
              className="w-full min-h-[44px] rounded-xl bg-[#0F2942] px-3 py-2 text-xs font-bold text-white hover:bg-[#163a5c] disabled:opacity-60 cursor-pointer"
            >
              {lookupBusy ? "Checking Database..." : "Verify & Load Bill from Cloud"}
            </button>
          )}
          {lookupMsg && <p className="text-[11px] font-semibold text-teal-700">{lookupMsg}</p>}
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-[#F8FAFC]">
          {visibleOrders.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500">
              No Fisso orders yet — your first fresh catch is one tap away.
            </p>
          ) : (
            visibleOrders.map((ord) => {
              const shop = shops.find((s) => s.id === ord.shopId);
              const needsPayment =
                ord.paymentStatus === "UNPAID" ||
                ord.paymentStatus === "PENDING" ||
                ord.paymentStatus === "FAILED" ||
                ord.paymentStatus === "PARTIAL" ||
                ord.paymentStatus === "PAYMENT FAILED / RECHECK";
              return (
                <div
                  key={ord.id}
                  className="rounded-2xl bg-white p-4 ring-1 ring-slate-200/80 shadow-sm space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#FC8019]">
                      {ord.invoiceNumber}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${paymentBadgeClasses(
                        ord.paymentStatus
                      )}`}
                    >
                      {ord.paymentStatus}
                    </span>
                  </div>
                  <p className="font-display text-sm font-bold text-[#0F2942]">
                    {ord.shopName} • {ord.customerName}
                  </p>
                  <p className="text-xs text-slate-600">
                    {ord.items.map((i) => `${i.name} (${i.weightGrams}g)`).join(", ")}
                  </p>
                  {ord.utrNumber && (
                    <p className="font-mono text-[10px] text-slate-500">UTR: {ord.utrNumber}</p>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <div>
                      <span className="font-mono text-sm font-extrabold text-[#0F2942]">
                        ₹{ord.grandTotal}
                      </span>
                      <span className="ml-2 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-[#16A34A] ring-1 ring-emerald-200">
                        {getLocalizedOrderStatus(ord.orderStatus, lang)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {needsPayment && onPayOrder && (
                        <button
                          type="button"
                          onClick={() => onPayOrder(ord)}
                          className="min-h-[44px] rounded-xl bg-[#FC8019] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#e5700e] cursor-pointer"
                        >
                          Pay / UTR
                        </button>
                      )}
                      {onReorder && (
                        <button
                          type="button"
                          onClick={() => {
                            onReorder(ord);
                            onClose();
                          }}
                          className="inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-orange-50 px-3 py-1.5 text-[11px] font-bold text-[#FC8019] ring-1 ring-[#FC8019]/25 hover:bg-orange-100 cursor-pointer"
                        >
                          <RotateCcw className="h-3 w-3" /> {t.reorder}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => printOrDownloadBill(ord, shop)}
                        className="inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-slate-100 px-3 py-1.5 text-[11px] font-bold text-[#0F2942] hover:bg-slate-200 cursor-pointer"
                      >
                        <Download className="h-3 w-3" /> {t.downloadBill}
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenInvoice(ord)}
                        className="min-h-[44px] rounded-xl bg-[#0F2942] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#193b5c] cursor-pointer"
                      >
                        {t.viewPdfBill}
                      </button>
                      <Link
                        href={`/track/${encodeURIComponent(ord.invoiceNumber)}`}
                        onClick={onClose}
                        className="inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-teal-50 px-3 py-1.5 text-[11px] font-bold text-teal-800 hover:bg-teal-100"
                      >
                        <Navigation className="h-3 w-3" /> {t.trackOrder}
                      </Link>
                      {onCreateClaim && (
                        <button
                          type="button"
                          onClick={() => {
                            setClaimOrderId(claimOrderId === ord.id ? null : ord.id);
                            setClaimDesc("");
                            setClaimPhotoUrl("");
                          }}
                          className="inline-flex items-center gap-1 rounded-xl bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
                        >
                          <ShieldAlert className="h-3 w-3" /> Quality Guarantee
                        </button>
                      )}
                    </div>
                  </div>
                  {claimOrderId === ord.id && onCreateClaim && (
                    <div className="mt-2 rounded-xl bg-rose-50/70 p-3 ring-1 ring-rose-200 space-y-2 text-xs">
                      <p className="font-bold text-rose-900">
                        2-Hour Freshness Guarantee Claim
                      </p>
                      <select
                        value={claimIssue}
                        onChange={(e) => setClaimIssue(e.target.value)}
                        className="w-full rounded-lg bg-white px-2.5 py-1.5 text-xs ring-1 ring-slate-200"
                      >
                        <option value="Freshness Concern">Freshness Concern</option>
                        <option value="Wrong Cut">Wrong Cut</option>
                        <option value="Weight Shortage">Weight Shortage</option>
                        <option value="Spillage / Packing">Spillage / Packing</option>
                      </select>
                      <textarea
                        rows={2}
                        placeholder="Describe issue for instant replacement or wallet credit..."
                        value={claimDesc}
                        onChange={(e) => setClaimDesc(e.target.value)}
                        className="w-full rounded-lg bg-white px-2.5 py-1.5 text-xs ring-1 ring-slate-200"
                      />
                      <input
                        type="file"
                        accept="image/*"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const fd = new FormData();
                          fd.append("file", file);
                          fd.append("bucket", "quality-claims");
                          const r = await fetch("/api/media", { method: "POST", body: fd });
                          const d = await r.json();
                          if (d.url) setClaimPhotoUrl(d.url);
                        }}
                        className="w-full text-[11px] text-slate-600"
                      />
                      <button
                        type="button"
                        disabled={claimBusy || !claimDesc.trim()}
                        onClick={async () => {
                          setClaimBusy(true);
                          try {
                            await onCreateClaim({
                              orderId: ord.id,
                              issueType: claimIssue,
                              description: claimDesc,
                              photoUrl: claimPhotoUrl || undefined,
                            });
                            setClaimOrderId(null);
                          } finally {
                            setClaimBusy(false);
                          }
                        }}
                        className="w-full rounded-lg bg-rose-600 py-1.5 text-xs font-bold text-white disabled:opacity-50 cursor-pointer"
                      >
                        {claimBusy ? "Submitting..." : "Submit Claim to Shop Owner"}
                      </button>
                    </div>
                  )}
                  {shop && (
                    <p className="text-[10px] text-slate-400">
                      ETA: {ord.detectedEtaMins} mins • {ord.deliverySlot}
                    </p>
                  )}
                </div>
              );
            })
          )}

          {subscriptions.length > 0 && (
            <div className="pt-2 space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <CalendarClock className="h-3.5 w-3.5 text-teal-700" />
                My Sunday &amp; Weekly Catch Subscriptions
              </p>
              {subscriptions.map((sub) => (
                <div
                  key={sub.id}
                  className="rounded-2xl bg-white p-3.5 ring-1 ring-slate-200/80 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#0F2942]">{sub.productName}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        sub.status === "ACTIVE"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {sub.status.replace("_", " ")}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {(sub.weightGrams / 1000).toFixed(2)}kg {sub.cutStyle} • {sub.frequency} (
                    {sub.discountPercent}% OFF)
                  </p>
                  {onToggleSubscription && (
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          void onToggleSubscription(
                            sub.id,
                            sub.status === "ACTIVE" ? "PAUSED" : "ACTIVE"
                          )
                        }
                        className="rounded-lg bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-[#0F2942] cursor-pointer"
                      >
                        {sub.status === "ACTIVE" ? "Pause" : "Resume"}
                      </button>
                      <button
                        type="button"
                        onClick={() => void onToggleSubscription(sub.id, "PAUSED")}
                        className="rounded-lg bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-800 cursor-pointer"
                      >
                        Skip Next Delivery
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
