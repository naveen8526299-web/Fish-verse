import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Permissions & Data Controls",
  description:
    "Manage your DPDP Act 2023 permissions, notification preferences, location consent, data export, and account deletion requests on FissoFish.",
  alternates: { canonical: "/permissions" },
};

export default function PermissionsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
