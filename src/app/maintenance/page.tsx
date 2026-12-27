import type { Metadata } from "next";
import { ErrorStatusView } from "@/components/ErrorStatusView";

export const metadata: Metadata = {
  title: "Temporarily Unavailable (503)",
  robots: { index: false, follow: false },
};

export default function MaintenancePage() {
  return (
    <ErrorStatusView
      code="503"
      titleEn="Service temporarily unavailable"
      titleTa="சேவை தற்காலிகமாக கிடைக்கவில்லை"
      messageEn="We are performing brief maintenance or experiencing temporary load. Please retry in a minute."
    />
  );
}
