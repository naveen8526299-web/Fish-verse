"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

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
      navigator.serviceWorker
        .register("/sw-customer.js", { scope: "/" })
        .catch(() => {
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
      toast.success("Fisso installed on your device!");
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
