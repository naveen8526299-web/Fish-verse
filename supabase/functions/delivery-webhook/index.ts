// Supabase Edge Function: delivery-webhook
// Handles Porter (Accepted/Live/Ended/Reopened/Cancelled) & Shiprocket/Aggregator webhooks.
// @ts-nocheck

import { CORS_HEADERS, getServiceSupabase, jsonResponse } from "../_shared/delivery.ts";

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS_HEADERS });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  try {
    const secret = Deno.env.get("DELIVERY_WEBHOOK_SECRET");
    if (secret && req.headers.get("x-delivery-webhook-secret") !== secret) {
      return jsonResponse({ error: "Invalid delivery webhook secret" }, 401);
    }

    const payload = await req.json();
    const extId = String(payload.order_id || payload.external_booking_id || "");
    const raw = String(payload.status || payload.event || "").toLowerCase();

    const bookingStatus =
      raw === "ended" || raw === "delivered"
        ? "DELIVERED"
        : raw === "live" || raw === "in_transit"
        ? "IN_TRANSIT"
        : raw === "picked_up"
        ? "PICKED_UP"
        : raw === "cancelled"
        ? "CANCELLED"
        : raw === "reopened"
        ? "SEARCHING_RIDER"
        : "RIDER_ASSIGNED";

    const supabase = getServiceSupabase();
    const { data: booking } = await supabase
      .from("delivery_bookings")
      .select("*")
      .eq("external_booking_id", extId)
      .maybeSingle();

    if (!booking) return jsonResponse({ received: true, matched: false });

    await supabase
      .from("delivery_bookings")
      .update({
        booking_status: bookingStatus,
        ...(bookingStatus === "DELIVERED" ? { delivered_at: new Date().toISOString() } : {}),
      })
      .eq("id", booking.id);

    if (bookingStatus === "IN_TRANSIT" || bookingStatus === "DELIVERED") {
      await supabase
        .from("orders")
        .update({ order_status: bookingStatus === "DELIVERED" ? "Delivered" : "Out for Delivery" })
        .eq("id", booking.order_id);
    }

    await supabase.from("delivery_events").insert({
      booking_id: booking.id,
      order_id: booking.order_id,
      shop_id: booking.shop_id,
      provider: booking.provider,
      event_type: `webhook_${raw}`,
      booking_status: bookingStatus,
      payload,
    });

    return jsonResponse({ received: true, matched: true, booking_status: bookingStatus });
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : "Webhook failed" }, 400);
  }
});
