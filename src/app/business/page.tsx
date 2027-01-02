import type { Metadata } from "next";
import Link from "next/link";
import { Lock } from "lucide-react";
import { LIVE_SITE_URL } from "@/lib/marketplace-types";
import { CorporateShell } from "@/components/corporate/CorporateShell";
import { CorporateEnquiryForm } from "@/components/corporate/CorporateForms";

export const metadata: Metadata = {
  title: "Business & Strategic Partnerships | FissoFish",
  description: "Partner with FissoFish across retail, food distribution, technology, regional expansion, and logistics.",
  alternates: { canonical: `${LIVE_SITE_URL}/business` },
};

export default function BusinessPage() {
  return (
    <CorporateShell activePath="/business">
      <section className="rounded-3xl bg-[#102B2E] p-7 sm:p-10 text-[#F8F7F2] space-y-4">
        <p className="text-xs font-extrabold uppercase tracking-wider text-[#F2EAE0]">Business &amp; Partnerships</p>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold max-w-3xl">
          Work with FissoFish across retail, distribution &amp; technology.
        </h1>
        <p className="text-sm text-[#E7EFE9]/90 max-w-2xl">
          Use this enquiry desk for retail groups, distribution partners, logistics collaborations, technology integrations, and regional city launches. We do not publish unverified third-party partnerships.
        </p>
        <Link href="/business/investor-information" className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-white/10 px-4 text-xs font-extrabold text-white ring-1 ring-white/25 hover:bg-white/20">
          <Lock className="h-3.5 w-3.5" /> Confidential Investor Information (Admin Access)
        </Link>
      </section>

      <CorporateEnquiryForm />
    </CorporateShell>
  );
}
