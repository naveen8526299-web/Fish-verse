"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Clock,
  Copy,
  History,
  Lock,
  Plus,
  Power,
  Trash2,
  X,
} from "lucide-react";
import type { MarketplaceShop } from "@/lib/marketplace-types";
import {
  CLOSE_DURATION_OPTIONS,
  computeShopAvailability,
  DAY_KEYS,
  DAY_LABELS,
  DEFAULT_OPERATING_HOURS,
  formatIstTimestamp12h,
  getTomorrowMorningReopenIso,
  QUICK_CLOSE_REASONS,
  validateOperatingHours,
  type DayKey,
  type OperatingHours,
  type ShiftSlot,
  type ShopOpenMode,
  type ShopStatusLog,
} from "@/lib/shop-availability";

interface SwitchProps {
  shop?: MarketplaceShop;
  busy?: boolean;
  onToggleOpen: () => void;
  onRequestClose: () => void;
  nowMs?: number;
}

export function ShopStatusHeaderSwitch({
  shop,
  busy,
  onToggleOpen,
  onRequestClose,
  nowMs,
}: SwitchProps) {
  if (!shop) return null;
  const avail = computeShopAvailability(shop, nowMs ? new Date(nowMs) : new Date());

  if (avail.isLocked) {
    return (
      <div
        className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-slate-100 px-4 py-2 text-sm font-extrabold text-slate-600 ring-1 ring-slate-300"
        title={avail.subLabel}
      >
        <Lock className="h-4 w-4 text-slate-500 shrink-0" />
        <span className="leading-tight">
          {avail.statusBadge === "PENDING" ? "Pending Approval" : "Suspended by Admin"}
        </span>
      </div>
    );
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={avail.isOpen}
      aria-label={avail.isOpen ? "Shop is OPEN. Tap to close shop." : "Shop is CLOSED. Tap to open shop."}
      disabled={busy}
      onClick={() => (avail.isOpen ? onRequestClose() : onToggleOpen())}
      className={`inline-flex min-h-[46px] items-center gap-2.5 rounded-full px-3.5 py-1.5 text-left transition-all cursor-pointer disabled:opacity-60 ring-2 shadow-sm ${
        avail.isOpen
          ? "bg-[#10B981] text-white ring-emerald-700/20 hover:bg-emerald-600"
          : "bg-rose-600 text-white ring-rose-800/20 hover:bg-rose-700"
      }`}
    >
      <span className="relative flex h-3 w-3 shrink-0">
        {avail.isOpen && (
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
        )}
        <span className="relative inline-flex h-3 w-3 rounded-full bg-white" />
      </span>
      <span className="flex flex-col leading-tight pr-1">
        <span className="text-sm font-extrabold tracking-wide">
          {busy ? "SAVING..." : avail.isOpen ? "OPEN" : "CLOSED"}
        </span>
        <span className="text-[11px] font-semibold text-white/95 max-w-[175px] truncate">
          {avail.isOpen ? avail.subLabel : avail.reopensInLabel || avail.nextOpenLabel}
        </span>
      </span>
      <span
        className={`flex h-6 w-10 items-center rounded-full bg-black/20 p-0.5 transition-all shrink-0 ${
          avail.isOpen ? "justify-end" : "justify-start"
        }`}
      >
        <span className="h-5 w-5 rounded-full bg-white shadow" />
      </span>
    </button>
  );
}

export function ShopPausedBanner({
  shop,
  busy,
  onReopen,
  onSwitchAuto,
  nowMs,
}: {
  shop?: MarketplaceShop;
  busy?: boolean;
  onReopen: () => void;
  onSwitchAuto: () => void;
  nowMs?: number;
}) {
  if (!shop) return null;
  const avail = computeShopAvailability(shop, nowMs ? new Date(nowMs) : new Date());
  if (avail.isLocked || avail.isOpen || shop.openMode !== "force_closed") return null;

  return (
    <div
      role="status"
      className="rounded-3xl bg-[#031628] text-white p-4 sm:p-5 ring-2 ring-rose-500/70 shadow-lg flex flex-wrap items-center justify-between gap-3"
    >
      <div className="flex items-start gap-3 min-w-0">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-rose-600/90 text-white">
          <Power className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="font-display text-base sm:text-lg font-extrabold text-white">
            Your shop is currently PAUSED / CLOSED
          </p>
          <p className="text-sm font-semibold text-rose-200">
            {avail.reopensInLabel ? `${avail.reopensInLabel} (${avail.nextOpenLabel})` : avail.nextOpenLabel}
            {avail.reason ? ` • Reason: ${avail.reason}` : ""}
          </p>
          <p className="text-xs text-slate-300 mt-0.5">
            Active orders, Walk-in POS billing, fish rates &amp; stock updates remain available while paused.
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={onSwitchAuto}
          className="min-h-[44px] rounded-2xl bg-white/10 px-4 py-2 text-sm font-bold text-white ring-1 ring-white/25 hover:bg-white/20 cursor-pointer disabled:opacity-60"
        >
          Follow Daily Schedule
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onReopen}
          className="min-h-[44px] inline-flex items-center gap-2 rounded-2xl bg-[#10B981] px-5 py-2 text-sm font-extrabold text-white shadow hover:bg-emerald-600 cursor-pointer disabled:opacity-60"
        >
          <CheckCircle2 className="h-4 w-4" />
          Reopen Shop Now
        </button>
      </div>
    </div>
  );
}

