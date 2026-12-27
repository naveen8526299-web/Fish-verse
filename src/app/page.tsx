import { AppSplashScreen } from "@/components/AppSplashScreen";
import { MarketplaceApp } from "@/components/marketplace/MarketplaceApp";
import { readAnonymousPublicCatalog } from "@/lib/marketplace";
import { listMarketplaceCategories, listShopAds } from "@/lib/categories-db";

export const revalidate = 30;

export default async function HomePage() {
  const [initialData, initialCategories, initialAds] = await Promise.all([
    readAnonymousPublicCatalog(),
    listMarketplaceCategories({ includeDisabled: false, city: "coimbatore" }).catch(() => []),
    listShopAds({ activeOnly: true, placement: "homepage_banner" }).catch(() => []),
  ]);
  return (
    <>
      <AppSplashScreen variant="customer" />
      <MarketplaceApp
        initialData={initialData}
        initialCategories={initialCategories}
        initialAds={initialAds}
      />
    </>
  );
}
