import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Download Fisso & Fisso Partner Apps",
  description:
    "Install the Fisso customer app for fresh fish delivery or the Fisso Partner app to manage your Coimbatore shop on Android and iPhone.",
  alternates: { canonical: "/get-apps" },
};

export default function GetAppsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
