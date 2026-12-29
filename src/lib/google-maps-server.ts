import { haversineKm, parseGoogleMapsCoords } from "./marketplace-types";

export interface MapsSearchSuggestion {
  placeId: string;
  label: string;
  area?: string;
  city?: string;
  pincode?: string;
  fullAddress: string;
  lat?: number;
  lng?: number;
  source: "google_places" | "osm_nominatim";
}

export function getGoogleMapsKeys() {
  const publicKey = (
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ||
    process.env.VITE_GOOGLE_MAPS_API_KEY ||
    ""
  ).trim();
  const serverKey = (process.env.GOOGLE_MAPS_API_KEY || publicKey || "").trim();
  return { publicKey, serverKey };
}

export async function searchPlacesWithFallback(
  query: string
): Promise<{ results: MapsSearchSuggestion[]; source: "google_places" | "osm_nominatim" }> {
  const clean = query.trim();
  if (!clean) return { results: [], source: "osm_nominatim" };

  const { serverKey } = getGoogleMapsKeys();
  if (serverKey) {
    try {
      const autoRes = await fetch(
        `https://maps.googleapis.com/maps/api/place/autocomplete/json?input=${encodeURIComponent(
          clean
        )}&components=country:in&location=11.01827,76.96777&radius=35000&key=${encodeURIComponent(
          serverKey
        )}`,
        { signal: AbortSignal.timeout(6000) }
      );
      const autoData = (await autoRes.json()) as {
        status?: string;
        predictions?: Array<{
          place_id?: string;
          description?: string;
          structured_formatting?: { main_text?: string };
        }>;
      };

      if (autoData.status === "OK" && Array.isArray(autoData.predictions)) {
        const top = autoData.predictions.slice(0, 5);
        const resolved = await Promise.all(
          top.map(async (p) => {
            const placeId = p.place_id || "";
            let lat: number | undefined;
            let lng: number | undefined;
            let fullAddress = p.description || clean;

            if (placeId) {
              try {
                const detRes = await fetch(
                  `https://maps.googleapis.com/maps/api/place/details/json?place_id=${encodeURIComponent(
                    placeId
                  )}&fields=geometry,formatted_address,name&key=${encodeURIComponent(serverKey)}`,
                  { signal: AbortSignal.timeout(6000) }
                );
                const detData = (await detRes.json()) as {
                  result?: {
                    formatted_address?: string;
                    geometry?: { location?: { lat?: number; lng?: number } };
                  };
                };
                if (detData.result?.geometry?.location) {
                  lat = detData.result.geometry.location.lat;
                  lng = detData.result.geometry.location.lng;
                }
                if (detData.result?.formatted_address) {
                  fullAddress = detData.result.formatted_address;
                }
              } catch {
                // Keep description fallback
              }
            }

            return {
              placeId: placeId || fullAddress,
              label: p.structured_formatting?.main_text || fullAddress.split(",")[0] || clean,
              fullAddress,
              lat,
              lng,
              source: "google_places" as const,
            };
          })
        );
        return { results: resolved, source: "google_places" };
      }
    } catch {
      // Fall back to OpenStreetMap Nominatim cleanly
    }
  }

  try {
    const queryWithBias = /coimbatore|tamil\s*nadu|india/i.test(clean)
      ? clean
      : `${clean}, Coimbatore, Tamil Nadu, India`;
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&countrycodes=in&viewbox=76.75,11.20,77.25,10.85&limit=6&q=${encodeURIComponent(
        queryWithBias
      )}`,
      { headers: { "User-Agent": "Fisso-Marketplace/1.0" }, signal: AbortSignal.timeout(6000) }
    );
    if (res.ok) {
      const data = (await res.json()) as Array<{
        place_id?: number;
        display_name: string;
        lat: string;
        lon: string;
        address?: {
          suburb?: string;
          neighbourhood?: string;
          quarter?: string;
          village?: string;
          town?: string;
          city_district?: string;
          city?: string;
          county?: string;
          state_district?: string;
          postcode?: string;
        };
      }>;
      const mapped: MapsSearchSuggestion[] = (Array.isArray(data) ? data : []).map((r) => {
        const a = r.address || {};
        const area =
          a.suburb || a.neighbourhood || a.quarter || a.village || a.city_district || "";
        const city = a.city || a.town || a.state_district || a.county || "";
        const pincode = (a.postcode || "").replace(/\D/g, "").slice(0, 6);
        return {
          placeId: String(r.place_id || r.display_name),
          label: r.display_name.split(",")[0] || clean,
          area: area || undefined,
          city: city || undefined,
          pincode: pincode.length === 6 ? pincode : undefined,
          fullAddress: r.display_name,
          lat: Number(r.lat),
          lng: Number(r.lon),
          source: "osm_nominatim",
        };
      });
      return { results: mapped, source: "osm_nominatim" };
    }
  } catch {
    // Ignore
  }

  return { results: [], source: "osm_nominatim" };
}

export async function reverseGeocodeWithFallback(
  lat: number,
  lng: number
): Promise<{
  street: string;
  area?: string;
  city: string;
  pincode?: string;
  fullAddress?: string;
  source: "google_geocoding" | "osm_nominatim";
} | null> {
  const { serverKey } = getGoogleMapsKeys();
  if (serverKey) {
    try {
      const res = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${encodeURIComponent(
          serverKey
        )}`,
        { signal: AbortSignal.timeout(6000) }
      );
      const data = (await res.json()) as {
        status?: string;
        results?: Array<{
          formatted_address?: string;
          address_components?: Array<{ long_name: string; types: string[] }>;
        }>;
      };
      const first = data.results?.[0];
      if (data.status === "OK" && first?.formatted_address) {
        const comps = first.address_components || [];
        const cityComp = comps.find((c) => c.types.includes("locality"));
        const areaComp = comps.find(
          (c) =>
            c.types.includes("sublocality_level_1") ||
            c.types.includes("sublocality") ||
            c.types.includes("neighborhood")
        );
        const pinComp = comps.find((c) => c.types.includes("postal_code"));
        const routeComp = comps.find((c) => c.types.includes("route"));
        const pinDigits = (pinComp?.long_name || "").replace(/\D/g, "").slice(0, 6);
        return {
          street: routeComp?.long_name || first.formatted_address,
          area: areaComp?.long_name || undefined,
          city: cityComp?.long_name || "",
          pincode: pinDigits.length === 6 ? pinDigits : undefined,
          fullAddress: first.formatted_address,
          source: "google_geocoding",
        };
      }
    } catch {
      // Fall back to Nominatim
    }
  }

  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&lat=${lat}&lon=${lng}`,
      { headers: { Accept: "application/json", "User-Agent": "Fisso-Marketplace/1.0" }, signal: AbortSignal.timeout(6000) }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      address?: {
        road?: string;
        suburb?: string;
        neighbourhood?: string;
        quarter?: string;
        village?: string;
        city_district?: string;
        city?: string;
        town?: string;
        state_district?: string;
        county?: string;
        postcode?: string;
      };
      display_name?: string;
    };
    const a = data.address || {};
    const area = a.suburb || a.neighbourhood || a.quarter || a.village || a.city_district || "";
    const road =
      a.road ||
      area ||
      data.display_name?.split(",").slice(0, 2).join(", ") ||
      "";
    const city = a.city || a.town || a.state_district || a.county || "";
    const pinDigits = (a.postcode || "").replace(/\D/g, "").slice(0, 6);
    return {
      street: road,
      area: area || undefined,
      city,
      pincode: pinDigits.length === 6 ? pinDigits : undefined,
      fullAddress: data.display_name || road,
      source: "osm_nominatim",
    };
  } catch {
    return null;
  }
}

export async function getRoadDistanceWithFallback(
  originLat: number,
  originLng: number,
  destLat: number,
  destLng: number
): Promise<{
  distanceKm: number;
  etaMins: number;
  source: "google_distance_matrix" | "haversine_fallback";
}> {
  const { serverKey } = getGoogleMapsKeys();
  if (serverKey) {
    try {
      const url = `https://maps.googleapis.com/maps/api/distancematrix/json?origins=${originLat},${originLng}&destinations=${destLat},${destLng}&mode=driving&departure_time=now&key=${encodeURIComponent(
        serverKey
      )}`;
      const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
      const data = (await res.json()) as {
        status?: string;
        rows?: Array<{
          elements?: Array<{
            status?: string;
            distance?: { value?: number };
            duration_in_traffic?: { value?: number };
            duration?: { value?: number };
          }>;
        }>;
      };
      const elem = data.rows?.[0]?.elements?.[0];
      if (data.status === "OK" && elem?.status === "OK" && elem.distance?.value) {
        const distanceKm = Math.max(0.4, Number((elem.distance.value / 1000).toFixed(1)));
        const secs = elem.duration_in_traffic?.value || elem.duration?.value || 1200;
        // Include ~10 min fish prep buffer alongside live driving time
        const etaMins = Math.min(85, Math.max(15, Math.round(secs / 60 + 10)));
        return { distanceKm, etaMins, source: "google_distance_matrix" };
      }
    } catch {
      // Fallback smoothly to Haversine
    }
  }

  const distanceKm = haversineKm(originLat, originLng, destLat, destLng);
  const etaMins = Math.min(75, Math.max(16, Math.round(14 + distanceKm * 4.2)));
  return { distanceKm, etaMins, source: "haversine_fallback" };
}

const ALLOWED_MAPS_HOSTS = new Set([
  "maps.app.goo.gl",
  "goo.gl",
  "g.co",
  "maps.google.com",
  "www.google.com",
  "google.com",
  "maps.google.co.in",
  "www.google.co.in",
]);

function isAllowedMapsUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    if (ALLOWED_MAPS_HOSTS.has(parsed.hostname.toLowerCase())) return parsed;
    if (/^(?:www\.)?google\.[a-z.]{2,}$/i.test(parsed.hostname)) return parsed;
    return null;
  } catch {
    return null;
  }
}

export async function resolveGoogleMapsLinkServer(rawInput: string): Promise<{
  ok: true;
  lat: number;
  lng: number;
  mapsUrl: string;
  resolvedUrl: string;
  street?: string;
  area?: string;
  city?: string;
  pincode?: string;
  fullAddress?: string;
} | {
  ok: false;
  error: string;
}> {
  const input = rawInput.trim();
  const looksLikeHttp = /^https?:\/\//i.test(input);
  const currentUrlObj = isAllowedMapsUrl(input);
  if (looksLikeHttp && !currentUrlObj) {
    return {
      ok: false,
      error:
        "Could not read that link. Paste a Google Maps share link (maps.app.goo.gl or google.com/maps) or drag the orange pin on the map instead.",
    };
  }

  const direct = parseGoogleMapsCoords(input);
  if (direct) {
    const rev = await reverseGeocodeWithFallback(direct.lat, direct.lng);
    return {
      ok: true,
      lat: direct.lat,
      lng: direct.lng,
      mapsUrl: `https://www.google.com/maps?q=${direct.lat.toFixed(6)},${direct.lng.toFixed(6)}`,
      resolvedUrl: direct.mapsUrl,
      street: rev?.street,
      area: rev?.area,
      city: rev?.city,
      pincode: rev?.pincode,
      fullAddress: rev?.fullAddress,
    };
  }

  if (!currentUrlObj) {
    return {
      ok: false,
      error:
        "Could not read that link. Paste a Google Maps share link (maps.app.goo.gl or google.com/maps) or drag the orange pin on the map instead.",
    };
  }

  let currentUrl = currentUrlObj.toString();
  let htmlSnippet = "";

  try {
    for (let hop = 0; hop < 6; hop += 1) {
      const checkDirect = parseGoogleMapsCoords(currentUrl);
      if (checkDirect) {
        const rev = await reverseGeocodeWithFallback(checkDirect.lat, checkDirect.lng);
        return {
          ok: true,
          lat: checkDirect.lat,
          lng: checkDirect.lng,
          mapsUrl: `https://www.google.com/maps?q=${checkDirect.lat.toFixed(6)},${checkDirect.lng.toFixed(6)}`,
          resolvedUrl: currentUrl,
          street: rev?.street,
          city: rev?.city,
        };
      }

      const res = await fetch(currentUrl, {
        method: "GET",
        redirect: "manual",
        headers: {
          "User-Agent":
            "Mozilla/5.0 (compatible; Fisso/1.0; +https://fissofish.in)",
        },
        signal: AbortSignal.timeout(6000),
      });

      const locationHeader = res.headers.get("location");
      if (locationHeader) {
        const nextUrl = new URL(locationHeader, currentUrl).toString();
        const parsedNext = parseGoogleMapsCoords(nextUrl);
        if (parsedNext) {
          const rev = await reverseGeocodeWithFallback(parsedNext.lat, parsedNext.lng);
          return {
            ok: true,
            lat: parsedNext.lat,
            lng: parsedNext.lng,
            mapsUrl: `https://www.google.com/maps?q=${parsedNext.lat.toFixed(6)},${parsedNext.lng.toFixed(6)}`,
            resolvedUrl: nextUrl,
            street: rev?.street,
            city: rev?.city,
          };
        }
        const safeNext = isAllowedMapsUrl(nextUrl);
        if (!safeNext) break;
        currentUrl = safeNext.toString();
        continue;
      }

      if (res.ok) {
        htmlSnippet = (await res.text()).slice(0, 80_000);
        const fromHtml =
          parseGoogleMapsCoords(htmlSnippet) ||
          (() => {
            const m = htmlSnippet.match(
              /content="https:\/\/maps\.google\.com\/maps\/api\/staticmap\?center=(-?\d+\.\d+)(?:%2C|,)(-?\d+\.\d+)/i
            );
            if (!m) return null;
            const lat = Number(m[1]);
            const lng = Number(m[2]);
            if (Number.isFinite(lat) && Number.isFinite(lng)) {
              return { lat, lng, mapsUrl: currentUrl };
            }
            return null;
          })();
        if (fromHtml) {
          const rev = await reverseGeocodeWithFallback(fromHtml.lat, fromHtml.lng);
          return {
            ok: true,
            lat: fromHtml.lat,
            lng: fromHtml.lng,
            mapsUrl: `https://www.google.com/maps?q=${fromHtml.lat.toFixed(6)},${fromHtml.lng.toFixed(6)}`,
            resolvedUrl: currentUrl,
            street: rev?.street,
            city: rev?.city,
          };
        }
      }
      break;
    }
  } catch {
    // Fall through cleanly to helpful error message
  }

  return {
    ok: false,
    error:
      "Could not extract latitude/longitude from that Google Maps link. Please drag the pin on the map or tap 'Detect my shop location' instead.",
  };
}
