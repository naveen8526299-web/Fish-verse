import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { LegalFooterBar } from "@/components/legal/LegalFooterBar";

export const metadata: Metadata = {
  title: "Subscription & Renewal Policy",
  description:
    "Partner subscription, setup fee, trial eligibility, expiry, renewal, and cancellation terms for FissoFish.",
};

export default function SubscriptionPolicyPage() {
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
          Partner Subscription &amp; Renewal Policy
        </h1>
        <p className="text-xs text-slate-500">
          Operated by VABNEX Innovations · Gandhipuram, Coimbatore, Tamil Nadu 641012 · Last updated: December 2026
        </p>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="font-display text-lg font-extrabold text-[#031628]">1. Plans &amp; Transparent Pricing</h2>
          <p>
            Exact onboarding/setup fees, monthly subscription pricing, and promotional offers are shown inside the FissoFish Partner dashboard and verified invoices before payment. Optional taxes (where GST registration applies) will be itemized explicitly on official invoices.
          </p>

          <h2 className="font-display text-lg font-extrabold text-[#031628]">2. Free Trial &amp; Verification</h2>
          <p>
            New approved shops may receive a limited trial period configured by platform administrators. Trial eligibility is limited to one genuine shop listing per business. Accounts remain in <code>pending</code> review until verified by FissoFish operations.
          </p>

          <h2 className="font-display text-lg font-extrabold text-[#031628]">3. Payment Verification &amp; Activation</h2>
          <p>
            Manual UPI/UTR renewal proofs stay in <strong>PENDING VERIFICATION</strong> until confirmed server-side by an authorized administrator. Failed, unverified, or duplicate payments never extend or activate a subscription.
          </p>

          <h2 className="font-display text-lg font-extrabold text-[#031628]">4. Expiry, Grace Period &amp; Feature Access</h2>
          <p>
            When a billing period ends, shops receive an automated reminder and a short grace period (default 2 days, configurable in Admin). After expiry, new storefront ordering is paused (&ldquo;Temporarily unavailable&rdquo;) while the owner retains access to fulfill existing open orders, download past invoices, and renew.
          </p>

          <h2 className="font-display text-lg font-extrabold text-[#031628]">5. Cancellation &amp; Refunds</h2>
          <p>
            Partner subscriptions do not auto-debit cards without explicit recurring mandate consent. You may stop renewing at any time. See our{" "}
            <Link href="/refund-policy" className="font-bold text-[#031628] underline">
              Refund &amp; Cancellation Policy
            </Link>{" "}
            or contact Grievance / Support at{" "}
            <a href="tel:+919363228912" className="font-bold text-[#031628] underline">
              +91 93632 28912
            </a>
            .
          </p>

          <p className="rounded-2xl bg-amber-50 p-3 text-xs text-amber-950 ring-1 ring-amber-200">
            Compliance note: Legal registrations (GSTIN, CIN, FSSAI) are displayed only once verified numbers are saved in platform settings. Business owners should review final subscription terms with a qualified Indian legal professional.
          </p>
        </section>

        <LegalFooterBar theme="light" />
      </div>
    </main>
  );
}
