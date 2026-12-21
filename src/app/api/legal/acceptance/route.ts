import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { CUSTOMER_COOKIE_NAME, decodeCustomerSession } from "@/lib/customer-session";
import { attachSignedDeviceCookie, getVerifiedDeviceId } from "@/lib/server-secrets";
import {
  getActiveDocVersions,
  getUserLatestAcceptancesDb,
  isLegalDbConfigured,
  recordPolicyAcceptanceDb,
} from "@/lib/legal-db";
import type { LegalLang } from "@/lib/legal-data";

export async function GET() {
  const cookieStore = await cookies();
  const sess = decodeCustomerSession(cookieStore.get(CUSTOMER_COOKIE_NAME)?.value);
  const verifiedDevice = await getVerifiedDeviceId();
  const principal = sess?.customerId || verifiedDevice;

  const [versions, accepted] = await Promise.all([
    getActiveDocVersions(),
    principal ? getUserLatestAcceptancesDb(principal) : Promise.resolve({}),
  ]);
  return NextResponse.json(
    { activeVersions: versions, acceptedVersions: accepted },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const docKey = String(body.docKey || "").trim();
    const version = String(body.version || "1.0.0").trim();
    const language: LegalLang = body.language === "ta" ? "ta" : "en";
    const readScrollCompleted = Boolean(body.readScrollCompleted);
    const readDurationSeconds = Math.max(0, Math.round(Number(body.readDurationSeconds || 0)));
    const checkboxConfirmed = Boolean(body.checkboxConfirmed);
    const age18Confirmed = Boolean(body.age18Confirmed);
    const guestSessionId = body.guestSessionId ? String(body.guestSessionId).slice(0, 128) : null;

    if (!docKey || !readScrollCompleted || !checkboxConfirmed) {
      return NextResponse.json(
        { error: "Please read to the end and manually tick the agreement checkbox." },
        { status: 400 }
      );
    }

    const cookieStore = await cookies();
    const sess = decodeCustomerSession(cookieStore.get(CUSTOMER_COOKIE_NAME)?.value);
    const forwarded = request.headers.get("x-forwarded-for");
    const ipAddress = (forwarded ? forwarded.split(",")[0] : request.headers.get("x-real-ip") || "unknown").trim();
    const userAgent = (request.headers.get("user-agent") || "unknown").slice(0, 300);

    let receipt = { id: `local_${Date.now()}`, docKey, version, acceptedAt: new Date().toISOString() };
    if (isLegalDbConfigured()) {
      receipt = await recordPolicyAcceptanceDb({
        userId: sess?.customerId ?? null,
        guestSessionId,
        orderId: typeof body.orderId === "string" ? body.orderId : null,
        shopId: typeof body.shopId === "string" ? body.shopId : null,
        docKey,
        version,
        language,
        readScrollCompleted,
        readDurationSeconds,
        checkboxConfirmed,
        age18Confirmed,
        ipAddress,
        userAgent,
      });
    }

    const res = NextResponse.json({ ok: true, acceptance: receipt });
    if (guestSessionId) attachSignedDeviceCookie(res, guestSessionId);
    return res;
  } catch {
    return NextResponse.json({ error: "Could not record policy acceptance." }, { status: 400 });
  }
}
