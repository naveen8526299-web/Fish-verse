import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign In",
  description: "Sign in to manage your Fisso Partner shop dashboard, live rates, orders, and delivery slots.",
  robots: { index: false, follow: false },
};

export default function PartnerLoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
