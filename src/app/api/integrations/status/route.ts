import { NextResponse } from "next/server";
import { LIVE_SITE_URL } from "@/lib/marketplace-types";
import {
  fetchLivePorterQuote,
  getDeliverySecretsStatus,
} from "@/lib/delivery-server";
import { getRoadDistanceWithFallback } from "@/lib/google-maps-server";

export async function GET() {
  const status = getDeliverySecretsStatus();
  return NextResponse.json({
    googleMaps: {
      clientKeyConfigured: status.hasGoogleMapsClientKey,
      serverKeyConfigured: status.hasGoogleMapsServerKey,
      activeMode:
        status.hasGoogleMapsClientKey && status.hasGoogleMapsServerKey
          ? "LIVE_GOOGLE_MAPS"
          : status.hasGoogleMapsServerKey || status.hasGoogleMapsClientKey
          ? "PARTIAL_GOOGLE_MAPS"
          : "OSM_HAVERSINE_FALLBACK",
    },
    porter: {
      apiKeyConfigured: status.hasPorterKey,
      env: status.porterEnv,
      baseUrl: status.porterBaseUrl,
      webhookSecretConfigured: status.hasWebhookSecret,
      webhookUrl: `${LIVE_SITE_URL}/api/delivery/webhook`,
      activeMode: status.hasPorterKey ? "LIVE_PORTER_API" : "SMART_MANUAL_DISPATCH",
    },
    otherPartners: {
      shiprocketConfigured: status.hasShiprocketToken,
      aggregatorConfigured: status.hasAggregatorKey,
    },
  });
}

export async function POST() {
  // Run safe read-only connectivity check for Gandhipuram -> RS Puram (Coimbatore sample coordinates)
  const [mapsTest, porterTest] = await Promise.all([
    getRoadDistanceWithFallback(11.01827, 76.96777, 11.0091, 76.9513),
    fetchLivePorterQuote({
      pickupLat: 11.01827,
      pickupLng: 76.96777,
      dropLat: 11.0091,
      dropLng: 76.9513,
      customerName: "Fisso Connectivity Test",
      customerPhone: "9840155214",
    }),
  ]);

  return NextResponse.json({
    googleMapsTest: mapsTest,
    porterQuoteTest: porterTest,
  });
}
