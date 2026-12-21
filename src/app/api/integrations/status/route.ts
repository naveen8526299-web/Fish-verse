import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import { readMarketplace } from "@/lib/marketplace";
import { LIVE_SITE_URL } from "@/lib/marketplace-types";
import { getAuthenticatedOwner } from "@/lib/owner-auth";
import {
  fetchLivePorterQuote,
  getDeliverySecretsStatus,
} from "@/lib/delivery-server";
import { getRoadDistanceWithFallback } from "@/lib/google-maps-server";

async function requireOwnerOrAdmin(): Promise<NextResponse | null> {
  const state = await readMarketplace();
  const owner = await getAuthenticatedOwner(state);
  if (owner) return null;
  const admin = await getAdminSession().catch(() => null);
  if (admin && admin.user.aal === "aal2") return null;
  return NextResponse.json(
    { error: "Authentication required. Sign in as Shop Owner or Admin." },
    { status: 401 }
  );
}

export async function GET() {
  const denied = await requireOwnerOrAdmin();
  if (denied) return denied;

  const status = getDeliverySecretsStatus();
  return NextResponse.json(
    {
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
    },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}

export async function POST() {
  const denied = await requireOwnerOrAdmin();
  if (denied) return denied;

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
