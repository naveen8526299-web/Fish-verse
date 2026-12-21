import type { Metadata } from "next";
import { LegalDocumentView } from "@/components/legal/LegalDocumentView";

export const metadata: Metadata = {
  title: "Customer Terms & Conditions | FissoFish",
  description: "Terms of service, Gross vs Net yield, pricing transparency, WhatsApp order coordination, and governing law for FissoFish operated by VABNEX Innovations.",
};

export default function TermsPage() {
  return <LegalDocumentView docKey="terms" />;
}
