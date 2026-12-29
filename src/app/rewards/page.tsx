import type { Metadata } from "next";
import { RewardsWalletClient } from "@/components/rewards/RewardsWalletClient";

export const metadata: Metadata = {
  title: "FissoFish Rewards — Points Wallet, Referrals & Saved Lists",
  description:
    "View your FissoFish Rewards points balance, Starter/Silver/Gold/Platinum membership tier, referral link, favourites, shopping lists, and scheduled orders.",
  robots: { index: false, follow: false },
};

export default function RewardsPage() {
  return <RewardsWalletClient />;
}
