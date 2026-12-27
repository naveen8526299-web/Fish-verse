"use client";

import Link from "next/link";
import { openCookieSettingsModal } from "@/lib/legal-consent";
import { LEGAL_NAV_LINKS, type LegalLang } from "@/lib/legal-data";
import { PlatformHelplineInline } from "./PlatformHelpline";

export function LegalFooterBar({
  lang = "en",
  theme = "dark",
}: {
  lang?: LegalLang;
  theme?: "dark" | "light";
}) {
  const linkClass =
    theme === "dark"
      ? "inline-flex min-h-[44px] items-center px-1 text-slate-300 hover:text-white transition-colors"
      : "inline-flex min-h-[44px] items-center px-1 text-slate-600 hover:text-[#031628] transition-colors";

  return (
    <div
      className={`border-t pt-4 mt-4 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold ${
        theme === "dark" ? "border-white/10 text-slate-400" : "border-slate-200 text-slate-600"
      }`}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-0">
        {LEGAL_NAV_LINKS.map((item) => (
          <Link key={item.href} href={item.href} className={linkClass}>
            {lang === "ta" ? item.labelTa : item.labelEn}
          </Link>
        ))}
        <Link href="/permissions" className={linkClass}>
          {lang === "ta" ? "அனுமதிகள்" : "Permissions"}
        </Link>
        <Link href="/subscription-policy" className={linkClass}>
          {lang === "ta" ? "சந்தா கொள்கை" : "Subscription Policy"}
        </Link>
        <Link href="/ad-disclosure" className={linkClass}>
          {lang === "ta" ? "விளம்பர வெளிப்பாடு" : "Ad Disclosure"}
        </Link>
        <button
          type="button"
          onClick={() => openCookieSettingsModal()}
          className={`${linkClass} underline underline-offset-2 cursor-pointer`}
        >
          {lang === "ta" ? "குக்கீ அமைப்புகள்" : "Cookie Settings"}
        </button>
      </div>
      <div className="w-full flex flex-wrap items-center justify-between gap-2 pt-1">
        <PlatformHelplineInline theme={theme} />
        <p className="text-xs leading-relaxed">
          © {new Date().getFullYear()} FissoFish · Operated by{" "}
          <a
            href="https://vabnex.lovable.app"
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex min-h-[44px] items-center px-1 font-bold hover:underline ${
              theme === "dark" ? "text-cyan-300" : "text-[#031628]"
            }`}
          >
            VABNEX Innovations
          </a>{" "}
          · Gandhipuram, Coimbatore 641012
        </p>
      </div>
    </div>
  );
}
