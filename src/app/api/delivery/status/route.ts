import { NextResponse } from "next/server";
import { readMarketplace, writeMarketplace } from "@/lib/marketplace";
import { fetchPorterOrderStatus, makeDeliveryEvent } from "@/lib/delivery-server";
import { requireOwnerForShop } from "@/lib/owner-auth";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { bookingId?: string };
    const state = await readMarketplace();
    const booking = state.deliveryBookings.find((b) => b.id === body.bookingId);
    if (!booking || !booking.externalBookingId) {
      return NextResponse.json({ error: "External booking ID not found." }, { status: 404 });
    }
    const auth = await requireOwnerForShop(state, booking.shopId);
    if (!auth.ok) return auth.response;

    const sync = await fetchPorterOrderStatus(booking.externalBookingId);
    if (!sync.ok) {
      return NextResponse.json({ synced: false, error: sync.error });
    }

    const updatedBooking = {
      ...booking,
      bookingStatus: sync.bookingStatus || booking.bookingStatus,
      riderName: sync.riderName || booking.riderName,
      riderPhone: sync.riderPhone || booking.riderPhone,
      vehicleNumber: sync.vehicleNumber || booking.vehicleNumber,
      liveTrackingUrl: sync.trackingUrl || booking.liveTrackingUrl,
    };

    const ev = makeDeliveryEvent({
      bookingId: booking.id,
      orderId: booking.orderId,
      shopId: booking.shopId,
      provider: booking.provider,
      eventType: "porter_live_status_poll",
      bookingStatus: updatedBooking.bookingStatus,
      notes: `Synced live Porter status: ${updatedBooking.bookingStatus}${
        updatedBooking.riderName ? ` • Rider ${updatedBooking.riderName}` : ""
      }`,
    });

    const saved = await writeMarketplace({
      ...state,
      deliveryBookings: state.deliveryBookings.map((b) =>
        b.id === booking.id ? updatedBooking : b
      ),
      orders: sync.orderStatus
        ? state.orders.map((o) =>
            o.id === booking.orderId ? { ...o, orderStatus: sync.orderStatus! } : o
          )
        : state.orders,
      deliveryEvents: [ev, ...state.deliveryEvents].slice(0, 200),
    });

    return NextResponse.json({
      synced: true,
      booking: updatedBooking,
      deliveryBookings: saved.deliveryBookings,
      orders: saved.orders,
      deliveryEvents: saved.deliveryEvents,
    });
  } catch {
    return NextResponse.json({ error: "Could not sync Porter status." }, { status: 400 });
  }
}
