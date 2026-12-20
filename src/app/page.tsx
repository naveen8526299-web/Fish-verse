import { AppSplashScreen } from "@/components/AppSplashScreen";
import { MarketplaceApp } from "@/components/marketplace/MarketplaceApp";
import { readPublicMarketplaceSnapshot } from "@/lib/marketplace";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const initialData = await readPublicMarketplaceSnapshot();
  return (
    <>
      <AppSplashScreen variant="customer" />
      <MarketplaceApp initialData={initialData} />
    </>
  );
}
