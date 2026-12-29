import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { mutateMarketplace, readMarketplace } from "@/lib/marketplace";
import { DeliveryBooking, DeliveryProvider, ParcelChecklist } from "@/lib/marketplace-types";
import { generate4DigitOtp, makeDeliveryEvent } from "@/lib/delivery-server";
import { requireOwnerForShop } from "@/lib/owner-auth";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      orderId?: string;
      provider?: DeliveryProvider;
      riderName?: string;
      riderPhone?: string;
      vehicleNumber?: string;
      pickupOtp?: string;
      dropOtp?: string;
      finalFare?: number;
      liveTrackingUrl?: string;
      sealedParcelPhotoUrl?: string;
      parcelChecklist?: ParcelChecklist;
    };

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

    const riderName = String(body.riderName || "").trim();
    const riderPhone = String(body.riderPhone || "").trim();
    if (!riderName || !riderPhone) {
      return NextResponse.json(
        { error: "Rider Name and Rider Phone are required." },
        { status: 400 }
      );
    }

    const provider: DeliveryProvider = body.provider || "RAPIDO_PARCEL";
    const existing = state.deliveryBookings.find((b) => b.orderId === order.id);
    const fare = Math.max(0, Math.round(Number(body.finalFare ?? existing?.quotedFare ?? 45)));
    const pickupOtp = String(body.pickupOtp || existing?.pickupOtp || generate4DigitOtp()).trim();
    const dropOtp = String(body.dropOtp || existing?.dropOtp || generate4DigitOtp()).trim();

    const booking: DeliveryBooking = {
      id: existing?.id || crypto.randomUUID(),
      orderId: order.id,
      invoiceNumber: order.invoiceNumber,
      shopId: shop.id,
      provider,
      bookingStatus: "RIDER_ASSIGNED",
      quotedFare: fare,
      finalFare: fare,
      pickupLat: shop.lat,
      pickupLng: shop.lng,
      pickupAddress: shop.address,
      dropLat: order.customerLat ?? shop.lat,
      dropLng: order.customerLng ?? shop.lng,
      dropAddress: order.deliveryAddress,
      riderName,
      riderPhone,
      vehicleNumber: String(body.vehicleNumber || "TN 07 2W").trim().toUpperCase(),
      pickupOtp,
      dropOtp,
      externalBookingId:
        existing?.externalBookingId || `MAN-${Math.floor(100000 + Math.random() * 899999)}`,
      liveTrackingUrl:
        String(body.liveTrackingUrl || "").trim() ||
        `https://fissofish.in/track/${encodeURIComponent(order.invoiceNumber)}`,
      sealedParcelPhotoUrl: body.sealedParcelPhotoUrl || order.sealedParcelPhotoUrl,
      bookedAt: existing?.bookedAt || new Date().toISOString(),
    };

    const updatedOrder = {
      ...order,
      orderStatus: "Out for Delivery" as const,
      parcelChecklist: body.parcelChecklist ?? order.parcelChecklist,
      sealedParcelPhotoUrl: booking.sealedParcelPhotoUrl,
    };

    const ev = makeDeliveryEvent({
      bookingId: booking.id,
      orderId: order.id,
      shopId: shop.id,
      provider,
      eventType: "manual_dispatch_saved",
      bookingStatus: "RIDER_ASSIGNED",
      notes: `Manual ${provider} rider ${riderName} (${booking.vehicleNumber}) linked • Paid ₹${fare}`,
    });

    const saved = await mutateMarketplace((latest) => ({
      ...latest,
      orders: latest.orders.map((o) => (o.id === order.id ? updatedOrder : o)),
      deliveryBookings: [booking, ...latest.deliveryBookings.filter((b) => b.orderId !== order.id)],
      deliveryEvents: [ev, ...latest.deliveryEvents],
    }));

    return NextResponse.json({
      booking,
      order: saved.orders.find((o) => o.id === order.id) || updatedOrder,
      orders: saved.orders.filter((o) => o.shopId === auth.owner.shopId),
      deliveryBookings: saved.deliveryBookings.filter((b) => b.shopId === auth.owner.shopId),
      deliveryEvents: saved.deliveryEvents.filter((e) => e.shopId === auth.owner.shopId),
    });
  } catch {
    return NextResponse.json({ error: "Could not save manual dispatch." }, { status: 400 });
  }
}
