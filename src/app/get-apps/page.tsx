"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download, PlusSquare, Share, Smartphone, Store, ShoppingBag } from "lucide-react";
import { LIVE_SITE_URL } from "@/lib/marketplace-types";
import { UpiQrCodeImage } from "@/components/marketplace/UpiQrCodeImage";
import { usePwaInstall } from "@/components/marketplace/InstallAppModal";

export default function GetAppsPage() {
  const { canNativeInstall, env, triggerNativeInstall } = usePwaInstall();
  const [iosGuideFor, setIosGuideFor] = useState<"customer" | "partner" | null>(null);

  const customerUrl = `${LIVE_SITE_URL}/`;
  const partnerUrl = `${LIVE_SITE_URL}/partner/`;

  const handleInstall = async (kind: "customer" | "partner") => {
    if (env.os === "ios") {
      setIosGuideFor(kind);
      return;
    }
    if (canNativeInstall) {
      const outcome = await triggerNativeInstall();
      if (outcome === "accepted") return;
    }
    window.location.href = kind === "partner" ? "/partner/" : "/";
  };

  return (
    <div className="min-h-screen bg-[#031628] text-white px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-5xl space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm font-bold text-white hover:bg-white/15"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Fisso
          </Link>
          <span className="rounded-full bg-[#0EA5E9]/20 px-3.5 py-1.5 text-xs font-bold text-sky-300 ring-1 ring-sky-400/30">
            Dual Installable Apps • Android &amp; iOS
          </span>
        </div>

        <div className="text-center space-y-2 max-w-2xl mx-auto">
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold">
            Download Fisso Apps
          </h1>
          <p className="text-sm sm:text-base text-slate-300">
            Separate home-screen apps with distinct icons and offline shells — install Fisso for ordering fresh fish, or Fisso Partner for managing your shop.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {/* Customer App Card */}
          <div className="rounded-3xl bg-[#072038] p-6 sm:p-8 ring-1 ring-sky-400/30 flex flex-col items-center text-center space-y-5 shadow-2xl">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icons/customer-logo.webp"
              alt="Fisso Customer App"
              width={96}
              height={96}
              className="h-24 w-24 rounded-3xl object-cover ring-2 ring-sky-400/50 shadow-lg"
            />
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/20 px-3 py-1 text-xs font-bold text-sky-300">
                <ShoppingBag className="h-3.5 w-3.5" /> Customer App
              </span>
              <h2 className="font-display text-2xl font-extrabold text-white">Fisso</h2>
              <p className="text-sm text-slate-300">
                Fresh Dam &amp; Sea fish from local shops in Coimbatore with cuts, live ETA &amp; digital bills.
              </p>
            </div>

            <div className="rounded-2xl bg-white p-3">
              <UpiQrCodeImage value={customerUrl} size={148} alt="Fisso Customer App QR" />
            </div>
            <p className="font-mono text-[11px] text-sky-300 break-all">{customerUrl}</p>

            <button
              type="button"
              onClick={() => void handleInstall("customer")}
              className="w-full min-h-[52px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#0EA5E9] px-5 py-3 text-base font-extrabold text-[#031628] hover:bg-sky-400 cursor-pointer"
            >
              <Download className="h-5 w-5" />
              {env.os === "ios" ? "Install Fisso on iPhone" : "Install / Open Fisso"}
            </button>
          </div>

          {/* Partner App Card */}
          <div className="rounded-3xl bg-[#072038] p-6 sm:p-8 ring-1 ring-emerald-400/30 flex flex-col items-center text-center space-y-5 shadow-2xl">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icons/partner-logo.webp"
              alt="Fisso Partner App"
              width={96}
              height={96}
              className="h-24 w-24 rounded-3xl object-cover ring-2 ring-emerald-400/50 shadow-lg"
            />
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-bold text-emerald-300">
                <Store className="h-3.5 w-3.5" /> Shop Owner App
              </span>
              <h2 className="font-display text-2xl font-extrabold text-white">Fisso Partner</h2>
              <p className="text-sm text-slate-300">
                Update daily fish rates, manage orders, print bills, add staff &amp; dispatch riders.
              </p>
            </div>

            <div className="rounded-2xl bg-white p-3">
              <UpiQrCodeImage value={partnerUrl} size={148} alt="Fisso Partner App QR" />
            </div>
            <p className="font-mono text-[11px] text-emerald-300 break-all">{partnerUrl}</p>

            <button
              type="button"
              onClick={() => void handleInstall("partner")}
              className="w-full min-h-[52px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#10B981] px-5 py-3 text-base font-extrabold text-[#031628] hover:bg-emerald-400 cursor-pointer"
            >
              <Download className="h-5 w-5" />
              {env.os === "ios"
                ? "Install Fisso Partner on iPhone"
                : "Install / Open Fisso Partner"}
            </button>
          </div>
        </div>

        {/* iOS Visual Install Guide Sheet */}
        {iosGuideFor && (
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-4"
          >
            <div className="w-full max-w-md rounded-3xl bg-white p-6 text-[#031628] space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-extrabold flex items-center gap-2">
                  <Smartphone className="h-5 w-5 text-[#0EA5E9]" />
                  Install {iosGuideFor === "partner" ? "Fisso Partner" : "Fisso"} on iPhone
                </h3>
                <button
                  type="button"
                  onClick={() => setIosGuideFor(null)}
                  className="min-h-[44px] min-w-[44px] rounded-full bg-slate-100 px-4 py-2 text-sm font-bold cursor-pointer"
                >
                  Close
                </button>
              </div>
              <ol className="space-y-3 text-sm font-semibold text-slate-700">
                <li className="flex items-center gap-2.5">
                  <Share className="h-5 w-5 text-[#0EA5E9] shrink-0" />
                  1. Tap the <strong>Share</strong> button in Safari&apos;s toolbar.
                </li>
                <li className="flex items-center gap-2.5">
                  <PlusSquare className="h-5 w-5 text-[#10B981] shrink-0" />
                  2. Scroll down and tap <strong>Add to Home Screen</strong>.
                </li>
                <li>3. Tap <strong>Add</strong> — the app icon appears on your home screen.</li>
              </ol>
              <Link
                href={iosGuideFor === "partner" ? "/partner/" : "/"}
                className="block w-full text-center rounded-2xl bg-[#031628] py-3 text-sm font-extrabold text-white"
              >
                Open {iosGuideFor === "partner" ? "Fisso Partner" : "Fisso"} in Safari
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
