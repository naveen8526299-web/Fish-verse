"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { toast } from "sonner";
import {
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  PlusSquare,
  QrCode,
  Share,
  Smartphone,
  X,
} from "lucide-react";
import { LIVE_SITE_URL } from "@/lib/marketplace-types";
import { UpiQrCodeImage } from "./UpiQrCodeImage";

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

type PlatformTab = "android" | "ios" | "qr";

function detectMobileEnv(): {
  os: "android" | "ios" | "desktop";
  inAppBrowser: boolean;
  standalone: boolean;
} {
  if (typeof window === "undefined") {
    return { os: "desktop", inAppBrowser: false, standalone: false };
  }
  const ua = window.navigator.userAgent || "";
  const isIos =
    /iPad|iPhone|iPod/i.test(ua) ||
    (window.navigator.platform === "MacIntel" && window.navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);
  const inAppBrowser = /FBAN|FBAV|Instagram|WhatsApp|Line\/|MicroMessenger|wv\)/i.test(ua);
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    Boolean((window.navigator as { standalone?: boolean }).standalone);

  return {
    os: isIos ? "ios" : isAndroid ? "android" : "desktop",
    inAppBrowser,
    standalone,
  };
}

export function usePwaInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [env, setEnv] = useState<{
    os: "android" | "ios" | "desktop";
    inAppBrowser: boolean;
    standalone: boolean;
  }>({ os: "desktop", inAppBrowser: false, standalone: false });

  useEffect(() => {
    const detected = detectMobileEnv();
    queueMicrotask(() => {
      setEnv(detected);
      if (detected.standalone) setIsInstalled(true);
    });

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
        // Ignore non-fatal SW registration failure
      });
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setDeferredPrompt(null);
      setIsInstalled(true);
      toast.success("FISHVERSE Mobile App installed on your device!");
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const triggerNativeInstall = async (): Promise<"accepted" | "dismissed" | "unavailable"> => {
    if (!deferredPrompt) return "unavailable";
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    if (outcome === "accepted") setIsInstalled(true);
    return outcome;
  };

  return {
    canNativeInstall: Boolean(deferredPrompt),
    isInstalled,
    env,
    triggerNativeInstall,
  };
}

