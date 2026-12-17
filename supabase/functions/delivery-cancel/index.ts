// Supabase Edge Function: delivery-cancel
// @ts-nocheck

import { CORS_HEADERS, getServiceSupabase, jsonResponse } from "../_shared/delivery.ts";

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS_HEADERS });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  try {
    const { booking_id, reason = "Cancelled by shop owner" } = await req.json();
    const supabase = getServiceSupabase();

    const { data: booking } = await supabase
      .from("delivery_bookings")
      .select("*")
      .eq("id", booking_id)
      .single();

    if (!booking) return jsonResponse({ error: "Booking not found" }, 404);

    await supabase
      .from("delivery_bookings")
      .update({ booking_status: "CANCELLED", cancellation_reason: reason })
      .eq("id", booking_id);

    await supabase.from("delivery_events").insert({
      booking_id: booking.id,
      order_id: booking.order_id,
      shop_id: booking.shop_id,
      provider: booking.provider,
      event_type: "booking_cancelled",
      booking_status: "CANCELLED",
      notes: reason,
    });

    return jsonResponse({ cancelled: true, booking_id });
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : "Cancel failed" }, 400);
  }
});
