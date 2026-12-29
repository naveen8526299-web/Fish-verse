"use client";

import { ChangeEvent, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { toast } from "sonner";
import type { LiveCampaignRecord, LiveProductRecord, LiveStoreState } from "@/lib/store";
import { isApiMediaUrl } from "@/lib/marketplace-types";
import type { TvDevice } from "@/data/fishverse";
import { DemoBadge, DoubleBezelCard } from "@/components/MotionPrimitives";
import {
  Sparkles,
  CheckCircle2,
  Tv,
  Wifi,
  QrCode,
  Volume2,
  Upload,
  Download,
  Film,
  Image as ImageIcon,
  Play,
  Loader2,
} from "lucide-react";

type AdTheme = "cyan" | "emerald" | "gold" | "abyssal";
type AdFormat = "Offer Poster" | "Offer Video Ad" | "TV Screen Ad" | "Voice-Over Reel";

const THEME_STYLES: Record<
  AdTheme,
  { label: string; accent: string; badgeBg: string; ring: string; canvasAccent: string }
> = {
  cyan: {
    label: "Ocean Cyan",
    accent: "#22E4F5",
    badgeBg: "bg-[#22E4F5] text-[#030E1C]",
    ring: "ring-[#22E4F5]/40",
    canvasAccent: "#22E4F5",
  },
  emerald: {
    label: "Harbour Emerald",
    accent: "#00E5B8",
    badgeBg: "bg-[#00E5B8] text-[#030E1C]",
    ring: "ring-[#00E5B8]/40",
    canvasAccent: "#00E5B8",
  },
  gold: {
    label: "Royal Gold",
    accent: "#F5C451",
    badgeBg: "bg-[#F5C451] text-[#030E1C]",
    ring: "ring-[#F5C451]/45",
    canvasAccent: "#F5C451",
  },
  abyssal: {
    label: "Coral Sunset",
    accent: "#FF9F6E",
    badgeBg: "bg-[#FF9F6E] text-[#030E1C]",
    ring: "ring-[#FF9F6E]/45",
    canvasAccent: "#FF9F6E",
  },
};

function drawQrPattern(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.roundRect(x, y, size, size, 14);
  ctx.fill();

  const pad = Math.round(size * 0.14);
  const cell = Math.floor((size - pad * 2) / 7);
  ctx.fillStyle = "#030E1C";
  const matrix = [
    [1, 1, 1, 0, 1, 1, 1],
    [1, 0, 1, 1, 1, 0, 1],
    [1, 1, 1, 0, 1, 1, 1],
    [0, 1, 0, 1, 0, 1, 0],
    [1, 1, 1, 1, 0, 1, 1],
    [1, 0, 1, 0, 1, 0, 1],
    [1, 1, 1, 0, 1, 1, 1],
  ];
  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < 7; c++) {
      if (matrix[r][c]) {
        ctx.fillRect(x + pad + c * cell, y + pad + r * cell, cell - 1, cell - 1);
      }
    }
  }
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

