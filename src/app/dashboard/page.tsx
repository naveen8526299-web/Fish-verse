import { Suspense } from "react";
import { DashboardClient } from "@/components/dashboard/DashboardClient";

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#061526] flex items-center justify-center text-sm text-[#AAB8C5]">
          Loading FISHVERSE Shop Studio Preview...
        </div>
      }
    >
      <DashboardClient />
    </Suspense>
  );
}
