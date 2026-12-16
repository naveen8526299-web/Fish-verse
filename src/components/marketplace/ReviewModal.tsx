"use client";

import { useState } from "react";
import { Star, X } from "lucide-react";
import { toast } from "sonner";
import type { MarketplaceProduct, MarketplaceReview, MarketplaceShop } from "@/lib/marketplace-types";

const FRESHNESS_TAGS = ["Super Fresh", "Clean Cut", "On-Time Delivery", "Great Packing"];

export function ReviewModal({
  open,
  onClose,
  shop,
  products,
  onSubmitted,
}: {
  open: boolean;
  onClose: () => void;
  shop?: MarketplaceShop;
  products: MarketplaceProduct[];
  onSubmitted: (shops: MarketplaceShop[], reviews: MarketplaceReview[]) => void;
}) {
  const [customerName, setCustomerName] = useState("");
  const [productId, setProductId] = useState("");
  const [rating, setRating] = useState(5);
  const [selectedTags, setSelectedTags] = useState<string[]>(["Super Fresh", "Clean Cut"]);
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);

  if (!open || !shop) return null;

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/marketplace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_review",
          shopId: shop.id,
          productId: productId || undefined,
          customerName: customerName || "Verified Buyer",
          rating,
          tags: selectedTags,
          comment: comment || "Very fresh catch and hygienic cut!",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not submit review.");
        return;
      }
      onSubmitted(data.shops, data.reviews);
      toast.success("Thank you! Your verified review is live.");
      setComment("");
      onClose();
    } catch {
      toast.error("Network error submitting review.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Write a Review"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2942]/60 p-4 backdrop-blur-sm"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-4"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0F2942]">Write a Review</h2>
            <p className="text-xs text-slate-500">{shop.name}</p>
          </div>
          <button
            type="button"
            aria-label="Close review modal"
            onClick={onClose}
            className="rounded-full bg-slate-100 p-1.5 text-slate-600 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1.5">Your Rating</label>
          <div className="flex gap-1.5">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setRating(star)}
                className="p-1 cursor-pointer"
              >
                <Star
                  className={`h-7 w-7 ${
                    star <= rating ? "fill-[#FC8019] text-[#FC8019]" : "text-slate-300"
                  }`}
                />
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1.5">Freshness Tags</label>
          <div className="flex flex-wrap gap-2">
            {FRESHNESS_TAGS.map((tag) => {
              const active = selectedTags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleTag(tag)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold cursor-pointer ${
                    active
                      ? "bg-emerald-100 text-[#16A34A] ring-1 ring-[#16A34A]/30"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <input
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="Your Name"
            required
            className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-[#0F2942] ring-1 ring-slate-200"
          />
          <select
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-[#0F2942] ring-1 ring-slate-200"
          >
            <option value="">Overall Shop</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        <textarea
          rows={3}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="How was the freshness, cut precision, and delivery time?"
          required
          className="w-full rounded-xl bg-slate-50 px-3 py-2.5 text-xs text-[#0F2942] ring-1 ring-slate-200"
        />

        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-2xl bg-[#FC8019] py-3 text-sm font-bold text-white hover:bg-[#e5700e] cursor-pointer"
        >
          {saving ? "Submitting..." : "Submit Verified Review"}
        </button>
      </form>
    </div>
  );
}
