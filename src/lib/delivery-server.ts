import crypto from "node:crypto";
import type {
  DeliveryBooking,
  DeliveryBookingStatus,
  DeliveryEventLog,
  DeliveryProvider,
  DeliverySettings,
  MarketplaceOrder,
  MarketplaceShop,
} from "./marketplace-types";
import { haversineKm, recommendProviderForDistance } from "./marketplace-types";
import { getGoogleMapsKeys, getRoadDistanceWithFallback } from "./google-maps-server";

export interface ProviderQuote {
  provider: DeliveryProvider;
  fareINR: number;
  etaMins: number;
  distanceKm: number;
  mode: "LIVE_API" | "SIMULATED_OR_MANUAL";
  recommended: boolean;
  quoteId?: string;
}

export function getPorterBaseUrl(): { baseUrl: string; env: "uat" | "production" } {
  const custom = (process.env.PORTER_API_BASE_URL || "").trim();
  if (custom) {
    return {
      baseUrl: custom.replace(/\/+$/, ""),
      env: custom.includes("uat") ? "uat" : "production",
    };
  }
  const env = (process.env.PORTER_ENV || "").trim().toLowerCase() === "uat" ? "uat" : "production";
  return {
    baseUrl: env === "uat" ? "https://pfe-apigw-uat.porter.in" : "https://pfe-apigw.porter.in",
    env,
  };
}

export function getDeliverySecrets() {
  const porter = getPorterBaseUrl();
  const gmaps = getGoogleMapsKeys();
  return {
    porterApiKey: (process.env.PORTER_API_KEY || "").trim(),
    porterBaseUrl: porter.baseUrl,
    porterEnv: porter.env,
    shiprocketToken: (process.env.SHIPROCKET_API_TOKEN || "").trim(),
    aggregatorApiKey: (process.env.AGGREGATOR_API_KEY || "").trim(),
    webhookSecret: (process.env.DELIVERY_WEBHOOK_SECRET || "").trim(),
    googleMapsServerKey: gmaps.serverKey,
    googleMapsClientKey: gmaps.publicKey,
  };
}

export function getDeliverySecretsStatus() {
  const s = getDeliverySecrets();
  return {
    hasPorterKey: Boolean(s.porterApiKey),
    porterEnv: s.porterEnv,
    porterBaseUrl: s.porterBaseUrl,
    hasShiprocketToken: Boolean(s.shiprocketToken),
    hasAggregatorKey: Boolean(s.aggregatorApiKey),
    hasWebhookSecret: Boolean(s.webhookSecret),
    hasGoogleMapsServerKey: Boolean(s.googleMapsServerKey),
    hasGoogleMapsClientKey: Boolean(s.googleMapsClientKey),
  };
}

