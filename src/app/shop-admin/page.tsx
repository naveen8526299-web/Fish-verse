import Link from "next/link";
import { FishverseLogo } from "@/components/FishverseLogo";
import { LiveShopAdminPanel } from "@/components/dashboard/LiveShopAdminPanel";

export default function ShopAdminPage() {
  return (
    <div className="min-h-screen bg-[#F2F6F8] text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-4">
            <div className="rounded-xl bg-[#061526] px-3 py-1.5">
              <FishverseLogo size="sm" href="/" />
            </div>
            <div>
              <h1 className="font-display text-base font-bold text-slate-900">
                Shop owner admin
              </h1>
              <p className="text-[11px] text-slate-500">Live storefront synchronization</p>
            </div>
          </div>
          <Link
            href="/dashboard"
            className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            Full Shop Studio
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <LiveShopAdminPanel variant="light" />
      </main>
    </div>
  );
}
