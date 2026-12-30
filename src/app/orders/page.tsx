"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  ExternalLink,
  LogOut,
  MessageCircle,
  Package,
  Phone,
  RefreshCw,
  ShieldAlert,
  Store,
} from "lucide-react";
import {
  CustomerAuthPanel,
  type AuthenticatedCustomerInfo,
} from "@/components/auth/CustomerAuthPanel";
import type { MarketplaceOrder, MarketplaceShop } from "@/lib/marketplace-types";
import { buildTelHref, buildWhatsAppHref, formatIndianPhone } from "@/lib/phone";

const DELIVERY_STEPS = [
  "Order Received",
  "Cleaning & Cutting",
  "Sealed & Ready",
  "Out for Delivery",
  "Delivered",
];

const PICKUP_STEPS = [
  "Order Received",
  "Cleaning & Cutting",
  "Sealed & Ready",
  "Ready for Pickup",
  "Picked Up",
];

export default function CustomerOrdersPage() {
  const [customer, setCustomer] = useState<AuthenticatedCustomerInfo | null>(null);
  const [orders, setOrders] = useState<MarketplaceOrder[]>([]);
  const [shops, setShops] = useState<MarketplaceShop[]>([]);
  const [loading, setLoading] = useState(true);
  const [invoiceSearch, setInvoiceSearch] = useState("");
  const [filterTab, setFilterTab] = useState<"all" | "active" | "past">("all");

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const [authRes, mpRes] = await Promise.all([
        fetch("/api/auth/otp", { cache: "no-store" }),
        fetch("/api/marketplace", { cache: "no-store" }),
      ]);
      if (authRes.ok) {
        const ad = await authRes.json();
        setCustomer(ad?.customer || null);
      }
      if (mpRes.ok) {
        const md = await mpRes.json();
        setOrders(Array.isArray(md.orders) ? md.orders : []);
        setShops(Array.isArray(md.shops) ? md.shops : []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOrders();
    const id = window.setInterval(() => void loadOrders(), 30000);
    return () => window.clearInterval(id);
  }, [loadOrders]);

  const isClosedOrder = (o: MarketplaceOrder) =>
    o.orderStatus === "Delivered" ||
    o.orderStatus === "Picked Up" ||
    o.orderStatus === "Cancelled" ||
    o.orderStatus === "Rejected";

  const filteredOrders = orders.filter((o) => {
    if (filterTab === "active" && isClosedOrder(o)) return false;
    if (filterTab === "past" && !isClosedOrder(o)) return false;
    return true;
  });

  const activeCount = orders.filter((o) => !isClosedOrder(o)).length;
  const pastCount = orders.filter((o) => isClosedOrder(o)).length;

  return (
    <div className="min-h-screen bg-[#F8F7F2] text-[#102B2E] pb-16">
      <header className="sticky top-0 z-30 border-b border-[#DCE3DD] bg-[#F8F7F2]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-white px-3.5 text-sm font-bold text-[#102B2E] ring-1 ring-[#DCE3DD]"
          >
            <ArrowLeft className="h-4 w-4" /> Storefront
          </Link>
          <h1 className="font-serif text-lg sm:text-xl font-semibold text-[#102B2E]">
            My Orders &amp; Status
          </h1>
          <button
            type="button"
            onClick={() => void loadOrders()}
            aria-label="Refresh orders"
            className="min-h-[44px] min-w-[44px] rounded-full bg-white flex items-center justify-center ring-1 ring-[#DCE3DD] cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-6 space-y-6">
        {/* Account Banner or Inline Auth */}
        {!customer?.signedIn ? (
          <div className="rounded-3xl bg-white p-5 sm:p-6 ring-1 ring-[#DCE3DD] shadow-xs space-y-4">
            <div className="space-y-1">
              <h2 className="font-serif text-xl font-semibold text-[#102B2E]">
                Sign in or create your account to see all orders
              </h2>
              <p className="text-xs text-[#2E4649]">
                Track live order status and view previous orders &amp; bills anytime from any phone.
              </p>
            </div>
            <CustomerAuthPanel
              defaultTab="signup"
              onSuccess={(next) => {
                setCustomer(next);
                void loadOrders();
              }}
            />
            <div className="pt-3 border-t border-[#DCE3DD] space-y-2">
              <p className="text-xs font-bold text-[#2E4649]">
                Ordered as a guest? Track directly by invoice number:
              </p>
              <div className="flex gap-2">
                <input
                  value={invoiceSearch}
                  onChange={(e) => setInvoiceSearch(e.target.value.toUpperCase())}
                  placeholder="e.g. FF-INV-261229-ABC123"
                  className="flex-1 min-h-[44px] rounded-xl bg-[#F8F7F2] px-3.5 text-sm font-mono ring-1 ring-[#DCE3DD]"
                />
                <Link
                  href={
                    invoiceSearch.trim()
                      ? `/track/${encodeURIComponent(invoiceSearch.trim())}`
                      : "#"
                  }
                  className="inline-flex min-h-[44px] items-center rounded-xl bg-[#102B2E] px-4 text-xs font-extrabold text-white"
                >
                  Track
                </Link>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-3xl bg-[#E7EFE9] p-4 sm:p-5 ring-1 ring-[#DCE3DD] flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-base font-extrabold text-[#102B2E]">
                {customer.name || "FissoFish Customer"}
              </p>
              <p className="text-xs text-[#2E4649] font-mono">
                {[customer.email, customer.phone ? formatIndianPhone(customer.phone) : null]
                  .filter(Boolean)
                  .join(" • ")}
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                await fetch("/api/auth/otp", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ action: "logout_customer" }),
                });
                setCustomer(null);
                setOrders([]);
              }}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-white px-4 text-xs font-bold text-rose-700 ring-1 ring-rose-200 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </button>
          </div>
        )}

        {/* Cancellation Policy Notice */}
        <div className="rounded-2xl bg-amber-50 p-3.5 ring-1 ring-amber-200 text-xs text-amber-950 flex items-start gap-2.5">
          <ShieldAlert className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
          <span>
            <strong>Cancellation Policy:</strong> Only the <strong>shop owner</strong> can cancel an order after entering a valid reason. If you need to change or cancel your order, call the shop directly using the <strong>Call Shop</strong> button on your order card.
          </span>
        </div>

        {/* Orders Filter Tabs */}
        {orders.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: "all", label: `All Orders (${orders.length})` },
                { id: "active", label: `Active (${activeCount})` },
                { id: "past", label: `Previous (${pastCount})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setFilterTab(t.id)}
                className={`min-h-[44px] rounded-full px-4 text-xs font-extrabold cursor-pointer ${
                  filterTab === t.id
                    ? "bg-[#102B2E] text-white"
                    : "bg-white text-[#2E4649] ring-1 ring-[#DCE3DD]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}

        {/* Orders List */}
        {!customer?.signedIn ? null : loading && orders.length === 0 ? (
          <div className="rounded-3xl bg-white p-10 text-center text-sm text-[#2E4649] ring-1 ring-[#DCE3DD]">
            Loading your orders...
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="rounded-3xl bg-white p-10 text-center space-y-3 ring-1 ring-[#DCE3DD]">
            <Package className="h-8 w-8 text-[#205651] mx-auto" />
            <p className="font-serif text-lg font-semibold text-[#102B2E]">
              No orders found yet
            </p>
            <p className="text-xs text-[#2E4649]">
              Orders placed while signed in appear here automatically with live status and bills.
            </p>
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center rounded-full bg-[#205651] px-5 text-xs font-extrabold text-white"
            >
              Browse Fresh Catch →
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredOrders.map((ord) => {
              const shop = shops.find((s) => s.id === ord.shopId);
              const shopPhone =
                ord.shopCarePhoneSnapshot || shop?.customerCarePhone || shop?.phone || "";
              const shopWa =
                ord.shopCareWhatsappSnapshot || shop?.customerCareWhatsapp || shopPhone;
              const isCancelled =
                ord.orderStatus === "Cancelled" || ord.orderStatus === "Rejected";
              const steps =
                ord.orderType === "Pickup" || ord.fulfillmentType === "pickup"
                  ? PICKUP_STEPS
                  : DELIVERY_STEPS;
              const activeStepIdx = Math.max(0, steps.indexOf(ord.orderStatus));

              return (
                <article
                  key={ord.id}
                  className="rounded-3xl bg-white p-4 sm:p-5 ring-1 ring-[#DCE3DD] shadow-xs space-y-3.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <p className="font-mono text-xs font-bold text-[#205651]">
                        {ord.invoiceNumber} • {ord.orderType}
                      </p>
                      <h3 className="font-serif text-lg font-semibold text-[#102B2E] flex items-center gap-1.5">
                        <Store className="h-4 w-4 text-[#205651]" /> {ord.shopName}
                      </h3>
                      <p className="text-xs text-[#2E4649] flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        {new Date(ord.createdAt).toLocaleString("en-IN", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                        {ord.slotLabel ? ` • ${ord.slotLabel}` : ""}
                      </p>
                    </div>
                    <div className="text-right">
                      <span
                        className={`inline-block rounded-full px-3 py-1 text-xs font-extrabold ${
                          isCancelled
                            ? "bg-rose-100 text-rose-800"
                            : ord.orderStatus === "Delivered" || ord.orderStatus === "Picked Up"
                            ? "bg-emerald-100 text-emerald-900"
                            : "bg-[#E7EFE9] text-[#205651]"
                        }`}
                      >
                        {ord.orderStatus}
                      </span>
                      <p className="mt-1 font-mono text-base font-extrabold text-[#102B2E]">
                        ₹{ord.grandTotal}
                      </p>
                    </div>
                  </div>

                  {/* Cancellation Reason (if cancelled by shop owner / admin) */}
                  {isCancelled && (
                    <div className="rounded-2xl bg-rose-50 p-3 ring-1 ring-rose-200 text-xs text-rose-900 space-y-0.5">
                      <p className="font-extrabold">
                        Cancelled by {ord.cancelledByRole === "ADMIN" ? "Admin" : "Shop Owner"}
                        {ord.cancelledAt
                          ? ` • ${new Date(ord.cancelledAt).toLocaleString("en-IN")}`
                          : ""}
                      </p>
                      <p>
                        Reason: {ord.cancellationReason || ord.rejectionReason || "Contact shop for details."}
                      </p>
                    </div>
                  )}

                  {/* Step Progress Bar (Active / Completed Orders) */}
                  {!isCancelled && (
                    <div className="flex items-center gap-1 overflow-x-auto py-1">
                      {steps.map((step, idx) => {
                        const done = idx <= activeStepIdx;
                        return (
                          <div
                            key={step}
                            className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold shrink-0 ${
                              done
                                ? "bg-[#205651] text-white"
                                : "bg-[#F8F7F2] text-[#2E4649] ring-1 ring-[#DCE3DD]"
                            }`}
                          >
                            {done && <CheckCircle2 className="h-3 w-3" />}
                            {step}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Items Summary */}
                  <div className="rounded-2xl bg-[#F8F7F2] p-3 text-xs space-y-1">
                    {ord.items.map((it, idx) => (
                      <div key={idx} className="flex justify-between gap-2">
                        <span className="font-semibold text-[#102B2E]">
                          {it.name}
                          {it.cutStyle ? ` (${it.cutStyle})` : ""} •{" "}
                          {it.weightGrams >= 1000
                            ? `${(it.weightGrams / 1000).toFixed(2)}kg`
                            : `${it.weightGrams}g`}
                        </span>
                        <span className="font-mono font-bold text-[#102B2E]">₹{it.lineTotal}</span>
                      </div>
                    ))}
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap gap-2">
                    <Link
                      href={`/track/${encodeURIComponent(ord.invoiceNumber)}`}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#102B2E] px-4 text-xs font-extrabold text-white"
                    >
                      Live Track <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                    <Link
                      href={`/bill/${encodeURIComponent(ord.invoiceNumber)}${
                        ord.billToken ? `?t=${encodeURIComponent(ord.billToken)}` : ""
                      }`}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#E7EFE9] px-4 text-xs font-extrabold text-[#205651] ring-1 ring-[#DCE3DD]"
                    >
                      View Bill
                    </Link>
                    {buildTelHref(shopPhone) && (
                      <a
                        href={buildTelHref(shopPhone)}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-white px-4 text-xs font-bold text-[#102B2E] ring-1 ring-[#DCE3DD]"
                      >
                        <Phone className="h-3.5 w-3.5" /> Call Shop
                      </a>
                    )}
                    {buildWhatsAppHref(
                      shopWa,
                      `Hi ${ord.shopName}, regarding my order ${ord.invoiceNumber}.`
                    ) && (
                      <a
                        href={buildWhatsAppHref(
                          shopWa,
                          `Hi ${ord.shopName}, regarding my order ${ord.invoiceNumber}.`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-50 px-4 text-xs font-bold text-emerald-900 ring-1 ring-emerald-200"
                      >
                        <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                      </a>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
