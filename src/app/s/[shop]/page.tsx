import { MarketplaceApp } from "@/components/marketplace/MarketplaceApp";

export default async function ShopStorefrontPage({
  params,
}: {
  params: Promise<{ shop: string }>;
}) {
  const { shop } = await params;
  return <MarketplaceApp initialShopSlug={shop} />;
}
