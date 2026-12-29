import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Contact FissoFish Support",
  description:
    "Reach FissoFish customer care, escalation helpline, WhatsApp support, or shop onboarding team in Coimbatore, Tamil Nadu.",
  alternates: { canonical: "/contact" },
};

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return children;
}
