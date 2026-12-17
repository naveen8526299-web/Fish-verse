import { NextResponse } from "next/server";
import { readMarketplace, writeMarketplace } from "@/lib/marketplace";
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

    // Refund quoted fare back to prepaid courier ledger if 3PL
    const nextSettings = state.deliverySettings.map((d) =>
      d.shopId === booking.shopId && booking.provider !== "OWN_RIDER"
        ? { ...d, prepaidWalletBalance: d.prepaidWalletBalance + booking.quotedFare }
        : d
    );

    const saved = await writeMarketplace({
      ...state,
      deliveryBookings: state.deliveryBookings.map((b) => (b.id === booking.id ? cancelled : b)),
      deliveryEvents: [ev, ...state.deliveryEvents].slice(0, 200),
      deliverySettings: nextSettings,
    });

    return NextResponse.json({
      cancelled: true,
      booking: cancelled,
      deliveryBookings: saved.deliveryBookings,
      deliveryEvents: saved.deliveryEvents,
      deliverySettings: saved.deliverySettings,
    });
  } catch {
    return NextResponse.json({ error: "Could not cancel booking." }, { status: 400 });
  }
}
