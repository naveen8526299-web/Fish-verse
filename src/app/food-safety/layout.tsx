import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Food Safety, FSSAI & Freshness Charter",
  description:
    "Cold-chain hygiene standards, seller FSSAI verification, Gross vs Net cutting transparency, and ranking disclosure on FissoFish.",
  alternates: { canonical: "/food-safety" },
};

export default function FoodSafetyLayout({ children }: { children: React.ReactNode }) {
  return children;
}
