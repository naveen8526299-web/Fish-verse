"use client";

import React, { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Copy,
  Plus,
  Printer,
  Trash2,
  Wallet,
} from "lucide-react";
import type { MarketplaceOrder, MarketplaceProduct, MarketplaceShop } from "@/lib/marketplace-types";
import {
  computeTomorrowTokenPlan,
  createDefaultShopSlots,
  getIstTodayAndTomorrowIso,
  type ShopTimeSlot,
  type SlotDayType,
  type SlotPeriodBucket,
  type TomorrowPaymentMode,
  type TomorrowTokenType,
} from "@/lib/time-slots";
import { formatTime12h } from "@/lib/shop-availability";

export function OwnerSlotsAndTokenSettingsTab({
  shop,
  onSaved,
}: {
  shop?: MarketplaceShop;
  onSaved: (nextShops: MarketplaceShop[]) => void;
}) {
  const [allowDelivery, setAllowDelivery] = useState(shop?.allowDelivery ?? true);
  const [allowPickup, setAllowPickup] = useState(shop?.allowPickup ?? true);
  const [allowTomorrow, setAllowTomorrow] = useState(shop?.allowTomorrowPreorder ?? true);
  const [allowClosedPreorder, setAllowClosedPreorder] = useState(
    shop?.allowPreorderWhenClosed ?? true
  );
  const [slotCutoffMinutes, setSlotCutoffMinutes] = useState(shop?.slotCutoffMinutes ?? 45);
  const [tomorrowCutoff, setTomorrowCutoff] = useState(shop?.tomorrowBookingCutoffTime || "");
  const [pickupInstructions, setPickupInstructions] = useState(shop?.pickupInstructions || "");

  const [paymentMode, setPaymentMode] = useState<TomorrowPaymentMode>(
    shop?.tomorrowPaymentMode || "cod_allowed"
  );
  const [tokenType, setTokenType] = useState<TomorrowTokenType>(
    shop?.tomorrowTokenType || "percent"
  );
  const [tokenValue, setTokenValue] = useState(shop?.tomorrowTokenValue ?? 30);
  const [tokenMin, setTokenMin] = useState(shop?.tomorrowTokenMinAmount ?? 50);
  const [tokenMax, setTokenMax] = useState(shop?.tomorrowTokenMaxAmount ?? "");
  const [tokenThreshold, setTokenThreshold] = useState(shop?.tomorrowTokenOrderThreshold ?? 0);
  const [cancelCutoff, setCancelCutoff] = useState(shop?.tomorrowCancelCutoffTime || "05:30");
  const [holdMinutes, setHoldMinutes] = useState(shop?.tokenHoldMinutes ?? 20);

  const [slots, setSlots] = useState<ShopTimeSlot[]>(() =>
    shop?.timeSlots && shop.timeSlots.length > 0
      ? structuredClone(shop.timeSlots)
      : createDefaultShopSlots(shop?.id || "default")
  );
  const [saving, setSaving] = useState(false);

  if (!shop) return null;

  const samplePreview = computeTomorrowTokenPlan(
    {
      tomorrowPaymentMode: paymentMode,
      tomorrowTokenType: tokenType,
      tomorrowTokenValue: Number(tokenValue) || 0,
      tomorrowTokenMinAmount: Number(tokenMin) || 0,
      tomorrowTokenMaxAmount: tokenMax === "" ? null : Number(tokenMax) || null,
      tomorrowTokenOrderThreshold: Number(tokenThreshold) || 0,
    },
    800
  );

  const addSlot = () => {
    setSlots((prev) => [
      ...prev,
      {
        id: `${shop.id}-slot-${Date.now()}`,
        shopId: shop.id,
        fulfillmentType: "both",
        dayType: "all",
        periodBucket: "evening",
        label: "Custom Slot",
        labelTa: "சிறப்பு நேரம்",
        startTime: "15:00",
        endTime: "16:30",
        maxOrders: 8,
        extraFee: 0,
        priceAdjustmentPct: 0,
        sortOrder: prev.length + 1,
        isActive: true,
      },
    ]);
  };

  const updateSlot = (idx: number, patch: Partial<ShopTimeSlot>) => {
    setSlots((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  };

  const removeSlot = (idx: number) => {
    setSlots((prev) => prev.filter((_, i) => i !== idx));
  };

  const saveAll = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/marketplace", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_slot_settings",
          shopId: shop.id,
          allowDelivery,
          allowPickup,
          allowTomorrowPreorder: allowTomorrow,
          allowPreorderWhenClosed: allowClosedPreorder,
          slotCutoffMinutes: Number(slotCutoffMinutes) || 45,
          tomorrowBookingCutoffTime: tomorrowCutoff.trim() || null,
          pickupInstructions,
          tomorrowPaymentMode: paymentMode,
          tomorrowTokenType: tokenType,
          tomorrowTokenValue: Number(tokenValue) || 0,
          tomorrowTokenMinAmount: Number(tokenMin) || 0,
          tomorrowTokenMaxAmount: tokenMax === "" ? null : Number(tokenMax) || null,
          tomorrowTokenOrderThreshold: Number(tokenThreshold) || 0,
          tomorrowCancelCutoffTime: cancelCutoff || "05:30",
          tokenHoldMinutes: Number(holdMinutes) || 20,
          timeSlots: slots.map((s, idx) => ({ ...s, sortOrder: idx + 1 })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not save slot & token settings.");
        return;
      }
      onSaved(data.shops);
      toast.success("Time slots, Pickup/Delivery & Tomorrow token rules saved live!");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Fulfillment & Pre-Order Toggles */}
      <div className="rounded-3xl bg-white p-5 sm:p-6 ring-1 ring-slate-200 shadow-xs space-y-4">
        <h2 className="font-display text-xl font-extrabold text-[#031628] flex items-center gap-2">
          <CalendarClock className="h-5 w-5 text-[#10B981]" />
          Pickup, Delivery &amp; Tomorrow Pre-Order Settings
        </h2>

        <div className="grid gap-3 sm:grid-cols-2">
          {[
            { label: "Accept Home Delivery / டெலிவரி", val: allowDelivery, set: setAllowDelivery },
            { label: "Accept Shop Self-Pickup / நேரடி சேகரிப்பு", val: allowPickup, set: setAllowPickup },
            { label: "Allow Tomorrow Pre-Orders / நாளை முன்பதிவு", val: allowTomorrow, set: setAllowTomorrow },
            { label: "Allow Pre-Orders when Shop is Closed", val: allowClosedPreorder, set: setAllowClosedPreorder },
          ].map((t) => (
            <label
              key={t.label}
              className="min-h-[48px] flex items-center justify-between gap-3 rounded-2xl bg-slate-50 px-4 py-3 ring-1 ring-slate-200 cursor-pointer"
            >
              <span className="text-sm font-bold text-[#031628]">{t.label}</span>
              <input
                type="checkbox"
                checked={t.val}
                onChange={(e) => t.set(e.target.checked)}
                className="h-5 w-5 accent-[#10B981]"
              />
            </label>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-3 text-xs">
          <label className="block space-y-1">
            <span className="font-bold text-slate-600">Today Slot Cutoff (mins before start)</span>
            <input
              type="number"
              min={0}
              max={240}
              value={slotCutoffMinutes}
              onChange={(e) => setSlotCutoffMinutes(Number(e.target.value))}
              className="w-full min-h-[44px] rounded-xl bg-slate-50 px-3 text-sm font-bold ring-1 ring-slate-300"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-bold text-slate-600">Tomorrow Booking Cutoff (IST, optional)</span>
            <input
              type="time"
              value={tomorrowCutoff}
              onChange={(e) => setTomorrowCutoff(e.target.value)}
              className="w-full min-h-[44px] rounded-xl bg-slate-50 px-3 text-sm font-bold ring-1 ring-slate-300"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-bold text-slate-600">Free Cancel Cutoff on Delivery Day (IST)</span>
            <input
              type="time"
              value={cancelCutoff}
              onChange={(e) => setCancelCutoff(e.target.value)}
              className="w-full min-h-[44px] rounded-xl bg-slate-50 px-3 text-sm font-bold ring-1 ring-slate-300"
            />
          </label>
        </div>

        <label className="block space-y-1 text-xs">
          <span className="font-bold text-slate-600">Shop Pickup Instructions (shown for Self-Pickup)</span>
          <input
            value={pickupInstructions}
            onChange={(e) => setPickupInstructions(e.target.value)}
            placeholder="e.g., Collect from Counter #2 near parking gate; show 4-digit OTP"
            className="w-full min-h-[44px] rounded-xl bg-slate-50 px-3 text-sm ring-1 ring-slate-300"
          />
        </label>
      </div>

      {/* Tomorrow Pre-Order Advance Token Settings */}
      <div className="rounded-3xl bg-white p-5 sm:p-6 ring-1 ring-slate-200 shadow-xs space-y-4">
        <h3 className="font-display text-lg font-extrabold text-[#031628] flex items-center gap-2">
          <Wallet className="h-5 w-5 text-[#FC8019]" />
          Tomorrow Pre-Order Payment &amp; Advance Token Rules
        </h3>

        <div className="grid gap-2 sm:grid-cols-3">
          {(
            [
              { id: "cod_allowed", label: "Allow COD / Pay at Handover" },
              { id: "token_required", label: "Require Advance Token" },
              { id: "full_prepaid_only", label: "Full Prepayment Only" },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setPaymentMode(m.id)}
              className={`min-h-[48px] rounded-2xl px-4 py-2 text-xs sm:text-sm font-extrabold ring-1 cursor-pointer ${
                paymentMode === m.id
                  ? "bg-[#031628] text-white ring-[#031628]"
                  : "bg-slate-50 text-[#031628] ring-slate-200 hover:bg-slate-100"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {paymentMode === "token_required" && (
          <div className="grid gap-3 sm:grid-cols-3 text-xs pt-2">
            <label className="block space-y-1">
              <span className="font-bold text-slate-600">Token Type</span>
              <select
                value={tokenType}
                onChange={(e) => setTokenType(e.target.value as TomorrowTokenType)}
                className="w-full min-h-[44px] rounded-xl bg-slate-50 px-3 text-sm font-bold ring-1 ring-slate-300"
              >
                <option value="percent">Percent (%)</option>
                <option value="fixed">Fixed Amount (₹)</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="font-bold text-slate-600">
                Value ({tokenType === "percent" ? "%" : "₹"})
              </span>
              <input
                type="number"
                min={0}
                value={tokenValue}
                onChange={(e) => setTokenValue(Number(e.target.value))}
                className="w-full min-h-[44px] rounded-xl bg-slate-50 px-3 text-sm font-bold ring-1 ring-slate-300"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-bold text-slate-600">Min Token (₹)</span>
              <input
                type="number"
                min={0}
                value={tokenMin}
                onChange={(e) => setTokenMin(Number(e.target.value))}
                className="w-full min-h-[44px] rounded-xl bg-slate-50 px-3 text-sm font-bold ring-1 ring-slate-300"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-bold text-slate-600">Max Token Cap (₹, optional)</span>
              <input
                type="number"
                min={0}
                placeholder="No cap"
                value={tokenMax}
                onChange={(e) => setTokenMax(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-slate-50 px-3 text-sm font-bold ring-1 ring-slate-300"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-bold text-slate-600">Apply Above Order ₹ (0 = all)</span>
              <input
                type="number"
                min={0}
                value={tokenThreshold}
                onChange={(e) => setTokenThreshold(Number(e.target.value))}
                className="w-full min-h-[44px] rounded-xl bg-slate-50 px-3 text-sm font-bold ring-1 ring-slate-300"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-bold text-slate-600">Unpaid Hold Timer (mins)</span>
              <input
                type="number"
                min={5}
                max={120}
                value={holdMinutes}
                onChange={(e) => setHoldMinutes(Number(e.target.value))}
                className="w-full min-h-[44px] rounded-xl bg-slate-50 px-3 text-sm font-bold ring-1 ring-slate-300"
              />
            </label>
          </div>
        )}

        <div className="rounded-2xl bg-emerald-50 p-3.5 ring-1 ring-emerald-200 text-xs font-bold text-emerald-950">
          Live Preview (₹800 Tomorrow Order):{" "}
          {paymentMode === "cod_allowed"
            ? "Customer can choose Cash/UPI on handover OR full online payment."
            : paymentMode === "full_prepaid_only"
            ? "Customer pays ₹800 full upfront before booking is confirmed (COD disabled)."
            : `Customer pays ₹${samplePreview.tokenAmount} token now and ₹${samplePreview.balanceAmount} balance on delivery/pickup.`}
        </div>
      </div>

      {/* Time Slot Editor */}
      <div className="rounded-3xl bg-white p-5 sm:p-6 ring-1 ring-slate-200 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-lg font-extrabold text-[#031628]">
            Time Slots (IST · Asia/Kolkata)
          </h3>
          <button
            type="button"
            onClick={addSlot}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl bg-[#031628] px-4 text-xs font-extrabold text-white cursor-pointer"
          >
            <Plus className="h-4 w-4" /> Add Slot
          </button>
        </div>

        <div className="space-y-3">
          {slots.map((slot, idx) => (
            <div
              key={slot.id}
              className="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200 grid gap-2 sm:grid-cols-6 items-end text-xs"
            >
              <label className="sm:col-span-2 space-y-1">
                <span className="font-bold text-slate-600">Label (EN)</span>
                <input
                  value={slot.label}
                  onChange={(e) => updateSlot(idx, { label: e.target.value })}
                  className="w-full min-h-[42px] rounded-xl bg-white px-3 text-sm font-bold ring-1 ring-slate-200"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-600">Period</span>
                <select
                  value={slot.periodBucket}
                  onChange={(e) => updateSlot(idx, { periodBucket: e.target.value as SlotPeriodBucket })}
                  className="w-full min-h-[42px] rounded-xl bg-white px-2 font-bold ring-1 ring-slate-200"
                >
                  <option value="morning">Morning</option>
                  <option value="midday">Midday</option>
                  <option value="evening">Evening</option>
                  <option value="custom">Custom</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-600">Start (IST)</span>
                <input
                  type="time"
                  value={slot.startTime}
                  onChange={(e) => updateSlot(idx, { startTime: e.target.value })}
                  className="w-full min-h-[42px] rounded-xl bg-white px-2 font-bold ring-1 ring-slate-200"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-600">End (IST)</span>
                <input
                  type="time"
                  value={slot.endTime}
                  onChange={(e) => updateSlot(idx, { endTime: e.target.value })}
                  className="w-full min-h-[42px] rounded-xl bg-white px-2 font-bold ring-1 ring-slate-200"
                />
              </label>
              <div className="flex items-center gap-1.5">
                <label className="flex-1 space-y-1">
                  <span className="font-bold text-slate-600">Max</span>
                  <input
                    type="number"
                    min={1}
                    value={slot.maxOrders}
                    onChange={(e) => updateSlot(idx, { maxOrders: Math.max(1, Number(e.target.value) || 1) })}
                    className="w-full min-h-[42px] rounded-xl bg-white px-2 font-bold ring-1 ring-slate-200"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => removeSlot(idx)}
                  aria-label="Remove slot"
                  className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <label className="space-y-1">
                <span className="font-bold text-slate-600">Type</span>
                <select
                  value={slot.fulfillmentType}
                  onChange={(e) =>
                    updateSlot(idx, { fulfillmentType: e.target.value as "delivery" | "pickup" | "both" })
                  }
                  className="w-full min-h-[40px] rounded-xl bg-white px-2 font-bold ring-1 ring-slate-200"
                >
                  <option value="both">Both</option>
                  <option value="delivery">Delivery</option>
                  <option value="pickup">Pickup</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-600">Days</span>
                <select
                  value={slot.dayType}
                  onChange={(e) => updateSlot(idx, { dayType: e.target.value as SlotDayType })}
                  className="w-full min-h-[40px] rounded-xl bg-white px-2 font-bold ring-1 ring-slate-200"
                >
                  <option value="all">All Days</option>
                  <option value="weekday">Weekday</option>
                  <option value="weekend">Weekend</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-600">Extra Fee (₹)</span>
                <input
                  type="number"
                  min={0}
                  value={slot.extraFee}
                  onChange={(e) => updateSlot(idx, { extraFee: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-full min-h-[40px] rounded-xl bg-white px-2 font-bold ring-1 ring-slate-200"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-600">Price Adj %</span>
                <input
                  type="number"
                  min={-50}
                  max={50}
                  value={slot.priceAdjustmentPct}
                  onChange={(e) =>
                    updateSlot(idx, {
                      priceAdjustmentPct: Math.max(-50, Math.min(50, Number(e.target.value) || 0)),
                    })
                  }
                  className="w-full min-h-[40px] rounded-xl bg-white px-2 font-bold ring-1 ring-slate-200"
                />
              </label>
              <label className="sm:col-span-2 flex items-center gap-2 min-h-[40px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={slot.isActive}
                  onChange={(e) => updateSlot(idx, { isActive: e.target.checked })}
                  className="h-4 w-4 accent-[#10B981]"
                />
                <span className="font-bold text-[#031628]">Active ({formatTime12h(slot.startTime)}–{formatTime12h(slot.endTime)})</span>
              </label>
            </div>
          ))}
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={() => void saveAll()}
          className="w-full sm:w-auto min-h-[52px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#10B981] px-8 text-base font-extrabold text-white shadow hover:bg-emerald-600 cursor-pointer disabled:opacity-60"
        >
          <CheckCircle2 className="h-5 w-5" />
          {saving ? "Saving..." : "Save Slots, Pickup/Delivery & Token Rules"}
        </button>
      </div>
    </div>
  );
}

export function TomorrowPrepSummaryCard({ orders }: { orders: MarketplaceOrder[] }) {
  const { tomorrowIso, tomorrowLabel } = getIstTodayAndTomorrowIso(new Date());
  const summary = useMemo(() => {
    const valid = orders.filter(
      (o) =>
        (o.isPreorder || o.scheduledDate === tomorrowIso) &&
        !(
          o.paymentStage === "awaiting_token" &&
          o.tokenHoldExpiresAt &&
          new Date(o.tokenHoldExpiresAt).getTime() < Date.now()
        )
    );
    const byFish = new Map<string, { name: string; cut: string; grams: number }>();
    let tokensVerified = 0;
    let balancePending = 0;
    for (const o of valid) {
      if (o.paymentStage === "token_paid" || o.paymentStage === "fully_paid") {
        tokensVerified += o.advancePaidAmount || (o.paymentStage === "fully_paid" ? o.grandTotal : 0);
      }
      balancePending += o.balanceDueAmount || 0;
      for (const i of o.items) {
        const k = `${i.name}::${i.cutStyle}`;
        const prev = byFish.get(k);
        byFish.set(k, {
          name: i.name,
          cut: i.cutStyle,
          grams: (prev?.grams || 0) + i.weightGrams,
        });
      }
    }
    return {
      orderCount: valid.length,
      items: Array.from(byFish.values()).sort((a, b) => b.grams - a.grams),
      tokensVerified,
      balancePending,
    };
  }, [orders, tomorrowIso]);

  const copySummary = () => {
    const lines = summary.items.map((i) => `• ${i.name} (${i.cut}): ${(i.grams / 1000).toFixed(2)} kg`).join("\n");
    const text = `*Tomorrow Harbor Prep List (${tomorrowLabel})*\nOrders: ${summary.orderCount}\nTokens Verified: ₹${summary.tokensVerified}\nPending Balance: ₹${summary.balancePending}\n\n${lines || "No tomorrow orders yet."}`;
    navigator.clipboard?.writeText(text);
    toast.success("Tomorrow's Prep Summary copied for WhatsApp!");
  };

  return (
    <div className="rounded-3xl bg-[#031628] text-white p-5 sm:p-6 shadow-md space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-lg font-extrabold flex items-center gap-2">
            <ClipboardList className="h-5 w-5 text-[#10B981]" />
            Tomorrow&apos;s Prep Summary ({tomorrowLabel})
          </h3>
          <p className="text-xs text-slate-300">
            Morning harbor purchasing sheet · Excludes cancelled &amp; expired unpaid holds
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={copySummary}
            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 text-xs font-bold hover:bg-white/20 cursor-pointer"
          >
            <Copy className="h-3.5 w-3.5" /> Copy WhatsApp
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-[#FC8019] px-3 text-xs font-bold hover:bg-[#e8700d] cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" /> Print
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-2xl bg-white/10 p-3">
          <p className="text-xl font-extrabold">{summary.orderCount}</p>
          <p className="text-[11px] text-slate-300">Orders</p>
        </div>
        <div className="rounded-2xl bg-emerald-500/20 p-3">
          <p className="text-xl font-extrabold text-emerald-300">₹{summary.tokensVerified}</p>
          <p className="text-[11px] text-emerald-100">Tokens Verified</p>
        </div>
        <div className="rounded-2xl bg-amber-500/20 p-3">
          <p className="text-xl font-extrabold text-amber-300">₹{summary.balancePending}</p>
          <p className="text-[11px] text-amber-100">Balance Pending</p>
        </div>
      </div>

      {summary.items.length > 0 && (
        <div className="grid gap-1.5 sm:grid-cols-2 text-xs">
          {summary.items.map((item) => (
            <div
              key={`${item.name}-${item.cut}`}
              className="flex justify-between rounded-xl bg-white/5 px-3 py-2"
            >
              <span>
                <strong>{item.name}</strong> ({item.cut})
              </span>
              <span className="font-mono font-extrabold text-cyan-300">
                {(item.grams / 1000).toFixed(2)} kg
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function ProductSlotPricingEditor({
  product,
  onSaved,
}: {
  product: MarketplaceProduct;
  onSaved: (nextProducts: MarketplaceProduct[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [morning, setMorning] = useState(
    product.morningPricePerKg != null ? String(product.morningPricePerKg) : ""
  );
  const [evening, setEvening] = useState(
    product.eveningPricePerKg != null ? String(product.eveningPricePerKg) : ""
  );
  const [tomorrow, setTomorrow] = useState(
    product.tomorrowPricePerKg != null ? String(product.tomorrowPricePerKg) : ""
  );
  const [note, setNote] = useState(product.slotPricingNote || "");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/marketplace", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_product_slot_pricing",
          productId: product.id,
          morningPricePerKg: morning === "" ? null : Number(morning),
          eveningPricePerKg: evening === "" ? null : Number(evening),
          tomorrowPricePerKg: tomorrow === "" ? null : Number(tomorrow),
          slotPricingNote: note,
        }),
      });
      const data = await res.json();
      if (res.ok && data.products) {
        onSaved(data.products);
        setOpen(false);
        toast.success(`Slot pricing saved for ${product.name}`);
      } else {
        toast.error(data.error || "Could not save slot pricing.");
      }
    } finally {
      setSaving(false);
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-xs font-bold text-[#0F2942] underline underline-offset-2 cursor-pointer"
      >
        {product.morningPricePerKg || product.eveningPricePerKg || product.tomorrowPricePerKg
          ? `Morning ₹${product.morningPricePerKg ?? product.pricePerKg} · Evening ₹${product.eveningPricePerKg ?? product.pricePerKg} (Edit)`
          : "+ Morning / Evening / Tomorrow Slot Pricing (Optional)"}
      </button>
    );
  }

  return (
    <div className="rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-200 space-y-2 text-xs">
      <div className="grid grid-cols-3 gap-2">
        <label className="space-y-0.5">
          <span className="font-bold text-slate-600">Morning ₹/kg</span>
          <input
            type="number"
            value={morning}
            onChange={(e) => setMorning(e.target.value)}
            placeholder={`Base ₹${product.pricePerKg}`}
            className="w-full min-h-[38px] rounded-lg bg-white px-2 font-mono ring-1 ring-slate-300"
          />
        </label>
        <label className="space-y-0.5">
          <span className="font-bold text-slate-600">Evening ₹/kg</span>
          <input
            type="number"
            value={evening}
            onChange={(e) => setEvening(e.target.value)}
            placeholder={`Base ₹${product.pricePerKg}`}
            className="w-full min-h-[38px] rounded-lg bg-white px-2 font-mono ring-1 ring-slate-300"
          />
        </label>
        <label className="space-y-0.5">
          <span className="font-bold text-slate-600">Tomorrow ₹/kg</span>
          <input
            type="number"
            value={tomorrow}
            onChange={(e) => setTomorrow(e.target.value)}
            placeholder="Auto"
            className="w-full min-h-[38px] rounded-lg bg-white px-2 font-mono ring-1 ring-slate-300"
          />
        </label>
      </div>
      <input
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Note (e.g., Fresh harbor catch morning rate)"
        className="w-full min-h-[36px] rounded-lg bg-white px-2.5 ring-1 ring-slate-300"
      />
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => void save()}
          disabled={saving}
          className="rounded-lg bg-[#10B981] px-3 py-1.5 font-extrabold text-white cursor-pointer"
        >
          {saving ? "Saving..." : "Save Slot Rates"}
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="rounded-lg bg-slate-200 px-3 py-1.5 font-bold text-slate-700 cursor-pointer"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
