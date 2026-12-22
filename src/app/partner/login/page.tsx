import { AppSplashScreen } from "@/components/AppSplashScreen";
import { OwnerPortalClient } from "@/components/owner/OwnerPortalClient";

export default function PartnerLoginPage() {
  return (
    <>
      <AppSplashScreen variant="partner" />
      <OwnerPortalClient />
    </>
  );
}
