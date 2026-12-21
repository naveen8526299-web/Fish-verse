import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { CUSTOMER_COOKIE_NAME, decodeCustomerSession } from "@/lib/customer-session";
import { getUserEffectiveConsents, isLegalDbConfigured, recordConsentLogsDb } from "@/lib/legal-db";
import type { ConsentType, LegalLang } from "@/lib/legal-data";

const ALLOWED_CONSENT_TYPES = new Set<ConsentType>([
  "cookie_necessary",
  "cookie_functional",
  "cookie_analytics",
  "cookie_marketing",
  "marketing_whatsapp",
  "marketing_sms",
  "marketing_email",
  "push_notifications",
  "location_gps",
  "camera_media",
]);

export async function GET(request: Request) {
  const cookieStore = await cookies();
  const sess = decodeCustomerSession(cookieStore.get(CUSTOMER_COOKIE_NAME)?.value);
  const { searchParams } = new URL(request.url);
  const deviceId = String(searchParams.get("deviceId") || "").trim().slice(0, 128);
  const key = sess?.customerId || deviceId;
  if (!key) return NextResponse.json({ consents: [] });
  const consents = await getUserEffectiveConsents(key).catch(() => []);
  return NextResponse.json({ consents }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const deviceId = String(body.deviceId || "").trim().slice(0, 128);
    if (!deviceId) {
      return NextResponse.json({ error: "deviceId is required." }, { status: 400 });
    }
    const rawEntries = Array.isArray(body.entries) ? body.entries : [];
    const entries = rawEntries
      .map((e) => {
        const obj = e as Record<string, unknown>;
        const consentType = String(obj.consentType || "") as ConsentType;
        return { consentType, granted: Boolean(obj.granted) };
      })
      .filter((e) => ALLOWED_CONSENT_TYPES.has(e.consentType));

    if (entries.length === 0) {
      return NextResponse.json({ error: "At least one valid consent entry is required." }, { status: 400 });
    }

    const cookieStore = await cookies();
    const sess = decodeCustomerSession(cookieStore.get(CUSTOMER_COOKIE_NAME)?.value);
    const forwarded = request.headers.get("x-forwarded-for");
    const ipAddress = (forwarded ? forwarded.split(",")[0] : request.headers.get("x-real-ip") || "unknown").trim();
    const language: LegalLang = body.noticeLanguage === "ta" ? "ta" : "en";
    const source = String(body.source || "cookie_banner").slice(0, 40);
    const policyVersion = String(body.policyVersion || "1.0.0").slice(0, 20);

    if (isLegalDbConfigured()) {
      await recordConsentLogsDb({
        userId: sess?.customerId ?? null,
        deviceId,
        policyVersion,
        source,
        noticeLanguage: language,
        ipAddress,
        entries,
      });
    }

    return NextResponse.json({ ok: true, saved: entries.length, policyVersion });
  } catch {
    return NextResponse.json({ error: "Could not save consent preference." }, { status: 400 });
  }
}
