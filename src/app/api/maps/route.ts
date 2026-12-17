import { NextResponse } from "next/server";
import {
  getGoogleMapsKeys,
  getRoadDistanceWithFallback,
  resolveGoogleMapsLinkServer,
  reverseGeocodeWithFallback,
  searchPlacesWithFallback,
} from "@/lib/google-maps-server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const action = searchParams.get("action") || "status";

  if (action === "status") {
    const keys = getGoogleMapsKeys();
    return NextResponse.json({
      googleMapsConfigured: Boolean(keys.serverKey || keys.publicKey),
      hasPublicKey: Boolean(keys.publicKey),
      hasServerKey: Boolean(keys.serverKey),
      mode: keys.serverKey ? "LIVE_GOOGLE_MAPS" : "OSM_HAVERSINE_FALLBACK",
    });
  }

  if (action === "autocomplete") {
    const q = searchParams.get("q") || "";
    const data = await searchPlacesWithFallback(q);
    return NextResponse.json(data);
  }

  if (action === "reverse_geocode") {
    const lat = Number(searchParams.get("lat"));
    const lng = Number(searchParams.get("lng"));
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return NextResponse.json({ error: "Invalid lat/lng." }, { status: 400 });
    }
    const result = await reverseGeocodeWithFallback(lat, lng);
    return NextResponse.json({ result });
  }

  if (action === "distance_matrix") {
    const oLat = Number(searchParams.get("originLat"));
    const oLng = Number(searchParams.get("originLng"));
    const dLat = Number(searchParams.get("destLat"));
    const dLng = Number(searchParams.get("destLng"));
    if (
      !Number.isFinite(oLat) ||
      !Number.isFinite(oLng) ||
      !Number.isFinite(dLat) ||
      !Number.isFinite(dLng)
    ) {
      return NextResponse.json({ error: "Invalid coordinates." }, { status: 400 });
    }
    const result = await getRoadDistanceWithFallback(oLat, oLng, dLat, dLng);
    return NextResponse.json(result);
  }

  if (action === "resolve_link") {
    const rawUrl = searchParams.get("url") || "";
    const resolved = await resolveGoogleMapsLinkServer(rawUrl);
    if (!resolved.ok) {
      return NextResponse.json({ error: resolved.error }, { status: 422 });
    }
    return NextResponse.json(resolved);
  }

  return NextResponse.json({ error: "Unknown maps action." }, { status: 400 });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { url?: string };
    const resolved = await resolveGoogleMapsLinkServer(String(body.url || ""));
    if (!resolved.ok) {
      return NextResponse.json({ error: resolved.error }, { status: 422 });
    }
    return NextResponse.json(resolved);
  } catch {
    return NextResponse.json(
      { error: "Invalid request. Drag the map pin to set shop location." },
      { status: 400 }
    );
  }
}
