"use client";

import { ChangeEvent, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { toast as sonnerToast } from "sonner";
import type { LiveProductRecord, LiveStoreState } from "@/lib/store";
import { isApiMediaUrl } from "@/lib/marketplace-types";
import {
  Scale,
  Tag,
  Store,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Upload,
} from "lucide-react";

type AdminTab = "rates" | "offers" | "branding";

function broadcastUpdate() {
  try {
    const ch = new BroadcastChannel("fishverse-live-store");
    ch.postMessage({ type: "storefront-updated", at: Date.now() });
    ch.close();
  } catch {
    // BroadcastChannel unavailable in older environments
  }
}

export function LiveShopAdminPanel({
  variant = "light",
}: {
  variant?: "light" | "dark";
}) {
  const [tab, setTab] = useState<AdminTab>("rates");
  const [store, setStore] = useState<LiveStoreState | null>(null);
  const [drafts, setDrafts] = useState<Record<string, LiveProductRecord>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const [offerDraft, setOfferDraft] = useState({
    title: "",
    subtitle: "",
    promoCode: "",
    discountPercent: 10,
    minOrderINR: 1000,
    active: true,
  });

  const [brandingDraft, setBrandingDraft] = useState({
    name: "",
    branch: "",
    city: "",
    hours: "",
    phone: "",
  });

  useEffect(() => {
    let active = true;
    fetch("/api/storefront", { cache: "no-store" })
      .then((res) => res.json())
      .then((data: LiveStoreState) => {
        if (!active) return;
        setStore(data);
        const map: Record<string, LiveProductRecord> = {};
        for (const p of data.products) {
          map[p.id] = p;
        }
        setDrafts(map);
        setOfferDraft(data.offer);
        setBrandingDraft({
          name: data.branding.name,
          branch: data.branding.branch,
          city: data.branding.city,
          hours: data.branding.hours,
          phone: data.branding.phone,
        });
      })
      .catch(() => {
        if (active) setToast({ kind: "err", text: "Unable to load storefront data." });
      });
    return () => {
      active = false;
    };
  }, []);

  const showToast = (kind: "ok" | "err", text: string) => {
    setToast({ kind, text });
    if (kind === "ok") {
      sonnerToast.success(text);
    } else {
      sonnerToast.error(text);
    }
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3500);
  };

  const updateProductField = (
    id: string,
    patch: Partial<Pick<LiveProductRecord, "pricePerKg" | "stockGrams" | "available" | "image">>
  ) => {
    setDrafts((prev) => ({
      ...prev,
      [id]: { ...prev[id], ...patch },
    }));
  };

  const uploadProductPhoto = async (productId: string, e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSavingId(productId);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const upRes = await fetch("/api/media", { method: "POST", body: fd });
      const upJson = await upRes.json();
      if (!upRes.ok) {
        showToast("err", upJson.error || "Upload failed.");
        return;
      }
      const res = await fetch("/api/storefront", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, image: upJson.url }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast("err", json.error || "Could not update photo.");
        return;
      }
      setStore(json as LiveStoreState);
      updateProductField(productId, { image: upJson.url });
      broadcastUpdate();
      showToast("ok", "Product photo uploaded & synced live.");
    } catch {
      showToast("err", "Upload network error.");
    } finally {
      setSavingId(null);
    }
  };

  const saveProductLive = async (productId: string) => {
    const draft = drafts[productId];
    if (!draft) return;
    setSavingId(productId);
    try {
      const res = await fetch("/api/storefront", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: draft.id,
          pricePerKg: draft.pricePerKg,
          stockGrams: draft.stockGrams,
          available: draft.available,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast("err", json.error || "Failed to save product update.");
        return;
      }
      setStore(json as LiveStoreState);
      broadcastUpdate();
      showToast("ok", `${draft.nameEn} updated live on customer storefront.`);
    } catch {
      showToast("err", "Network error while saving.");
    } finally {
      setSavingId(null);
    }
  };

  const saveOfferLive = async () => {
    setSavingId("offer");
    try {
      const res = await fetch("/api/storefront", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ offer: offerDraft }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast("err", json.error || "Failed to save offer.");
        return;
      }
      setStore(json as LiveStoreState);
      broadcastUpdate();
      showToast("ok", "Offer & poster updated live on customer storefront.");
    } catch {
      showToast("err", "Network error while saving offer.");
    } finally {
      setSavingId(null);
    }
  };

  const saveBrandingLive = async () => {
    setSavingId("branding");
    try {
      const res = await fetch("/api/storefront", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ branding: brandingDraft }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast("err", json.error || "Failed to save branding.");
        return;
      }
      setStore(json as LiveStoreState);
      broadcastUpdate();
      showToast("ok", "Store branding updated live on customer storefront.");
    } catch {
      showToast("err", "Network error while saving branding.");
    } finally {
      setSavingId(null);
    }
  };

  const isLight = variant === "light";
  const cardBg = isLight
    ? "bg-white ring-1 ring-slate-200/80 text-slate-900 shadow-sm"
    : "bg-[#0A2238] ring-1 ring-white/10 text-white";
  const mutedText = isLight ? "text-slate-500" : "text-[#AAB8C5]";
  const inputStyle = isLight
    ? "bg-white text-slate-900 ring-1 ring-slate-200 focus:ring-2 focus:ring-teal-600"
    : "bg-[#061526] text-white ring-1 ring-white/15 focus:ring-2 focus:ring-[#29D9F2]";

  return (
    <div className="space-y-6">
      {/* Top Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className={`text-sm ${mutedText}`}>
          Every saved change updates the customer storefront in real time.
        </p>
        <Link
          href={`/s/${store?.branding.slug ?? "marina-fresh-catch"}`}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
            isLight
              ? "bg-white text-slate-800 ring-1 ring-slate-200 hover:bg-slate-50"
              : "bg-white/10 text-white ring-1 ring-white/15 hover:bg-white/15"
          }`}
        >
          <ExternalLink className="h-3.5 w-3.5" />
          View customer shop
        </Link>
      </div>

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-2xl px-4 py-3 text-xs font-semibold ${
            toast.kind === "ok"
              ? "bg-teal-500/15 text-teal-600 ring-1 ring-teal-500/30"
              : "bg-rose-500/15 text-rose-500 ring-1 ring-rose-500/30"
          }`}
        >
          {toast.kind === "ok" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Pill Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: "rates", label: "Rates & stock", icon: Scale },
          { id: "offers", label: "Offers & poster", icon: Tag },
          { id: "branding", label: "Store branding", icon: Store },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as AdminTab)}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? "bg-teal-700 text-white shadow-sm"
                  : isLight
                  ? "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
                  : "bg-white/8 text-[#AAB8C5] hover:text-white"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {!store ? (
        <div className={`rounded-2xl p-10 text-center text-sm ${cardBg}`}>
          <Loader2 className="mx-auto h-5 w-5 animate-spin text-teal-500 mb-2" />
          Loading live shop catalog...
        </div>
      ) : tab === "rates" ? (
        <div className="space-y-4">
          <div>
            <h2
              className={`font-display text-2xl font-bold ${
                isLight ? "text-slate-900" : "text-white"
              }`}
            >
              Daily fish rates & stock
            </h2>
            <p className={`text-sm ${mutedText}`}>
              Prices are entered per kilogram; stock is entered in grams.
            </p>
          </div>

          <div className="space-y-3">
            {store.products.map((product) => {
              const draft = drafts[product.id] ?? product;
              const isSaving = savingId === product.id;
              return (
                <div
                  key={product.id}
                  className={`rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${cardBg}`}
                >
                  <div className="flex items-center gap-3.5">
                    <div className="relative h-14 w-16 shrink-0 overflow-hidden rounded-xl ring-1 ring-white/15">
                      <Image
                        src={draft.image}
                        alt={product.nameEn}
                        fill
                        unoptimized={isApiMediaUrl(draft.image)}
                        className="object-cover"
                      />
                    </div>
                    <div>
                      <h3
                        className={`font-display text-base font-bold ${
                          isLight ? "text-slate-900" : "text-white"
                        }`}
                      >
                        {product.nameEn}
                      </h3>
                      <p className={`text-xs ${mutedText}`}>
                        {product.subtitle} · {product.nameTa}
                      </p>
                      <label className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-teal-500 hover:underline cursor-pointer">
                        <Upload className="h-3 w-3" />
                        <span>Upload photo</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={(e) => uploadProductPhoto(product.id, e)}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-end gap-4">
                    <div>
                      <label
                        htmlFor={`price-${product.id}`}
                        className={`block text-[11px] font-semibold mb-1 ${mutedText}`}
                      >
                        ₹ / kg
                      </label>
                      <input
                        id={`price-${product.id}`}
                        type="number"
                        min={0}
                        value={draft.pricePerKg}
                        onChange={(e) =>
                          updateProductField(product.id, {
                            pricePerKg: Number(e.target.value) || 0,
                          })
                        }
                        className={`w-28 rounded-xl px-3 py-2 font-mono text-sm focus:outline-none ${inputStyle}`}
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`stock-${product.id}`}
                        className={`block text-[11px] font-semibold mb-1 ${mutedText}`}
                      >
                        Stock (grams)
                      </label>
                      <input
                        id={`stock-${product.id}`}
                        type="number"
                        min={0}
                        step={250}
                        value={draft.stockGrams}
                        onChange={(e) =>
                          updateProductField(product.id, {
                            stockGrams: Number(e.target.value) || 0,
                          })
                        }
                        className={`w-32 rounded-xl px-3 py-2 font-mono text-sm focus:outline-none ${inputStyle}`}
                      />
                    </div>

                    <label className="inline-flex items-center gap-2 py-2 text-xs font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.available}
                        onChange={(e) =>
                          updateProductField(product.id, { available: e.target.checked })
                        }
                        className="h-4 w-4 accent-teal-600 rounded"
                      />
                      <span>Available</span>
                    </label>

                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => saveProductLive(product.id)}
                      className="rounded-xl bg-teal-600 hover:bg-teal-500 px-4 py-2 text-xs font-bold text-white transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      {isSaving ? "Saving..." : "Save live"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : tab === "offers" ? (
        <div className={`rounded-3xl p-6 sm:p-8 space-y-5 ${cardBg}`}>
          <div>
            <h2 className="font-display text-xl font-bold">Storefront Offer & Poster Banner</h2>
            <p className={`text-xs ${mutedText}`}>
              Updates the active discount banner and promo code on your customer storefront.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={`block text-xs font-semibold mb-1.5 ${mutedText}`}>
                Offer Headline
              </label>
              <input
                value={offerDraft.title}
                onChange={(e) => setOfferDraft((o) => ({ ...o, title: e.target.value }))}
                className={`w-full rounded-xl px-3.5 py-2.5 text-sm focus:outline-none ${inputStyle}`}
              />
            </div>
            <div>
              <label className={`block text-xs font-semibold mb-1.5 ${mutedText}`}>
                Promo Code
              </label>
              <input
                value={offerDraft.promoCode}
                onChange={(e) =>
                  setOfferDraft((o) => ({ ...o, promoCode: e.target.value.toUpperCase() }))
                }
                className={`w-full rounded-xl px-3.5 py-2.5 font-mono text-sm focus:outline-none ${inputStyle}`}
              />
            </div>
          </div>

          <div>
            <label className={`block text-xs font-semibold mb-1.5 ${mutedText}`}>
              Offer Subtitle
            </label>
            <input
              value={offerDraft.subtitle}
              onChange={(e) => setOfferDraft((o) => ({ ...o, subtitle: e.target.value }))}
              className={`w-full rounded-xl px-3.5 py-2.5 text-sm focus:outline-none ${inputStyle}`}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3 items-end">
            <div>
              <label className={`block text-xs font-semibold mb-1.5 ${mutedText}`}>
                Discount %
              </label>
              <input
                type="number"
                min={0}
                max={80}
                value={offerDraft.discountPercent}
                onChange={(e) =>
                  setOfferDraft((o) => ({
                    ...o,
                    discountPercent: Number(e.target.value) || 0,
                  }))
                }
                className={`w-full rounded-xl px-3.5 py-2.5 font-mono text-sm focus:outline-none ${inputStyle}`}
              />
            </div>
            <div>
              <label className={`block text-xs font-semibold mb-1.5 ${mutedText}`}>
                Min Order (₹)
              </label>
              <input
                type="number"
                min={0}
                value={offerDraft.minOrderINR}
                onChange={(e) =>
                  setOfferDraft((o) => ({
                    ...o,
                    minOrderINR: Number(e.target.value) || 0,
                  }))
                }
                className={`w-full rounded-xl px-3.5 py-2.5 font-mono text-sm focus:outline-none ${inputStyle}`}
              />
            </div>
            <label className="inline-flex items-center gap-2 py-2.5 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={offerDraft.active}
                onChange={(e) =>
                  setOfferDraft((o) => ({ ...o, active: e.target.checked }))
                }
                className="h-4 w-4 accent-teal-600"
              />
              <span>Show Offer Live</span>
            </label>
          </div>

          <button
            type="button"
            disabled={savingId === "offer"}
            onClick={saveOfferLive}
            className="rounded-xl bg-teal-600 hover:bg-teal-500 px-6 py-2.5 text-xs font-bold text-white cursor-pointer"
          >
            {savingId === "offer" ? "Saving..." : "Save offer live"}
          </button>
        </div>
      ) : (
        <div className={`rounded-3xl p-6 sm:p-8 space-y-5 ${cardBg}`}>
          <div>
            <h2 className="font-display text-xl font-bold">Store Branding & Hours</h2>
            <p className={`text-xs ${mutedText}`}>
              Updates the header, branch address, and timings on your customer QR storefront.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={`block text-xs font-semibold mb-1.5 ${mutedText}`}>
                Shop Name
              </label>
              <input
                value={brandingDraft.name}
                onChange={(e) => setBrandingDraft((b) => ({ ...b, name: e.target.value }))}
                className={`w-full rounded-xl px-3.5 py-2.5 text-sm focus:outline-none ${inputStyle}`}
              />
            </div>
            <div>
              <label className={`block text-xs font-semibold mb-1.5 ${mutedText}`}>
                Branch / Area
              </label>
              <input
                value={brandingDraft.branch}
                onChange={(e) => setBrandingDraft((b) => ({ ...b, branch: e.target.value }))}
                className={`w-full rounded-xl px-3.5 py-2.5 text-sm focus:outline-none ${inputStyle}`}
              />
            </div>
            <div>
              <label className={`block text-xs font-semibold mb-1.5 ${mutedText}`}>
                Operating Hours
              </label>
              <input
                value={brandingDraft.hours}
                onChange={(e) => setBrandingDraft((b) => ({ ...b, hours: e.target.value }))}
                className={`w-full rounded-xl px-3.5 py-2.5 text-sm focus:outline-none ${inputStyle}`}
              />
            </div>
            <div>
              <label className={`block text-xs font-semibold mb-1.5 ${mutedText}`}>
                Contact Phone
              </label>
              <input
                value={brandingDraft.phone}
                onChange={(e) => setBrandingDraft((b) => ({ ...b, phone: e.target.value }))}
                className={`w-full rounded-xl px-3.5 py-2.5 text-sm focus:outline-none ${inputStyle}`}
              />
            </div>
          </div>

          <button
            type="button"
            disabled={savingId === "branding"}
            onClick={saveBrandingLive}
            className="rounded-xl bg-teal-600 hover:bg-teal-500 px-6 py-2.5 text-xs font-bold text-white cursor-pointer"
          >
            {savingId === "branding" ? "Saving..." : "Save branding live"}
          </button>
        </div>
      )}
    </div>
  );
}
