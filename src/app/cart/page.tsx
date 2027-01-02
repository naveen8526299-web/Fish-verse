import { CartPageClient } from "@/components/cart/CartPageClient";

export const metadata = {
  title: "Your Basket — FissoFish",
  robots: { index: false, follow: false },
};

export default function CartPage() {
  return <CartPageClient />;
}
