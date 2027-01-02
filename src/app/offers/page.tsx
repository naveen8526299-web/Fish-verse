import type { Metadata } from "next";
import Link from "next/link";
import { Tag } from "lucide-react";
import { listShopAds } from "@/lib/categories-db";
import { readCachedFullPublicMarketplace } from "@/lib/marketplace";
import { LIVE_SITE_URL } from "@/lib/marketplace-types";
import { isShopPubliclyIndexable } from "@/lib/seo-config";
import { StorefrontHeader } from "@/components/layout/StorefrontHeader";
import { StorefrontFooter } from "@/components/layout/StorefrontFooter";
import { PromotionalBannerGrid } from "@/components/ads/PromotionalBannerGrid";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Offers & Campaigns — FissoFish",
  description:
    "Browse verified active offers and approved campaigns from FissoFish and local Coimbatore fresh food shops.",
  alternates: { canonical: `${LIVE_SITE_URL}/offers` },
};

export default async function OffersPage() {
  const [ads, state] = await Promise.all([
    listShopAds({ activeOnly: true }).catch(() => []),
    readCachedFullPublicMarketplace(),
  ]);
  const activeShops = state.shops.filter(isShopPubliclyIndexable);
  const shopMap = new Map(activeShops.map((s) => [s.id, s]));
  const activeOffers = state.offers.filter(
    (o) =>
      o.active &&
      (!o.shopId || shopMap.has(o.shopId)) &&
      (!o.validUntil || new Date(o.validUntil).getTime() > Date.now())
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F7F2] text-[#102B2E]">
      <StorefrontHeader activePath="/offers" />
      <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 space-y-8">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold flex items-center gap-2">
            <Tag className="h-6 w-6 text-[#205651]" /> Active Offers &amp; Campaigns
          </h1>
          <p className="text-sm text-[#2E4649] mt-1">
            Only approved, live, non-expired offers are shown. Funding source is clearly labeled on every campaign.
          </p>
        </div>

        {ads.length > 0 && (
          <PromotionalBannerGrid
            ads={ads}
            title="Live Marketplace & Shop Campaigns"
            variant="featured"
            maxItems={9}
          />
        )}

        <section className="space-y-4">
          <h2 className="font-display text-xl font-extrabold">
            Active Bill Coupons ({activeOffers.length})
          </h2>
          {activeOffers.length === 0 ? (
            <div className="rounded-3xl bg-white p-8 text-center ring-1 ring-[#DCE3DD] text-sm text-[#2E4649]">
              No active bill coupons right now. Check back on weekends or browse our{" "}
              <Link href="/category/fish" className="font-bold text-[#205651] underline">
                fresh fish catalog
              </Link>
              .
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {activeOffers.map((off) => {
                const shop = shopMap.get(off.shopId);
                const isPlatform = off.fundingSource === "platform_funded";
                return (
                  <div
                    key={off.id}
                    className="rounded-3xl bg-white p-5 ring-1 ring-[#DCE3DD] space-y-3 flex flex-col justify-between"
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap gap-1.5">
                        <span className="rounded-full bg-[#102B2E] px-2.5 py-0.5 font-mono text-xs font-extrabold text-white">
                          {off.couponCode}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                            isPlatform
                              ? "bg-emerald-100 text-emerald-950"
                              : "bg-amber-100 text-amber-950"
                          }`}
                        >
                          {isPlatform ? "Platform Funded" : "Partner Funded"}
                        </span>
                      </div>
                      <h3 className="font-display text-lg font-extrabold">{off.title}</h3>
                      <p className="text-xs text-[#2E4649]">{off.subtitle}</p>
                      <p className="text-xs font-semibold text-[#205651]">
                        Min bill: ₹{off.minBillAmount}
                        {shop ? ` • ${shop.name}` : ""}
                      </p>
                    </div>
                    {shop && (
                      <Link
                        href={`/shop/${encodeURIComponent(shop.slug)}`}
                        className="inline-flex min-h-[42px] items-center justify-center rounded-xl bg-[#205651] px-4 text-xs font-extrabold text-white"
                      >
                        Shop {shop.name} →
                      </Link>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>
      <StorefrontFooter />
    </div>
  );
}