export function CloseShopModal({
  open,
  shop,
  busy,
  onClose,
  onConfirmClose,
}: {
  open: boolean;
  shop?: MarketplaceShop;
  busy?: boolean;
  onClose: () => void;
  onConfirmClose: (payload: {
    autoReopenAt: string | null;
    closedReason: string | null;
  }) => void;
}) {
  const [durationId, setDurationId] = useState<string>("1h");
  const [reason, setReason] = useState<string>("");

  if (!open || !shop) return null;

  const handleConfirm = () => {
    const opt = CLOSE_DURATION_OPTIONS.find((o) => o.id === durationId) ?? CLOSE_DURATION_OPTIONS[1];
    let autoReopenAt: string | null = null;
    if (opt.minutes > 0) {
      autoReopenAt = new Date(Date.now() + opt.minutes * 60 * 1000).toISOString();
    } else if (opt.minutes === -1) {
      autoReopenAt = getTomorrowMorningReopenIso(shop.operatingHours, new Date());
    }
    onConfirmClose({
      autoReopenAt,
      closedReason: reason.trim() || null,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#031628]/75 backdrop-blur-xs p-0 sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="close-shop-title"
        className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
      >
        <div className="bg-[#031628] text-white px-5 py-4 flex items-center justify-between">
          <div>
            <h2 id="close-shop-title" className="font-display text-lg font-extrabold">
              Pause / Close {shop.name}?
            </h2>
            <p className="text-xs text-slate-300">
              Existing orders &amp; Walk-in POS remain fully active.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cancel closing shop"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 space-y-5 overflow-y-auto">
          <div className="space-y-2">
            <p className="text-sm font-extrabold text-[#031628] flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-rose-600" />
              Reopen Automatically
            </p>
            <div className="space-y-2">
              {CLOSE_DURATION_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDurationId(opt.id)}
                  className={`w-full min-h-[48px] flex items-center justify-between rounded-2xl px-4 py-2.5 text-left text-sm font-bold ring-1 transition-all cursor-pointer ${
                    durationId === opt.id
                      ? "bg-rose-50 text-rose-900 ring-2 ring-rose-500"
                      : "bg-white text-slate-700 ring-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <span>{opt.label}</span>
                  <span
                    className={`h-5 w-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                      durationId === opt.id ? "border-rose-600 bg-rose-600" : "border-slate-300"
                    }`}
                  >
                    {durationId === opt.id && <span className="h-2 w-2 rounded-full bg-white" />}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-sm font-extrabold text-[#031628]">
              Quick Reason <span className="text-xs font-semibold text-slate-500">(optional, shown to customers)</span>
            </p>
            <div className="flex flex-wrap gap-2">
              {QUICK_CLOSE_REASONS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setReason((prev) => (prev === chip ? "" : chip))}
                  className={`min-h-[44px] rounded-full px-3.5 py-2 text-xs font-bold ring-1 cursor-pointer ${
                    reason === chip
                      ? "bg-[#031628] text-white ring-[#031628]"
                      : "bg-slate-50 text-slate-700 ring-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="border-t border-slate-200 p-4 flex gap-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="flex-1 min-h-[50px] rounded-2xl bg-slate-100 px-4 text-base font-extrabold text-[#031628] hover:bg-slate-200 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleConfirm}
            className="flex-1 min-h-[50px] rounded-2xl bg-rose-600 px-4 text-base font-extrabold text-white shadow hover:bg-rose-700 cursor-pointer disabled:opacity-60"
          >
            {busy ? "Closing..." : "Close Shop Now"}
          </button>
        </div>
      </div>
    </div>
  );
}

export function OwnerOperatingHoursTab({
  shop,
  logs,
  saving,
  onSaveHours,
  onChangeMode,
}: {
  shop?: MarketplaceShop;
  logs: ShopStatusLog[];
  saving?: boolean;
  onSaveHours: (hours: OperatingHours, switchToAuto: boolean) => Promise<void>;
  onChangeMode: (mode: ShopOpenMode) => Promise<void>;
}) {
  const [draft, setDraft] = useState<OperatingHours>(() =>
    structuredClone(shop?.operatingHours || DEFAULT_OPERATING_HOURS)
  );
  const [switchToAuto, setSwitchToAuto] = useState<boolean>(
    (shop?.openMode ?? "auto") === "auto"
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!shop) return null;

  const avail = computeShopAvailability(shop, new Date());

  const updateDay = (key: DayKey, updater: (prev: OperatingHours[DayKey]) => OperatingHours[DayKey]) => {
    setErrorMsg(null);
    setDraft((prev) => ({ ...prev, [key]: updater(prev[key]) }));
  };

  const applyMondayToAll = () => {
    setErrorMsg(null);
    setDraft((prev) => {
      const next = { ...prev };
      for (const k of DAY_KEYS) {
        if (k !== "mon") {
          next[k] = {
            enabled: prev.mon.enabled,
            slots: prev.mon.slots.map((s) => ({ ...s })),
          };
        }
      }
      return next;
    });
  };

  const addSlot = (key: DayKey) => {
    updateDay(key, (d) =>
      d.slots.length >= 2 ? d : { ...d, slots: [...d.slots, { open: "16:30", close: "20:30" }] }
    );
  };

  const removeSlot = (key: DayKey, idx: number) => {
    updateDay(key, (d) => ({
      ...d,
      slots: d.slots.filter((_, i) => i !== idx),
    }));
  };

  const updateSlot = (key: DayKey, idx: number, field: keyof ShiftSlot, val: string) => {
    updateDay(key, (d) => ({
      ...d,
      slots: d.slots.map((s, i) => (i === idx ? { ...s, [field]: val } : s)),
    }));
  };

  const handleSave = async () => {
    const err = validateOperatingHours(draft);
    if (err) {
      setErrorMsg(err);
      return;
    }
    setErrorMsg(null);
    await onSaveHours(draft, switchToAuto);
  };

  return (
    <div className="space-y-6">
      {/* Mode indicator */}
      <div className="rounded-3xl bg-white p-5 sm:p-6 ring-1 ring-slate-200 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-extrabold text-[#031628] flex items-center gap-2">
              <CalendarClock className="h-5 w-5 text-[#10B981]" />
              Operating Hours (IST · Asia/Kolkata)
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Set morning &amp; evening split shifts. Your shop opens &amp; closes automatically on IST time.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full px-3 py-1 text-xs font-extrabold ${
                avail.isOpen
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-rose-100 text-rose-800"
              }`}
            >
              {avail.statusBadge} • {shop.openMode === "auto" ? "AUTO" : shop.openMode === "force_open" ? "MANUAL OPEN" : "MANUAL CLOSED"}
            </span>
            {shop.openMode !== "auto" && !avail.isLocked && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void onChangeMode("auto")}
                className="min-h-[44px] rounded-2xl bg-[#031628] px-4 text-xs font-extrabold text-white cursor-pointer hover:bg-slate-800"
              >
                Resume Auto Schedule
              </button>
            )}
          </div>
        </div>

        <label className="flex items-center gap-3 rounded-2xl bg-slate-50 p-3.5 ring-1 ring-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={switchToAuto}
            onChange={(e) => setSwitchToAuto(e.target.checked)}
            className="h-5 w-5 accent-[#10B981]"
          />
          <span className="text-sm font-bold text-[#031628]">
            Auto mode: follow weekly schedule after saving (clears manual override)
          </span>
        </label>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={applyMondayToAll}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-emerald-50 px-4 py-2 text-xs font-extrabold text-emerald-800 ring-1 ring-emerald-300 hover:bg-emerald-100 cursor-pointer"
          >
            <Copy className="h-4 w-4" />
            Apply Monday timings to all days
          </button>
        </div>

        {errorMsg && (
          <div className="flex items-center gap-2 rounded-2xl bg-rose-50 px-4 py-3 text-sm font-bold text-rose-800 ring-1 ring-rose-300">
            <AlertCircle className="h-5 w-5 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="space-y-3">
          {DAY_KEYS.map((dayKey) => {
            const cfg = draft[dayKey];
            return (
              <div
                key={dayKey}
                className={`rounded-2xl p-4 ring-1 space-y-3 ${
                  cfg.enabled ? "bg-white ring-slate-200" : "bg-slate-50 ring-slate-200/70"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-3 cursor-pointer min-h-[44px]">
                    <input
                      type="checkbox"
                      checked={cfg.enabled}
                      onChange={(e) =>
                        updateDay(dayKey, (d) => ({ ...d, enabled: e.target.checked }))
                      }
                      className="h-5 w-5 accent-[#10B981]"
                    />
                    <span className="font-display text-base font-extrabold text-[#031628]">
                      {DAY_LABELS[dayKey].full}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        cfg.enabled
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {cfg.enabled ? "Open" : "Weekly Off"}
                    </span>
                  </label>
                  {cfg.enabled && cfg.slots.length < 2 && (
                    <button
                      type="button"
                      onClick={() => addSlot(dayKey)}
                      className="inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-slate-100 px-3 text-xs font-extrabold text-[#031628] hover:bg-slate-200 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Evening Shift
                    </button>
                  )}
                </div>

                {cfg.enabled && (
                  <div className="space-y-2">
                    {cfg.slots.map((slot, idx) => (
                      <div key={idx} className="flex flex-wrap items-center gap-2">
                        <span className="w-20 text-xs font-bold text-slate-500">
                          {idx === 0 ? "Morning" : "Evening"}
                        </span>
                        <input
                          type="time"
                          value={slot.open}
                          onChange={(e) => updateSlot(dayKey, idx, "open", e.target.value)}
                          className="min-h-[44px] rounded-xl bg-slate-50 px-3 text-sm font-bold text-[#031628] ring-1 ring-slate-300"
                        />
                        <span className="text-xs font-bold text-slate-500">to</span>
                        <input
                          type="time"
                          value={slot.close}
                          onChange={(e) => updateSlot(dayKey, idx, "close", e.target.value)}
                          className="min-h-[44px] rounded-xl bg-slate-50 px-3 text-sm font-bold text-[#031628] ring-1 ring-slate-300"
                        />
                        {cfg.slots.length > 1 && (
                          <button
                            type="button"
                            aria-label={`Remove shift ${idx + 1} on ${DAY_LABELS[dayKey].full}`}
                            onClick={() => removeSlot(dayKey, idx)}
                            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-rose-600 hover:bg-rose-50 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSave()}
          className="w-full sm:w-auto min-h-[52px] rounded-2xl bg-[#10B981] px-8 py-3 text-base font-extrabold text-white shadow hover:bg-emerald-600 cursor-pointer disabled:opacity-60"
        >
          {saving ? "Saving Schedule..." : "Save Operating Hours"}
        </button>
      </div>

      {/* Recent Status History */}
      <div className="rounded-3xl bg-white p-5 sm:p-6 ring-1 ring-slate-200 shadow-xs space-y-3">
        <h3 className="font-display text-lg font-extrabold text-[#031628] flex items-center gap-2">
          <History className="h-5 w-5 text-[#FC8019]" />
          Recent Status History (Last 10)
        </h3>
        {logs.length === 0 ? (
          <p className="text-sm text-slate-500">
            No status changes recorded yet. Toggling OPEN / CLOSED will log every change here.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {logs.slice(0, 10).map((log) => (
              <div key={log.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${
                        log.isOpen
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-rose-100 text-rose-800"
                      }`}
                    >
                      {log.isOpen ? "OPEN" : "CLOSED"}
                    </span>
                    <span className="font-bold text-[#031628]">
                      {log.oldMode} → {log.newMode}
                    </span>
                    {log.reason && (
                      <span className="text-xs font-semibold text-slate-600">
                        • {log.reason}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">
                    By {log.actorName || "Shop Owner"}
                    {log.autoReopenAt ? ` • Auto-reopen: ${formatIstTimestamp12h(log.autoReopenAt)} IST` : ""}
                  </p>
                </div>
                <span className="text-xs font-mono text-slate-500">
                  {new Intl.DateTimeFormat("en-IN", {
                    timeZone: "Asia/Kolkata",
                    day: "2-digit",
                    month: "short",
                    hour: "numeric",
                    minute: "2-digit",
                    hour12: true,
                  }).format(new Date(log.createdAt))}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
