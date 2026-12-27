import type { Metadata, Viewport } from "next";

export const viewport: Viewport = {
  themeColor: "#031628",
};

export const metadata: Metadata = {
  title: {
    default: "Fisso Partner — Shop Manager",
    template: "%s | Fisso Partner",
  },
  description:
    "Manage daily fish rates, live orders, billing, staff, and delivery with Fisso Partner.",
  manifest: "/manifest-partner.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Fisso Partner",
  },
  icons: {
    icon: [
      { url: "/icons/partner-icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/partner-icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/icons/partner-apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
};

import { DashboardThemeProvider } from "@/components/ui/dashboard-theme";

export default function PartnerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <DashboardThemeProvider storageKey="fisso-partner-theme" defaultTheme="light">
      {children}
    </DashboardThemeProvider>
  );
}
