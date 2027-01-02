import type { Metadata } from "next";
import { readCachedFullPublicMarketplace } from "@/lib/marketplace";
import { LIVE_SITE_URL } from "@/lib/marketplace-types";
import { StorefrontHeader } from "@/components/layout/StorefrontHeader";
import { StorefrontFooter } from "@/components/layout/StorefrontFooter";
import { SearchMarketplaceClient } from "@/components/search/SearchMarketplaceClient";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Search Fresh Fish, Chicken, Mutton & Eggs | FissoFish",
  description:
    "Search fresh fish, seafood, chicken, mutton, eggs, and local Coimbatore shops in English, Tamil, or Tanglish (meen, kozhi, aatu kari, muttai).",
  alternates: { canonical: `${LIVE_SITE_URL}/search` },
};

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const [{ q }, state] = await Promise.all([
    searchParams,
    readCachedFullPublicMarketplace(),
  ]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F7F2] text-[#102B2E]">
      <StorefrontHeader activePath="/search" />
      <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 space-y-5">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold">
            Search FissoFish Marketplace
          </h1>
          <p className="text-sm text-[#2E4649] mt-1">
            Find real in-stock products &amp; shops across English, Tamil, and Tanglish names.
          </p>
        </div>
        <SearchMarketplaceClient
          initialQuery={q || ""}
          shops={state.shops}
          products={state.products}
        />
      </main>
      <StorefrontFooter />
    </div>
  );
}
