import { NextResponse } from "next/server";
import { readMarketplace, writeMarketplace } from "@/lib/marketplace";
import { DeliveryProvider, ParcelChecklist } from "@/lib/marketplace-types";
import { executeProviderBooking } from "@/lib/delivery-server";
import { requireOwnerForShop } from "@/lib/owner-auth";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      orderId?: string;
      provider?: DeliveryProvider;
      parcelChecklist?: ParcelChecklist;
      sealedParcelPhotoUrl?: string;
      simulateNoRider?: boolean;
    };

    const checklist = body.parcelChecklist;
    if (
      !checklist ||
      !checklist.doubleSealedPouch ||
      !checklist.iceGelPack ||
      !checklist.weightStickerAndBill
    ) {
      return NextResponse.json(
        {
          error:
            "Leak-Proof Fish Parcel Ready Gate required: verify pouch, ice gel pack, and weight sticker before booking rider.",
        },
        { status: 400 }
      );
    }

    const state = await readMarketplace();
    const order = state.orders.find((o) => o.id === body.orderId);
    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }
    const shop = state.shops.find((s) => s.id === order.shopId);
    if (!shop) {
      return NextResponse.json({ error: "Shop not found." }, { status: 404 });
    }
    const auth = await requireOwnerForShop(state, order.shopId);
    if (!auth.ok) return auth.response;

    const settings = state.deliverySettings.find((d) => d.shopId === shop.id);
    const provider: DeliveryProvider = body.provider || "RAPIDO_PARCEL";

    const { booking, event, usedLiveApi, fallbackUsed, apiMessage } = await executeProviderBooking({
      order,
      shop,
      provider,
      settings,
      simulateNoRider: body.simulateNoRider,
      sealedParcelPhotoUrl: body.sealedParcelPhotoUrl,
    });

    const updatedOrder = {
      ...order,
      orderStatus: "Out for Delivery" as const,
      parcelChecklist: checklist,
      sealedParcelPhotoUrl: body.sealedParcelPhotoUrl || order.sealedParcelPhotoUrl,
    };

    const nextSettings = state.deliverySettings.some((d) => d.shopId === shop.id)
      ? state.deliverySettings.map((d) =>
          d.shopId === shop.id && provider !== "OWN_RIDER"
            ? {
                ...d,
                prepaidWalletBalance: Math.max(0, d.prepaidWalletBalance - booking.quotedFare),
              }
            : d
        )
      : state.deliverySettings;

    const saved = await writeMarketplace({
      ...state,
      orders: state.orders.map((o) => (o.id === order.id ? updatedOrder : o)),
      deliveryBookings: [booking, ...state.deliveryBookings.filter((b) => b.orderId !== order.id)],
      deliveryEvents: [event, ...state.deliveryEvents].slice(0, 200),
      deliverySettings: nextSettings,
    });

    return NextResponse.json({
      booking,
      order: updatedOrder,
      orders: saved.orders,
      deliveryBookings: saved.deliveryBookings,
      deliveryEvents: saved.deliveryEvents,
      deliverySettings: saved.deliverySettings,
      usedLiveApi,
      fallbackUsed,
      apiMessage,
    });
  } catch {
    return NextResponse.json({ error: "Could not book delivery rider." }, { status: 400 });
  }
}
