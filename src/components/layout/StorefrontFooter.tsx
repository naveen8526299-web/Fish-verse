import Link from "next/link";

export function StorefrontFooter() {
  return (
    <footer className="mt-14 border-t border-[#DCE3DD] bg-[#102B2E] text-[#E7EFE9]">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 grid gap-8 sm:grid-cols-2 lg:grid-cols-4 text-xs">
        <div className="space-y-2.5">
          <p className="font-display text-xl font-extrabold text-[#F8F7F2]">FissoFish</p>
          <p className="text-[#E7EFE9]/80 leading-relaxed">
            Coimbatore&apos;s multi-vendor fresh food marketplace connecting local fish, chicken, mutton &amp; egg shops directly with homes.
          </p>
          <p className="text-[#E7EFE9]/70">https://fissofish.in</p>
        </div>

        <div className="space-y-2">
          <h3 className="font-extrabold uppercase tracking-wider text-[#F2EAE0]">Categories</h3>
          <ul className="space-y-1.5">
            <li><Link href="/category/fish" className="hover:underline">Fish &amp; Seafood</Link></li>
            <li><Link href="/category/chicken" className="hover:underline">Chicken &amp; Naatu Kozhi</Link></li>
            <li><Link href="/category/mutton" className="hover:underline">Goat &amp; Mutton</Link></li>
            <li><Link href="/category/eggs" className="hover:underline">Eggs &amp; Marinades</Link></li>
            <li><Link href="/fish-guide" className="hover:underline">Fish &amp; Seafood Guide (EN/தமிழ்)</Link></li>
          </ul>
        </div>

        <div className="space-y-2">
          <h3 className="font-extrabold uppercase tracking-wider text-[#F2EAE0]">Customer Hub</h3>
          <ul className="space-y-1.5">
            <li><Link href="/cart" className="hover:underline">Basket &amp; Checkout</Link></li>
            <li><Link href="/orders" className="hover:underline">My Orders &amp; Tracking</Link></li>
            <li><Link href="/wishlist" className="hover:underline">Saved Wishlist</Link></li>
            <li><Link href="/subscriptions" className="hover:underline">Subscriptions</Link></li>
            <li><Link href="/rewards" className="hover:underline">FissoFish Rewards</Link></li>
            <li><Link href="/account" className="hover:underline">My Account</Link></li>
          </ul>
        </div>

        <div className="space-y-2">
          <h3 className="font-extrabold uppercase tracking-wider text-[#F2EAE0]">Partners &amp; Policies</h3>
          <ul className="space-y-1.5">
            <li><Link href="/partner-with-us" className="hover:underline">Partner With Us</Link></li>
            <li><Link href="/partner" className="hover:underline">Partner Portal (Sign In)</Link></li>
            <li><Link href="/help" className="hover:underline">Help Centre &amp; FAQ</Link></li>
            <li><Link href="/food-safety" className="hover:underline">Food Safety &amp; Hygiene</Link></li>
            <li><Link href="/shipping-delivery" className="hover:underline">Delivery &amp; Self-Pickup</Link></li>
            <li><Link href="/refund-policy" className="hover:underline">Refund &amp; Cancellation</Link></li>
            <li><Link href="/privacy" className="hover:underline">Privacy &amp; DPDP</Link></li>
            <li><Link href="/grievance" className="hover:underline">Grievance &amp; Help</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 py-4 text-center text-[11px] text-[#E7EFE9]/70">
        © 2027 FissoFish Marketplace • Coimbatore, Tamil Nadu, India
      </div>
    </footer>
  );
}
