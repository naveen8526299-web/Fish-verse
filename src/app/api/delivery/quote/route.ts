import { NextResponse } from "next/server";
import { readMarketplace } from "@/lib/marketplace";
import { hasValidCoords } from "@/lib/marketplace-types";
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

    const rawPickupLat = body.pickupLat ?? shop?.lat;
    const rawPickupLng = body.pickupLng ?? shop?.lng;
    const rawDropLat = body.dropLat;
    const rawDropLng = body.dropLng;

    if (!hasValidCoords(rawPickupLat, rawPickupLng)) {
      return NextResponse.json(
        { error: "Shop pickup coordinates are not set yet. Update the shop pin in Partner Settings." },
        { status: 400 }
      );
    }
    if (!hasValidCoords(rawDropLat, rawDropLng)) {
      return NextResponse.json(
        { error: "Customer drop coordinates are required to calculate a live delivery quote." },
        { status: 400 }
      );
    }

    const pickupLat = Number(rawPickupLat);
    const pickupLng = Number(rawPickupLng);
    const dropLat = Number(rawDropLat);
    const dropLng = Number(rawDropLng);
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
