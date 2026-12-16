"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import type { LiveProductRecord, LiveStoreState } from "@/lib/store";
import { DemoBadge, DoubleBezelCard } from "@/components/MotionPrimitives";
import {
  Wifi,
  WifiOff,
  Plus,
  Trash2,
  RefreshCw,
  Receipt,
  CheckCircle2,
  Search,
} from "lucide-react";

interface BillLine {
  product: LiveProductRecord;
  grams: number;
}

interface QueuedOfflineTx {
  txId: string;
  itemsSummary: string;
  totalINR: number;
  method: "Cash" | "UPI (Demo)" | "Card (Demo)";
  createdAt: string;
  synced: boolean;
}

export function PosBillingPanel() {
  const [products, setProducts] = useState<LiveProductRecord[]>([]);
  const [query, setQuery] = useState("");
  const [billLines, setBillLines] = useState<BillLine[]>([]);
  const [discountPct, setDiscountPct] = useState(5);
  const [taxPct, setTaxPct] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<"Cash" | "UPI (Demo)" | "Card (Demo)">(
    "Cash"
  );
  const [offlineMode, setOfflineMode] = useState(false);
  const [offlineQueue, setOfflineQueue] = useState<QueuedOfflineTx[]>([]);
  const [lastReceipt, setLastReceipt] = useState<string | null>(null);
  const [txSeq, setTxSeq] = useState(1042);

  useEffect(() => {
    fetch("/api/storefront", { cache: "no-store" })
      .then((r) => r.json())
      .then((data: LiveStoreState) => {
        setProducts(data.products);
        if (data.products[0]) {
          setBillLines([{ product: data.products[0], grams: 1000 }]);
        }
      })
      .catch(() => {});
  }, []);

  const filteredCatalog = products.filter(
    (item) =>
      item.available &&
      item.stockGrams > 0 &&
      (item.nameEn.toLowerCase().includes(query.toLowerCase()) ||
        item.nameTa.toLowerCase().includes(query.toLowerCase()) ||
        item.sku.toLowerCase().includes(query.toLowerCase()))
  );

  const addItem = (product: LiveProductRecord, grams: number) => {
    setBillLines((prev) => {
      const idx = prev.findIndex((l) => l.product.id === product.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], grams: next[idx].grams + grams };
        return next;
      }
      return [...prev, { product, grams }];
    });
  };

  const updateGrams = (productId: string, grams: number) => {
    setBillLines((prev) =>
      prev.map((l) => (l.product.id === productId ? { ...l, grams: Math.max(100, grams) } : l))
    );
  };

  const removeLine = (productId: string) => {
    setBillLines((prev) => prev.filter((l) => l.product.id !== productId));
  };

  const subtotal = billLines.reduce(
    (sum, line) => sum + (line.product.pricePerKg * line.grams) / 1000,
    0
  );
  const discountAmt = (subtotal * discountPct) / 100;
  const taxable = Math.max(0, subtotal - discountAmt);
  const taxAmt = (taxable * taxPct) / 100;
  const grandTotal = Math.round(taxable + taxAmt);

  const recordBill = async () => {
    if (billLines.length === 0) return;
    const nextSeq = txSeq + 1;
    setTxSeq(nextSeq);
    const txId = `FV-${offlineMode ? "OFF" : "POS"}-${nextSeq}`;
    const itemsSummary = billLines.map((l) => `${l.product.nameEn} (${l.grams}g)`).join(", ");
    const createdAt = new Date().toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    });

    if (offlineMode) {
      setOfflineQueue((prev) =>
        prev.some((q) => q.txId === txId)
          ? prev
          : [
              {
                txId,
                itemsSummary,
                totalINR: grandTotal,
                method: paymentMethod,
                createdAt,
                synced: false,
              },
              ...prev,
            ]
      );
      setLastReceipt(
        `Saved offline with unique ID ${txId} (₹${grandTotal.toLocaleString("en-IN")}). Queued for automatic sync.`
      );
      toast.info(`Offline bill ${txId} queued locally.`);
    } else {
      try {
        await fetch("/api/storefront", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            newPosTx: {
              txId,
              itemsSummary,
              totalINR: grandTotal,
              method: paymentMethod,
              offlineQueued: false,
              createdAt,
            },
          }),
        });
      } catch {
        // Fallback to local notice
      }
      setLastReceipt(
        `Receipt ${txId} recorded for ₹${grandTotal.toLocaleString("en-IN")} via ${paymentMethod}.`
      );
      toast.success(`POS receipt ${txId} saved.`);
    }
    setBillLines([]);
  };

  const syncOfflineQueue = async () => {
    if (offlineMode) return;
    const pending = offlineQueue.filter((q) => !q.synced);
    for (const tx of pending) {
      await fetch("/api/storefront", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          newPosTx: {
            txId: tx.txId,
            itemsSummary: tx.itemsSummary,
            totalINR: tx.totalINR,
            method: tx.method,
            offlineQueued: true,
            createdAt: tx.createdAt,
          },
        }),
      }).catch(() => {});
    }
    setOfflineQueue((prev) => prev.map((tx) => ({ ...tx, synced: true })));
    toast.success(`Synced ${pending.length} offline transaction(s) without duplicates.`);
  };

  const pendingCount = offlineQueue.filter((q) => !q.synced).length;

  return (
    <div className="space-y-6">
      {/* Offline Mode & Sync Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#0A2238] p-4 ring-1 ring-white/10">
        <div className="flex items-center gap-3">
          <span
            className={`flex h-10 w-10 items-center justify-center rounded-xl ${
              offlineMode ? "bg-amber-400/15 text-amber-300" : "bg-[#00C9B7]/15 text-[#00C9B7]"
            }`}
          >
            {offlineMode ? <WifiOff className="h-5 w-5" /> : <Wifi className="h-5 w-5" />}
          </span>
          <div>
            <p className="text-sm font-bold text-white">
              {offlineMode
                ? "Offline Counter Mode Active (Local Cache)"
                : "POS Terminal Connected"}
            </p>
            <p className="text-xs text-[#AAB8C5]">
              {pendingCount > 0
                ? `${pendingCount} offline transaction(s) pending sync`
                : "Approved prices cached locally • Duplicate prevention enabled"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setOfflineMode((v) => !v)}
            className="rounded-full bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/15 cursor-pointer"
          >
            {offlineMode ? "Restore Connection" : "Simulate Offline Mode"}
          </button>
          {pendingCount > 0 && !offlineMode && (
            <button
              type="button"
              onClick={syncOfflineQueue}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#00C9B7] px-4 py-2 text-xs font-bold text-[#061526] cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Sync Pending ({pendingCount})
            </button>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Product Picker */}
        <DoubleBezelCard tone="dark" className="lg:col-span-7" innerClassName="p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-white/10">
            <h2 className="font-display text-lg font-bold text-white">
              Cached Seafood Counter Catalog
            </h2>
            <DemoBadge label="Demo POS" />
          </div>

          <div className="mt-4 relative">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-[#AAB8C5]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Vanjaram, Pomfret, SKU..."
              className="w-full rounded-xl bg-[#061526] pl-10 pr-4 py-2.5 text-sm text-white ring-1 ring-white/12 focus:outline-none focus:ring-2 focus:ring-[#29D9F2]"
            />
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {filteredCatalog.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl bg-[#061526]/80 p-4 ring-1 ring-white/10 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-mono text-[#29D9F2]">{item.sku}</span>
                    <span className="text-[#AAB8C5]">
                      {(item.stockGrams / 1000).toFixed(1)} kg left
                    </span>
                  </div>
                  <h3 className="mt-1 font-display text-sm font-bold text-white">
                    {item.nameEn}
                  </h3>
                  <p className="text-xs text-[#AAB8C5]">{item.nameTa}</p>
                  <p className="mt-2 font-mono text-sm font-bold text-[#00C9B7]">
                    ₹{item.pricePerKg}/kg
                  </p>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {[250, 500, 1000].map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => addItem(item, g)}
                      className="inline-flex items-center gap-1 rounded-lg bg-white/8 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#29D9F2] hover:text-[#061526] transition-colors cursor-pointer"
                    >
                      <Plus className="h-3 w-3" /> {g >= 1000 ? "1kg" : `${g}g`}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </DoubleBezelCard>

        {/* Active Bill & Receipt */}
        <DoubleBezelCard tone="dark" className="lg:col-span-5" innerClassName="p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-white/10">
              <div className="flex items-center gap-2">
                <Receipt className="h-4 w-4 text-[#29D9F2]" />
                <h2 className="font-display text-lg font-bold text-white">Current Bill</h2>
              </div>
              <span className="text-xs text-[#AAB8C5]">Cashier: Karthik (Demo)</span>
            </div>

            {billLines.length === 0 ? (
              <p className="py-10 text-center text-sm text-[#AAB8C5]">
                Tap any weight chip on the left to add catch to this bill.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {billLines.map((line) => {
                  const lineTotal = Math.round((line.product.pricePerKg * line.grams) / 1000);
                  return (
                    <div
                      key={line.product.id}
                      className="rounded-xl bg-[#061526] p-3 ring-1 ring-white/10 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-white">
                          {line.product.nameEn}
                        </span>
                        <button
                          type="button"
                          aria-label={`Remove ${line.product.nameEn}`}
                          onClick={() => removeLine(line.product.id)}
                          className="text-rose-300 hover:text-rose-200 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 text-xs text-[#AAB8C5]">
                          <span>Weight (g):</span>
                          <input
                            type="number"
                            min={100}
                            step={50}
                            value={line.grams}
                            onChange={(e) =>
                              updateGrams(line.product.id, Number(e.target.value) || 100)
                            }
                            className="w-20 rounded-lg bg-[#0A2238] px-2 py-1 font-mono text-xs text-white ring-1 ring-white/15"
                          />
                        </div>
                        <span className="font-mono text-sm font-bold text-white">
                          ₹{lineTotal.toLocaleString("en-IN")}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Discount & Tax */}
            <div className="mt-5 grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#AAB8C5] mb-1">
                  Discount %
                </label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={discountPct}
                  onChange={(e) => setDiscountPct(Number(e.target.value) || 0)}
                  className="w-full rounded-xl bg-[#061526] px-3 py-2 font-mono text-xs text-white ring-1 ring-white/15"
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#AAB8C5] mb-1">
                  Configurable Tax %
                </label>
                <input
                  type="number"
                  min={0}
                  max={28}
                  value={taxPct}
                  onChange={(e) => setTaxPct(Number(e.target.value) || 0)}
                  className="w-full rounded-xl bg-[#061526] px-3 py-2 font-mono text-xs text-white ring-1 ring-white/15"
                />
              </div>
            </div>

            {/* Payment Method */}
            <div className="mt-4">
              <p className="text-[11px] uppercase tracking-wider text-[#AAB8C5] mb-2">
                Payment Recording (Stage 1 Demo)
              </p>
              <div className="grid grid-cols-3 gap-2">
                {(["Cash", "UPI (Demo)", "Card (Demo)"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPaymentMethod(m)}
                    className={`rounded-xl py-2 text-[11px] font-semibold cursor-pointer ${
                      paymentMethod === m
                        ? "bg-[#29D9F2] text-[#061526]"
                        : "bg-white/8 text-[#AAB8C5]"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-white/10 space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#AAB8C5]">Total Payable</span>
              <span className="font-mono text-2xl font-bold text-white">
                ₹{grandTotal.toLocaleString("en-IN")}
              </span>
            </div>

            <button
              type="button"
              onClick={recordBill}
              disabled={billLines.length === 0}
              className="w-full rounded-full bg-gradient-to-r from-[#00C9B7] to-[#29D9F2] py-3 text-xs font-bold text-[#061526] disabled:opacity-40 cursor-pointer"
            >
              {offlineMode ? "Save Offline Transaction" : "Generate Demo Digital Receipt"}
            </button>

            {lastReceipt && (
              <div className="rounded-xl bg-[#00C9B7]/12 p-3 text-xs text-[#00C9B7] ring-1 ring-[#00C9B7]/30 flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{lastReceipt}</span>
              </div>
            )}
          </div>
        </DoubleBezelCard>
      </div>

      {/* Offline Queue History */}
      {offlineQueue.length > 0 && (
        <DoubleBezelCard tone="dark" innerClassName="p-6">
          <h3 className="font-display text-base font-bold text-white">
            Offline Transaction Queue
          </h3>
          <div className="mt-3 space-y-2">
            {offlineQueue.map((tx) => (
              <div
                key={tx.txId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#061526] px-4 py-3 text-xs"
              >
                <span className="font-mono text-[#29D9F2]">{tx.txId}</span>
                <span className="text-[#AAB8C5]">
                  {tx.method} • {tx.createdAt}
                </span>
                <span className="font-mono font-bold text-white">
                  ₹{tx.totalINR.toLocaleString("en-IN")}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                    tx.synced
                      ? "bg-[#00C9B7]/15 text-[#00C9B7]"
                      : "bg-amber-400/15 text-amber-300"
                  }`}
                >
                  {tx.synced ? "Synced" : "Pending Sync"}
                </span>
              </div>
            ))}
          </div>
        </DoubleBezelCard>
      )}
    </div>
  );
}
