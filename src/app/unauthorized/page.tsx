import type { Metadata } from "next";
import { ErrorStatusView } from "@/components/ErrorStatusView";

export const metadata: Metadata = {
  title: "Unauthorized (401)",
  robots: { index: false, follow: false },
};

export default function UnauthorizedPage() {
  return (
    <ErrorStatusView
      code="401"
      titleEn="Sign in required"
      titleTa="உள்நுழைவு அவசியம்"
      messageEn="Your session expired or you need to sign in to access this page."
      actionHref="/login"
      actionLabel="Sign In / உள்நுழையவும்"
    />
  );
}
