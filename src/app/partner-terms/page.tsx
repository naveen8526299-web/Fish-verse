import type { Metadata } from "next";
import { LegalDocumentView } from "@/components/legal/LegalDocumentView";

export const metadata: Metadata = {
  title: "Partner (Shop Owner) Agreement | FissoFish Partner",
  description: "Seller KYC, FSSAI warranty, 3-tick chilled packing gate, customer phone confidentiality, and compliance rules for FissoFish Partner shops.",
};

export default function PartnerTermsPage() {
  return <LegalDocumentView docKey="partner_terms" />;
}
