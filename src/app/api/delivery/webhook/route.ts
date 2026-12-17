import { NextResponse } from "next/server";
import { readMarketplace, writeMarketplace } from "@/lib/marketplace";
import {
  getDeliverySecrets,
  makeDeliveryEvent,
  mapExternalWebhookStatus,
} from "@/lib/delivery-server";

export async function POST(request: Request) {
  try {
    const { webhookSecret } = getDeliverySecrets();
    if (
      webhookSecret &&
      request.headers.get("x-delivery-webhook-secret") !== webhookSecret
    ) {
      return NextResponse.json({ error: "Unauthorized delivery webhook." }, { status: 401 });
    }

    const body = (await request.json()) as {
      bookingId?: string;
      external_booking_id?: string;
      order_id?: string;
      status?: string;
      event?: string;
      rider_name?: string;
      rider_phone?: string;
      vehicle_number?: string;
    };

    const state = await readMarketplace();
    const booking = state.deliveryBookings.find(
      (b) =>
        (body.bookingId && b.id === body.bookingId) ||
        (body.external_booking_id && b.externalBookingId === body.external_booking_id) ||
        (body.order_id && (b.orderId === body.order_id || b.externalBookingId === body.order_id))
    );

    if (!booking) {
      return NextResponse.json({ received: true, matched: false });
    }

    const raw = String(body.status || body.event || "");
    const mapped = mapExternalWebhookStatus(raw);
    const now = new Date().toISOString();

    const updatedBooking = {
      ...booking,
      bookingStatus: mapped.bookingStatus,
      riderName: body.rider_name || booking.riderName,
      riderPhone: body.rider_phone || booking.riderPhone,
      vehicleNumber: body.vehicle_number || booking.vehicleNumber,
      ...(mapped.bookingStatus === "PICKED_UP" ? { pickedUpAt: now } : {}),
      ...(mapped.bookingStatus === "DELIVERED" ? { deliveredAt: now } : {}),
    };

    const nextOrders = mapped.orderStatus
      ? state.orders.map((o) =>
          o.id === booking.orderId ? { ...o, orderStatus: mapped.orderStatus! } : o
        )
      : state.orders;

    const ev = makeDeliveryEvent({
      bookingId: booking.id,
      orderId: booking.orderId,
      shopId: booking.shopId,
      provider: booking.provider,
      eventType: `webhook_${raw || mapped.bookingStatus}`,
      bookingStatus: mapped.bookingStatus,
      notes: `Status synced to ${mapped.bookingStatus}`,
    });

    const saved = await writeMarketplace({
      ...state,
      orders: nextOrders,
      deliveryBookings: state.deliveryBookings.map((b) =>
        b.id === booking.id ? updatedBooking : b
      ),
      deliveryEvents: [ev, ...state.deliveryEvents].slice(0, 200),
    });

    return NextResponse.json({
      received: true,
      matched: true,
      booking: updatedBooking,
      orders: saved.orders,
      deliveryBookings: saved.deliveryBookings,
      deliveryEvents: saved.deliveryEvents,
    });
  } catch {
    return NextResponse.json({ error: "Delivery webhook failed." }, { status: 400 });
  }
}
