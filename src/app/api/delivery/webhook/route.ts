import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { mutateMarketplace } from "@/lib/marketplace";
import {
  getDeliverySecrets,
  makeDeliveryEvent,
  mapExternalWebhookStatus,
} from "@/lib/delivery-server";

function safeSecretMatch(provided: string, expected: string): boolean {
  const a = Buffer.from(provided.trim(), "utf8");
  const b = Buffer.from(expected.trim(), "utf8");
  if (a.length === 0 || a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  try {
    const { webhookSecret } = getDeliverySecrets();
    if (!webhookSecret) {
      return NextResponse.json(
        { error: "DELIVERY_WEBHOOK_SECRET is not configured." },
        { status: 503 }
      );
    }

    const provided = request.headers.get("x-delivery-webhook-secret") || "";
    if (!safeSecretMatch(provided, webhookSecret)) {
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

    const raw = String(body.status || body.event || "");
    const mapped = mapExternalWebhookStatus(raw);
    const now = new Date().toISOString();
    let matchedBookingId: string | null = null;
    let nextBookingStatus: string | null = null;

    await mutateMarketplace((latest) => {
      const booking = latest.deliveryBookings.find(
        (b) =>
          (body.bookingId && b.id === body.bookingId) ||
          (body.external_booking_id && b.externalBookingId === body.external_booking_id) ||
          (body.order_id && (b.orderId === body.order_id || b.externalBookingId === body.order_id))
      );
      if (!booking) {
        matchedBookingId = null;
        return latest;
      }

      matchedBookingId = booking.id;
      nextBookingStatus = mapped.bookingStatus;

      const updatedBooking = {
        ...booking,
        bookingStatus: mapped.bookingStatus,
        riderName: body.rider_name || booking.riderName,
        riderPhone: body.rider_phone || booking.riderPhone,
        vehicleNumber: body.vehicle_number || booking.vehicleNumber,
        ...(mapped.bookingStatus === "PICKED_UP" ? { pickedUpAt: now } : {}),
        ...(mapped.bookingStatus === "DELIVERED" ? { deliveredAt: now } : {}),
      };

      // Never roll back already-completed orders from delayed webhooks
      const terminalOrderStatuses = new Set(["Delivered", "Picked Up", "Cancelled"]);
      const nextOrders = mapped.orderStatus
        ? latest.orders.map((o) =>
            o.id === booking.orderId && !terminalOrderStatuses.has(o.orderStatus)
              ? { ...o, orderStatus: mapped.orderStatus! }
              : o
          )
        : latest.orders;

      const ev = makeDeliveryEvent({
        bookingId: booking.id,
        orderId: booking.orderId,
        shopId: booking.shopId,
        provider: booking.provider,
        eventType: `webhook_${raw || mapped.bookingStatus}`,
        bookingStatus: mapped.bookingStatus,
        notes: `Status synced to ${mapped.bookingStatus}`,
      });

      return {
        ...latest,
        orders: nextOrders,
        deliveryBookings: latest.deliveryBookings.map((b) =>
          b.id === booking.id ? updatedBooking : b
        ),
        deliveryEvents: [ev, ...latest.deliveryEvents].slice(0, 500),
      };
    });

    if (!matchedBookingId) {
      return NextResponse.json({ received: true, matched: false });
    }

    return NextResponse.json({
      received: true,
      matched: true,
      bookingId: matchedBookingId,
      bookingStatus: nextBookingStatus,
    });
  } catch (err) {
    console.error("[delivery-webhook] failed", err instanceof Error ? err.message : "unknown");
    return NextResponse.json({ error: "Delivery webhook failed." }, { status: 400 });
  }
}
