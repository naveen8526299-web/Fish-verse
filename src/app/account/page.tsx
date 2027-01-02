import Link from "next/link";
import {
  ArrowLeft,
  Gift,
  Heart,
  Package,
  Repeat,
  ShieldCheck,
  ShoppingBag,
  UserCheck,
} from "lucide-react";

export const metadata = {
  title: "My Account — FissoFish",
  robots: { index: false, follow: false },
};

const LINKS = [
  {
    href: "/orders",
    title: "My Orders & Tracking",
    desc: "View live order status, bills, and previous purchases anytime.",
    icon: Package,
  },
  {
    href: "/wishlist",
    title: "Saved Wishlist",
    desc: "Products and favourite local shops saved to your account.",
    icon: Heart,
  },
  {
    href: "/subscriptions",
    title: "Subscriptions & Repeats",
    desc: "Scheduled fresh orders and weekly family deliveries.",
    icon: Repeat,
  },
  {
    href: "/rewards",
    title: "FissoFish Rewards",
    desc: "Check points balance, membership tier, and referral code.",
    icon: Gift,
  },
  {
    href: "/cart",
    title: "Your Basket",
    desc: "Review items, cuts, weights, and checkout safely.",
    icon: ShoppingBag,
  },
  {
    href: "/login",
    title: "Sign In / Verify Email",
    desc: "Manage your login, password reset, and OTP verification.",
    icon: UserCheck,
  },
  {
    href: "/grievance",
    title: "Complaints & Support",
    desc: "Raise quality concerns, grievances, or privacy requests.",
    icon: ShieldCheck,
  },
];

export default function CustomerAccountPage() {
  return (
    <main className="min-h-screen bg-[#F8F7F2] text-[#102B2E] px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl bg-white px-4 text-sm font-extrabold ring-1 ring-[#DCE3DD] hover:bg-[#E7EFE9]"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Shop
          </Link>
        </div>

        <div>
          <h1 className="font-display text-3xl font-extrabold">My FissoFish Account</h1>
          <p className="text-sm text-[#2E4649] mt-1">
            Everything you need for orders, favourites, rewards, and privacy in one place.
          </p>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2">
          {LINKS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-3xl bg-white p-5 ring-1 ring-[#DCE3DD] shadow-xs hover:ring-[#205651] hover:shadow-md transition flex items-start gap-4"
              >
                <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#E7EFE9] text-[#205651]">
                  <Icon className="h-6 w-6" />
                </span>
                <div>
                  <h2 className="font-display text-base font-extrabold">{item.title}</h2>
                  <p className="text-xs text-[#2E4649] mt-0.5 leading-relaxed">{item.desc}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </main>
  );
}
