"use client";

import { useState } from "react";
import {
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  ShieldAlert,
  PauseCircle,
  HelpCircle,
  FlaskConical,
  X,
} from "lucide-react";

export function DemoTag({ isDemo }: { isDemo?: boolean }) {
  if (!isDemo) return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-violet-500/20 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-violet-200 ring-1 ring-violet-400/40">
      <FlaskConical className="h-3 w-3" /> DEMO
    </span>
  );
}

export function StatusPill({ status }: { status: string }) {
  const s = String(status || "").toLowerCase();
  let cls = "bg-slate-700/60 text-slate-200 ring-slate-500/40";
  let Icon = HelpCircle;

  if (["active", "approved", "paid", "delivered", "resolved", "processed", "completed"].includes(s)) {
    cls = "bg-emerald-500/20 text-emerald-200 ring-emerald-400/40";
    Icon = CheckCircle2;
  } else if (["pending", "trialing", "in_progress", "packing", "scheduled", "acknowledged", "placed", "info_requested", "out_for_delivery", "rider_assigned", "in_transit"].includes(s)) {
    cls = "bg-amber-500/20 text-amber-200 ring-amber-400/40";
    Icon = Clock;
  } else if (["suspended", "hold", "past_due", "warning"].includes(s)) {
    cls = "bg-orange-500/20 text-orange-200 ring-orange-400/40";
    Icon = PauseCircle;
  } else if (["rejected", "failed", "cancelled", "disputed", "critical", "open", "blocked"].includes(s)) {
    cls = "bg-rose-500/20 text-rose-200 ring-rose-400/40";
    Icon = s === "open" || s === "critical" ? AlertTriangle : XCircle;
  }

  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ring-1 ${cls}`}>
      <Icon className="h-3 w-3 shrink-0" />
      <span>{s.replace(/_/g, " ")}</span>
    </span>
  );
}

export function ReasonConfirmModal({
  open,
  title,
  description,
  confirmLabel,
  danger = false,
  requireReason = true,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  danger?: boolean;
  requireReason?: boolean;
  onCancel: () => void;
  onConfirm: (reason: string) => void | Promise<void>;
}) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="reason-modal-title"
        className="w-full max-w-md rounded-2xl bg-[#0B1D30] p-6 ring-1 ring-white/15 shadow-2xl space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className={`h-5 w-5 shrink-0 ${danger ? "text-rose-400" : "text-cyan-400"}`} />
            <h2 id="reason-modal-title" className="text-base font-bold text-white">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close modal"
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="text-sm text-slate-300">{description}</p>
        <div>
          <label htmlFor="audit-reason-input" className="block text-xs font-semibold text-slate-300 mb-1.5">
            Audit Reason {requireReason ? "(required)" : "(optional)"}
          </label>
          <textarea
            id="audit-reason-input"
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Describe why this action is being taken..."
            className="w-full rounded-xl bg-[#061526] px-3 py-2 text-sm text-white ring-1 ring-white/15 focus:outline-none focus:ring-2 focus:ring-cyan-400"
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[42px] rounded-xl bg-white/10 px-4 text-sm font-semibold text-white hover:bg-white/15 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy || (requireReason && reason.trim().length < 3)}
            onClick={async () => {
              setBusy(true);
              try {
                await onConfirm(reason.trim());
                setReason("");
              } finally {
                setBusy(false);
              }
            }}
            className={`min-h-[42px] rounded-xl px-4 text-sm font-bold text-white disabled:opacity-45 cursor-pointer ${
              danger ? "bg-rose-600 hover:bg-rose-500" : "bg-emerald-600 hover:bg-emerald-500"
            }`}
          >
            {busy ? "Saving..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
