import { readCachedFullPublicMarketplace } from "@/lib/marketplace";
import { WishlistClient } from "@/components/customer/WishlistClient";

export const metadata = {
  title: "Saved Wishlist",
  description: "View your saved fish, seafood, chicken, mutton, eggs, and favourite shops on FissoFish.",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function WishlistPage() {
  const state = await readCachedFullPublicMarketplace();
  return <WishlistClient shops={state.shops} products={state.products} />;
}
