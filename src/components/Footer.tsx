"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FishverseLogo } from "./FishverseLogo";
import { Smartphone } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function Footer() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installTip, setInstallTip] = useState<string | null>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const handleInstall = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      setDeferredPrompt(null);
      setInstallTip(
        choice.outcome === "accepted"
          ? "FISHVERSE added to your home screen."
          : "Install dismissed — you can add anytime from your browser menu."
      );
      return;
    }
    setInstallTip(
      "Use your browser's Share → Add to Home Screen (iOS/Safari) or Install App icon (Chrome/Edge) to install FISHVERSE."
    );
  };

  return (
    <footer className="border-t border-white/10 bg-[#05121E] text-[#AAB8C5]">
      <div className="mx-auto max-w-7xl px-6 py-16 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-4 space-y-4">
            <FishverseLogo size="md" href="/" showByline />
            <p className="text-sm leading-relaxed text-[#AAB8C5]">
              The Ocean. The Knowledge. The Experience.
            </p>
            <p className="text-xs text-[#AAB8C5]/75">
              Tamil Nadu, India •{" "}
              <a
                href="mailto:vabnex.innovation@gmail.com"
                className="text-[#29D9F2] hover:underline"
              >
                vabnex.innovation@gmail.com
              </a>
            </p>
            <div className="pt-1 space-y-2">
              <button
                type="button"
                onClick={handleInstall}
                className="inline-flex items-center gap-2 rounded-full bg-white/8 px-4 py-2 text-xs font-semibold text-white ring-1 ring-white/15 hover:bg-white/14 transition-colors cursor-pointer"
              >
                <Smartphone className="h-3.5 w-3.5 text-[#29D9F2]" />
                Add to home screen
              </button>
              {installTip && (
                <p className="text-[11px] leading-relaxed text-[#29D9F2]">{installTip}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-8">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-white">
                Platform
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm">
                <li><Link href="/platform" className="hover:text-white transition-colors">Platform Overview</Link></li>
                <li><Link href="/solutions" className="hover:text-white transition-colors">Solutions</Link></li>
                <li><Link href="/ai-advertising" className="hover:text-white transition-colors">AI Advertising</Link></li>
                <li><Link href="/seafood-intelligence" className="hover:text-white transition-colors">Seafood Intelligence</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-white">
                Demos
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm">
                <li><Link href="/dashboard" className="hover:text-white transition-colors">Shop Dashboard</Link></li>
                <li><Link href="/s/marina-fresh-catch" className="hover:text-white transition-colors">QR Storefront</Link></li>
                <li><Link href="/dashboard?tab=pos" className="hover:text-white transition-colors">POS Billing</Link></li>
                <li><Link href="/admin" className="hover:text-white transition-colors">Admin Preview</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-white">
                Company
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm">
                <li><Link href="/pricing" className="hover:text-white transition-colors">Pricing</Link></li>
                <li><Link href="/about" className="hover:text-white transition-colors">About</Link></li>
                <li><Link href="/contact" className="hover:text-white transition-colors">Contact</Link></li>
                <li>
                  <a
                    href="mailto:vabnex.innovation@gmail.com"
                    className="hover:text-white transition-colors"
                  >
                    vabnex.innovation@gmail.com
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-white/10 pt-8 text-xs text-[#AAB8C5]/70 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} FISHVERSE by VABNEX INNOVATION. Early preview — the dashboard and storefront use sample data.
          </p>
          <p>Seafood is food, not medicine. Nutritional values are reference estimates.</p>
        </div>
      </div>
    </footer>
  );
}
