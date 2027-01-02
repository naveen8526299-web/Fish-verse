import { SubscriptionsClient } from "@/components/customer/SubscriptionsClient";

export const metadata = {
  title: "Subscriptions & Scheduled Orders",
  robots: { index: false, follow: false },
};

export default function SubscriptionsPage() {
  return <SubscriptionsClient />;
}
