import type { Metadata } from "next";
import { LIVE_SITE_URL } from "@/lib/marketplace-types";
import { CorporateShell } from "@/components/corporate/CorporateShell";
import { CareerInterestForm } from "@/components/corporate/CorporateForms";

export const metadata: Metadata = {
  title: "Careers | FissoFish",
  description: "Share an expression of interest across engineering, business development, operations, design & support at FissoFish.",
  alternates: { canonical: `${LIVE_SITE_URL}/careers` },
};

const AREAS = [
  { area: "Business Development", type: "Target-based BD / Full-time", note: "Local shop onboarding in Coimbatore" },
  { area: "Software Engineering", type: "Full-time / Contract / Internship", note: "Next.js, TypeScript, PostgreSQL" },
  { area: "AI / Data", type: "Internship / Contract", note: "Applied forecasting & search analytics" },
  { area: "UI/UX & Brand", type: "Contract / Part-time", note: "Mobile-first Tamil/English design" },
  { area: "Support & Operations", type: "Full-time / Part-time", note: "Partner & customer assistance" },
];

export default function CareersPage() {
  return (
    <CorporateShell activePath="/careers">
      <section className="rounded-3xl bg-[#102B2E] p-7 sm:p-10 text-[#F8F7F2] space-y-3">
        <p className="text-xs font-extrabold uppercase tracking-wider text-[#F2EAE0]">Careers</p>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold">Build local food-commerce tools with us.</h1>
        <p className="text-sm text-[#E7EFE9]/90 max-w-2xl">
          We are not advertising inflated headcounts or closed vacancies. Submit an expression of interest below to be contacted when a matching full-time, part-time, internship, contract, or target-based BD role opens.
        </p>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {AREAS.map((a) => (
          <div key={a.area} className="rounded-3xl bg-white p-5 ring-1 ring-[#DCE3DD] space-y-1">
            <h2 className="font-display text-base font-extrabold">{a.area}</h2>
            <p className="text-[11px] font-bold text-[#205651]">{a.type}</p>
            <p className="text-xs text-[#2E4649]">{a.note}</p>
          </div>
        ))}
      </section>

      <CareerInterestForm />
    </CorporateShell>
  );
}
