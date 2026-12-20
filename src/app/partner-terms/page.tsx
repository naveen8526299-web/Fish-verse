import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft, Store } from "lucide-react";

export const metadata: Metadata = {
  title: "Fisso Partner Agreement | Shop Owners",
  description: "Partner shop onboarding agreement covering FSSAI hygiene, pricing accuracy, chilled packing, order acceptance SLA, and settlements.",
};

export default function PartnerTermsPage() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F2942] px-4 py-10">
      <div className="mx-auto max-w-3xl space-y-6">
        <Link
          href="/partner"
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-white px-4 text-sm font-bold text-[#0F2942] ring-1 ring-slate-200 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Fisso Partner
        </Link>

        <article className="rounded-3xl bg-white p-6 sm:p-10 ring-1 ring-slate-200 shadow-xs space-y-6 leading-relaxed">
          <div className="flex items-center gap-3 border-b border-slate-200 pb-4">
            <Store className="h-7 w-7 text-emerald-600" />
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold">
                Fisso Partner (Shop Owner) Agreement
              </h1>
              <p className="text-xs text-slate-500">Last updated: December 20, 2026 • Applies to all Fisso Partner shops &amp; staff</p>
            </div>
          </div>

          <section className="space-y-2 text-sm text-slate-700">
            <h2 className="text-base font-extrabold text-[#0F2942]">1. Verification &amp; Legal Compliance</h2>
            <p>
              By registering a fish shop on Fisso Partner, you confirm that your shop holds valid local trade permissions and applicable <strong>FSSAI registration/license</strong>. Fisso may keep new shops in <em>Pending</em> review until identity, location pin, and hygiene details are verified.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-700">
            <h2 className="text-base font-extrabold text-[#0F2942]">2. Freshness, Zero Chemicals &amp; Chilled Packing</h2>
            <p>
              Partner shops strictly agree to sell only fresh, formalin-free, chemical-free seafood. Every delivery order must be packed in leak-proof double-sealed pouches/trays with ice gel packs (0–4°C cold chain) and a clear bill showing gross weight and cleaned net yield.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-700">
            <h2 className="text-base font-extrabold text-[#0F2942]">3. Live Pricing, Stock &amp; Fast Order Acceptance</h2>
            <p>
              Shops must keep daily per-kg prices and <em>Available / Sold Out</em> toggles updated on the <strong>Today</strong> tab. Incoming orders must be accepted promptly (within 3–5 minutes during open hours). Use <strong>Rush Mode / Pause Orders</strong> when your cutting table is full.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-700">
            <h2 className="text-base font-extrabold text-[#0F2942]">4. Customer Privacy &amp; Non-Misuse</h2>
            <p>
              Customer phone numbers and addresses displayed inside Fisso Partner may ONLY be used to coordinate cutting clarifications, delivery handover, invoices, and genuine shop loyalty offers. Reselling, exporting for third-party spam, or harassing customers results in immediate account suspension.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-700">
            <h2 className="text-base font-extrabold text-[#0F2942]">5. Payments, Refunds &amp; Account Isolation</h2>
            <p>
              Shops receiving direct UPI/QR payments must verify UTR numbers and credited amounts honestly before marking orders <em>PAID</em>. Freshness claims filed within 2 hours of delivery must be reviewed in good faith. Partner accounts are strictly isolated per shop; sharing passwords across unrelated shops is prohibited.
            </p>
          </section>

          <div className="flex flex-wrap gap-3 pt-4 border-t border-slate-200 text-xs font-bold">
            <Link href="/terms" className="text-[#FC8019] hover:underline">Customer Terms</Link>
            <Link href="/privacy" className="text-[#0F2942] hover:underline">Privacy Policy</Link>
          </div>
        </article>
      </div>
    </div>
  );
}
