import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { LegalFooterBar } from "@/components/legal/LegalFooterBar";

export const metadata: Metadata = {
  title: "Advertisement & Sponsored Listing Disclosure",
  description:
    "How FissoFish labels paid sponsored placements, featured shops, and partner promotions.",
};

export default function AdDisclosurePage() {
  return (
    <main className="min-h-screen bg-[#F8FAFC] text-[#0F2942] px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-3xl rounded-3xl bg-white p-6 sm:p-8 shadow-sm ring-1 ring-slate-200 space-y-5">
        <Link
          href="/"
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-slate-100 px-3.5 text-sm font-bold text-[#0F2942]"
        >
          <ArrowLeft className="h-4 w-4" /> Back to FissoFish
        </Link>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#031628]">
          Advertisement &amp; Sponsored Listing Disclosure
        </h1>
        <section className="space-y-2.5 text-sm text-slate-700 leading-relaxed">
          <p>
            FissoFish enables approved local partner shops to promote their storefronts, seasonal deals, and festival offers via homepage banners, category banners, featured shop cards, and sponsored product slots.
          </p>
          <p>
            Every paid promotional placement is <strong>explicitly labeled &ldquo;Sponsored&rdquo;</strong> along with the sponsoring shop&apos;s name, in line with consumer-protection transparency expectations under Indian advertising guidelines.
          </p>
          <p>
            All partner ad requests require administrator review before going live. Restricted or unverified products, misleading health/safety claims, and fake ratings or reviews are strictly prohibited.
          </p>
          <p>
            Organic shop ordering, distance calculations, verified customer reviews, and stock availability remain separate from paid sponsorships. To report a misleading promotion, contact{" "}
            <Link href="/grievance" className="font-bold text-[#031628] underline">
              Grievance Redressal
            </Link>{" "}
            or call <strong>+91 93632 28912</strong>.
          </p>
        </section>
        <LegalFooterBar theme="light" />
      </div>
    </main>
  );
}
