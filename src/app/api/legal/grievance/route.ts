import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { CUSTOMER_COOKIE_NAME, decodeCustomerSession } from "@/lib/customer-session";
import { createGrievanceTicketDb, lookupGrievanceTicketDb } from "@/lib/legal-db";

const ALLOWED_CATEGORIES = new Set([
  "order_issue",
  "quality_food_safety",
  "weight_mismatch",
  "refund_payment",
  "privacy_data",
  "abuse_review",
  "seller_dispute",
  "other",
]);

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const ticketNo = String(searchParams.get("ticketNo") || "").trim();
  const contact = String(searchParams.get("contact") || "").trim();
  if (!ticketNo || !contact) {
    return NextResponse.json(
      { error: "Provide both Ticket No (e.g. GRV-2026-1234) and your registered email or phone." },
      { status: 400 }
    );
  }
  const ticket = await lookupGrievanceTicketDb(ticketNo, contact);
  if (!ticket) {
    return NextResponse.json(
      { error: "No matching grievance ticket found for that Ticket ID & contact." },
      { status: 404 }
    );
  }
  return NextResponse.json({ ticket }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    // Honeypot anti-spam field
    if (typeof body.websiteUrl === "string" && body.websiteUrl.trim().length > 0) {
      return NextResponse.json({ error: "Spam rejected." }, { status: 400 });
    }

    const customerName = String(body.customerName || "").trim();
    const customerEmail = String(body.customerEmail || "").trim();
    const customerPhone = String(body.customerPhone || "").trim();
    const category = String(body.category || "other");
    const description = String(body.description || "").trim();

    if (customerName.length < 2) {
      return NextResponse.json({ error: "Please enter your full name." }, { status: 400 });
    }
    if (!customerEmail && !customerPhone) {
      return NextResponse.json(
        { error: "Provide at least a valid email or 10-digit phone number so we can send updates." },
        { status: 400 }
      );
    }
    if (description.length < 10) {
      return NextResponse.json(
        { error: "Please describe the issue in at least 10 characters." },
        { status: 400 }
      );
    }

    const safeCat = ALLOWED_CATEGORIES.has(category) ? category : "other";
    const cookieStore = await cookies();
    const sess = decodeCustomerSession(cookieStore.get(CUSTOMER_COOKIE_NAME)?.value);

    const ticket = await createGrievanceTicketDb({
      userId: sess?.customerId ?? null,
      customerName,
      customerEmail: customerEmail || undefined,
      customerPhone: customerPhone || undefined,
      orderId: typeof body.orderId === "string" && body.orderId.trim() ? body.orderId.trim() : undefined,
      shopId: typeof body.shopId === "string" && body.shopId.trim() ? body.shopId.trim() : undefined,
      category: safeCat,
      description: description.slice(0, 2000),
      evidencePath: typeof body.evidencePath === "string" ? body.evidencePath.trim() : undefined,
    });

    return NextResponse.json({ ok: true, ticket });
  } catch {
    return NextResponse.json({ error: "Could not submit grievance ticket." }, { status: 500 });
  }
}
