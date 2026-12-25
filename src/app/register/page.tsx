"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, ShieldCheck, Store } from "lucide-react";
import { FishverseLogo } from "@/components/FishverseLogo";
import { BackButton } from "@/components/BackButton";
import { DoubleBezelCard } from "@/components/MotionPrimitives";
import { OtpAuthWidget, OtpVerifySuccessPayload } from "@/components/auth/OtpAuthWidget";

export default function RegisterPage() {
  const router = useRouter();
  const [createdShop, setCreatedShop] = useState<{ slug: string; name: string } | null>(null);

  const handleRegistered = (payload: OtpVerifySuccessPayload) => {
    if (payload.shop) {
      setCreatedShop({ slug: payload.shop.slug, name: payload.shop.name });
    } else {
      router.push("/partner");
    }
  };

  return (
    <div className="min-h-screen ocean-gradient-mesh flex flex-col justify-center px-6 py-10">
      <div className="mx-auto w-full max-w-5xl mb-6">
        <BackButton fallbackHref="/" label="Back to Fisso" theme="dark" />
      </div>
      <div className="mx-auto w-full max-w-5xl grid gap-10 lg:grid-cols-12 items-center">
        <div className="lg:col-span-5 space-y-6">
          <FishverseLogo size="lg" href="/" />
          <h1 className="font-display text-3xl font-bold text-white sm:text-4xl">
            Register your fish shop with verified OTP.
          </h1>
          <p className="text-sm leading-relaxed text-[#AAB8C5]">
            Creates your live shop storefront, UPI/QR billing desk, and multi-staff workspace in Neon Postgres right away.
          </p>
          <div className="rounded-2xl bg-white/[0.04] p-4 ring-1 ring-white/10 text-xs text-[#AAB8C5] space-y-2">
            <div className="flex items-center gap-2 text-[#29D9F2] font-semibold">
              <ShieldCheck className="h-4 w-4" /> Includes Up to 50 Staff Logins
            </div>
            <p>
              After verification, add separate billing desk, cutting counter, and delivery rider accounts inside Shop → Staff &amp; Team.
            </p>
          </div>
        </div>

        <div className="lg:col-span-7">
          <DoubleBezelCard tone="dark" innerClassName="p-6 sm:p-10 bg-[#061526]">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-5 border-b border-white/10">
              <h2 className="font-display text-xl font-bold text-white flex items-center gap-2">
                <Store className="h-5 w-5 text-[#29D9F2]" />
                Create Verified Shop Account
              </h2>
              <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-300">
                OTP Verified
              </span>
            </div>

            {createdShop ? (
              <div className="mt-6 rounded-2xl bg-[#00C9B7]/10 p-6 ring-1 ring-[#00C9B7]/35 space-y-4">
                <div className="flex items-center gap-2 text-[#00C9B7]">
                  <CheckCircle2 className="h-6 w-6" />
                  <h3 className="font-display text-xl font-bold text-white">
                    {createdShop.name} Is Live!
                  </h3>
                </div>
                <p className="text-sm text-[#AAB8C5]">
                  Your shop record and owner session have been saved to Neon Postgres. Share your customer storefront link:
                </p>
                <div className="rounded-xl bg-[#061526] p-3 font-mono text-xs text-[#29D9F2]">
                  https://fissofish.in/s/{createdShop.slug}
                </div>
                <div className="flex flex-wrap gap-3">
                  <Link
                    href="/partner"
                    className="rounded-full bg-gradient-to-r from-[#00C9B7] to-[#29D9F2] px-6 py-3 text-sm font-extrabold text-[#061526]"
                  >
                    Open Shop Owner Portal →
                  </Link>
                  <Link
                    href={`/s/${createdShop.slug}`}
                    className="rounded-full bg-white/10 px-6 py-3 text-sm font-bold text-white"
                  >
                    View Live Storefront
                  </Link>
                </div>
              </div>
            ) : (
              <div className="mt-6">
                <OtpAuthWidget
                  purpose="owner_signup"
                  showShopFields
                  tone="dark"
                  submitLabel="Verify OTP & Create Shop"
                  onSuccess={handleRegistered}
                />
                <div className="mt-5 pt-4 border-t border-white/10 text-xs text-[#AAB8C5] flex justify-between">
                  <Link href="/login" className="text-[#29D9F2] font-bold hover:underline">
                    Already registered? Sign In →
                  </Link>
                  <Link href="/partner" className="hover:text-white">
                    Partner Portal →
                  </Link>
                </div>
              </div>
            )}
          </DoubleBezelCard>
        </div>
      </div>
    </div>
  );
}
