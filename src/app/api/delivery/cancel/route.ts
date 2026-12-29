import { NextResponse } from "next/server";
import { mutateMarketplace, readMarketplace } from "@/lib/marketplace";
import { cancelPorterOrder, makeDeliveryEvent } from "@/lib/delivery-server";
import { requireOwnerForShop } from "@/lib/owner-auth";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { bookingId?: string; reason?: string };
    const state = await readMarketplace();
    const booking = state.deliveryBookings.find((b) => b.id === body.bookingId);
    if (!booking) {
      return NextResponse.json({ error: "Delivery booking not found." }, { status: 404 });
    }
    const auth = await requireOwnerForShop(state, booking.shopId);
    if (!auth.ok) return auth.response;

    if (booking.bookingStatus === "CANCELLED") {
      return NextResponse.json(
        { error: "Delivery booking is already cancelled.", duplicate: true },
        { status: 409 }
      );
    }

    const reason = String(body.reason || "Cancelled by shop owner").trim();
    if (booking.provider === "PORTER_2W" && booking.externalBookingId) {
      await cancelPorterOrder(booking.externalBookingId);
    }
    const cancelled = {
      ...booking,
      bookingStatus: "CANCELLED" as const,
      cancellationReason: reason,
    };

    const ev = makeDeliveryEvent({
      bookingId: booking.id,
      orderId: booking.orderId,
      shopId: booking.shopId,
      provider: booking.provider,
      eventType: "booking_cancelled",
      bookingStatus: "CANCELLED",
      notes: reason,
    });

    let alreadyCancelled = false;
    const saved = await mutateMarketplace((latest) => {
      const liveBooking = latest.deliveryBookings.find((b) => b.id === booking.id);
      if (!liveBooking || liveBooking.bookingStatus === "CANCELLED") {
        alreadyCancelled = true;
        return latest;
      }
      return {
        ...latest,
        deliveryBookings: latest.deliveryBookings.map((b) => (b.id === booking.id ? cancelled : b)),
        deliveryEvents: [ev, ...latest.deliveryEvents],
        deliverySettings: latest.deliverySettings.map((d) =>
          d.shopId === booking.shopId && booking.provider !== "OWN_RIDER"
            ? { ...d, prepaidWalletBalance: d.prepaidWalletBalance + booking.quotedFare }
            : d
        ),
      };
    });

    if (alreadyCancelled) {
      return NextResponse.json(
        { error: "Delivery booking is already cancelled.", duplicate: true },
        { status: 409 }
      );
    }

    return NextResponse.json({
      cancelled: true,
      booking: cancelled,
      deliveryBookings: saved.deliveryBookings.filter((b) => b.shopId === auth.owner.shopId),
      deliveryEvents: saved.deliveryEvents.filter((e) => e.shopId === auth.owner.shopId),
      deliverySettings: saved.deliverySettings.filter((d) => d.shopId === auth.owner.shopId),
    });
  } catch {
    return NextResponse.json({ error: "Could not cancel booking." }, { status: 400 });
  }
}