export function InstallAppModal({
  open,
  onClose,
  initialTab,
  canNativeInstall,
  isInstalled,
  env,
  onTriggerNativeInstall,
}: {
  open: boolean;
  onClose: () => void;
  initialTab?: PlatformTab;
  canNativeInstall: boolean;
  isInstalled: boolean;
  env: { os: "android" | "ios" | "desktop"; inAppBrowser: boolean; standalone: boolean };
  onTriggerNativeInstall: () => Promise<"accepted" | "dismissed" | "unavailable">;
}) {
  const defaultTab: PlatformTab =
    initialTab ?? (env.os === "ios" ? "ios" : env.os === "android" ? "android" : "android");
  const [tab, setTab] = useState<PlatformTab>(defaultTab);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    if (open) {
      setTab(initialTab ?? (env.os === "ios" ? "ios" : "android"));
    }
  }, [open, initialTab, env.os]);

  if (!open) return null;

  const installUrl = `${LIVE_SITE_URL}/?install=1`;
  const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(
    `Download the FISHVERSE Fresh Dam & Sea Fish Mobile App (Android & iPhone): ${installUrl}`
  )}`;

  const handleAndroidInstall = async () => {
    setInstalling(true);
    try {
      const result = await onTriggerNativeInstall();
      if (result === "accepted") {
        toast.success("Installing FISHVERSE onto your home screen!");
        onClose();
      } else if (result === "dismissed") {
        toast.info("Install cancelled — you can install anytime below.");
      } else {
        toast.info("Follow the 3 quick Chrome steps below to add FISHVERSE to your Android phone.");
      }
    } finally {
      setInstalling(false);
    }
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(LIVE_SITE_URL);
      toast.success("App link copied! Paste in Chrome (Android) or Safari (iPhone).");
    } catch {
      toast.info(`Copy link: ${LIVE_SITE_URL}`);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Download FISHVERSE Mobile App for Android and iOS"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0F2942]/70 p-0 sm:p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white p-5 sm:p-6 shadow-2xl space-y-5 text-[#0F2942]">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="relative h-13 w-13 shrink-0 overflow-hidden rounded-2xl bg-[#041222] ring-1 ring-amber-400/55 shadow-md">
              <Image
                src="/icons/icon-192.png"
                alt="FISHVERSE Mobile App Icon"
                fill
                sizes="52px"
                className="object-cover"
              />
            </div>
            <div>
              <h2 className="font-display text-lg font-extrabold text-[#0F2942]">
                Download FISHVERSE Mobile App
              </h2>
              <p className="text-xs text-slate-600">
                Direct Mobile Web App install for Android &amp; iPhone — instant launch, zero Play Store wait
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close download modal"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {isInstalled && (
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3.5 flex items-center gap-2.5 text-xs font-bold text-[#15803D]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>FISHVERSE is already installed on this device as a Mobile App!</span>
          </div>
        )}

        {env.inAppBrowser && (
          <div className="rounded-2xl bg-amber-50 border border-amber-300 p-3.5 text-xs text-amber-950 space-y-1.5">
            <p className="font-extrabold">Opened inside WhatsApp / Instagram?</p>
            <p>
              In-app browsers block home-screen app installation. Tap the browser menu (
              <strong>⋮</strong> on Android or <strong>Compass / Share → Open in Safari</strong> on iPhone) to open in Chrome or Safari first.
            </p>
          </div>
        )}

        {/* Platform Switcher Tabs */}
        <div className="grid grid-cols-3 gap-2 rounded-2xl bg-slate-100 p-1.5">
          {(
            [
              { id: "android", label: "Android" },
              { id: "ios", label: "iPhone / iOS" },
              { id: "qr", label: "Scan QR" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`min-h-[44px] rounded-xl px-2 py-2 text-xs font-extrabold transition-colors cursor-pointer ${
                tab === item.id
                  ? "bg-[#0F2942] text-white shadow-xs"
                  : "text-slate-700 hover:bg-white/70"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* ANDROID INSTALL FLOW */}
        {tab === "android" && (
          <div className="space-y-4">
            <button
              type="button"
              disabled={installing}
              onClick={handleAndroidInstall}
              className="w-full min-h-[48px] flex items-center justify-center gap-2 rounded-2xl bg-[#15803D] px-5 py-3 text-sm font-extrabold text-white shadow-md hover:bg-[#166534] disabled:opacity-60 cursor-pointer"
            >
              <Download className="h-4 w-4" />
              {canNativeInstall
                ? installing
                  ? "Opening Android Installer..."
                  : "Install FISHVERSE on Android (1-Tap)"
                : "Get App on Android Chrome"}
            </button>

            <div className="rounded-2xl bg-[#F8FAFC] p-4 ring-1 ring-slate-200 space-y-2.5 text-xs">
              <p className="font-extrabold text-[#0F2942]">
                {canNativeInstall
                  ? "Or install manually anytime in Android Chrome:"
                  : "3-Step Android Install (Works on Chrome, Edge & Samsung Internet):"}
              </p>
              <ol className="list-decimal list-inside space-y-1.5 text-slate-700">
                <li>
                  Open <strong>fishverse-aqua-marketplace.vercel.app</strong> in{" "}
                  <strong>Google Chrome</strong> on Android.
                </li>
                <li>
                  Tap the <strong>⋮ Menu</strong> icon in the top-right corner.
                </li>
                <li>
                  Tap <strong>&ldquo;Add to home screen&rdquo;</strong> →{" "}
                  <strong>&ldquo;Install app&rdquo;</strong> (creates the full FISHVERSE icon in your app drawer).
                </li>
              </ol>
            </div>
          </div>
        )}

        {/* IOS INSTALL FLOW */}
        {tab === "ios" && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-[#F8FAFC] p-4 ring-1 ring-slate-200 space-y-3 text-xs">
              <p className="font-extrabold text-[#0F2942]">
                3-Step Install on iPhone &amp; iPad (Apple Safari):
              </p>
              <div className="space-y-2.5">
                <div className="flex items-start gap-3 rounded-xl bg-white p-3 ring-1 ring-slate-200/80">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0F2942] text-[11px] font-bold text-white">
                    1
                  </span>
                  <p className="text-slate-700">
                    Open this page in <strong>Safari</strong> on your iPhone or iPad.
                  </p>
                </div>
                <div className="flex items-start gap-3 rounded-xl bg-white p-3 ring-1 ring-slate-200/80">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#C2410C] text-[11px] font-bold text-white">
                    2
                  </span>
                  <p className="text-slate-700 flex items-center gap-1.5 flex-wrap">
                    Tap the Safari <Share className="inline h-4 w-4 text-[#0F2942]" />{" "}
                    <strong>Share</strong> button in the toolbar.
                  </p>
                </div>
                <div className="flex items-start gap-3 rounded-xl bg-white p-3 ring-1 ring-slate-200/80">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#15803D] text-[11px] font-bold text-white">
                    3
                  </span>
                  <p className="text-slate-700 flex items-center gap-1.5 flex-wrap">
                    Scroll down, tap <PlusSquare className="inline h-4 w-4 text-[#0F2942]" />{" "}
                    <strong>&ldquo;Add to Home Screen&rdquo;</strong> → tap{" "}
                    <strong>Add</strong>.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* QR CODE & SHARE TAB */}
        {tab === "qr" && (
          <div className="flex flex-col items-center gap-3 rounded-2xl bg-[#F8FAFC] p-5 ring-1 ring-slate-200 text-center">
            <UpiQrCodeImage
              value={installUrl}
              size={164}
              alt="Scan QR code with Android or iPhone camera to download FISHVERSE Mobile App"
            />
            <p className="text-xs font-bold text-[#0F2942]">
              Scan with your phone camera (Android or iPhone)
            </p>
            <p className="text-[11px] text-slate-600 max-w-xs">
              Opens the mobile installer straight on your phone — share this QR at your fish shop counter so regular customers save your shop on their phone!
            </p>
          </div>
        )}

        {/* Bottom Utility Actions */}
        <div className="grid grid-cols-2 gap-2.5 pt-1 border-t border-slate-100">
          <button
            type="button"
            onClick={handleCopyUrl}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold text-[#0F2942] hover:bg-slate-200 cursor-pointer"
          >
            <Copy className="h-3.5 w-3.5" /> Copy App Link
          </button>
          <a
            href={whatsappShareUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#C2410C] px-3 py-2 text-xs font-extrabold text-white hover:bg-[#9A3412]"
          >
            <QrCode className="h-3.5 w-3.5" /> Share via WhatsApp
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>
    </div>
  );
}
