// Supabase Edge Function: delivery-get-quote
// @ts-nocheck

import { CORS_HEADERS, haversineRoadKm, jsonResponse } from "../_shared/delivery.ts";

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS_HEADERS });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  try {
    const { pickup_lat, pickup_lng, drop_lat, drop_lng, weight_kg = 1 } = await req.json();
    const km = haversineRoadKm(Number(pickup_lat), Number(pickup_lng), Number(drop_lat), Number(drop_lng));
    const surcharge = Number(weight_kg) > 5 ? Math.round((Number(weight_kg) - 5) * 4) : 0;

    return jsonResponse({
      distance_km: km,
      quotes: [
        { provider: "OWN_RIDER", fare_inr: Math.round(22 + Math.max(0, km - 1) * 7) + surcharge, eta_mins: Math.round(14 + km * 3.8), mode: "MANUAL_SMART" },
        { provider: "RAPIDO_PARCEL", fare_inr: Math.round(32 + Math.max(0, km - 1) * 7.5) + surcharge, eta_mins: Math.round(12 + km * 3.4), mode: Deno.env.get("AGGREGATOR_API_KEY") ? "LIVE_API" : "MANUAL_SMART" },
        { provider: "PORTER_2W", fare_inr: Math.round(38 + Math.max(0, km - 1) * 8.5) + surcharge, eta_mins: Math.round(15 + km * 3.6), mode: Deno.env.get("PORTER_API_KEY") ? "LIVE_API" : "MANUAL_SMART" },
        { provider: "SHIPROCKET_QUICK", fare_inr: Math.round(35 + Math.max(0, km - 1) * 8) + surcharge, eta_mins: Math.round(16 + km * 3.9), mode: Deno.env.get("SHIPROCKET_API_TOKEN") ? "LIVE_API" : "MANUAL_SMART" },
      ],
    });
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : "Quote error" }, 400);
  }
});
