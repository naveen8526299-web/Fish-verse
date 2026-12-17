"use client";

import React, { useState } from "react";
import { toast } from "sonner";
import { Gift, ChefHat, Copy, Share2, X } from "lucide-react";
import type { MarketplaceShop } from "@/lib/marketplace-types";

export function WalletReferralModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  if (!open) return null;
  const referralCode = "FISH-9840";
  const shareMsg = `Order chemical-free Dam & Sea fish delivered chilled in 30 mins on FISHVERSE! Use my referral code ${referralCode} to get ₹50 OFF on ₹499+: https://fishverse-aqua-marketplace.vercel.app`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Fishverse Rewards Wallet and Referral"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2942]/65 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Gift className="h-5 w-5 text-[#FC8019]" />
            <h3 className="font-display text-lg font-extrabold text-[#0F2942]">
              Fishverse Rewards &amp; Referrals
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close rewards modal"
            className="rounded-full bg-slate-100 p-1.5 text-slate-600 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="rounded-2xl bg-gradient-to-br from-[#0F2942] to-[#0F766E] p-5 text-white space-y-2">
          <p className="text-[11px] uppercase tracking-wider text-cyan-200 font-bold">
            Available Cashback Balance
          </p>
          <p className="font-mono text-3xl font-extrabold">₹120 Coins</p>
          <p className="text-xs text-cyan-100/90">
            Apply up to ₹35 instant savings per order in your Cart drawer, plus earn 2% cashback on every verified UPI / Razorpay order.
          </p>
        </div>

        <div className="rounded-2xl bg-orange-50/70 p-4 ring-1 ring-[#FC8019]/25 space-y-2.5">
          <p className="text-xs font-extrabold text-[#0F2942]">
            Share with a Friend: Both Get ₹50 OFF on ₹499+!
          </p>
          <div className="flex items-center justify-between rounded-xl bg-white px-3.5 py-2.5 ring-1 ring-slate-200">
            <span className="font-mono text-base font-extrabold tracking-wider text-[#FC8019]">
              {referralCode}
            </span>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(referralCode);
                toast.success(`Referral code ${referralCode} copied!`);
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-[#0F2942] px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
            >
              <Copy className="h-3 w-3" /> Copy
            </button>
          </div>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(shareMsg)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
          >
            <Share2 className="h-3.5 w-3.5" /> Invite Friends on WhatsApp
          </a>
        </div>
      </div>
    </div>
  );
}

export function BulkCateringModal({
  open,
  onClose,
  shops,
  defaultShopId,
}: {
  open: boolean;
  onClose: () => void;
  shops: MarketplaceShop[];
  defaultShopId?: string;
}) {
  const [shopId, setShopId] = useState(defaultShopId || shops[0]?.id || "");
  const [businessName, setBusinessName] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [estimatedKg, setEstimatedKg] = useState(15);
  const [preferredFish, setPreferredFish] = useState("Vanjaram Fry Slices & Tiger Prawns");
  const [eventDate, setEventDate] = useState(() =>
    new Date(Date.now() + 86400000).toISOString().slice(0, 10)
  );
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const targetShopId = shopId || shops[0]?.id || "";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/marketplace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_bulk_inquiry",
          shopId: targetShopId,
          businessOrEventName: businessName || "Family Function / Restaurant",
          contactName,
          contactPhone,
          estimatedKg,
          preferredFish,
          eventDate,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not submit bulk quote request.");
        return;
      }
      toast.success("Wholesale / Event inquiry sent! The shop owner will send a quote on WhatsApp.");
      setBusinessName("");
      setNotes("");
      onClose();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Bulk Restaurant and Event Seafood Orders"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2942]/65 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ChefHat className="h-5 w-5 text-[#FC8019]" />
            <h3 className="font-display text-lg font-extrabold text-[#0F2942]">
              Bulk, Restaurant &amp; Event Catering (5 kg+)
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bulk order modal"
            className="rounded-full bg-slate-100 p-1.5 text-slate-600 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div>
            <label className="font-bold text-slate-600">Select Fulfilling Partner Shop</label>
            <select
              value={targetShopId}
              onChange={(e) => setShopId(e.target.value)}
              className="mt-1 w-full rounded-xl bg-slate-50 px-3 py-2 font-semibold text-[#0F2942] ring-1 ring-slate-200"
            >
              {shops.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.city})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              required
              placeholder="Hotel / PG / Function Name"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              className="rounded-xl bg-slate-50 px-3 py-2 ring-1 ring-slate-200"
            />
            <input
              required
              placeholder="Your Contact Name *"
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              className="rounded-xl bg-slate-50 px-3 py-2 ring-1 ring-slate-200"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              required
              placeholder="10-digit WhatsApp *"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              className="rounded-xl bg-slate-50 px-3 py-2 ring-1 ring-slate-200"
            />
            <input
              type="number"
              min={5}
              required
              placeholder="Qty (kg)"
              value={estimatedKg}
              onChange={(e) => setEstimatedKg(Number(e.target.value))}
              className="rounded-xl bg-slate-50 px-3 py-2 ring-1 ring-slate-200"
            />
            <input
              type="date"
              required
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              className="rounded-xl bg-slate-50 px-3 py-2 ring-1 ring-slate-200"
            />
          </div>

          <input
            required
            placeholder="Preferred fish & cut style (e.g. 10kg Vanjaram Fry Slices, 5kg Tiger Prawns)"
            value={preferredFish}
            onChange={(e) => setPreferredFish(e.target.value)}
            className="w-full rounded-xl bg-slate-50 px-3 py-2 ring-1 ring-slate-200"
          />

          <textarea
            rows={2}
            placeholder="Delivery timing, GST invoice requirements, ice-box packing notes..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-xl bg-slate-50 px-3 py-2 ring-1 ring-slate-200"
          />

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-[#FC8019] py-2.5 text-sm font-extrabold text-white hover:bg-[#e5700e] disabled:opacity-60 cursor-pointer"
          >
            {busy ? "Sending Inquiry..." : "Request Wholesale Quote & Payment Link"}
          </button>
        </form>
      </div>
    </div>
  );
}
