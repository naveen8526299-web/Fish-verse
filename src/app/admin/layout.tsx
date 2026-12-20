import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Fisso Ops — Super Admin Control Center",
  description: "Role-based operations, compliance, finance, and analytics control center for Fisso.",
  robots: { index: false, follow: false },
};

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-[#06101C] text-slate-100">{children}</div>;
}
