import Link from "next/link";
import { ArrowLeft, ShoppingBag, ShieldCheck } from "lucide-react";

export const metadata = {
  title: "Your Basket — FissoFish",
  robots: { index: false, follow: false },
};

export default function CartPage() {
  return (
    <main className="min-h-screen bg-[#F8F7F2] text-[#102B2E] px-4 py-12">
      <div className="mx-auto max-w-lg rounded-3xl bg-white p-7 ring-1 ring-[#DCE3DD] shadow-sm text-center space-y-4">
        <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E7EFE9] text-[#205651]">
          <ShoppingBag className="h-7 w-7" />
        </span>
        <h1 className="font-display text-2xl font-extrabold">Your Fresh Basket</h1>
        <p className="text-sm text-[#2E4649] leading-relaxed">
          FissoFish uses live shop stock, cut selection, and server-verified weights inside the storefront basket drawer so every price stays accurate before payment.
        </p>
        <div className="flex flex-col sm:flex-row gap-2.5 pt-2 justify-center">
          <Link
            href="/#categories"
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-[#205651] px-5 text-sm font-extrabold text-white hover:bg-[#102B2E]"
          >
            Browse Fresh Food
          </Link>
          <Link
            href="/orders"
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-[#E7EFE9] px-5 text-sm font-extrabold text-[#102B2E] hover:bg-[#d8e5dc]"
          >
            <ArrowLeft className="h-4 w-4" /> My Orders
          </Link>
        </div>
        <p className="text-xs text-[#2E4649] inline-flex items-center justify-center gap-1 pt-2">
          <ShieldCheck className="h-3.5 w-3.5 text-[#205651]" /> All totals verified server-side before order placement.
        </p>
      </div>
    </main>
  );
}
