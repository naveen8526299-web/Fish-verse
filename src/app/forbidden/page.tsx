import type { Metadata } from "next";
import { ErrorStatusView } from "@/components/ErrorStatusView";

export const metadata: Metadata = {
  title: "Access Forbidden (403)",
  robots: { index: false, follow: false },
};

export default function ForbiddenPage() {
  return (
    <ErrorStatusView
      code="403"
      titleEn="Access denied"
      titleTa="அனுமதி மறுக்கப்பட்டது"
      messageEn="You do not have permission to view this resource. Each shop and customer account is strictly isolated."
    />
  );
}
