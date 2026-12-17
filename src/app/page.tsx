import { MarketplaceApp } from "@/components/marketplace/MarketplaceApp";
import { readPublicMarketplaceSnapshot } from "@/lib/marketplace";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const initialData = await readPublicMarketplaceSnapshot();
  return <MarketplaceApp initialData={initialData} />;
}
