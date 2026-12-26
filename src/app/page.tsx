import { AppSplashScreen } from "@/components/AppSplashScreen";
import { MarketplaceApp } from "@/components/marketplace/MarketplaceApp";
import { readAnonymousPublicCatalog } from "@/lib/marketplace";

export const revalidate = 30;

export default async function HomePage() {
  const initialData = await readAnonymousPublicCatalog();
  return (
    <>
      <AppSplashScreen variant="customer" />
      <MarketplaceApp initialData={initialData} />
    </>
  );
}
