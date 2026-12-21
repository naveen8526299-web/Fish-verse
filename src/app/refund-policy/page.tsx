import type { Metadata } from "next";
import { LegalDocumentView } from "@/components/legal/LegalDocumentView";

export const metadata: Metadata = {
  title: "Refund, Return & Cancellation Policy | FissoFish",
  description: "Perishable fresh seafood cancellation, 2-hour quality claim window, refund timelines, and dispute escalation for FissoFish.",
};

export default function RefundPolicyPage() {
  return <LegalDocumentView docKey="refund_policy" />;
}
