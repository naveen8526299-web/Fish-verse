import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Cookie & Local Storage Policy",
  description:
    "Understand necessary, functional, analytics, and marketing cookies used by FissoFish and manage your DPDP privacy preferences anytime.",
  alternates: { canonical: "/cookies" },
};

export default function CookiesLayout({ children }: { children: React.ReactNode }) {
  return children;
}
