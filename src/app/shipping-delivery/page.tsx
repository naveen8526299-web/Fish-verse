import type { Metadata } from "next";
import { LegalDocumentView } from "@/components/legal/LegalDocumentView";

export const metadata: Metadata = {
  title: "Delivery, Hygiene & Weight Variance Policy | FissoFish",
  description: "Service hub (Gandhipuram, Coimbatore 641012), transparent distance fee formula, 0–4°C cold-chain packing, and OTP delivery handover.",
};

export default function ShippingDeliveryPage() {
  return <LegalDocumentView docKey="shipping_delivery" />;
}
