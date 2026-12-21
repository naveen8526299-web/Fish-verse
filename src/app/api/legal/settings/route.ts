import { NextResponse } from "next/server";
import {
  getActiveDocVersions,
  getActiveLegalDocuments,
  getLegalComplianceSettings,
} from "@/lib/legal-db";

export async function GET() {
  const [settings, versions, documents] = await Promise.all([
    getLegalComplianceSettings(),
    getActiveDocVersions(),
    getActiveLegalDocuments(),
  ]);
  return NextResponse.json(
    { settings, versions, documents },
    { headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60" } }
  );
}
