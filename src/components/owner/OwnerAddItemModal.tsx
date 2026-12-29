"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Fish,
  Image as ImageIcon,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import {
  ALL_ITEM_CATEGORIES,
  ITEM_CATEGORY_META,
  type FishLibraryItem,
  type ItemCategory,
  type MarketplaceProduct,
  type SkinOption,
  type WaterType,
} from "@/lib/marketplace-types";
import type { AppLang } from "@/lib/i18n";
import { OWNER_TEXT } from "@/lib/owner-i18n";
import { compressPhotoToWebp800, uploadCompressedPhoto } from "@/lib/image-compress";
import {
  buildInitialPackDraft,
  PackPriceEditorFields,
  type PackPriceDraft,
} from "./PackPriceEditorFields";
import { CutOptionsEditor } from "./CutOptionsEditor";

type ModalMode = "choose" | "library_list" | "library_price" | "custom_form" | "edit";

export function OwnerAddItemModal({
  open,
  onClose,
  shopId,
  lang,
  fishLibrary,
  editingProduct,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  shopId: string;
  lang: AppLang;
  fishLibrary: FishLibraryItem[];
  editingProduct: MarketplaceProduct | null;
  onSaved: (nextProducts: MarketplaceProduct[], nextLib?: FishLibraryItem[]) => void;
}) {
  const t = OWNER_TEXT[lang];
  const [mode, setMode] = useState<ModalMode>("choose");
  const [libSearch, setLibSearch] = useState("");
  const [pickedLib, setPickedLib] = useState<FishLibraryItem | null>(null);

  const [name, setName] = useState("");
  const [tamilName, setTamilName] = useState("");
  const [itemCategory, setItemCategory] = useState<ItemCategory>("fish");
  const [skinOption, setSkinOption] = useState<SkinOption>("not_applicable");
  const [waterType, setWaterType] = useState<WaterType>("SEA FISH");
  const [pricePerKg, setPricePerKg] = useState("480");
  const [packDraft, setPackDraft] = useState<PackPriceDraft>(() =>
    buildInitialPackDraft({ pricePerKg: 480 })
  );
  const [stockKg, setStockKg] = useState("10");
  const [description, setDescription] = useState("");
  const [cutOptions, setCutOptions] = useState<string[]>([]);
  const [requireCutSelection, setRequireCutSelection] = useState(false);
  const [imageUrl, setImageUrl] = useState("/images/seer-fish.webp");

  const [previewUrl, setPreviewUrl] = useState<string>("");
  const [compressionNote, setCompressionNote] = useState<string>("");
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    setUploadProgress(0);
    setCompressionNote("");
    if (editingProduct) {
      setMode("edit");
      setName(editingProduct.name);
      setTamilName(editingProduct.tamilName);
      setItemCategory(editingProduct.itemCategory || "fish");
      setSkinOption(editingProduct.skinOption || "not_applicable");
      setWaterType(editingProduct.waterType);
      setPricePerKg(String(editingProduct.pricePerKg));
      setPackDraft(buildInitialPackDraft(editingProduct));
      setStockKg(String(Math.max(1, Math.round(editingProduct.stockGrams / 1000))));
      setDescription(editingProduct.description);
      setCutOptions(Array.isArray(editingProduct.cutOptions) ? [...editingProduct.cutOptions] : []);
      setRequireCutSelection(Boolean(editingProduct.requireCutSelection));
      setImageUrl(editingProduct.imageUrl);
      setPreviewUrl(editingProduct.imageUrl);
    } else {
      setMode("choose");
      setPickedLib(null);
      setLibSearch("");
      setName("");
      setTamilName("");
      setItemCategory("fish");
      setSkinOption("not_applicable");
      setWaterType("SEA FISH");
      setPricePerKg("480");
      setPackDraft(buildInitialPackDraft({ pricePerKg: 480 }));
      setStockKg("10");
      setDescription("");
      setCutOptions([]);
      setRequireCutSelection(false);
      setImageUrl("/images/seer-fish.webp");
      setPreviewUrl("");
    }
  }, [open, editingProduct]);

  if (!open) return null;

  const handleSelectPhoto = async (file: File) => {
    setErrorMsg(null);
    setUploadProgress(5);
    setUploading(true);
    try {
      const { compressedFile, previewUrl: localPreview, originalBytes, compressedBytes } =
        await compressPhotoToWebp800(file);
      setPreviewUrl(localPreview);
      const origKb = Math.round(originalBytes / 1024);
      const nextKb = Math.round(compressedBytes / 1024);
      setCompressionNote(`Compressed ${origKb} KB → ${nextKb} KB (WebP, max 800 px)`);

      const uploaded = await uploadCompressedPhoto({
        file: compressedFile,
        bucket: "shop-assets",
        shopId,
        onProgress: (pct) => setUploadProgress(pct),
      });
      setImageUrl(uploaded.url);
      toast.success("Photo ready!");
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Photo could not be uploaded. Try taking another photo or choosing from gallery.";
      setErrorMsg(msg);
      setUploadProgress(0);
    } finally {
      setUploading(false);
    }
  };

  const handleAddFromLibrary = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pickedLib) return;
    const price = Number(packDraft.price1kg || pricePerKg);
    const kg = Number(stockKg);
    if (!Number.isFinite(price) || price < 50) {
      setErrorMsg("Enter a valid 1 kg price (at least ₹50).");
      return;
    }
    if (!Number.isFinite(kg) || kg < 0) {
      setErrorMsg("Enter stock in kg (0 or more).");
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    try {
      const packPayload = {
        pricingMode: packDraft.pricingMode,
        allow250g: packDraft.allow250g,
        allow500g: packDraft.allow500g,
        allow1kg: packDraft.allow1kg,
        price1kg: Math.round(price),
        price500g: Math.max(1, Math.round(Number(packDraft.price500g || price / 2))),
        price250g: Math.max(1, Math.round(Number(packDraft.price250g || price / 4))),
        displayUnit: packDraft.displayUnit,
        customPacks: packDraft.customPacks,
      };
      const res = await fetch("/api/marketplace", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "add_product",
          shopId,
          libraryItemId: pickedLib.id,
          pricePerKg: Math.round(price),
          ...packPayload,
          cutOptions,
          requireCutSelection,
          stockGrams: Math.round(kg * 1000),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not add fish. Check price and try again.");
        return;
      }
      if (data.product?.id) {
        void fetch("/api/commerce", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "save_product_meta",
            shopId,
            productId: data.product.id,
            ...packPayload,
            availableStockGrams: Math.round(kg * 1000),
          }),
        }).catch(() => {});
      }
      onSaved(data.products, data.fishLibrary);
      toast.success(`${pickedLib.name} added to your shop!`);
      onClose();
    } catch {
      setErrorMsg("Network error while saving item. Check mobile data and tap Add again.");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCustomOrEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setErrorMsg("Enter the fish name in English (at least 2 letters).");
      return;
    }
    const price = Number(packDraft.price1kg || pricePerKg);
    const kg = Number(stockKg);
    if (!Number.isFinite(price) || price < 50) {
      setErrorMsg("Enter a valid 1 kg price (at least ₹50).");
      return;
    }
    if (!Number.isFinite(kg) || kg < 0) {
      setErrorMsg("Enter valid stock weight in kg (0 or more).");
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      const isEdit = Boolean(editingProduct);
      const packPayload = {
        pricingMode: packDraft.pricingMode,
        allow250g: packDraft.allow250g,
        allow500g: packDraft.allow500g,
        allow1kg: packDraft.allow1kg,
        price1kg: Math.round(price),
        price500g: Math.max(1, Math.round(Number(packDraft.price500g || price / 2))),
        price250g: Math.max(1, Math.round(Number(packDraft.price250g || price / 4))),
        displayUnit: packDraft.displayUnit,
        customPacks: packDraft.customPacks,
      };
      const res = await fetch("/api/marketplace", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: isEdit ? "edit_product" : "add_product",
          shopId,
          ...(isEdit && editingProduct ? { productId: editingProduct.id } : {}),
          name: name.trim(),
          tamilName: tamilName.trim() || name.trim(),
          itemCategory,
          skinOption,
          cleanedYieldPct: ITEM_CATEGORY_META[itemCategory].defaultYieldPct,
          waterType,
          pricePerKg: Math.round(price),
          ...packPayload,
          stockGrams: Math.round(kg * 1000),
          description: description.trim() || "Fresh catch cleaned and custom-cut to order.",
          cutOptions,
          requireCutSelection,
          imageUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not save fish details. Check fields and try again.");
        return;
      }
      const savedId = isEdit ? editingProduct?.id : data.product?.id;
      if (savedId) {
        void fetch("/api/commerce", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "save_product_meta",
            shopId,
            productId: savedId,
            ...packPayload,
            availableStockGrams: Math.round(kg * 1000),
          }),
        }).catch(() => {});
      }
      onSaved(data.products, data.fishLibrary);
      toast.success(
        isEdit
          ? `${name.trim()} updated!`
          : `${name.trim()} added to your shop & sent to Admin for shared library approval!`
      );
      onClose();
    } catch {
      setErrorMsg("Network error saving item. Please check connection and tap Save again.");
    } finally {
      setSaving(false);
    }
  };

  const approvedLibrary = fishLibrary.filter((f) => {
    const okStatus = f.status === "APPROVED" || f.submittedByShopId === shopId;
    if (!okStatus) return false;
    const q = libSearch.trim().toLowerCase();
    if (!q) return true;
    return f.name.toLowerCase().includes(q) || f.tamilName.toLowerCase().includes(q);
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Add or Edit Fish Item"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0F2942]/75 sm:p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-xl max-h-[94dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl overflow-hidden text-[#0F2942]">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 bg-white">
          <div className="flex items-center gap-2">
            {mode !== "choose" && mode !== "edit" && (
              <button
                type="button"
                aria-label="Go back"
                onClick={() => {
                  setErrorMsg(null);
                  setMode(mode === "library_price" ? "library_list" : "choose");
                }}
                className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-2xl bg-slate-100 text-[#0F2942] cursor-pointer"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
            )}
            <h2 className="font-display text-xl font-extrabold text-[#0F2942]">
              {mode === "edit"
                ? `Edit ${editingProduct?.name}`
                : mode === "library_list"
                ? "Pick Fish from Library"
                : mode === "library_price"
                ? pickedLib?.name || "Enter Price & Stock"
                : mode === "custom_form"
                ? "Add New Custom Fish"
                : t.chooseMethodTitle}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-2xl bg-slate-100 text-slate-700 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-lg">
          {errorMsg && (
            <div className="rounded-2xl bg-rose-50 border-2 border-rose-300 p-4 text-base font-bold text-rose-800">
              {errorMsg}
            </div>
          )}

          {/* STEP 1: TWO CLEAR CHOICES */}
          {mode === "choose" && (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => setMode("library_list")}
                className="w-full min-h-[110px] rounded-3xl bg-[#F8FAFC] p-5 text-left ring-2 ring-[#0F2942]/20 hover:ring-[#15803D] hover:bg-emerald-50/40 flex items-center gap-4 cursor-pointer"
              >
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#15803D] text-white">
                  <Fish className="h-7 w-7" />
                </span>
                <div>
                  <p className="font-display text-xl font-extrabold text-[#0F2942]">
                    {t.libraryChoiceTitle}
                  </p>
                  <p className="text-base text-slate-700 mt-1">{t.libraryChoiceSub}</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setMode("custom_form")}
                className="w-full min-h-[110px] rounded-3xl bg-[#F8FAFC] p-5 text-left ring-2 ring-[#0F2942]/20 hover:ring-[#C2410C] hover:bg-orange-50/40 flex items-center gap-4 cursor-pointer"
              >
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#C2410C] text-white">
                  <Sparkles className="h-7 w-7" />
                </span>
                <div>
                  <p className="font-display text-xl font-extrabold text-[#0F2942]">
                    {t.customChoiceTitle}
                  </p>
                  <p className="text-base text-slate-700 mt-1">{t.customChoiceSub}</p>
                </div>
              </button>
            </div>
          )}

          {/* CHOICE A1: PICK FROM SHARED LIBRARY */}
          {mode === "library_list" && (
            <div className="space-y-4">
              <div className="relative">
                <Search className="absolute left-4 top-4 h-5 w-5 text-slate-500" />
                <input
                  value={libSearch}
                  onChange={(e) => setLibSearch(e.target.value)}
                  placeholder="Search fish name (Vanjaram, Rohu, விரால்...)"
                  className="w-full min-h-[52px] rounded-2xl bg-slate-50 pl-12 pr-4 py-3 text-lg text-[#0F2942] ring-1 ring-slate-300"
                />
              </div>

              <div className="space-y-3">
                {approvedLibrary.map((lib) => (
                  <button
                    key={lib.id}
                    type="button"
                    onClick={() => {
                      const sPrice = lib.suggestedPricePerKg || 450;
                      setPickedLib(lib);
                      setPricePerKg(String(sPrice));
                      setPackDraft(buildInitialPackDraft({ pricePerKg: sPrice }));
                      setCutOptions(Array.isArray(lib.defaultCutOptions) ? [...lib.defaultCutOptions] : []);
                      setRequireCutSelection(false);
                      setStockKg("10");
                      setMode("library_price");
                    }}
                    className="w-full rounded-2xl bg-white p-3.5 text-left ring-1 ring-slate-200 hover:ring-[#15803D] flex items-center gap-4 cursor-pointer"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={lib.imageUrl}
                      alt={lib.name}
                      className="h-16 w-16 rounded-2xl object-cover ring-1 ring-slate-200 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-display text-lg font-extrabold text-[#0F2942] truncate">
                        {lib.name}
                      </p>
                      <p className="text-base font-semibold text-slate-600 truncate">
                        {lib.tamilName}
                      </p>
                      <span className="inline-block mt-1 rounded-lg bg-slate-100 px-2.5 py-0.5 text-sm font-bold text-[#0F2942]">
                        {lib.waterType}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* CHOICE A2: ENTER PRICE & STOCK FOR LIBRARY FISH */}
          {mode === "library_price" && pickedLib && (
            <form onSubmit={handleAddFromLibrary} className="space-y-5">
              <div className="flex items-center gap-4 rounded-2xl bg-[#F8FAFC] p-4 ring-1 ring-slate-200">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={pickedLib.imageUrl}
                  alt={pickedLib.name}
                  className="h-20 w-20 rounded-2xl object-cover ring-1 ring-slate-200 shrink-0"
                />
                <div>
                  <p className="font-display text-xl font-extrabold text-[#0F2942]">
                    {pickedLib.name}
                  </p>
                  <p className="text-base font-semibold text-slate-700">{pickedLib.tamilName}</p>
                </div>
              </div>

              <PackPriceEditorFields value={packDraft} onChange={setPackDraft} lang={lang} />

              <div>
                <label className="block text-base font-extrabold text-[#0F2942] mb-1.5">
                  Today&apos;s Stock (kg) *
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step={0.5}
                  required
                  value={stockKg}
                  onChange={(e) => setStockKg(e.target.value)}
                  className="w-full min-h-[56px] rounded-2xl bg-slate-50 px-4 py-3 font-mono text-2xl font-extrabold text-[#0F2942] ring-2 ring-slate-300 focus:ring-[#15803D]"
                />
              </div>

              <CutOptionsEditor
                category={itemCategory}
                itemName={pickedLib.name}
                cuts={cutOptions}
                requireCutSelection={requireCutSelection}
                lang={lang}
                onChangeCuts={setCutOptions}
                onChangeRequireCut={setRequireCutSelection}
              />

              <button
                type="submit"
                disabled={saving}
                className="w-full min-h-[56px] rounded-2xl bg-[#15803D] px-6 py-3 text-lg font-extrabold text-white shadow-lg hover:bg-[#166534] disabled:opacity-50 cursor-pointer"
              >
                {saving ? "Adding to Shop..." : "Add to My Shop Now"}
              </button>
            </form>
          )}

          {/* CHOICE B / EDIT: CUSTOM FISH FORM + CAMERA/GALLERY WEBP COMPRESSION */}
          {(mode === "custom_form" || mode === "edit") && (
            <form onSubmit={handleSaveCustomOrEdit} className="space-y-4">
              {mode === "custom_form" && (
                <div className="rounded-2xl bg-amber-50 border border-amber-300 p-3.5 text-base font-semibold text-amber-950">
                  Appears in your shop right away. Admin approves it before other shops can see it in the shared library.
                </div>
              )}

              <div>
                <label className="block text-base font-extrabold text-[#0F2942] mb-1.5">
                  {lang === "ta" ? "பிரிவைத் தேர்ந்தெடுக்கவும் *" : "Item Category *"}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {ALL_ITEM_CATEGORIES.map((cat) => {
                    const meta = ITEM_CATEGORY_META[cat];
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          setItemCategory(cat);
                          if (!previewUrl || previewUrl.startsWith("/images/")) {
                            setImageUrl(meta.imageUrl);
                            setPreviewUrl(meta.imageUrl);
                          }
                          if (cat === "chicken" || cat === "duck" || cat === "turkey") setSkinOption("skinless");
                          else setSkinOption("not_applicable");
                          if (cat === "eggs_marinades") {
                            setPackDraft((prev) => ({
                              ...prev,
                              pricingMode: "custom_packs",
                              customPacks: [
                                { grams: 360, label: "6 pcs", price: 45, enabled: true },
                                { grams: 720, label: "12 pcs", price: 88, enabled: true },
                                { grams: 1800, label: "30 pcs", price: 210, enabled: true },
                              ],
                            }));
                          }
                        }}
                        className={`min-h-[48px] rounded-2xl px-2 py-2 text-xs font-extrabold flex items-center justify-center gap-1 cursor-pointer ${
                          itemCategory === cat
                            ? "bg-[#0F2942] text-white"
                            : "bg-slate-100 text-[#0F2942] ring-1 ring-slate-300"
                        }`}
                      >
                        <span>{meta.emoji}</span>
                        <span className="truncate">{lang === "ta" ? meta.labelTa : meta.labelEn}</span>
                      </button>
                    );
                  })}
                </div>
                {ITEM_CATEGORY_META[itemCategory].requiresComplianceApproval && (
                  <p className="mt-2 rounded-xl bg-amber-50 p-2.5 text-xs font-bold text-amber-950 ring-1 ring-amber-300">
                    Note: {ITEM_CATEGORY_META[itemCategory].labelEn} is a regulated category. Listings require Admin legal &amp; FSSAI approval before appearing publicly.
                  </p>
                )}
              </div>

              {itemCategory === "chicken" && (
                <div className="flex flex-wrap gap-2">
                  {(["skinless", "with_skin"] as const).map((sk) => (
                    <button
                      key={sk}
                      type="button"
                      onClick={() => setSkinOption(sk)}
                      className={`min-h-[44px] rounded-xl px-4 text-sm font-bold cursor-pointer ${
                        skinOption === sk
                          ? "bg-amber-500 text-[#031628]"
                          : "bg-slate-100 text-[#0F2942] ring-1 ring-slate-300"
                      }`}
                    >
                      {sk === "skinless" ? "Skinless (தோல் நீக்கியது)" : "With Skin (தோலுடன்)"}
                    </button>
                  ))}
                </div>
              )}

              <div>
                <label className="block text-base font-extrabold text-[#0F2942] mb-1">
                  {itemCategory === "fish" ? "Fish Name (English) *" : "Item Name (English) *"}
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Black Pomfret"
                  className="w-full min-h-[52px] rounded-2xl bg-slate-50 px-4 py-3 text-lg text-[#0F2942] ring-1 ring-slate-300"
                />
              </div>

              <div>
                <label className="block text-base font-extrabold text-[#0F2942] mb-1">
                  Tamil Name (தமிழ் பெயர்)
                </label>
                <input
                  value={tamilName}
                  onChange={(e) => setTamilName(e.target.value)}
                  placeholder="e.g. கருப்பு வாவல்"
                  className="w-full min-h-[52px] rounded-2xl bg-slate-50 px-4 py-3 text-lg text-[#0F2942] ring-1 ring-slate-300"
                />
              </div>

              {itemCategory === "fish" && (
              <div>
                <label className="block text-base font-extrabold text-[#0F2942] mb-1">
                  Water Type *
                </label>
                <div className="grid grid-cols-2 gap-3">
                  {(["SEA FISH", "DAM FISH"] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setWaterType(cat)}
                      className={`min-h-[52px] rounded-2xl text-base font-extrabold cursor-pointer ${
                        waterType === cat
                          ? "bg-[#0F2942] text-white"
                          : "bg-slate-100 text-[#0F2942] ring-1 ring-slate-300"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>
              )}

              <PackPriceEditorFields value={packDraft} onChange={setPackDraft} lang={lang} />

              <div>
                <label className="block text-base font-extrabold text-[#0F2942] mb-1">
                  Stock (kg) *
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step={0.5}
                  required
                  value={stockKg}
                  onChange={(e) => setStockKg(e.target.value)}
                  className="w-full min-h-[52px] rounded-2xl bg-slate-50 px-4 py-3 font-mono text-xl font-extrabold text-[#0F2942] ring-1 ring-slate-300"
                />
              </div>

              <div>
                <label className="block text-base font-extrabold text-[#0F2942] mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Fresh catch details (taste, best for fry or curry)..."
                  className="w-full rounded-2xl bg-slate-50 px-4 py-3 text-base text-[#0F2942] ring-1 ring-slate-300"
                />
              </div>

              <CutOptionsEditor
                category={itemCategory}
                itemName={name}
                cuts={cutOptions}
                requireCutSelection={requireCutSelection}
                lang={lang}
                onChangeCuts={setCutOptions}
                onChangeRequireCut={setRequireCutSelection}
              />

              {/* Camera + Gallery Upload with Mobile WebP Compression & Progress Bar */}
              <div className="rounded-2xl bg-[#F8FAFC] p-4 ring-1 ring-slate-300 space-y-3">
                <p className="text-base font-extrabold text-[#0F2942]">
                  Fish Photo (Auto-compressed to 800 px WebP)
                </p>

                <div className="grid grid-cols-2 gap-3">
                  <label className="min-h-[52px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#0F2942] px-3 py-2 text-base font-bold text-white cursor-pointer">
                    <Camera className="h-5 w-5" />
                    Camera
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      capture="environment"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleSelectPhoto(f);
                      }}
                    />
                  </label>
                  <label className="min-h-[52px] inline-flex items-center justify-center gap-2 rounded-2xl bg-white px-3 py-2 text-base font-bold text-[#0F2942] ring-2 ring-slate-300 cursor-pointer">
                    <ImageIcon className="h-5 w-5 text-[#C2410C]" />
                    Gallery
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleSelectPhoto(f);
                      }}
                    />
                  </label>
                </div>

                {uploadProgress > 0 && (
                  <div className="space-y-1">
                    <div className="h-3 w-full rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className="h-full bg-[#15803D] transition-all"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                    <p className="text-sm font-bold text-[#15803D] flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4" />
                      {uploading
                        ? `Uploading ${uploadProgress}%...`
                        : compressionNote || "Photo uploaded (100%)"}
                    </p>
                  </div>
                )}

                {(previewUrl || imageUrl) && (
                  <div className="flex items-center gap-3 pt-1">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={previewUrl || imageUrl}
                      alt="Selected fish preview"
                      className="h-20 w-24 rounded-2xl object-cover ring-1 ring-slate-300"
                    />
                    <span className="text-sm text-slate-700 font-semibold">
                      {compressionNote || "Selected shop fish photo"}
                    </span>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={saving || uploading}
                className="w-full min-h-[56px] rounded-2xl bg-[#15803D] px-6 py-3 text-lg font-extrabold text-white shadow-lg hover:bg-[#166534] disabled:opacity-50 cursor-pointer"
              >
                {saving
                  ? "Saving..."
                  : mode === "edit"
                  ? "Save Changes"
                  : "Add Custom Fish Now"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
