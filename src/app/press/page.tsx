import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { LIVE_SITE_URL } from "@/lib/marketplace-types";
import { CorporateShell } from "@/components/corporate/CorporateShell";

export const metadata: Metadata = {
  title: "Press & Brand Identity Kit | FissoFish",
  description: "Official FissoFish colors, typography, logo usage, and factual company boilerplate.",
  alternates: { canonical: `${LIVE_SITE_URL}/press` },
};

const SWATCHES = [
  { name: "Warm Ivory (Canvas)", hex: "#F8F7F2" },
  { name: "Deep Marine (Ink)", hex: "#102B2E" },
  { name: "Sea Green (Primary)", hex: "#205651" },
  { name: "Soft Sage (Surface)", hex: "#E7EFE9" },
  { name: "Warm Sand (Offers)", hex: "#F2EAE0" },
];

export default function PressPage() {
  return (
    <CorporateShell activePath="/press">
      <section className="space-y-2">
        <p className="text-xs font-extrabold uppercase tracking-wider text-[#205651]">Press &amp; Media</p>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold">FissoFish Brand Identity Kit</h1>
        <p className="text-sm text-[#2E4649] max-w-2xl">
          Approved visual tokens and factual description for press inquiries. Please do not publish unverified metrics or altered logos.
        </p>
      </section>

      <section className="grid gap-5 md:grid-cols-2">
        <div className="rounded-3xl bg-white p-6 ring-1 ring-[#DCE3DD] space-y-4">
          <h2 className="font-display text-lg font-extrabold">Official Mark &amp; Typography</h2>
          <div className="flex items-center gap-4">
            <Image src="/icons/customer-logo.webp" alt="FissoFish primary mark" width={72} height={72} className="rounded-2xl ring-1 ring-[#DCE3DD]" />
            <div className="text-xs text-[#2E4649] space-y-1">
              <p><strong>Headlines:</strong> Fraunces</p>
              <p><strong>UI &amp; Body:</strong> Manrope</p>
              <p><strong>Tamil:</strong> Noto Sans Tamil</p>
            </div>
          </div>
          <p className="text-xs text-[#2E4649] leading-relaxed">
            <strong>Factual boilerplate:</strong> FissoFish (https://fissofish.in) is a multi-category fresh food marketplace launching from Coimbatore, Tamil Nadu, India—enabling local fish, chicken, mutton, and egg shops to run individual branded storefronts with live pricing, custom cuts, and pickup or shop-managed delivery.
          </p>
        </div>

        <div className="rounded-3xl bg-white p-6 ring-1 ring-[#DCE3DD] space-y-3">
          <h2 className="font-display text-lg font-extrabold">Brand Color System</h2>
          <div className="space-y-2">
            {SWATCHES.map((s) => (
              <div key={s.hex} className="flex items-center justify-between gap-3 rounded-xl bg-[#F8F7F2] px-3 py-2 ring-1 ring-[#DCE3DD] text-xs">
                <div className="flex items-center gap-2.5">
                  <span className="h-6 w-6 rounded-lg ring-1 ring-black/10" style={{ backgroundColor: s.hex }} />
                  <span className="font-bold text-[#102B2E]">{s.name}</span>
                </div>
                <span className="font-mono font-bold text-[#2E4649]">{s.hex}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="rounded-3xl bg-[#E7EFE9] p-6 ring-1 ring-[#DCE3DD] flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs sm:text-sm font-bold text-[#102B2E]">For media or press enquiries, submit a request through the corporate desk.</p>
        <Link href="/business" className="inline-flex min-h-[42px] items-center rounded-2xl bg-[#102B2E] px-5 text-xs font-extrabold text-white">
          Contact Press Desk
        </Link>
      </div>
    </CorporateShell>
  );
}
