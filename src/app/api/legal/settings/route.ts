import { NextResponse } from "next/server";
import { getActiveDocVersions, getLegalComplianceSettings } from "@/lib/legal-db";

export async function GET() {
  const [settings, versions] = await Promise.all([
    getLegalComplianceSettings(),
    getActiveDocVersions(),
  ]);
  return NextResponse.json(
    { settings, versions },
    { headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60" } }
  );
}
