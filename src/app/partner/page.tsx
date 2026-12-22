import { AppSplashScreen } from "@/components/AppSplashScreen";
import { OwnerPortalClient } from "@/components/owner/OwnerPortalClient";

export default function PartnerPage() {
  return (
    <>
      <AppSplashScreen variant="partner" />
      <OwnerPortalClient />
    </>
  );
}
