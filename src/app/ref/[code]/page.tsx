import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Gift, ShieldCheck, ShoppingBag, Sparkles } from "lucide-react";
import { getLoyaltyRules } from "@/lib/loyalty-db";
import { sanitizeReferralCode } from "@/lib/referral-utils";
import { StorefrontHeader } from "@/components/layout/StorefrontHeader";
import { StorefrontFooter } from "@/components/layout/StorefrontFooter";

export const metadata: Metadata = {
  title: "Invite Friends & Earn Rewards | FissoFish",
  description:
    "Join FissoFish using a friend's referral link to earn verified reward points after your first delivered order.",
  robots: { index: false, follow: false },
};

export default async function ReferralLandingPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const safeCode = sanitizeReferralCode(decodeURIComponent(code));
  const rules = await getLoyaltyRules().catch(() => null);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F7F2] text-[#102B2E]">
      <StorefrontHeader />
      <main className="flex-1 mx-auto w-full max-w-2xl px-4 py-10 sm:px-6 flex items-center">
        <div className="w-full rounded-3xl bg-white p-6 sm:p-8 ring-1 ring-[#DCE3DD] shadow-sm space-y-6 text-center">
          <span className="inline-flex h-14 w-14 mx-auto items-center justify-center rounded-2xl bg-[#E7EFE9] text-[#205651]">
            <Gift className="h-7 w-7" />
          </span>

          <div className="space-y-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-950 uppercase">
              <Sparkles className="h-3.5 w-3.5" /> Invite Friends. Earn Rewards.
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold leading-tight">
              You&apos;ve been invited to FissoFish
            </h1>
            <p className="text-sm text-[#2E4649] max-w-md mx-auto leading-relaxed">
              Fresh fish, chicken, mutton &amp; eggs cut to order from trusted local Coimbatore shops.
            </p>
          </div>

          {safeCode ? (
            <div className="rounded-2xl bg-[#102B2E] p-4 text-white space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                Referral Code Ready
              </p>
              <p className="font-mono text-2xl font-extrabold tracking-widest">{safeCode}</p>
            </div>
          ) : (
            <div className="rounded-2xl bg-amber-50 p-4 text-xs font-semibold text-amber-950 ring-1 ring-amber-200">
              This referral code format appears invalid, but you can still explore FissoFish fresh shops below.
            </div>
          )}

          {rules && rules.enabled && (
            <div className="rounded-2xl bg-[#F8F7F2] p-4 ring-1 ring-[#DCE3DD] text-left text-xs space-y-1.5 text-[#2E4649]">
              <p className="font-extrabold text-[#102B2E] flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-[#205651]" /> Current Programme Terms
              </p>
              <ul className="list-disc list-inside space-y-1">
                <li>
                  Your friend earns <strong>{rules.referralReferrerPoints} pts</strong> and you earn{" "}
                  <strong>{rules.referralReferredPoints} pts</strong> after your first delivered &amp; paid order.
                </li>
                <li>
                  Minimum eligible order value: <strong>₹{rules.referralMinOrderInr}</strong>.
                </li>
                <li>
                  Self-referrals, duplicate accounts, and cancelled/refunded orders do not qualify.
                </li>
                <li>
                  Earn rate: <strong>{rules.pointsPer100Inr} pt(s) per ₹100</strong> spent (1 pt = ₹{rules.pointValueInr}).
                </li>
              </ul>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-1">
            <Link
              href={safeCode ? `/register?ref=${encodeURIComponent(safeCode)}` : "/register"}
              className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-2xl bg-[#205651] px-6 text-sm font-extrabold text-white shadow hover:bg-[#102B2E]"
            >
              Create Account &amp; Claim <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href={safeCode ? `/?ref=${encodeURIComponent(safeCode)}` : "/"}
              className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-2xl bg-[#E7EFE9] px-6 text-sm font-extrabold text-[#102B2E] hover:bg-[#d7e5dc]"
            >
              <ShoppingBag className="h-4 w-4" /> Browse First
            </Link>
          </div>
        </div>
      </main>
      <StorefrontFooter />
    </div>
  );
}
