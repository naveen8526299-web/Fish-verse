import { NextResponse } from "next/server";
import { readMarketplace } from "@/lib/marketplace";
import { getRazorpayConfigStatus } from "@/lib/razorpay-server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const shopId = searchParams.get("shopId");
  let shopKeyId: string | undefined;

  if (shopId) {
    const state = await readMarketplace();
    shopKeyId = state.shops.find((s) => s.id === shopId)?.razorpayKeyId;
  }

  return NextResponse.json(getRazorpayConfigStatus(shopKeyId), {
    headers: { "Cache-Control": "no-store" },
  });
}
