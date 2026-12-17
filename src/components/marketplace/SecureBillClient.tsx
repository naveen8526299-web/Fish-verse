"use client";

import Link from "next/link";
import { Download, Share2, MessageCircle, ArrowLeft, CheckCircle2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import type { MarketplaceOrder, MarketplaceShop } from "@/lib/marketplace-types";
import { formatWhatsAppBillUrl, printOrDownloadBill, shareOrderBill } from "./InvoiceAndBillsModal";

export function SecureBillClient({
  order,
  shop,
  billUrl,
}: {
  order: MarketplaceOrder;
  shop?: MarketplaceShop;
  billUrl: string;
}) {
  const waHref = formatWhatsAppBillUrl(order, true, billUrl);

  const handleShare = async () => {
    const res = await shareOrderBill(order, shop, billUrl);
    if (res === "copied") {
      toast.success("Bill summary and secure link copied!");
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F2942] px-4 py-6 sm:py-10">
      <div className="mx-auto max-w-2xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-white px-4 py-2 text-base font-bold text-[#0F2942] ring-1 ring-slate-200 hover:bg-slate-50"
          >
            <ArrowLeft className="h-5 w-5" /> Back to FISHVERSE
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3.5 py-1.5 text-sm font-bold text-[#15803D] ring-1 ring-emerald-200">
            <ShieldCheck className="h-4 w-4" /> Verified Digital Bill
          </span>
        </div>

        <article className="rounded-3xl bg-white p-6 sm:p-8 ring-1 ring-slate-200 shadow-lg space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
            <div className="space-y-1">
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0F2942]">
                {order.shopName}
              </h1>
              <p className="text-base text-slate-600">{shop?.address || "Chennai, Tamil Nadu"}</p>
              <p className="text-sm font-semibold text-slate-600">
                {shop?.phone ? `Phone: ${shop.phone}` : ""}
                {shop?.fssaiNumber ? ` • FSSAI: ${shop.fssaiNumber}` : ""}
                {shop?.gstNumber ? ` • GST: ${shop.gstNumber}` : ""}
              </p>
            </div>
            <div className="text-left sm:text-right space-y-1">
              <p className="font-mono text-lg font-extrabold text-[#C2410C]">
                {order.invoiceNumber}
              </p>
              <p className="text-sm text-slate-600">
                {new Date(order.createdAt).toLocaleString("en-IN")}
              </p>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-sm font-extrabold text-[#15803D]">
                <CheckCircle2 className="h-4 w-4" /> {order.paymentStatus}
              </span>
            </div>
          </div>

          <div className="rounded-2xl bg-[#F8FAFC] p-4 ring-1 ring-slate-200 space-y-1 text-base">
            <p>
              <strong>Customer:</strong> {order.customerName}
            </p>
            <p>
              <strong>Phone:</strong> {order.customerPhone}
            </p>
            <p>
              <strong>Type:</strong> {order.orderType}
            </p>
            <p>
              <strong>Address:</strong> {order.deliveryAddress}
            </p>
          </div>

          <div className="space-y-3">
            <h2 className="font-display text-lg font-extrabold text-[#0F2942]">
              Items Ordered ({order.items.length})
            </h2>
            <div className="divide-y divide-slate-200 rounded-2xl border border-slate-200 overflow-hidden">
              {order.items.map((item, idx) => (
                <div
                  key={`${item.productId}-${idx}`}
                  className="flex items-center justify-between gap-4 bg-white p-4 text-base"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-[#0F2942]">{item.name}</p>
                    <p className="text-sm text-slate-600">
                      {(item.weightGrams / 1000).toFixed(2)} kg • {item.cutStyle} • ₹
                      {item.ratePerKg}/kg
                    </p>
                  </div>
                  <p className="font-mono text-lg font-extrabold text-[#0F2942] shrink-0">
                    ₹{item.lineTotal}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-[#F8FAFC] p-4 ring-1 ring-slate-200 space-y-2 text-base">
            <div className="flex justify-between">
              <span className="text-slate-600">Subtotal</span>
              <span className="font-mono font-bold">₹{order.subtotal}</span>
            </div>
            {order.discountAmount > 0 && (
              <div className="flex justify-between text-[#15803D] font-bold">
                <span>Discount</span>
                <span className="font-mono">-₹{order.discountAmount}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-slate-600">Delivery</span>
              <span className="font-mono font-bold">
                {order.deliveryFee === 0 ? "FREE" : `₹${order.deliveryFee}`}
              </span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-3 text-xl font-extrabold text-[#0F2942]">
              <span>Grand Total</span>
              <span className="font-mono">₹{order.grandTotal}</span>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3 pt-2">
            <button
              type="button"
              onClick={() => printOrDownloadBill(order, shop)}
              className="min-h-[52px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#0F2942] px-4 py-3 text-base font-extrabold text-white hover:bg-[#163a5c] cursor-pointer"
            >
              <Download className="h-5 w-5" /> Download PDF
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="min-h-[52px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#C2410C] px-4 py-3 text-base font-extrabold text-white hover:bg-[#9A3412] cursor-pointer"
            >
              <Share2 className="h-5 w-5" /> Share
            </button>
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[52px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#15803D] px-4 py-3 text-base font-extrabold text-white hover:bg-[#166534]"
            >
              <MessageCircle className="h-5 w-5" /> WhatsApp
            </a>
          </div>
        </article>
      </div>
    </div>
  );
}
