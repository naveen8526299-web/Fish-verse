import { NextResponse } from "next/server";
import { verifyUnsubscribeToken } from "@/lib/email-offers";
import { ensureNeonSchema, getSql, isNeonConfigured } from "@/lib/neon-db";
import { LIVE_SITE_URL } from "@/lib/marketplace-types";

async function unsubscribeEmail(email: string, token: string): Promise<boolean> {
  if (!verifyUnsubscribeToken(email, token)) return false;
  if (!isNeonConfigured()) return true;
  await ensureNeonSchema();
  const sql = getSql();
  await sql`
    UPDATE fv_customers
    SET email_unsubscribed = TRUE, marketing_consent = FALSE, updated_at = NOW()
    WHERE LOWER(email) = ${email.trim().toLowerCase()}
  `;
  return true;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const email = (url.searchParams.get("email") || "").trim().toLowerCase();
  const token = (url.searchParams.get("t") || "").trim();
  const ok = await unsubscribeEmail(email, token);

  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>FissoFish Unsubscribe</title></head><body style="font-family:Arial,sans-serif;background:#F8F7F2;color:#102B2E;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:20px;margin:0;"><div style="max-width:440px;background:#fff;border:1px solid #DCE3DD;border-radius:20px;padding:28px;text-align:center;">${
    ok
      ? `<h1 style="font-size:22px;margin:0 0 10px;">Unsubscribed</h1><p style="font-size:14px;color:#2E4649;">You will no longer receive promotional offer emails from FissoFish. Order receipts and OTP codes still work normally.</p>`
      : `<h1 style="font-size:22px;margin:0 0 10px;">Invalid Link</h1><p style="font-size:14px;color:#991B1B;">This unsubscribe link could not be verified. Contact FissoFish support at +91 93632 28912.</p>`
  }<a href="${LIVE_SITE_URL}" style="display:inline-block;margin-top:16px;padding:12px 20px;border-radius:999px;background:#205651;color:#fff;font-weight:700;text-decoration:none;font-size:14px;">Back to FissoFish</a></div></body></html>`;

  return new NextResponse(html, {
    status: ok ? 200 : 400,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}

// RFC 8058 One-Click Unsubscribe POST support (Gmail/Yahoo)
export async function POST(request: Request) {
  const url = new URL(request.url);
  const email = (url.searchParams.get("email") || "").trim().toLowerCase();
  const token = (url.searchParams.get("t") || "").trim();
  const ok = await unsubscribeEmail(email, token);
  return NextResponse.json({ ok }, { status: ok ? 200 : 400 });
}