export function generate4DigitOtp(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

export async function fetchLivePorterQuote(params: {
  pickupLat: number;
  pickupLng: number;
  dropLat: number;
  dropLng: number;
  customerName?: string;
  customerPhone?: string;
}): Promise<{
  ok: boolean;
  fareINR?: number;
  etaMins?: number;
  quoteId?: string;
  error?: string;
}> {
  const secrets = getDeliverySecrets();
  if (!secrets.porterApiKey) {
    return { ok: false, error: "PORTER_API_KEY not set in environment." };
  }
  try {
    const phoneDigits = (params.customerPhone || "9840155214").replace(/\D/g, "").slice(-10) || "9840155214";
    const res = await fetch(`${secrets.porterBaseUrl}/v1/get_quote`, {
      method: "POST",
      headers: {
        "x-api-key": secrets.porterApiKey,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({
        pickup_details: { lat: params.pickupLat, lng: params.pickupLng },
        drop_details: { lat: params.dropLat, lng: params.dropLng },
        customer: {
          name: params.customerName || "Fisso Shop Dispatch",
          mobile: { country_code: "+91", number: phoneDigits },
        },
      }),
    });
    const data = (await res.json()) as {
      vehicles?: Array<{
        type?: string;
        fare?: { minor_amount?: number; currency?: string };
        eta?: { value?: number; unit?: string };
        quote_id?: string;
      }>;
      quote?: {
        quote_id?: string;
        fare?: { total_fare?: number };
        estimated_time_duration?: number;
      };
      message?: string;
    };

    if (!res.ok) {
      return { ok: false, error: data.message || `Porter Quote HTTP ${res.status}` };
    }

    const twoWheeler =
      data.vehicles?.find((v) =>
        (v.type || "").toLowerCase().includes("2") ||
        (v.type || "").toLowerCase().includes("two")
      ) || data.vehicles?.[0];

    if (twoWheeler?.fare?.minor_amount) {
      const fareINR = Math.round(twoWheeler.fare.minor_amount / 100);
      const rawEta = twoWheeler.eta?.value ?? 20;
      const etaMins =
        twoWheeler.eta?.unit?.toLowerCase().startsWith("sec")
          ? Math.max(10, Math.round(rawEta / 60))
          : Math.max(10, Math.round(rawEta));
      return {
        ok: true,
        fareINR,
        etaMins,
        quoteId: twoWheeler.quote_id,
      };
    }

    if (data.quote?.fare?.total_fare) {
      return {
        ok: true,
        fareINR: Math.round(data.quote.fare.total_fare),
        etaMins: Math.max(10, Math.round((data.quote.estimated_time_duration || 1200) / 60)),
        quoteId: data.quote.quote_id,
      };
    }

    return { ok: false, error: "Porter response had no 2-wheeler fare estimate." };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Porter quote network error",
    };
  }
}

export function computeDeliveryQuotes(params: {
  pickupLat: number;
  pickupLng: number;
  dropLat: number;
  dropLng: number;
  weightKg: number;
  settings?: DeliverySettings;
}): { distanceKm: number; band: string; recommendedProvider: DeliveryProvider; quotes: ProviderQuote[] } {
  const distanceKm = haversineKm(params.pickupLat, params.pickupLng, params.dropLat, params.dropLng);
  const weightSurcharge = params.weightKg > 5 ? Math.round((params.weightKg - 5) * 4) : 0;
  const rec = recommendProviderForDistance(distanceKm, params.settings);
  const secrets = getDeliverySecrets();

  const quotes: ProviderQuote[] = [
    {
      provider: "OWN_RIDER",
      fareINR: Math.round(22 + Math.max(0, distanceKm - 1) * 7) + weightSurcharge,
      etaMins: Math.round(14 + distanceKm * 3.8),
      distanceKm,
      mode: "SIMULATED_OR_MANUAL",
      recommended: rec.provider === "OWN_RIDER",
    },
    {
      provider: "RAPIDO_PARCEL",
      fareINR: Math.round(32 + Math.max(0, distanceKm - 1) * 7.5) + weightSurcharge,
      etaMins: Math.round(12 + distanceKm * 3.4),
      distanceKm,
      mode: secrets.aggregatorApiKey ? "LIVE_API" : "SIMULATED_OR_MANUAL",
      recommended: rec.provider === "RAPIDO_PARCEL",
    },
    {
      provider: "PORTER_2W",
      fareINR: Math.round(38 + Math.max(0, distanceKm - 1) * 8.5) + weightSurcharge,
      etaMins: Math.round(15 + distanceKm * 3.6),
      distanceKm,
      mode: secrets.porterApiKey ? "LIVE_API" : "SIMULATED_OR_MANUAL",
      recommended: rec.provider === "PORTER_2W",
    },
    {
      provider: "SHIPROCKET_QUICK",
      fareINR: Math.round(35 + Math.max(0, distanceKm - 1) * 8) + weightSurcharge,
      etaMins: Math.round(16 + distanceKm * 3.9),
      distanceKm,
      mode: secrets.shiprocketToken ? "LIVE_API" : "SIMULATED_OR_MANUAL",
      recommended: rec.provider === "SHIPROCKET_QUICK",
    },
  ];

  return {
    distanceKm,
    band: rec.band,
    recommendedProvider: rec.provider,
    quotes,
  };
}

export async function computeDeliveryQuotesAsync(params: {
  pickupLat: number;
  pickupLng: number;
  dropLat: number;
  dropLng: number;
  weightKg: number;
  settings?: DeliverySettings;
}): Promise<{
  distanceKm: number;
  etaSource: "google_distance_matrix" | "haversine_fallback";
  band: string;
  recommendedProvider: DeliveryProvider;
  quotes: ProviderQuote[];
  porterLiveQuoteUsed: boolean;
}> {
  const [road, porterQuote] = await Promise.all([
    getRoadDistanceWithFallback(
      params.pickupLat,
      params.pickupLng,
      params.dropLat,
      params.dropLng
    ),
    fetchLivePorterQuote({
      pickupLat: params.pickupLat,
      pickupLng: params.pickupLng,
      dropLat: params.dropLat,
      dropLng: params.dropLng,
    }),
  ]);

  const base = computeDeliveryQuotes(params);
  const weightSurcharge = params.weightKg > 5 ? Math.round((params.weightKg - 5) * 4) : 0;
  const rec = recommendProviderForDistance(road.distanceKm, params.settings);

  const quotes = base.quotes.map((q) => {
    if (q.provider === "PORTER_2W" && porterQuote.ok && porterQuote.fareINR) {
      return {
        ...q,
        distanceKm: road.distanceKm,
        fareINR: porterQuote.fareINR,
        etaMins: porterQuote.etaMins || road.etaMins,
        mode: "LIVE_API" as const,
        quoteId: porterQuote.quoteId,
        recommended: rec.provider === "PORTER_2W",
      };
    }
    return {
      ...q,
      distanceKm: road.distanceKm,
      fareINR:
        q.provider === "OWN_RIDER"
          ? Math.round(22 + Math.max(0, road.distanceKm - 1) * 7) + weightSurcharge
          : q.provider === "RAPIDO_PARCEL"
          ? Math.round(32 + Math.max(0, road.distanceKm - 1) * 7.5) + weightSurcharge
          : q.provider === "PORTER_2W"
          ? Math.round(38 + Math.max(0, road.distanceKm - 1) * 8.5) + weightSurcharge
          : Math.round(35 + Math.max(0, road.distanceKm - 1) * 8) + weightSurcharge,
      etaMins: road.source === "google_distance_matrix" ? road.etaMins : q.etaMins,
      recommended: rec.provider === q.provider,
    };
  });

  return {
    distanceKm: road.distanceKm,
    etaSource: road.source,
    band: rec.band,
    recommendedProvider: rec.provider,
    quotes,
    porterLiveQuoteUsed: Boolean(porterQuote.ok),
  };
}

export function makeDeliveryEvent(
  event: Omit<DeliveryEventLog, "id" | "createdAt">
): DeliveryEventLog {
  return {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    ...event,
  };
}

/**
 * Provider-agnostic adapter booking runner.
 * Calls live Porter 2W API when PORTER_API_KEY is configured (& LIVE_API mode enabled),
 * and falls back cleanly to waterfall simulated/manual booking on Day 1.
 */
export async function executeProviderBooking(params: {
  order: MarketplaceOrder;
  shop: MarketplaceShop;
  provider: DeliveryProvider;
  settings?: DeliverySettings;
  simulateNoRider?: boolean;
  sealedParcelPhotoUrl?: string;
}): Promise<{
  booking: DeliveryBooking;
  event: DeliveryEventLog;
  usedLiveApi: boolean;
  fallbackUsed?: DeliveryProvider;
  apiMessage?: string;
}> {
  const { order, shop, settings } = params;
  let activeProvider = params.provider;
  const secrets = getDeliverySecrets();

  const totalWeightKg = Math.max(
    0.5,
    order.items.reduce((s, i) => s + i.weightGrams, 0) / 1000
  );
  const pickupLat = shop.lat;
  const pickupLng = shop.lng;
  const dropLat = order.customerLat ?? shop.lat;
  const dropLng = order.customerLng ?? shop.lng;
  const quoteInfo = await computeDeliveryQuotesAsync({
    pickupLat,
    pickupLng,
    dropLat,
    dropLng,
    weightKg: totalWeightKg,
    settings,
  });

  let fallbackUsed: DeliveryProvider | undefined;
  if (params.simulateNoRider && settings?.band2Waterfall?.length) {
    const nextIdx = settings.band2Waterfall.indexOf(activeProvider) + 1;
    if (nextIdx > 0 && nextIdx < settings.band2Waterfall.length) {
      fallbackUsed = settings.band2Waterfall[nextIdx];
      activeProvider = fallbackUsed;
    }
  }

  const matchedQuote = quoteInfo.quotes.find((q) => q.provider === activeProvider) ?? quoteInfo.quotes[0];
  const pickupOtp = generate4DigitOtp();
  const dropOtp = generate4DigitOtp();
  const bookingId = crypto.randomUUID();
  let usedLiveApi = false;
  let apiMessage: string | undefined;
  let externalBookingId = `${activeProvider.slice(0, 3)}-${Math.floor(100000 + Math.random() * 899999)}`;
  let liveTrackingUrl = `https://fissofish.in/track/${encodeURIComponent(
    order.invoiceNumber
  )}`;
  let liveFareINR = matchedQuote.fareINR;
  let initialStatus: DeliveryBookingStatus = "RIDER_ASSIGNED";

  // Attempt live Porter 2W API if PORTER_API_KEY is configured and LIVE_API mode (or explicit Porter with key)
  if (
    activeProvider === "PORTER_2W" &&
    secrets.porterApiKey &&
    settings?.providerMode !== "MANUAL_SMART"
  ) {
    try {
      const custPhone = order.customerPhone.replace(/\D/g, "").slice(-10) || "9840155214";
      const shopPhone = shop.phone.replace(/\D/g, "").slice(-10) || "9840155214";
      const porterRes = await fetch(`${secrets.porterBaseUrl}/v1/orders/create`, {
        method: "POST",
        headers: {
          "x-api-key": secrets.porterApiKey,
          "Content-Type": "application/json",
        },
        signal: AbortSignal.timeout(10000),
        body: JSON.stringify({
          request_id: `${order.invoiceNumber}-${bookingId.slice(0, 6)}`,
          delivery_instructions: {
            instructions_list: [
              {
                type: "text",
                description: `Perishable ice-packed fresh fish (${totalWeightKg.toFixed(1)} kg) — keep upright`,
              },
            ],
          },
          pickup_details: {
            address: {
              apartment_address: shop.name,
              street_address1: shop.address,
              landmark: shop.landmark || shop.city,
              city: shop.city,
              state: "Tamil Nadu",
              pincode: shop.pincode || "641012",
              country: "India",
              lat: pickupLat,
              lng: pickupLng,
              contact_details: {
                name: shop.name,
                phone_number: `+91${shopPhone}`,
              },
            },
          },
          drop_details: {
            address: {
              apartment_address: order.customerHouseNo || order.customerName,
              street_address1: order.deliveryAddress,
              landmark: order.customerLandmark || shop.city,
              city: shop.city,
              state: "Tamil Nadu",
              pincode: shop.pincode || "641012",
              country: "India",
              lat: dropLat,
              lng: dropLng,
              contact_details: {
                name: order.customerName,
                phone_number: `+91${custPhone}`,
              },
            },
          },
          additional_comments: `Invoice ${order.invoiceNumber} • Ice-packed fresh seafood`,
        }),
      });
      const pData = (await porterRes.json()) as {
        order_id?: string;
        tracking_url?: string;
        estimated_fare_details?: { minor_amount?: number };
        message?: string;
      };
      if (porterRes.ok && pData.order_id) {
        externalBookingId = pData.order_id;
        if (pData.tracking_url) liveTrackingUrl = pData.tracking_url;
        if (pData.estimated_fare_details?.minor_amount) {
          liveFareINR = Math.round(pData.estimated_fare_details.minor_amount / 100);
        }
        initialStatus = "SEARCHING_RIDER";
        usedLiveApi = true;
        apiMessage = `Porter Live API order created (${externalBookingId})`;
      } else {
        apiMessage = pData.message || `Porter API HTTP ${porterRes.status} — fell back to Smart Dispatch.`;
      }
    } catch (err) {
      apiMessage = err instanceof Error ? err.message : "Porter API unreachable — fell back smoothly.";
    }
  }

  const demoRiders: Record<DeliveryProvider, { name: string; phone: string; plate: string }> = {
    OWN_RIDER: { name: "Manikandan R (Shop Fleet)", phone: "+91 98401 33410", plate: "TN 07 BZ 1182" },
    RAPIDO_PARCEL: { name: "Suresh Babu", phone: "+91 98404 77190", plate: "TN 07 CT 4921" },
    PORTER_2W: { name: "Prakash Raj", phone: "+91 98409 88214", plate: "TN 09 DK 6204" },
    SHIPROCKET_QUICK: { name: "Arun Kumar S", phone: "+91 97901 44512", plate: "TN 01 AB 9045" },
  };
  const rider = demoRiders[activeProvider];

  const booking: DeliveryBooking = {
    id: bookingId,
    orderId: order.id,
    invoiceNumber: order.invoiceNumber,
    shopId: shop.id,
    provider: activeProvider,
    bookingStatus: initialStatus,
    quotedFare: liveFareINR,
    finalFare: liveFareINR,
    pickupLat,
    pickupLng,
    pickupAddress: shop.address,
    dropLat,
    dropLng,
    dropAddress: order.deliveryAddress,
    riderName: usedLiveApi ? undefined : rider.name,
    riderPhone: usedLiveApi ? undefined : rider.phone,
    vehicleNumber: usedLiveApi ? undefined : rider.plate,
    pickupOtp,
    dropOtp,
    externalBookingId,
    liveTrackingUrl,
    sealedParcelPhotoUrl: params.sealedParcelPhotoUrl || order.sealedParcelPhotoUrl,
    bookedAt: new Date().toISOString(),
  };

  const event = makeDeliveryEvent({
    bookingId: booking.id,
    orderId: order.id,
    shopId: shop.id,
    provider: activeProvider,
    eventType: usedLiveApi ? "live_porter_api_order_created" : "smart_dispatch_rider_assigned",
    bookingStatus: booking.bookingStatus,
    notes: usedLiveApi
      ? `${apiMessage} • Est. Fare ₹${liveFareINR}`
      : `${activeProvider} rider ${rider.name} (${rider.plate}) assigned • Fare ₹${liveFareINR} • Drop OTP ${dropOtp}${
          fallbackUsed ? ` (Auto-fallback to ${fallbackUsed})` : ""
        }${apiMessage ? ` • Note: ${apiMessage}` : ""}`,
  });

  return { booking, event, usedLiveApi, fallbackUsed, apiMessage };
}

export async function fetchPorterOrderStatus(externalOrderId: string): Promise<{
  ok: boolean;
  bookingStatus?: DeliveryBookingStatus;
  orderStatus?: MarketplaceOrder["orderStatus"];
  riderName?: string;
  riderPhone?: string;
  vehicleNumber?: string;
  trackingUrl?: string;
  error?: string;
}> {
  const secrets = getDeliverySecrets();
  if (!secrets.porterApiKey) {
    return { ok: false, error: "PORTER_API_KEY not configured." };
  }
  try {
    const res = await fetch(`${secrets.porterBaseUrl}/v1/orders/${encodeURIComponent(externalOrderId)}`, {
      headers: { "x-api-key": secrets.porterApiKey },
      signal: AbortSignal.timeout(8000),
    });
    const data = (await res.json()) as {
      status?: string;
      tracking_url?: string;
      partner_info?: {
        name?: string;
        vehicle_number?: string;
        mobile?: { mobile_number?: string };
      };
      message?: string;
    };
    if (!res.ok) {
      return { ok: false, error: data.message || `Porter HTTP ${res.status}` };
    }
    const mapped = mapExternalWebhookStatus(data.status || "open");
    return {
      ok: true,
      bookingStatus: mapped.bookingStatus,
      orderStatus: mapped.orderStatus,
      riderName: data.partner_info?.name,
      riderPhone: data.partner_info?.mobile?.mobile_number,
      vehicleNumber: data.partner_info?.vehicle_number,
      trackingUrl: data.tracking_url,
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function cancelPorterOrder(
  externalOrderId: string
): Promise<{ ok: boolean; error?: string }> {
  const secrets = getDeliverySecrets();
  if (!secrets.porterApiKey || externalOrderId.startsWith("MAN-") || externalOrderId.startsWith("POR-")) {
    return { ok: true };
  }
  try {
    const res = await fetch(
      `${secrets.porterBaseUrl}/v1/orders/${encodeURIComponent(externalOrderId)}/cancel`,
      {
        method: "POST",
        headers: {
          "x-api-key": secrets.porterApiKey,
          "Content-Type": "application/json",
        },
        signal: AbortSignal.timeout(8000),
        body: JSON.stringify({}),
      }
    );
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { message?: string };
      return { ok: false, error: data.message || `Porter cancel HTTP ${res.status}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export function mapExternalWebhookStatus(rawStatus: string): {
  bookingStatus: DeliveryBookingStatus;
  orderStatus?: MarketplaceOrder["orderStatus"];
} {
  const norm = rawStatus.trim().toLowerCase();
  if (norm === "open" || norm === "reopened" || norm === "searching" || norm === "searching_rider") {
    return { bookingStatus: "SEARCHING_RIDER" };
  }
  if (norm === "accepted" || norm === "assigned" || norm === "rider_assigned") {
    return { bookingStatus: "RIDER_ASSIGNED" };
  }
  if (norm === "picked_up" || norm === "live" || norm === "in_transit" || norm === "out_for_delivery") {
    return {
      bookingStatus: norm === "picked_up" ? "PICKED_UP" : "IN_TRANSIT",
      orderStatus: "Out for Delivery",
    };
  }
  if (norm === "ended" || norm === "delivered" || norm === "completed") {
    return { bookingStatus: "DELIVERED", orderStatus: "Delivered" };
  }
  if (norm === "cancelled" || norm === "canceled") {
    return { bookingStatus: "CANCELLED" };
  }
  if (norm === "failed" || norm === "no_rider") {
    return { bookingStatus: "FAILED_NO_RIDER" };
  }
  return { bookingStatus: "PENDING" };
}
