import { NextResponse } from "next/server";
import { getAdminSql } from "@/lib/admin-db";
import {
  EMPLOYMENT_TYPES,
  ENQUIRY_TYPES,
  ensureCorporateSchema,
  isValidEmail,
  makeCorpId,
} from "@/lib/corporate-db";

// Simple per-instance burst limiter for public corporate forms
const recentHits = new Map<string, number[]>();
function allowRate(key: string, maxPerMin = 8): boolean {
  const now = Date.now();
  const list = (recentHits.get(key) || []).filter((t) => now - t < 60_000);
  if (list.length >= maxPerMin) return false;
  list.push(now);
  recentHits.set(key, list);
  return true;
}

export async function GET(request: Request) {
  await ensureCorporateSchema();
  const sql = getAdminSql();
  const url = new URL(request.url);
  if (url.searchParams.get("type") === "news") {
    const posts = await sql`
      SELECT id, slug, title, summary, content, author_name, published_at
      FROM corporate_news_posts
      WHERE status = 'published'
      ORDER BY published_at DESC NULLS LAST, created_at DESC
      LIMIT 30
    `;
    return NextResponse.json({ posts });
  }
  return NextResponse.json({ error: "Specify ?type=news" }, { status: 400 });
}

export async function POST(request: Request) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (!allowRate(ip)) {
    return NextResponse.json(
      { error: "Too many submissions. Please wait a minute and try again." },
      { status: 429 }
    );
  }

  await ensureCorporateSchema();
  const sql = getAdminSql();
  const body = (await request.json()) as Record<string, unknown>;
  const action = String(body.action || "");

  if (action === "enquiry") {
    const contactName = String(body.contactName || "").trim().slice(0, 120);
    const email = String(body.email || "").trim().slice(0, 160);
    const message = String(body.message || "").trim().slice(0, 2000);
    const rawType = String(body.enquiryType || "general_corporate");
    const enquiryType = (ENQUIRY_TYPES as readonly string[]).includes(rawType)
      ? rawType
      : "general_corporate";

    if (contactName.length < 2) {
      return NextResponse.json({ error: "Please enter your name." }, { status: 400 });
    }
    if (!isValidEmail(email)) {
      return NextResponse.json({ error: "Please enter a valid business email." }, { status: 400 });
    }
    if (message.length < 10) {
      return NextResponse.json(
        { error: "Please share brief details about your enquiry (min 10 characters)." },
        { status: 400 }
      );
    }

    const id = makeCorpId("enq");
    await sql`
      INSERT INTO corporate_enquiries (
        id, enquiry_type, organisation, contact_name, email, phone, city, message
      ) VALUES (
        ${id},
        ${enquiryType},
        ${String(body.organisation || "").trim().slice(0, 140)},
        ${contactName},
        ${email},
        ${String(body.phone || "").trim().slice(0, 24)},
        ${String(body.city || "").trim().slice(0, 80)},
        ${message}
      )
    `;
    return NextResponse.json({ ok: true, referenceId: id });
  }

  if (action === "career_apply") {
    const fullName = String(body.fullName || "").trim().slice(0, 120);
    const email = String(body.email || "").trim().slice(0, 160);
    const roleArea = String(body.roleArea || "").trim().slice(0, 80);
    const summary = String(body.summary || "").trim().slice(0, 2000);
    const rawEmp = String(body.employmentType || "full_time");
    const employmentType = (EMPLOYMENT_TYPES as readonly string[]).includes(rawEmp)
      ? rawEmp
      : "full_time";
    const rawPortfolio = String(body.portfolioUrl || "").trim().slice(0, 300);
    const safePortfolio = /^https:\/\//i.test(rawPortfolio) ? rawPortfolio : "";

    if (fullName.length < 2 || !isValidEmail(email) || !roleArea || summary.length < 15) {
      return NextResponse.json(
        { error: "Please complete name, valid email, role area, and brief background (min 15 chars)." },
        { status: 400 }
      );
    }

    const id = makeCorpId("app");
    await sql`
      INSERT INTO career_applications (
        id, full_name, email, phone, role_area, employment_type, location, portfolio_url, summary
      ) VALUES (
        ${id},
        ${fullName},
        ${email},
        ${String(body.phone || "").trim().slice(0, 24)},
        ${roleArea},
        ${employmentType},
        ${String(body.location || "Coimbatore").trim().slice(0, 80)},
        ${safePortfolio},
        ${summary}
      )
    `;
    return NextResponse.json({ ok: true, referenceId: id });
  }

  return NextResponse.json({ error: "Invalid corporate action." }, { status: 400 });
}
