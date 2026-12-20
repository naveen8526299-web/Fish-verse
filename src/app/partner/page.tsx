import { AppSplashScreen } from "@/components/AppSplashScreen";
import { OwnerPortalClient } from "@/components/owner/OwnerPortalClient";

export const dynamic = "force-dynamic";

export default function PartnerPage() {
  return (
    <>
      <AppSplashScreen variant="partner" />
      <OwnerPortalClient />
    </>
  );
}
