"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  X,
  Tag,
  Copy,
  CheckCircle2,
  Share2,
  QrCode,
  Plus,
  Minus,
  Trash2,
  ArrowRight,
  Clock,
} from "lucide-react";
import type {
  MarketplaceOffer,
  MarketplaceOrder,
  MarketplaceProduct,
  MarketplaceShop,
} from "@/lib/marketplace-types";
import { calculateEtaAndFee } from "@/lib/marketplace-types";
import type { SelectedLocation } from "./LocationPickerModal";

export interface CartEntry {
  product: MarketplaceProduct;
  cutStyle: string;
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
  cart,
  shop,
  location,
  offers,
  selectedCoupon,
  onSelectCoupon,
  onUpdateWeight,
  onRemoveItem,
  onClearCart,
  onOrderCreated,
}: {
  open: boolean;
  onClose: () => void;
  cart: CartEntry[];
  shop?: MarketplaceShop;
  location: SelectedLocation;
  offers: MarketplaceOffer[];
  selectedCoupon: string;
  onSelectCoupon: (code: string) => void;
  onUpdateWeight: (productId: string, cutStyle: string, weightGrams: number) => void;
  onRemoveItem: (productId: string, cutStyle: string) => void;
  onClearCart: () => void;
  onOrderCreated: (order: MarketplaceOrder) => void;
}) {
  const [customerName, setCustomerName] = useState("Aravind Kumar");
  const [customerPhone, setCustomerPhone] = useState("+91 98401 55214");
  const [paymentMethod, setPaymentMethod] = useState<"PAYMENT_LINK" | "COD">("PAYMENT_LINK");
  const [showOffersModal, setShowOffersModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [paymentModalOrder, setPaymentModalOrder] = useState<MarketplaceOrder | null>(null);

  if (!open && !paymentModalOrder) return null;

  const subtotal = cart.reduce(
    (sum, item) => sum + Math.round((item.product.pricePerKg * item.weightGrams) / 1000),
    0
  );

  const etaInfo = shop
    ? calculateEtaAndFee(shop, location.lat, location.lng)
    : { distanceKm: 2.5, etaMins: 28, deliveryFee: 35 };

  const activeOffer = offers.find(
    (o) => o.active && o.couponCode.toUpperCase() === selectedCoupon.toUpperCase()
  );
  const discountAmount = computeOfferDiscount(activeOffer, subtotal, etaInfo.deliveryFee);
  const effectiveDelivery =
    activeOffer?.discountType === "free_delivery" && subtotal >= activeOffer.minBillAmount
      ? 0
      : etaInfo.deliveryFee;
  const grandTotal = Math.max(0, subtotal - discountAmount + effectiveDelivery);

  const handleCheckout = async () => {
    if (!shop || cart.length === 0) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/marketplace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_order",
          shopId: shop.id,
          customerName,
          customerPhone,
          deliveryAddress: location.address,
          userLat: location.lat,
          userLng: location.lng,
          deliverySlot: location.slot,
          couponCode: activeOffer ? activeOffer.couponCode : "",
          paymentMethod,
          paymentConfirmed: false,
          items: cart.map((c) => ({
            productId: c.product.id,
            cutStyle: c.cutStyle,
            weightGrams: c.weightGrams,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not place order.");
        return;
      }
      const order = data.order as MarketplaceOrder;
      onClearCart();
      if (paymentMethod === "PAYMENT_LINK") {
        setPaymentModalOrder(order);
        toast.success(`Payment link generated for ${order.invoiceNumber}`);
      } else {
        onOrderCreated(order);
        onClose();
        toast.success(`Order ${order.invoiceNumber} placed (Cash on Delivery)!`);
      }
    } catch {
      toast.error("Network error placing order.");
    } finally {
      setSubmitting(false);
    }
  };

  const confirmPaymentCompleted = async () => {
    if (!paymentModalOrder) return;
    try {
      await fetch("/api/marketplace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "confirm_payment",
          orderId: paymentModalOrder.id,
        }),
      });
      const paidOrder: MarketplaceOrder = {
        ...paymentModalOrder,
        paymentStatus: "PAID",
      };
      setPaymentModalOrder(null);
      onOrderCreated(paidOrder);
      onClose();
      toast.success(`Payment confirmed! Invoice ${paidOrder.invoiceNumber} ready.`);
    } catch {
      toast.error("Could not confirm payment.");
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
            <div className="flex items-center justify-between bg-white border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#0F2942]">
                  Your Catch Basket
                </h2>
                <p className="text-xs text-slate-500">
                  {shop ? `${shop.name} • ETA ${etaInfo.etaMins} mins` : "Select fresh fish"}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close cart"
                onClick={onClose}
                className="rounded-full bg-slate-100 p-2 text-slate-600 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {cart.length === 0 ? (
                <div className="rounded-3xl bg-white p-8 text-center ring-1 ring-slate-200 space-y-2">
                  <p className="font-display text-base font-bold text-[#0F2942]">
                    Your basket is empty
                  </p>
                  <p className="text-xs text-slate-500">
                    Tap ADD + on any Dam Fish or Sea Fish to get started.
                  </p>
                </div>
              ) : (
                <>
                  {/* Delivery Address & ETA Pill */}
                  <div className="rounded-2xl bg-white p-3.5 ring-1 ring-slate-200/80 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-bold text-[#0F2942] truncate">{location.label}</p>
                      <p className="text-[11px] text-slate-500 truncate">{location.address}</p>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-[#16A34A] shrink-0">
                      <Clock className="h-3 w-3" /> {etaInfo.etaMins}m
                    </span>
                  </div>

                  {/* Line Items */}
                  <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200/80 space-y-3">
                    {cart.map((item) => {
                      const lineTotal = Math.round(
                        (item.product.pricePerKg * item.weightGrams) / 1000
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
                              {item.cutStyle} • ₹{item.product.pricePerKg}/kg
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
                                className="px-2 py-1 text-[#16A34A] cursor-pointer"
                              >
                                <Minus className="h-3 w-3" />
                              </button>
                              <span className="px-1.5 font-mono text-xs font-bold text-[#16A34A]">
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
                                className="px-2 py-1 text-[#16A34A] cursor-pointer"
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-sm font-extrabold text-[#0F2942]">
                                ₹{lineTotal}
                              </span>
                              <button
                                type="button"
                                aria-label="Remove item"
                                onClick={() => onRemoveItem(item.product.id, item.cutStyle)}
                                className="text-slate-400 hover:text-rose-500 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Apply Offer / Coupon Card */}
                  <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200/80 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 text-xs font-bold text-[#0F2942]">
                        <Tag className="h-4 w-4 text-[#FC8019]" />
                        {activeOffer && discountAmount > 0
                          ? `Applied: ${activeOffer.couponCode} (-₹${discountAmount})`
                          : "Apply Early-Bird or Bill Offer"}
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowOffersModal((v) => !v)}
                        className="text-xs font-bold text-[#FC8019] hover:underline cursor-pointer"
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
                                  <span className="font-mono text-xs font-extrabold text-[#FC8019]">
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

                  {/* Customer Details & Payment Method */}
                  <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200/80 space-y-3">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Buyer &amp; Payment
                    </p>
                    <div className="grid grid-cols-2 gap-2.5">
                      <input
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Your Name"
                        className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-[#0F2942] ring-1 ring-slate-200"
                      />
                      <input
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="Phone / WhatsApp"
                        className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-[#0F2942] ring-1 ring-slate-200"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setPaymentMethod("PAYMENT_LINK")}
                        className={`rounded-xl p-2.5 text-left text-xs font-bold ring-1 cursor-pointer ${
                          paymentMethod === "PAYMENT_LINK"
                            ? "bg-orange-50 ring-[#FC8019] text-[#0F2942]"
                            : "bg-slate-50 ring-slate-200 text-slate-600"
                        }`}
                      >
                        Pay via Instant Payment Link
                      </button>
                      <button
                        type="button"
                        onClick={() => setPaymentMethod("COD")}
                        className={`rounded-xl p-2.5 text-left text-xs font-bold ring-1 cursor-pointer ${
                          paymentMethod === "COD"
                            ? "bg-emerald-50 ring-[#16A34A] text-[#0F2942]"
                            : "bg-slate-50 ring-slate-200 text-slate-600"
                        }`}
                      >
                        Cash on Delivery (COD)
                      </button>
                    </div>
                  </div>

                  {/* Bill Breakdown */}
                  <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200/80 space-y-1.5 text-xs">
                    <div className="flex justify-between text-slate-600">
                      <span>Item Total</span>
                      <span className="font-mono">₹{subtotal}</span>
                    </div>
                    {discountAmount > 0 && (
                      <div className="flex justify-between text-[#16A34A] font-semibold">
                        <span>Early-Bird / Offer Savings</span>
                        <span className="font-mono">-₹{discountAmount}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-slate-600">
                      <span>Delivery Fee ({etaInfo.distanceKm} km)</span>
                      <span className="font-mono">
                        {effectiveDelivery === 0 ? "FREE" : `₹${effectiveDelivery}`}
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-slate-100 pt-2 text-base font-extrabold text-[#0F2942]">
                      <span>To Pay</span>
                      <span className="font-mono">₹{grandTotal}</span>
                    </div>
                  </div>
                </>
              )}
            </div>

            {cart.length > 0 && (
              <div className="bg-white border-t border-slate-200 p-4">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleCheckout}
                  className="w-full flex items-center justify-center gap-2 rounded-2xl bg-[#FC8019] hover:bg-[#e5700e] py-3.5 text-sm font-extrabold text-white shadow-lg transition-colors cursor-pointer"
                >
                  <span>
                    {submitting
                      ? "Generating Bill..."
                      : paymentMethod === "PAYMENT_LINK"
                      ? `Generate Payment Link • ₹${grandTotal}`
                      : `Place COD Order & Bill • ₹${grandTotal}`}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Instant Payment Link & UPI QR Modal */}
      {paymentModalOrder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Instant Payment Link"
          className="fixed inset-0 z-[60] flex items-center justify-center bg-[#0F2942]/70 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-5 text-center">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold text-[#FC8019]">
                {paymentModalOrder.invoiceNumber}
              </span>
              <button
                type="button"
                aria-label="Close payment link modal"
                onClick={() => {
                  const ord = paymentModalOrder;
                  setPaymentModalOrder(null);
                  onOrderCreated(ord);
                  onClose();
                }}
                className="rounded-full bg-slate-100 p-1.5 text-slate-600 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <h3 className="font-display text-xl font-bold text-[#0F2942]">
                Instant Payment Link Ready
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Scan UPI QR or share link to pay{" "}
                <strong className="text-[#0F2942]">₹{paymentModalOrder.grandTotal}</strong> to{" "}
                {paymentModalOrder.shopName}
              </p>
            </div>

            <div className="mx-auto flex h-44 w-44 items-center justify-center rounded-2xl bg-[#F8FAFC] ring-1 ring-slate-200 p-4">
              <QrCode className="h-36 w-36 text-[#0F2942]" />
            </div>

            <div className="rounded-xl bg-slate-50 p-2.5 text-[11px] font-mono text-slate-600 truncate ring-1 ring-slate-200">
              {paymentModalOrder.paymentLinkUrl}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(paymentModalOrder.paymentLinkUrl);
                  toast.success("Payment link copied!");
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 py-2.5 text-xs font-bold text-[#0F2942] hover:bg-slate-200 cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5" /> Copy Payment Link
              </button>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(
                  `Pay ₹${paymentModalOrder.grandTotal} for ${paymentModalOrder.shopName} Invoice ${paymentModalOrder.invoiceNumber}: ${paymentModalOrder.paymentLinkUrl}`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
              >
                <Share2 className="h-3.5 w-3.5" /> WhatsApp Link
              </a>
            </div>

            <button
              type="button"
              onClick={confirmPaymentCompleted}
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#16A34A] py-3 text-sm font-bold text-white hover:bg-emerald-700 cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" /> Confirm Payment Completed &amp; Get Bill
            </button>
          </div>
        </div>
      )}
    </>
  );
}
