"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { FolderPlus, Trash2, Upload } from "lucide-react";
import type { MarketplaceProduct, MarketplaceShop } from "@/lib/marketplace-types";

interface CollectionRow {
  id: string;
  shop_id: string;
  title: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  product_ids_json: string[];
  featured: boolean;
  sort_order: number;
  enabled: boolean;
}

const QUICK_COLLECTION_IDEAS = [
  "Today's Fresh Catch",
  "Premium Mutton",
  "Chicken Specials",
  "Family Packs",
];

export function PartnerCollectionsPanel({
  shop,
  products,
}: {
  shop: MarketplaceShop;
  products: MarketplaceProduct[];
}) {
  const [collections, setCollections] = useState<CollectionRow[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const ownProducts = products.filter((p) => p.shopId === shop.id);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/partner/collections", { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setCollections((d.collections || []) as CollectionRow[]);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleProduct = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleUpload = async (file: File | null) => {
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("bucket", "shop-assets");
      fd.append("shopId", shop.id);
      const res = await fetch("/api/media", { method: "POST", body: fd });
      const d = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !d.url) {
        toast.error(d.error || "Upload failed.");
        return;
      }
      setImageUrl(d.url);
      toast.success("Collection banner uploaded!");
    } finally {
      setUploading(false);
    }
  };

  const saveCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/partner/collections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          imageUrl: imageUrl || undefined,
          productIds: selectedIds,
          featured: true,
          enabled: true,
        }),
      });
      const d = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        toast.error(d.error || "Could not save collection.");
        return;
      }
      toast.success(`Saved collection "${title}"!`);
      setTitle("");
      setDescription("");
      setImageUrl("");
      setSelectedIds([]);
      void load();
    } finally {
      setSaving(false);
    }
  };

  const removeCollection = async (id: string) => {
    const res = await fetch(`/api/partner/collections?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      toast.success("Collection deleted.");
      void load();
    }
  };

  return (
    <div className="rounded-3xl bg-white p-5 ring-1 ring-[#DCE3DD] space-y-4">
      <div>
        <h3 className="font-display text-lg font-extrabold text-[#102B2E] flex items-center gap-2">
          <FolderPlus className="h-5 w-5 text-[#205651]" />
          Shop Collections
        </h3>
        <p className="text-xs text-slate-600 mt-0.5">
          Group your items into easy shelves like &ldquo;Today&apos;s Fresh Catch&rdquo; or &ldquo;Family Packs&rdquo;.
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {QUICK_COLLECTION_IDEAS.map((idea) => (
          <button
            key={idea}
            type="button"
            onClick={() => setTitle(idea)}
            className="rounded-full bg-[#F8F7F2] px-3 py-1 text-xs font-bold text-[#102B2E] ring-1 ring-[#DCE3DD] hover:ring-[#205651] cursor-pointer"
          >
            + {idea}
          </button>
        ))}
      </div>

      <form onSubmit={saveCollection} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Collection Name (e.g. Weekend Specials)"
            className="min-h-[46px] rounded-xl bg-slate-50 px-3.5 text-sm font-semibold text-[#102B2E] ring-1 ring-slate-300"
          />
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short description (optional)"
            className="min-h-[46px] rounded-xl bg-slate-50 px-3.5 text-sm font-semibold text-[#102B2E] ring-1 ring-slate-300"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            placeholder="Banner image URL (optional)"
            className="flex-1 min-w-[180px] min-h-[44px] rounded-xl bg-slate-50 px-3 text-xs font-mono ring-1 ring-slate-300"
          />
          <label className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#E7EFE9] px-4 text-xs font-extrabold text-[#102B2E] cursor-pointer">
            <Upload className="h-4 w-4" />
            {uploading ? "Uploading..." : "Upload Image"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => void handleUpload(e.target.files?.[0] || null)}
            />
          </label>
        </div>

        {ownProducts.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold text-slate-600">
              Select Items ({selectedIds.length} chosen)
            </p>
            <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto p-1">
              {ownProducts.map((p) => {
                const picked = selectedIds.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => toggleProduct(p.id)}
                    className={`rounded-full px-3 py-1 text-xs font-bold ring-1 cursor-pointer ${
                      picked
                        ? "bg-[#205651] text-white ring-[#205651]"
                        : "bg-slate-50 text-slate-700 ring-slate-200"
                    }`}
                  >
                    {p.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="inline-flex min-h-[46px] items-center gap-1.5 rounded-2xl bg-[#205651] px-5 text-sm font-extrabold text-white cursor-pointer disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save Collection"}
        </button>
      </form>

      {collections.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-slate-100">
          {collections.map((c) => (
            <div
              key={c.id}
              className="rounded-2xl bg-[#F8F7F2] px-4 py-3 flex items-center justify-between gap-2 text-xs ring-1 ring-[#DCE3DD]"
            >
              <div>
                <p className="font-extrabold text-[#102B2E]">{c.title}</p>
                <p className="text-slate-600">
                  {Array.isArray(c.product_ids_json) ? c.product_ids_json.length : 0} products
                  {c.description ? ` • ${c.description}` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void removeCollection(c.id)}
                aria-label={`Delete ${c.title}`}
                className="rounded-lg bg-rose-50 px-2.5 py-1.5 font-bold text-rose-700 ring-1 ring-rose-200 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
