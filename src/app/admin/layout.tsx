import type { Metadata } from "next";
import { DashboardThemeProvider } from "@/components/ui/dashboard-theme";

export const metadata: Metadata = {
  title: "Fisso Ops — Super Admin Control Center",
  description: "Role-based operations, compliance, finance, and analytics control center for Fisso.",
  robots: { index: false, follow: false },
};

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <DashboardThemeProvider storageKey="fisso-admin-theme" defaultTheme="dark">
      {children}
    </DashboardThemeProvider>
  );
}
