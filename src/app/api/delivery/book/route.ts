import { NextResponse } from "next/server";
import { mutateMarketplace, readMarketplace } from "@/lib/marketplace";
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

    if (
      order.orderStatus === "Delivered" ||
      order.orderStatus === "Picked Up" ||
      order.orderStatus === "Cancelled" ||
      order.orderStatus === "Rejected"
    ) {
      return NextResponse.json(
        { error: `Cannot dispatch rider for order in "${order.orderStatus}" status.` },
        { status: 409 }
      );
    }

    const updatedOrder = {
      ...order,
      orderStatus: "Out for Delivery" as const,
      parcelChecklist: checklist,
      sealedParcelPhotoUrl: body.sealedParcelPhotoUrl || order.sealedParcelPhotoUrl,
    };

    const saved = await mutateMarketplace((latest) => ({
      ...latest,
      orders: latest.orders.map((o) => (o.id === order.id ? updatedOrder : o)),
      deliveryBookings: [booking, ...latest.deliveryBookings.filter((b) => b.orderId !== order.id)],
      deliveryEvents: [event, ...latest.deliveryEvents],
      deliverySettings: latest.deliverySettings.some((d) => d.shopId === shop.id)
        ? latest.deliverySettings.map((d) =>
            d.shopId === shop.id && provider !== "OWN_RIDER"
              ? {
                  ...d,
                  prepaidWalletBalance: Math.max(0, d.prepaidWalletBalance - booking.quotedFare),
                }
              : d
          )
        : latest.deliverySettings,
    }));

    return NextResponse.json({
      booking,
      order: saved.orders.find((o) => o.id === order.id) || updatedOrder,
      orders: saved.orders.filter((o) => o.shopId === auth.owner.shopId),
      deliveryBookings: saved.deliveryBookings.filter((b) => b.shopId === auth.owner.shopId),
      deliveryEvents: saved.deliveryEvents.filter((e) => e.shopId === auth.owner.shopId),
      deliverySettings: saved.deliverySettings.filter((d) => d.shopId === auth.owner.shopId),
      usedLiveApi,
      fallbackUsed,
      apiMessage,
    });
  } catch {
    return NextResponse.json({ error: "Could not book delivery rider." }, { status: 400 });
  }
}