export function AiAdsPanel() {
  const [store, setStore] = useState<LiveStoreState | null>(null);
  const [selectedId, setSelectedId] = useState<string>("");
  const [priceOverride, setPriceOverride] = useState("400");
  const [offerText, setOfferText] = useState("Weekend Fresh Catch • 15% Off Above 1 kg");
  const [badgeLabel, setBadgeLabel] = useState("FRESH HARBOUR OFFER");
  const [language, setLanguage] = useState<"Tamil" | "English" | "Tamil + English">(
    "Tamil + English"
  );
  const [theme, setTheme] = useState<AdTheme>("cyan");
  const [format, setFormat] = useState<AdFormat>("Offer Poster");
  const [customImageUrl, setCustomImageUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [renderingVideo, setRenderingVideo] = useState(false);
  const [generatedVideoUrl, setGeneratedVideoUrl] = useState<string | null>(null);
  const [pushToTv, setPushToTv] = useState(true);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bgVideoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    fetch("/api/storefront", { cache: "no-store" })
      .then((r) => r.json())
      .then((data: LiveStoreState) => {
        setStore(data);
        const first = data.products[0];
        if (first) {
          setSelectedId(first.id);
          setPriceOverride(String(first.pricePerKg));
        }
      })
      .catch(() => {});
  }, []);

  const products: LiveProductRecord[] = store?.products ?? [];
  const product = products.find((p) => p.id === selectedId) ?? products[0];
  const activeImage = customImageUrl ?? product?.image ?? "/images/seer-fish.webp";
  const shopName = store?.branding.name ?? "Marina Fresh Catch";
  const shopBranch = store?.branding.branch ?? "Chennai, Tamil Nadu";
  const themeCfg = THEME_STYLES[theme];

  const headline = !product
    ? "Fresh Coastal Catch"
    : language === "Tamil"
    ? `இன்றைய புதிய ${product.nameTa}`
    : language === "English"
    ? `Fresh ${product.nameEn}`
    : `${product.nameEn} • ${product.nameTa}`;

  const voiceScript = !product
    ? ""
    : language === "Tamil"
    ? `"வணக்கம்! இன்று ${shopName} கடையில் ${product.nameTa} ஒரு கிலோ ₹${priceOverride} மட்டுமே. ${offerText}. உடனே QR ஸ்கேன் செய்து ஆர்டர் செய்யுங்கள்!"`
    : `"Fresh morning landing at ${shopName}! ${product.nameEn} is available today at ₹${priceOverride} per kg — ${offerText}. Scan our counter QR to reserve your cut."`;

  const handleUploadPhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/media", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Image upload failed.");
        return;
      }
      setCustomImageUrl(data.url);
      toast.success("Photo uploaded to storage and applied to creative.");
    } catch {
      toast.error("Network error while uploading image.");
    } finally {
      setUploading(false);
    }
  };

  const downloadPosterPng = async () => {
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 1080;
      canvas.height = 1350;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // Deep abyssal background
      const bg = ctx.createLinearGradient(0, 0, 1080, 1350);
      bg.addColorStop(0, "#030E1C");
      bg.addColorStop(0.55, "#07223C");
      bg.addColorStop(1, "#030E1C");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 1080, 1350);

      // Product photo framed cleanly at top half
      const [prodImg, logoImg] = await Promise.all([
        loadHtmlImage(activeImage),
        loadHtmlImage("/icons/customer-logo.webp").catch(() => null),
      ]);

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(54, 150, 972, 620, 36);
      ctx.clip();
      const scale = Math.max(972 / prodImg.width, 620 / prodImg.height);
      const dw = prodImg.width * scale;
      const dh = prodImg.height * scale;
      ctx.drawImage(prodImg, 54 + (972 - dw) / 2, 150 + (620 - dh) / 2, dw, dh);

      const overlay = ctx.createLinearGradient(0, 420, 0, 770);
      overlay.addColorStop(0, "rgba(3,14,28,0)");
      overlay.addColorStop(1, "rgba(3,14,28,0.92)");
      ctx.fillStyle = overlay;
      ctx.fillRect(54, 150, 972, 620);
      ctx.restore();

      // Top brand bar
      if (logoImg) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(54, 48, 68, 68, 16);
        ctx.clip();
        ctx.drawImage(logoImg, 54, 48, 68, 68);
        ctx.restore();
      }
      ctx.fillStyle = "#ffffff";
      ctx.font = "700 30px sans-serif";
      ctx.fillText(shopName.toUpperCase(), 140, 82);
      ctx.fillStyle = themeCfg.canvasAccent;
      ctx.font = "600 18px sans-serif";
      ctx.fillText("POWERED BY FISSO", 140, 110);

      // Offer Pill
      ctx.fillStyle = themeCfg.canvasAccent;
      ctx.beginPath();
      ctx.roundRect(88, 184, 340, 44, 22);
      ctx.fill();
      ctx.fillStyle = "#030E1C";
      ctx.font = "800 18px sans-serif";
      ctx.fillText(badgeLabel.slice(0, 26), 112, 212);

      // Headline & Offer Copy
      ctx.fillStyle = "#ffffff";
      ctx.font = "800 54px sans-serif";
      ctx.fillText(headline.slice(0, 28), 54, 860);

      ctx.fillStyle = themeCfg.canvasAccent;
      ctx.font = "700 30px sans-serif";
      ctx.fillText(offerText.slice(0, 46), 54, 920);

      // Price Hero Pill
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      ctx.beginPath();
      ctx.roundRect(54, 975, 420, 155, 28);
      ctx.fill();
      ctx.strokeStyle = themeCfg.canvasAccent;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = "#B8CADB";
      ctx.font = "600 20px sans-serif";
      ctx.fillText("TODAY'S LIVE RATE", 84, 1022);
      ctx.fillStyle = "#ffffff";
      ctx.font = "800 68px monospace";
      ctx.fillText(`₹${priceOverride}`, 84, 1098);
      ctx.fillStyle = themeCfg.canvasAccent;
      ctx.font = "600 24px sans-serif";
      ctx.fillText("/ kg", 295, 1098);

      // QR Code Card Bottom Right
      drawQrPattern(ctx, 844, 975, 182);
      ctx.fillStyle = "#B8CADB";
      ctx.font = "600 18px sans-serif";
      ctx.fillText("Scan to order live", 846, 1188);

      // Footer
      ctx.fillStyle = "#8FA6BC";
      ctx.font = "500 20px sans-serif";
      ctx.fillText(`${shopBranch}  •  fisso.in/s/${store?.branding.slug ?? "marina-fresh-catch"}`, 54, 1280);

      const url = canvas.toDataURL("image/png");
      const link = document.createElement("a");
      link.href = url;
      link.download = `fisso-offer-poster-${Date.now()}.png`;
      link.click();
      toast.success("High-resolution offer poster downloaded (PNG).");
    } catch {
      toast.error("Could not render poster image.");
    }
  };

  const renderOfferVideo = async () => {
    if (typeof MediaRecorder === "undefined") {
      toast.error("Video export is not supported in this browser.");
      return;
    }
    setRenderingVideo(true);
    setGeneratedVideoUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });

    try {
      const canvas = document.createElement("canvas");
      canvas.width = 1280;
      canvas.height = 720;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const [prodImg, logoImg] = await Promise.all([
        loadHtmlImage(activeImage),
        loadHtmlImage("/icons/customer-logo.webp").catch(() => null),
      ]);

      // Use hidden ocean background video element if ready
      const videoEl = bgVideoRef.current;
      if (videoEl) {
        videoEl.currentTime = 0;
        await videoEl.play().catch(() => {});
      }

      const stream = canvas.captureStream(25);
      const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
        ? "video/webm;codecs=vp9"
        : "video/webm";
      const recorder = new MediaRecorder(stream, { mimeType });
      const chunks: Blob[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };

      const donePromise = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: "video/webm" }));
      });

      recorder.start();
      const totalMs = 4200;
      const start = performance.now();

      await new Promise<void>((resolve) => {
        const drawStep = (now: number) => {
          const elapsed = now - start;
          const t = Math.min(elapsed / totalMs, 1);

          // 1. Draw underwater ocean background video or gradient fallback
          if (videoEl && videoEl.readyState >= 2) {
            ctx.drawImage(videoEl, 0, 0, 1280, 720);
            ctx.fillStyle = "rgba(3, 14, 28, 0.56)";
            ctx.fillRect(0, 0, 1280, 720);
          } else {
            const grad = ctx.createLinearGradient(0, 0, 1280, 720);
            grad.addColorStop(0, "#030E1C");
            grad.addColorStop(1, "#082947");
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, 1280, 720);
          }

          // 2. Smooth Ken Burns product card on right
          const zoom = 1 + t * 0.08;
          ctx.save();
          ctx.beginPath();
          ctx.roundRect(720, 90, 490, 430, 32);
          ctx.clip();
          const baseScale = Math.max(490 / prodImg.width, 430 / prodImg.height) * zoom;
          const pw = prodImg.width * baseScale;
          const ph = prodImg.height * baseScale;
          ctx.drawImage(prodImg, 720 + (490 - pw) / 2, 90 + (430 - ph) / 2, pw, ph);
          ctx.restore();

          ctx.strokeStyle = themeCfg.canvasAccent;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.roundRect(720, 90, 490, 430, 32);
          ctx.stroke();

          // 3. Logo & Brand Header
          if (logoImg) {
            ctx.save();
            ctx.beginPath();
            ctx.roundRect(64, 64, 62, 62, 14);
            ctx.clip();
            ctx.drawImage(logoImg, 64, 64, 62, 62);
            ctx.restore();
          }
          ctx.fillStyle = "#ffffff";
          ctx.font = "700 28px sans-serif";
          ctx.fillText(shopName.toUpperCase(), 144, 102);

          // 4. Animated Offer Badge & Copy
          const slide = Math.max(0, 1 - Math.min(t * 3.5, 1)) * 28;
          ctx.fillStyle = themeCfg.canvasAccent;
          ctx.beginPath();
          ctx.roundRect(64, 180 + slide, 290, 40, 20);
          ctx.fill();
          ctx.fillStyle = "#030E1C";
          ctx.font = "800 16px sans-serif";
          ctx.fillText(badgeLabel.slice(0, 24), 84, 206 + slide);

          ctx.fillStyle = "#ffffff";
          ctx.font = "800 50px sans-serif";
          ctx.fillText(headline.slice(0, 24), 64, 296 + slide * 0.6);

          ctx.fillStyle = "#C2D4E3";
          ctx.font = "600 25px sans-serif";
          ctx.fillText(offerText.slice(0, 40), 64, 355);

          // 5. Price Box
          ctx.fillStyle = "rgba(6, 24, 44, 0.85)";
          ctx.beginPath();
          ctx.roundRect(64, 415, 340, 128, 24);
          ctx.fill();
          ctx.strokeStyle = themeCfg.canvasAccent;
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = "#ffffff";
          ctx.font = "800 58px monospace";
          ctx.fillText(`₹${priceOverride}/kg`, 92, 498);

          // 6. QR Badge bottom-right
          drawQrPattern(ctx, 1070, 548, 136);
          ctx.fillStyle = themeCfg.canvasAccent;
          ctx.font = "600 18px sans-serif";
          ctx.fillText(`fisso.in/s/${store?.branding.slug ?? "marina-fresh-catch"}`, 64, 650);

          if (elapsed < totalMs) {
            requestAnimationFrame(drawStep);
          } else {
            resolve();
          }
        };
        requestAnimationFrame(drawStep);
      });

      recorder.stop();
      const blob = await donePromise;
      const videoUrl = URL.createObjectURL(blob);
      setGeneratedVideoUrl(videoUrl);
      toast.success("Offer video reel rendered! Play or download below.");
    } catch {
      toast.error("Could not render video reel in this browser.");
    } finally {
      setRenderingVideo(false);
    }
  };

  const saveCampaignToStore = async () => {
    if (!product) return;
    setSaving(true);
    try {
      const campaign: LiveCampaignRecord = {
        id: `cmp-${Date.now()}`,
        productId: product.id,
        productName: product.nameEn,
        pricePerKg: Number(priceOverride) || product.pricePerKg,
        offerText,
        language,
        theme,
        format,
        headline,
        subline: `${offerText} · ₹${priceOverride}/kg`,
        voiceScript,
        imageUrl: activeImage,
        approved: true,
        pushedToTv: pushToTv,
        createdAt: new Date().toLocaleTimeString("en-IN", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };

      const res = await fetch("/api/storefront", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ saveCampaign: campaign }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Could not save campaign.");
        return;
      }
      setStore(json as LiveStoreState);
      toast.success(
        pushToTv
          ? "Ad saved to storage and synced to Fisso TV!"
          : "Ad saved to campaign library."
      );
    } catch {
      toast.error("Network error saving campaign.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Hidden Ocean Video Source for Canvas Video Composition */}
      <video
        ref={bgVideoRef}
        src="/videos/ocean-bg.mp4"
        muted
        loop
        playsInline
        preload="auto"
        className="hidden"
      />

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Studio Controls */}
        <DoubleBezelCard tone="dark" className="lg:col-span-5" innerClassName="p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <h2 className="font-display text-lg font-bold text-white">
              Offer Poster & Video Studio
            </h2>
            <DemoBadge label="Pro Studio" />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#AAB8C5] mb-1.5">
              1. Select Catch
            </label>
            <select
              value={selectedId}
              onChange={(e) => {
                const found = products.find((p) => p.id === e.target.value);
                setSelectedId(e.target.value);
                setCustomImageUrl(null);
                if (found) setPriceOverride(String(found.pricePerKg));
              }}
              className="w-full rounded-xl bg-[#030E1C] px-3 py-2.5 text-sm text-white ring-1 ring-white/15"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nameEn} ({p.nameTa})
                </option>
              ))}
            </select>
          </div>

          {/* Real File Upload to /api/media */}
          <div className="rounded-2xl bg-[#030E1C]/80 p-3.5 ring-1 ring-white/12 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white">2. Product Photo (Storage)</p>
              <p className="text-[11px] text-[#AAB8C5] truncate">
                {customImageUrl ? "Custom uploaded photo active" : "Using studio catch photo"}
              </p>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleUploadPhoto}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/15 shrink-0 cursor-pointer"
            >
              {uploading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Upload className="h-3.5 w-3.5 text-[#22E4F5]" />
              )}
              Upload Photo
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#AAB8C5] mb-1.5">
                3. Price (₹/kg)
              </label>
              <input
                value={priceOverride}
                onChange={(e) => setPriceOverride(e.target.value)}
                className="w-full rounded-xl bg-[#030E1C] px-3 py-2.5 font-mono text-sm text-white ring-1 ring-white/15"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#AAB8C5] mb-1.5">
                4. Language
              </label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as typeof language)}
                className="w-full rounded-xl bg-[#030E1C] px-3 py-2.5 text-sm text-white ring-1 ring-white/15"
              >
                <option>Tamil</option>
                <option>English</option>
                <option>Tamil + English</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#AAB8C5] mb-1.5">
                Offer Tag
              </label>
              <input
                value={badgeLabel}
                onChange={(e) => setBadgeLabel(e.target.value)}
                className="w-full rounded-xl bg-[#030E1C] px-3 py-2 text-xs text-white ring-1 ring-white/15"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#AAB8C5] mb-1.5">
                Theme
              </label>
              <select
                value={theme}
                onChange={(e) => setTheme(e.target.value as AdTheme)}
                className="w-full rounded-xl bg-[#030E1C] px-3 py-2 text-xs text-white ring-1 ring-white/15"
              >
                {Object.entries(THEME_STYLES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#AAB8C5] mb-1.5">
              5. Offer Details
            </label>
            <input
              value={offerText}
              onChange={(e) => setOfferText(e.target.value)}
              className="w-full rounded-xl bg-[#030E1C] px-3 py-2.5 text-sm text-white ring-1 ring-white/15"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#AAB8C5] mb-1.5">
              6. Creative Format
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(["Offer Poster", "Offer Video Ad", "TV Screen Ad", "Voice-Over Reel"] as const).map(
                (fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setFormat(fmt)}
                    className={`rounded-xl px-3 py-2 text-xs font-semibold cursor-pointer ${
                      format === fmt
                        ? "bg-[#22E4F5] text-[#030E1C]"
                        : "bg-white/8 text-[#AAB8C5]"
                    }`}
                  >
                    {fmt}
                  </button>
                )
              )}
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-[#C2D4E3] cursor-pointer">
            <input
              type="checkbox"
              checked={pushToTv}
              onChange={(e) => setPushToTv(e.target.checked)}
              className="accent-[#00E5B8]"
            />
            <span>Also push to Counter TV Screen 01 on save</span>
          </label>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={downloadPosterPng}
              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-white/10 py-2.5 text-xs font-semibold text-white ring-1 ring-white/15 hover:bg-white/15 cursor-pointer"
            >
              <ImageIcon className="h-3.5 w-3.5 text-[#22E4F5]" />
              Download Poster
            </button>
            <button
              type="button"
              disabled={renderingVideo}
              onClick={renderOfferVideo}
              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-white/10 py-2.5 text-xs font-semibold text-white ring-1 ring-white/15 hover:bg-white/15 disabled:opacity-50 cursor-pointer"
            >
              {renderingVideo ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#00E5B8]" />
              ) : (
                <Film className="h-3.5 w-3.5 text-[#00E5B8]" />
              )}
              {renderingVideo ? "Rendering..." : "Create Video Ad"}
            </button>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={saveCampaignToStore}
            className="w-full rounded-full bg-gradient-to-r from-[#00E5B8] via-[#22E4F5] to-[#38BDF8] py-3 text-xs font-bold text-[#030E1C] cursor-pointer"
          >
            {saving ? "Saving..." : "Approve & Save Campaign"}
          </button>
        </DoubleBezelCard>

        {/* Right Live Visual Poster & Video Preview */}
        <DoubleBezelCard tone="dark" className="lg:col-span-7" innerClassName="p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#22E4F5]" />
              <h2 className="font-display text-lg font-bold text-white">{format} Studio</h2>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#00E5B8]/15 px-3 py-1 text-[10px] font-bold text-[#00E5B8]">
              <CheckCircle2 className="h-3.5 w-3.5" /> Real Ocean Motion + Export
            </span>
          </div>

          {/* Combined Ocean Video + Studio Poster Composition */}
          <div
            className={`relative overflow-hidden rounded-3xl ring-1 ${themeCfg.ring} bg-[#030E1C] p-5 sm:p-6 min-h-[340px] flex flex-col justify-between`}
          >
            {/* Live Underwater Ocean Video Layer */}
            <video
              autoPlay
              muted
              loop
              playsInline
              poster="/images/ocean-hero.webp"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-40"
            >
              <source src="/videos/ocean-bg.mp4" type="video/mp4" />
            </video>
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#030E1C]/92 via-[#030E1C]/65 to-[#030E1C]/45" />

            {/* Top Row */}
            <div className="relative z-10 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="relative h-9 w-9 overflow-hidden rounded-xl ring-1 ring-white/25">
                  <Image
                    src="/icons/customer-logo.webp"
                    alt="Fisso logo"
                    fill
                    className="object-cover"
                  />
                </div>
                <div>
                  <p className="font-display text-xs font-bold tracking-wider uppercase text-white">
                    {shopName}
                  </p>
                  <p className="text-[10px] text-[#B8CADB]">{language}</p>
                </div>
              </div>
              <span
                className={`rounded-full px-3.5 py-1 text-[10px] font-extrabold uppercase tracking-wider ${themeCfg.badgeBg}`}
              >
                {badgeLabel}
              </span>
            </div>

            {/* Center Product & Offer Composition */}
            <div className="relative z-10 my-6 grid gap-5 sm:grid-cols-12 items-center">
              <div className="sm:col-span-7 space-y-3">
                <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-white leading-tight">
                  {headline}
                </h3>
                <p className="text-sm font-semibold" style={{ color: themeCfg.accent }}>
                  {offerText}
                </p>
                <div className="inline-flex items-baseline gap-2 rounded-2xl bg-white/10 px-4 py-2.5 ring-1 ring-white/15 backdrop-blur-md">
                  <span className="font-mono text-3xl font-extrabold text-white">
                    ₹{priceOverride}
                  </span>
                  <span className="text-xs font-semibold text-[#B8CADB]">/ kg live rate</span>
                </div>
              </div>

              <div className="sm:col-span-5">
                <div className="relative h-44 w-full overflow-hidden rounded-2xl ring-2 ring-white/20 shadow-2xl">
                  <Image
                    src={activeImage}
                    alt={product?.nameEn ?? "Seafood offer"}
                    fill
                    unoptimized={isApiMediaUrl(activeImage)}
                    className="object-cover"
                  />
                </div>
              </div>
            </div>

            {/* Bottom QR & Branch Bar */}
            <div className="relative z-10 flex items-center justify-between gap-4 border-t border-white/15 pt-4">
              <div className="text-xs text-[#C2D4E3]">
                <p className="font-semibold text-white">{shopBranch}</p>
                <p className="font-mono text-[11px]" style={{ color: themeCfg.accent }}>
                  fisso.in/s/{store?.branding.slug ?? "marina-fresh-catch"}
                </p>
              </div>
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white text-[#030E1C] shadow-lg">
                <QrCode className="h-8 w-8" />
              </div>
            </div>
          </div>

          {/* Exported Playable Video Reel Preview */}
          {generatedVideoUrl && (
            <div className="rounded-2xl bg-[#030E1C] p-4 ring-1 ring-[#00E5B8]/40 space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-xs font-bold text-[#00E5B8]">
                  <Play className="h-4 w-4" /> Rendered Offer Video Ready
                </span>
                <a
                  href={generatedVideoUrl}
                  download="fisso-offer-video.webm"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#00E5B8] px-3.5 py-1.5 text-[11px] font-bold text-[#030E1C]"
                >
                  <Download className="h-3.5 w-3.5" /> Download .webm Video
                </a>
              </div>
              <video
                src={generatedVideoUrl}
                controls
                autoPlay
                loop
                className="w-full rounded-xl ring-1 ring-white/15"
              />
            </div>
          )}

          {/* Voice-Over Script */}
          <div className="rounded-2xl bg-[#030E1C] p-4 ring-1 ring-white/10 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#22E4F5]">
              <Volume2 className="h-4 w-4" /> Voice-Over & Subtitle Script
            </div>
            <p className="text-xs leading-relaxed text-[#AAB8C5]">{voiceScript}</p>
          </div>
        </DoubleBezelCard>
      </div>

      {/* Saved Campaigns Gallery */}
      {store && store.campaigns.length > 0 && (
        <DoubleBezelCard tone="dark" innerClassName="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-bold text-white">
              Saved Offer Posters & Campaigns ({store.campaigns.length})
            </h3>
            <span className="text-xs text-[#00E5B8]">Persisted in Store</span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {store.campaigns.map((cmp) => (
              <div
                key={cmp.id}
                className="rounded-2xl bg-[#030E1C] p-4 ring-1 ring-white/10 space-y-2"
              >
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-semibold text-[#22E4F5]">{cmp.format}</span>
                  <span className="text-[#AAB8C5]">{cmp.createdAt}</span>
                </div>
                <p className="font-display text-sm font-bold text-white">{cmp.headline}</p>
                <p className="text-xs text-[#AAB8C5]">{cmp.subline}</p>
                <div className="pt-1 flex items-center gap-2 text-[10px]">
                  <span className="rounded-full bg-[#00E5B8]/15 px-2.5 py-0.5 font-semibold text-[#00E5B8]">
                    Approved
                  </span>
                  {cmp.pushedToTv && (
                    <span className="rounded-full bg-[#22E4F5]/15 px-2.5 py-0.5 font-semibold text-[#22E4F5]">
                      Synced to TV
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </DoubleBezelCard>
      )}
    </div>
  );
}

export function TvScreensPanel() {
  const [devices, setDevices] = useState<TvDevice[]>([]);

  useEffect(() => {
    fetch("/api/storefront", { cache: "no-store" })
      .then((r) => r.json())
      .then((data: LiveStoreState) => setDevices(data.tvDevices))
      .catch(() => {});
  }, []);

  const pushUpdate = async (id: string) => {
    try {
      const res = await fetch("/api/storefront", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tvDeviceId: id }),
      });
      const json = (await res.json()) as LiveStoreState;
      if (res.ok) {
        setDevices(json.tvDevices);
        toast.success(`Synced playlist to ${id}.`);
      }
    } catch {
      toast.error("Could not sync TV screen.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#0A2238] p-4 ring-1 ring-white/10">
        <div>
          <h2 className="font-display text-lg font-bold text-white">
            Fisso TV Fleet Manager
          </h2>
          <p className="text-xs text-[#AAB8C5]">
            Remote playlists, QR overlays & device health persisted across sessions.
          </p>
        </div>
        <DemoBadge label="Connected Fleet" />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {devices.map((tv) => (
          <DoubleBezelCard key={tv.id} tone="dark" innerClassName="p-5 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <p className="font-mono text-xs text-[#22E4F5]">{tv.id}</p>
                <h3 className="font-display text-base font-bold text-white">{tv.name}</h3>
                <p className="text-xs text-[#AAB8C5]">{tv.branch}</p>
              </div>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                  tv.status === "online"
                    ? "bg-[#00E5B8]/15 text-[#00E5B8]"
                    : "bg-amber-400/15 text-amber-300"
                }`}
              >
                <Wifi className="h-3 w-3" />
                {tv.status === "online" ? "Online" : "Offline Cache"}
              </span>
            </div>

            <div className="rounded-xl bg-[#030E1C] p-3 text-xs space-y-1">
              <p className="text-white font-semibold">Playlist: {tv.activePlaylist}</p>
              <p className="text-[#AAB8C5]">
                {tv.resolution} • Uptime {tv.uptimePercent}%
              </p>
              <p className="text-[#22E4F5]">Heartbeat: {tv.lastHeartbeat}</p>
            </div>

            <button
              type="button"
              onClick={() => pushUpdate(tv.id)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-white/10 py-2 text-xs font-semibold text-white hover:bg-white/15 cursor-pointer"
            >
              <Tv className="h-3.5 w-3.5" /> Sync Active Playlist
            </button>
          </DoubleBezelCard>
        ))}
      </div>
    </div>
  );
}
