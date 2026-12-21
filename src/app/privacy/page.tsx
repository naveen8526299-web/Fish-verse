import type { Metadata } from "next";
import { LegalDocumentView } from "@/components/legal/LegalDocumentView";

export const metadata: Metadata = {
  title: "Privacy Policy (DPDP Act 2023 Ready) | FissoFish",
  description: "How FissoFish by VABNEX Innovations collects, protects, retains, and deletes customer and partner data under India's DPDP Act 2023.",
};

export default function PrivacyPage() {
  return <LegalDocumentView docKey="privacy" />;
}
