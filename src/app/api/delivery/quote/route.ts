import { NextResponse } from "next/server";
import { readMarketplace } from "@/lib/marketplace";
import { computeDeliveryQuotesAsync, getDeliverySecretsStatus } from "@/lib/delivery-server";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      shopId?: string;
      pickupLat?: number;
      pickupLng?: number;
      dropLat?: number;
      dropLng?: number;
      weightKg?: number;
    };
    const state = await readMarketplace();
    const shop = state.shops.find((s) => s.id === body.shopId);
    const settings = state.deliverySettings.find((d) => d.shopId === body.shopId);

    const pickupLat = Number(body.pickupLat ?? shop?.lat ?? 13.0002);
    const pickupLng = Number(body.pickupLng ?? shop?.lng ?? 80.2668);
    const dropLat = Number(body.dropLat ?? shop?.lat ?? 12.9876);
    const dropLng = Number(body.dropLng ?? shop?.lng ?? 80.2598);
    const weightKg = Math.max(0.5, Number(body.weightKg ?? 1));

    const result = await computeDeliveryQuotesAsync({
      pickupLat,
      pickupLng,
      dropLat,
      dropLng,
      weightKg,
      settings,
    });

    return NextResponse.json({
      ...result,
      secrets: getDeliverySecretsStatus(),
    });
  } catch {
    return NextResponse.json({ error: "Invalid delivery quote request." }, { status: 400 });
  }
}
