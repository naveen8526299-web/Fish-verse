"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FishverseLogo } from "@/components/FishverseLogo";
import { DoubleBezelCard, DemoBadge } from "@/components/MotionPrimitives";
import { Lock, ArrowRight } from "lucide-react";

type RoleMode = "owner" | "staff" | "customer";

export default function LoginPage() {
  const router = useRouter();
  const [role, setRole] = useState<RoleMode>("owner");
  const [email, setEmail] = useState("owner@marinafresh.demo");
  const [password, setPassword] = useState("••••••••••••");
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setNotice(
      "Stage 1 Auth UI Preview: Real Supabase Authentication connects in Stage 2. Use the buttons below to explore the interactive demos."
    );
  };

  return (
    <div className="min-h-screen ocean-gradient-mesh flex flex-col justify-center px-6 py-12">
      <div className="mx-auto w-full max-w-5xl grid gap-10 lg:grid-cols-12 items-center">
        <div className="lg:col-span-5 space-y-6">
          <FishverseLogo size="lg" href="/" />
          <h1 className="font-display text-3xl font-bold text-white sm:text-4xl">
            Welcome back to FISHVERSE.
          </h1>
          <p className="text-sm leading-relaxed text-[#AAB8C5]">
            Sign in to manage branches, live seafood pricing, offline POS reconciliation, AI campaigns, and TV signage networks.
          </p>
          <div className="rounded-2xl bg-white/[0.04] p-4 ring-1 ring-white/10 text-xs text-[#AAB8C5] space-y-2">
            <div className="flex items-center gap-2 text-[#29D9F2] font-semibold">
              <Lock className="h-3.5 w-3.5" /> Early Preview Login
            </div>
            <p>
              Sign in to explore the Shop Studio or customer storefront with sample data. Live account authentication connects in the next stage.
            </p>
          </div>
        </div>

        <div className="lg:col-span-7">
          <DoubleBezelCard tone="dark" innerClassName="p-6 sm:p-10 bg-[#061526]">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-5 border-b border-white/10">
              <h2 className="font-display text-xl font-bold text-white">Sign in to Shop Studio</h2>
              <DemoBadge label="Preview" />
            </div>

            {/* Role Selector */}
            <div className="mt-5 grid grid-cols-3 gap-2 rounded-2xl bg-white/[0.04] p-1 ring-1 ring-white/10">
              {(
                [
                  { id: "owner", label: "Shop Owner" },
                  { id: "staff", label: "POS Staff" },
                  { id: "customer", label: "Customer" },
                ] as const
              ).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setRole(r.id)}
                  className={`rounded-xl py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    role === r.id
                      ? "bg-[#29D9F2] text-[#061526]"
                      : "text-[#AAB8C5] hover:text-white"
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#AAB8C5] mb-1.5">
                  Email or Mobile Number
                </label>
                <input
                  type="text"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl bg-[#0A2238] px-4 py-3 text-sm text-white ring-1 ring-white/15 focus:outline-none focus:ring-2 focus:ring-[#29D9F2]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#AAB8C5] mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl bg-[#0A2238] px-4 py-3 text-sm text-white ring-1 ring-white/15 focus:outline-none focus:ring-2 focus:ring-[#29D9F2]"
                />
              </div>

              {notice && (
                <div className="rounded-xl bg-[#29D9F2]/10 p-3.5 text-xs text-[#29D9F2] ring-1 ring-[#29D9F2]/30">
                  {notice}
                </div>
              )}

              <button
                type="submit"
                className="w-full rounded-full bg-white/12 py-3 text-sm font-semibold text-white ring-1 ring-white/15 hover:bg-white/18 cursor-pointer"
              >
                Sign in
              </button>
            </form>

            <div className="mt-6 pt-6 border-t border-white/10 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#AAB8C5]">
                Explore the live demos
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => router.push(role === "customer" ? "/s/marina-fresh-catch" : "/dashboard")}
                  className="flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#00C9B7] to-[#29D9F2] px-4 py-2.5 text-xs font-bold text-[#061526] cursor-pointer"
                >
                  {role === "customer" ? "Open QR Storefront Demo" : "Open Owner Dashboard Demo"}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <Link
                  href="/register"
                  className="flex items-center justify-center rounded-full bg-white/8 px-4 py-2.5 text-xs font-semibold text-white ring-1 ring-white/12 hover:bg-white/12"
                >
                  Create Shop Account UI
                </Link>
              </div>
            </div>
          </DoubleBezelCard>
        </div>
      </div>
    </div>
  );
}
