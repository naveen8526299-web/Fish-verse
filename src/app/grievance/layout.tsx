import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Grievance Redressal & Escalation",
  description:
    "Submit order quality, refund, payment, or data-privacy complaints with FissoFish's Grievance Officer and track resolution status.",
  alternates: { canonical: "/grievance" },
};

export default function GrievanceLayout({ children }: { children: React.ReactNode }) {
  return children;
}
