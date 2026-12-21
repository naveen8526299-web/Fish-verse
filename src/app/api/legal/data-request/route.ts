import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { CUSTOMER_COOKIE_NAME, decodeCustomerSession } from "@/lib/customer-session";
import { getVerifiedDeviceId } from "@/lib/server-secrets";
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

export async function GET() {
  const cookieStore = await cookies();
  const sess = decodeCustomerSession(cookieStore.get(CUSTOMER_COOKIE_NAME)?.value);
  const verifiedDevice = await getVerifiedDeviceId();
  const principal = sess?.customerId || verifiedDevice;

  if (!principal) {
    return NextResponse.json(
      { error: "Sign in or save cookie preferences on this device before exporting data." },
      { status: 401 }
    );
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
    const verifiedDevice = await getVerifiedDeviceId();
    const principal = sess?.customerId || verifiedDevice;
    if (!principal) {
      return NextResponse.json(
        { error: "Verified session cookie required. Please sign in or save privacy preferences first." },
        { status: 401 }
      );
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
