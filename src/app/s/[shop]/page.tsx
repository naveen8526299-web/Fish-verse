import { MarketplaceApp } from "@/components/marketplace/MarketplaceApp";
import { readPublicMarketplaceSnapshot } from "@/lib/marketplace";

export const dynamic = "force-dynamic";

export default async function ShopStorefrontPage({
  params,
}: {
  params: Promise<{ shop: string }>;
}) {
  const { shop } = await params;
  const initialData = await readPublicMarketplaceSnapshot();
  return <MarketplaceApp initialShopSlug={shop} initialData={initialData} />;
}
