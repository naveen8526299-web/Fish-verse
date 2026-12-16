"use client";

import Image from "next/image";
import { Printer, Download, Share2, X, FileText, CheckCircle2 } from "lucide-react";
import type { MarketplaceOrder, MarketplaceShop } from "@/lib/marketplace-types";

export function printOrDownloadBill(order: MarketplaceOrder, shop?: MarketplaceShop) {
  const win = window.open("", "_blank", "width=820,height=920");
  if (!win) {
    window.print();
    return;
  }

  const rowsHtml = order.items
    .map(
      (item) => `
      <tr>
        <td style="padding:10px 8px;border-bottom:1px solid #e2e8f0;">
          <strong>${item.name}</strong><br/>
          <span style="font-size:11px;color:#0f766e;">${item.waterType} • ${item.cutStyle}</span>
        </td>
        <td style="padding:10px 8px;border-bottom:1px solid #e2e8f0;text-align:right;">${(
          item.weightGrams / 1000
        ).toFixed(2)} kg</td>
        <td style="padding:10px 8px;border-bottom:1px solid #e2e8f0;text-align:right;">₹${
          item.ratePerKg
        }</td>
        <td style="padding:10px 8px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:700;">₹${
          item.lineTotal
        }</td>
      </tr>`
    )
    .join("");

  win.document.write(`<!doctype html>
  <html>
    <head>
      <title>Invoice ${order.invoiceNumber} — ${order.shopName}</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, sans-serif; color: #0F2942; padding: 32px; max-width: 720px; margin: 0 auto; }
        .top { display:flex; justify-content:space-between; border-bottom:2px solid #0F2942; padding-bottom:16px; }
        .badge { display:inline-block; padding:4px 10px; border-radius:999px; font-size:11px; font-weight:700; background:${
          order.paymentStatus === "PAID" ? "#dcfce7" : "#ffedd5"
        }; color:${order.paymentStatus === "PAID" ? "#166534" : "#9a3412"}; }
        table { width:100%; border-collapse:collapse; margin-top:20px; font-size:13px; }
        th { background:#f8fafc; text-align:left; padding:10px 8px; border-bottom:1px solid #cbd5e1; font-size:11px; text-transform:uppercase; }
        .totals { margin-top:18px; width:280px; margin-left:auto; font-size:13px; }
        .totals div { display:flex; justify-content:space-between; padding:5px 0; }
        .grand { border-top:2px solid #0F2942; font-size:16px; font-weight:800; margin-top:6px; padding-top:8px !important; }
      </style>
    </head>
    <body>
      <div class="top">
        <div>
          <h1 style="margin:0;font-size:22px;">${order.shopName}</h1>
          <p style="margin:4px 0;font-size:12px;color:#475569;">${
            shop?.address ?? "Chennai, Tamil Nadu"
          }</p>
          <p style="margin:2px 0;font-size:12px;color:#475569;">Phone: ${
            shop?.phone ?? "+91 98400 00000"
          } • FSSAI: ${shop?.fssaiNumber ?? "12426008001942"}</p>
        </div>
        <div style="text-align:right;">
          <div style="font-size:18px;font-weight:800;">TAX INVOICE</div>
          <div style="font-size:12px;margin:4px 0;">${order.invoiceNumber}</div>
          <div style="font-size:11px;color:#64748b;">${new Date(order.createdAt).toLocaleString(
            "en-IN"
          )}</div>
          <div style="margin-top:6px;"><span class="badge">${order.paymentStatus}</span></div>
        </div>
      </div>

      <div style="margin-top:16px;font-size:12px;background:#f8fafc;padding:12px;border-radius:10px;">
        <strong>Billed To:</strong> ${order.customerName} (${order.customerPhone})<br/>
        <strong>Address:</strong> ${order.deliveryAddress}<br/>
        <strong>Delivery Slot &amp; ETA:</strong> ${order.deliverySlot} (${
    order.isWalkIn ? "Counter Pickup" : `${order.detectedEtaMins} mins • ${order.distanceKm} km`
  })
      </div>

      <table>
        <thead>
          <tr>
            <th>Fish &amp; Cut Style</th>
            <th style="text-align:right;">Weight</th>
            <th style="text-align:right;">Rate/kg</th>
            <th style="text-align:right;">Total</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>

      <div class="totals">
        <div><span>Item Subtotal</span><span>₹${order.subtotal}</span></div>
        ${
          order.discountAmount > 0
            ? `<div style="color:#16a34a;"><span>Offer (${
                order.appliedOfferCode || "DISCOUNT"
              })</span><span>-₹${order.discountAmount}</span></div>`
            : ""
        }
        <div><span>Delivery Fee</span><span>₹${order.deliveryFee}</span></div>
        <div><span>GST (Raw Fish 0%)</span><span>₹${order.gstAmount}</span></div>
        <div class="grand"><span>Grand Total</span><span>₹${order.grandTotal}</span></div>
      </div>

      <p style="margin-top:28px;font-size:11px;color:#64748b;text-align:center;">
        Powered by FISHVERSE Aqua Marketplace • Freshness Guaranteed
      </p>
      <script>window.onload = function(){ window.print(); };</script>
    </body>
  </html>`);
  win.document.close();
}

