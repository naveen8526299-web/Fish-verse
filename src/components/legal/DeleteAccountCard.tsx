"use client";

import { useState } from "react";
import { AlertTriangle, Trash2 } from "lucide-react";
import { toast } from "sonner";

export function DeleteAccountCard({
  scope,
  lang = "en",
  onDeleted,
}: {
  scope: "customer" | "partner";
  lang?: "en" | "ta";
  onDeleted?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const isPartner = scope === "partner";

  const handleDelete = async () => {
    if (confirmText.trim().toUpperCase() !== "DELETE") {
      toast.error(
        lang === "ta"
          ? 'உறுதிப்படுத்த "DELETE" எனத் தட்டச்சு செய்யவும்.'
          : 'Please type "DELETE" to confirm account deletion.'
      );
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/legal/delete-account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scope,
          confirmText: confirmText.trim().toUpperCase(),
          reason: reason.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        referenceId?: string;
        message?: string;
      };
      if (!res.ok) {
        toast.error(data.error || "Could not delete account.");
        return;
      }
      toast.success(
        data.message ||
          (isPartner
            ? "Partner account permanently deleted."
            : "Customer account and saved data deleted.")
      );
      setOpen(false);
      setConfirmText("");
      setReason("");
      if (onDeleted) {
        onDeleted();
      } else {
        window.location.href = isPartner ? "/partner/login" : "/";
      }
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-3xl bg-white p-5 sm:p-6 ring-2 ring-rose-200 space-y-3">
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-rose-700 ring-1 ring-rose-200">
          <AlertTriangle className="h-5 w-5" />
        </span>
        <div>
          <h3 className="font-display text-lg font-extrabold text-rose-900">
            {isPartner
              ? lang === "ta"
                ? "எனது Fisso Partner கணக்கை நிரந்தரமாக நீக்கு"
                : "Delete My Fisso Partner Account"
              : lang === "ta"
              ? "எனது கணக்கு & தரவை நிரந்தரமாக நீக்கு"
              : "Delete My Account & Personal Data"}
          </h3>
          <p className="text-sm text-slate-700 mt-0.5 leading-relaxed">
            {isPartner
              ? "Immediately removes your login and pauses your shop storefront. Completed tax invoices remain archived strictly as required by Indian law."
              : "Immediately deletes your session, saved delivery addresses, and personal profile data. Statutory tax invoices remain anonymized per Indian law."}
          </p>
        </div>
      </div>

      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-rose-700 px-5 py-2.5 text-sm font-extrabold text-white hover:bg-rose-800 cursor-pointer"
        >
          <Trash2 className="h-4 w-4" />
          {isPartner ? "Delete Partner Account" : "Delete My Account"}
        </button>
      ) : (
        <div className="rounded-2xl bg-rose-50 p-4 ring-1 ring-rose-300 space-y-3">
          <label className="block space-y-1">
            <span className="text-xs font-extrabold text-rose-900">
              Type <span className="font-mono">DELETE</span> to confirm permanent removal:
            </span>
            <input
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="DELETE"
              className="w-full min-h-[46px] rounded-xl bg-white px-3 text-base sm:text-sm font-mono font-bold text-[#031628] ring-1 ring-rose-300 focus:outline-none focus:ring-2 focus:ring-rose-600"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-bold text-slate-700">Reason (optional)</span>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Closing shop / no longer using app"
              className="w-full min-h-[46px] rounded-xl bg-white px-3 text-base sm:text-sm text-[#031628] ring-1 ring-rose-200 focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setOpen(false);
                setConfirmText("");
              }}
              className="min-h-[46px] rounded-xl bg-white px-4 text-sm font-bold text-[#031628] ring-1 ring-slate-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busy || confirmText.trim().toUpperCase() !== "DELETE"}
              onClick={() => void handleDelete()}
              className="min-h-[46px] inline-flex items-center gap-2 rounded-xl bg-rose-700 px-5 text-sm font-extrabold text-white hover:bg-rose-800 disabled:opacity-50 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
              {busy ? "Deleting..." : "Confirm Permanent Delete"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
