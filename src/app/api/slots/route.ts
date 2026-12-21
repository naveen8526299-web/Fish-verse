import { NextResponse } from "next/server";
import { readMarketplace } from "@/lib/marketplace";
import {
  computeSlotAvailabilityForDate,
  computeTomorrowTokenPlan,
  getIstTodayAndTomorrowIso,
  type FulfillmentType,
} from "@/lib/time-slots";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const shopId = String(searchParams.get("shopId") || "").trim();
  if (!shopId) {
    return NextResponse.json({ error: "shopId is required." }, { status: 400 });
  }
  const state = await readMarketplace();
  const shop = state.shops.find((s) => s.id === shopId);
  if (!shop) {
    return NextResponse.json({ error: "Shop not found." }, { status: 404 });
  }

  const dates = getIstTodayAndTomorrowIso(new Date());
  const requestedDate = String(searchParams.get("date") || dates.todayIso);
  const fulfillment: FulfillmentType =
    searchParams.get("fulfillment") === "pickup" ? "pickup" : "delivery";

  const todaySlots = computeSlotAvailabilityForDate({
    shop,
    dateIso: dates.todayIso,
    fulfillmentType: fulfillment,
    orders: state.orders,
  });
  const tomorrowSlots = computeSlotAvailabilityForDate({
    shop,
    dateIso: dates.tomorrowIso,
    fulfillmentType: fulfillment,
    orders: state.orders,
  });

  const sampleTotal = Math.max(0, Number(searchParams.get("estimateTotal") || 0));
  const tokenPlan = sampleTotal > 0 ? computeTomorrowTokenPlan(shop, sampleTotal) : null;

  return NextResponse.json(
    {
      shopId: shop.id,
      timezone: "Asia/Kolkata",
      dates,
      requestedDate,
      fulfillment,
      slots: requestedDate === dates.tomorrowIso ? tomorrowSlots : todaySlots,
      todaySlots,
      tomorrowSlots,
      tomorrowPaymentMode: shop.tomorrowPaymentMode || "cod_allowed",
      tomorrowCancelCutoffTime: shop.tomorrowCancelCutoffTime || "05:30",
      tokenHoldMinutes: shop.tokenHoldMinutes || 20,
      tokenPlan,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
