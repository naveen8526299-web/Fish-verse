import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    { error: "Demo data seeding is disabled. This marketplace runs on real production data only." },
    { status: 403 }
  );
}
