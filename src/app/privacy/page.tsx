import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft, ShieldCheck } from "lucide-react";

export const metadata: Metadata = {
  title: "Privacy Policy | Fisso",
  description: "How Fisso collects, masks, protects, and deletes customer and partner personal data.",
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F2942] px-4 py-10">
      <div className="mx-auto max-w-3xl space-y-6">
        <Link
          href="/"
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-white px-4 text-sm font-bold text-[#0F2942] ring-1 ring-slate-200 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Fisso
        </Link>

        <article className="rounded-3xl bg-white p-6 sm:p-10 ring-1 ring-slate-200 shadow-xs space-y-6 leading-relaxed">
          <div className="flex items-center gap-3 border-b border-slate-200 pb-4">
            <ShieldCheck className="h-7 w-7 text-emerald-600" />
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold">Privacy Policy</h1>
              <p className="text-xs text-slate-500">Last updated: December 20, 2026 • DPDP Act Aligned</p>
            </div>
          </div>

          <section className="space-y-2 text-sm text-slate-700">
            <h2 className="text-base font-extrabold text-[#0F2942]">1. Information We Collect</h2>
            <p>
              We collect your name, 10-digit mobile/WhatsApp number, email address (when signing in via OTP), delivery address, map pin coordinates, order items, and optional payment screenshots needed to fulfill and verify your seafood order.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-700">
            <h2 className="text-base font-extrabold text-[#0F2942]">2. How Your Data Is Protected &amp; Masked</h2>
            <p>
              Your phone number and full address are shared strictly with the specific shop fulfilling your order and its assigned delivery partner. Inside internal platform operations, phone numbers and street addresses are masked by default and any authorized reveal is recorded in an immutable audit log.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-700">
            <h2 className="text-base font-extrabold text-[#0F2942]">3. WhatsApp, SMS &amp; Marketing Consent</h2>
            <p>
              Order confirmations, invoices, live tracking links, and OTP verification codes are transactional messages required to complete your order. Promotional or extra offer messages are sent only when you have opted in or have an active order relationship with that local shop. You may opt out anytime by replying STOP or emailing{" "}
              <a href="mailto:support@fisso.in" className="font-bold text-[#0F2942] underline">
                support@fisso.in
              </a>.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-700">
            <h2 className="text-base font-extrabold text-[#0F2942]">4. Account Deletion &amp; Retention</h2>
            <p>
              You may request deletion or anonymization of your personal data by emailing{" "}
              <a href="mailto:support@fisso.in" className="font-bold text-[#0F2942] underline">
                support@fisso.in
              </a>{" "}
              from your registered phone/email. Financial tax invoices and audit records are retained strictly as required by Indian law.
            </p>
          </section>

          <div className="flex flex-wrap gap-3 pt-4 border-t border-slate-200 text-xs font-bold">
            <Link href="/terms" className="text-[#FC8019] hover:underline">Terms &amp; Conditions</Link>
            <Link href="/partner-terms" className="text-[#16A34A] hover:underline">Partner Agreement</Link>
          </div>
        </article>
      </div>
    </div>
  );
}
