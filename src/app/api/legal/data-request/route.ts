import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { CUSTOMER_COOKIE_NAME, decodeCustomerSession } from "@/lib/customer-session";
import {
  createDataPrincipalRequestDb,
  exportUserDataDb,
  isLegalDbConfigured,
} from "@/lib/legal-db";
import { readMarketplace } from "@/lib/marketplace";

const VALID_TYPES = new Set([
  "access_export",
  "correction",
  "erasure",
  "consent_withdrawal",
  "nominee_update",
]);

export async function GET(request: Request) {
  const cookieStore = await cookies();
  const sess = decodeCustomerSession(cookieStore.get(CUSTOMER_COOKIE_NAME)?.value);
  const { searchParams } = new URL(request.url);
  const deviceId = String(searchParams.get("deviceId") || "").trim().slice(0, 128);
  const principal = sess?.customerId || deviceId;

  if (!principal) {
    return NextResponse.json({ error: "Open a session or provide deviceId to export data." }, { status: 400 });
  }

  const legalExport = isLegalDbConfigured()
    ? await exportUserDataDb(principal).catch(() => null)
    : null;

  let orders: unknown[] = [];
  let addresses: unknown[] = [];
  if (sess) {
    const state = await readMarketplace();
    orders = state.orders.filter((o) => sess.orderIds.includes(o.id));
    addresses = state.addresses.filter((a) => sess.addressIds.includes(a.id));
  }

  return NextResponse.json(
    {
      exportedAt: legalExport?.exportedAt || new Date().toISOString(),
      operator: legalExport?.operator || "VABNEX Innovations (FissoFish)",
      profile: sess
        ? {
            customerId: sess.customerId,
            customerName: sess.customerName,
            customerEmail: sess.customerEmail,
            verifiedPhones: sess.verifiedPhones,
          }
        : null,
      orders,
      addresses,
      policyAcceptances: legalExport?.policyAcceptances || [],
      consentLogs: legalExport?.consentLogs || [],
      dataPrincipalRequests: legalExport?.dataPrincipalRequests || [],
      grievanceTickets: legalExport?.grievanceTickets || [],
    },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const requestType = String(body.requestType || "access_export");
    if (!VALID_TYPES.has(requestType)) {
      return NextResponse.json({ error: "Invalid requestType." }, { status: 400 });
    }
    const cookieStore = await cookies();
    const sess = decodeCustomerSession(cookieStore.get(CUSTOMER_COOKIE_NAME)?.value);
    const deviceId = String(body.deviceId || "").trim().slice(0, 128);
    const principal = sess?.customerId || deviceId;
    if (!principal) {
      return NextResponse.json({ error: "Session or deviceId is required." }, { status: 400 });
    }

    const record = await createDataPrincipalRequestDb({
      userId: principal,
      userEmail: sess?.customerEmail || (typeof body.email === "string" ? body.email.trim() : undefined),
      requestType,
      details: typeof body.details === "string" ? body.details.trim().slice(0, 1500) : undefined,
    });

    return NextResponse.json({ ok: true, request: record });
  } catch {
    return NextResponse.json({ error: "Could not submit DPDP data request." }, { status: 500 });
  }
}
