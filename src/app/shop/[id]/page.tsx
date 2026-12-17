import { MarketplaceApp } from "@/components/marketplace/MarketplaceApp";
import { readPublicMarketplaceSnapshot } from "@/lib/marketplace";

export const dynamic = "force-dynamic";

export default async function ShopByIdOrSlugPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const initialData = await readPublicMarketplaceSnapshot();
  return <MarketplaceApp initialShopSlug={id} initialData={initialData} />;
}
