import type { Metadata } from "next";
import { LIVE_SITE_URL } from "@/lib/marketplace-types";
import { FISH_CATALOG_INFO_SEED } from "@/lib/commerce-v3-db";
import type { FishInfoItem } from "@/lib/shopping-assistant";
import { StorefrontHeader } from "@/components/layout/StorefrontHeader";
import { StorefrontFooter } from "@/components/layout/StorefrontFooter";
import { FishGuideClient } from "@/components/fish-guide/FishGuideClient";

export const metadata: Metadata = {
  title: "Fish & Seafood Guide — Tamil Names, Nutrition & Cuts",
  description:
    "Compare 20 fish and seafood varieties with English & Tamil names, nutrition summaries, bone levels, best dishes, recommended cuts & typical cleaned yield.",
  alternates: { canonical: `${LIVE_SITE_URL}/fish-guide` },
};

export default function FishGuidePage() {
  const items: FishInfoItem[] = FISH_CATALOG_INFO_SEED.map((r) => ({
    ...r,
    aliases: [...r.aliases],
    best_for_dishes: [...r.best_for_dishes],
    recommended_cuts: [...r.recommended_cuts],
  }));

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F7F2] text-[#102B2E]">
      <StorefrontHeader activePath="/fish-guide" />
      <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 space-y-6">
        <div className="space-y-1.5">
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#205651]">
            Bilingual Tamil &amp; English Guide
          </p>
          <h1 className="font-display text-2xl sm:text-4xl font-extrabold">
            Fish &amp; Seafood Details, Benefits &amp; Cuts
          </h1>
          <p className="text-sm text-[#2E4649] max-w-2xl">
            General culinary and nutritional reference for 20 popular varieties — tap the speaker icon to hear details in English or Tamil, then check live shop prices.
          </p>
        </div>

        <FishGuideClient items={items} />
      </main>
      <StorefrontFooter />
    </div>
  );
}
