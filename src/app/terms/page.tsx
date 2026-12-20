import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft, FileText } from "lucide-react";

export const metadata: Metadata = {
  title: "Terms & Conditions | Fisso",
  description: "Terms of service, freshness policy, weight variance, cancellations, refunds and governing law for Fisso.",
};

export default function TermsPage() {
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
            <FileText className="h-7 w-7 text-[#FC8019]" />
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold">
                Terms &amp; Conditions
              </h1>
              <p className="text-xs text-slate-500">Last updated: December 20, 2026 • Fisso (Coimbatore, Tamil Nadu, India)</p>
            </div>
          </div>

          <section className="space-y-2 text-sm text-slate-700">
            <h2 className="text-base font-extrabold text-[#0F2942]">1. Platform Role</h2>
            <p>
              Fisso is a local seafood marketplace connecting customers with independent licensed fish shops in Coimbatore and surrounding areas. Each partner shop is solely responsible for sourcing, FSSAI compliance, hygiene, weighing, cutting, and timely handover of orders.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-700">
            <h2 className="text-base font-extrabold text-[#0F2942]">2. Weight-Based Seafood Pricing &amp; Net Yield</h2>
            <p>
              Whole fresh fish is weighed before cleaning and cutting (<strong>Gross Weight</strong>). After descaling, gutting, and trimming, the delivered weight (<strong>Cleaned Net Yield</strong>) naturally ranges between 60% and 78% depending on species and cut style. Order totals shown before weighing are estimates; if final weighed amount differs materially, the shop confirms with you before dispatch.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-700">
            <h2 className="text-base font-extrabold text-[#0F2942]">3. Orders, Payments &amp; Verification</h2>
            <p>
              Customers may pay via Direct Shop UPI/QR, verified Razorpay gateway (when enabled by the shop), or Cash on Delivery (where permitted). Online or UPI payments submitted with a UTR/reference are marked <em>Pending Verification</em> until confirmed by the shop owner or verified webhook. Orders are never marked paid without confirmation.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-700">
            <h2 className="text-base font-extrabold text-[#0F2942]">4. Freshness Guarantee, Cancellations &amp; Refunds</h2>
            <p>
              Orders may be cancelled before the shop begins cleaning &amp; cutting. Because fresh seafood is perishable, once cutting starts cancellations are not eligible for full refund unless quality is compromised. If you receive damaged, spoiled, or incorrect fish, raise a freshness claim from <strong>My Bills</strong> with a photo within <strong>2 hours of delivery</strong> for replacement or refund review.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-700">
            <h2 className="text-base font-extrabold text-[#0F2942]">5. Delivery Time &amp; Address Accuracy</h2>
            <p>
              Estimated delivery times depend on distance, shop prep queue, traffic, and weather. Customers must provide an accurate 10-digit Indian mobile number, house/flat number, street, landmark, and pincode so riders can deliver chilled seafood quickly without spoilage.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-700">
            <h2 className="text-base font-extrabold text-[#0F2942]">6. Seafood Health Disclaimer</h2>
            <p>
              Any nutritional figures shown on Fisso are reference estimates for general awareness. Fish is food, not medicine, and nutritional information does not substitute medical advice. Customers with shellfish or seafood allergies should verify ingredients with the shop before ordering.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-700">
            <h2 className="text-base font-extrabold text-[#0F2942]">7. Governing Law &amp; Contact</h2>
            <p>
              These terms are governed by the laws of India, with exclusive jurisdiction in the courts of <strong>Coimbatore, Tamil Nadu</strong>. Questions? Email{" "}
              <a href="mailto:support@fisso.in" className="font-bold text-[#0F2942] underline">
                support@fisso.in
              </a>.
            </p>
          </section>

          <div className="flex flex-wrap gap-3 pt-4 border-t border-slate-200 text-xs font-bold">
            <Link href="/privacy" className="text-[#FC8019] hover:underline">Privacy Policy</Link>
            <Link href="/partner-terms" className="text-[#16A34A] hover:underline">Partner (Shop Owner) Agreement</Link>
          </div>
        </article>
      </div>
    </div>
  );
}