export function formatWhatsAppBillUrl(order: MarketplaceOrder): string {
  const lines = order.items
    .map(
      (i) =>
        `• ${i.name} (${i.waterType}, ${i.cutStyle}) - ${(i.weightGrams / 1000).toFixed(
          2
        )}kg @ ₹${i.ratePerKg}/kg = ₹${i.lineTotal}`
    )
    .join("\n");
  const msg = `*${order.shopName} — Bill ${order.invoiceNumber}*\nStatus: ${order.paymentStatus}\nCustomer: ${order.customerName}\n\n${lines}\n\nSubtotal: ₹${order.subtotal}\nDiscount: -₹${order.discountAmount}\nDelivery: ₹${order.deliveryFee}\n*Grand Total: ₹${order.grandTotal}*\n\nThank you for ordering with FISHVERSE!`;
  return `https://wa.me/?text=${encodeURIComponent(msg)}`;
}

export function InvoiceModal({
  order,
  shop,
  onClose,
}: {
  order: MarketplaceOrder | null;
  shop?: MarketplaceShop;
  onClose: () => void;
}) {
  if (!order) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Invoice ${order.invoiceNumber}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2942]/65 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-xl overflow-hidden rounded-3xl bg-white shadow-2xl ring-1 ring-slate-200 max-h-[92dvh] flex flex-col">
        <div className="flex items-center justify-between border-b border-slate-100 bg-[#0F2942] px-6 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="relative h-9 w-9 overflow-hidden rounded-xl ring-1 ring-white/25">
              <Image src="/images/fishverse-logo.jpg" alt="FISHVERSE" fill className="object-cover" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold">Invoice {order.invoiceNumber}</h2>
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
              </p>
            </div>
            <div className="text-right">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
                  order.paymentStatus === "PAID"
                    ? "bg-emerald-100 text-[#16A34A]"
                    : "bg-orange-100 text-[#FC8019]"
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {order.paymentStatus}
              </span>
              <p className="mt-1 text-[11px] text-slate-500">
                {new Date(order.createdAt).toLocaleString("en-IN")}
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-[#F8FAFC] p-4 ring-1 ring-slate-200/70 text-xs space-y-1">
            <p>
              <strong className="text-[#0F2942]">Customer:</strong> {order.customerName} (
              {order.customerPhone})
            </p>
            <p>
              <strong className="text-[#0F2942]">Delivery Address:</strong> {order.deliveryAddress}
            </p>
            <p className="text-[#16A34A] font-semibold">
              {order.isWalkIn
                ? "Counter Walk-in Purchase"
                : `Detected Google Maps ETA: ${order.detectedEtaMins} mins (${order.distanceKm} km) • ${order.deliverySlot}`}
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-500">
                  <th className="py-2">Fish Item</th>
                  <th className="py-2 text-right">Weight</th>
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
                        {item.waterType} • {item.cutStyle}
                      </p>
                    </td>
                    <td className="py-3 text-right font-mono">
                      {(item.weightGrams / 1000).toFixed(2)} kg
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
            {order.discountAmount > 0 && (
              <div className="flex justify-between text-[#16A34A] font-semibold">
                <span>Offer ({order.appliedOfferCode})</span>
                <span className="font-mono">-₹{order.discountAmount}</span>
              </div>
            )}
            <div className="flex justify-between text-slate-600">
              <span>Delivery Fee</span>
              <span className="font-mono">₹{order.deliveryFee}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>GST (Fresh Seafood 0%)</span>
              <span className="font-mono">₹{order.gstAmount}</span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-extrabold text-[#0F2942]">
              <span>Grand Total</span>
              <span className="font-mono">₹{order.grandTotal}</span>
            </div>
          </div>
        </div>

        <div className="border-t border-slate-100 bg-slate-50 px-6 py-4 flex flex-wrap gap-2 justify-end">
          <a
            href={formatWhatsAppBillUrl(order)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
          >
            <Share2 className="h-3.5 w-3.5" /> Share Bill on WhatsApp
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
  orders,
  shops,
  onOpenInvoice,
}: {
  open: boolean;
  onClose: () => void;
  orders: MarketplaceOrder[];
  shops: MarketplaceShop[];
  onOpenInvoice: (order: MarketplaceOrder) => void;
}) {
  if (!open) return null;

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
              My Bills &amp; Orders ({orders.length})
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

        <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-[#F8FAFC]">
          {orders.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500">
              No orders placed yet. Add fresh fish to your cart to generate your first bill!
            </p>
          ) : (
            orders.map((ord) => {
              const shop = shops.find((s) => s.id === ord.shopId);
              return (
                <div
                  key={ord.id}
                  className="rounded-2xl bg-white p-4 ring-1 ring-slate-200/80 shadow-sm space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-[#FC8019]">
                      {ord.invoiceNumber}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        ord.paymentStatus === "PAID"
                          ? "bg-emerald-100 text-[#16A34A]"
                          : "bg-orange-100 text-[#FC8019]"
                      }`}
                    >
                      {ord.paymentStatus}
                    </span>
                  </div>
                  <p className="font-display text-sm font-bold text-[#0F2942]">{ord.shopName}</p>
                  <p className="text-xs text-slate-600">
                    {ord.items.map((i) => `${i.name} (${i.weightGrams}g)`).join(", ")}
                  </p>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    <div>
                      <span className="font-mono text-sm font-extrabold text-[#0F2942]">
                        ₹{ord.grandTotal}
                      </span>
                      <span className="ml-2 text-[11px] font-semibold text-[#16A34A]">
                        {ord.orderStatus}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenInvoice(ord)}
                      className="rounded-xl bg-[#0F2942] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#193b5c] cursor-pointer"
                    >
                      View &amp; PDF Bill
                    </button>
                  </div>
                  {shop && (
                    <p className="text-[10px] text-slate-400">
                      ETA: {ord.detectedEtaMins} mins • {ord.deliverySlot}
                    </p>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
