import dns from "node:dns/promises";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { getResendStatus, sendResendEmail } from "@/lib/resend-email";
import { escapeHtml } from "@/lib/sanitize";

export const dynamic = "force-dynamic";

async function checkResendDns(domain: string) {
  const target = domain === "resend.dev" ? "fissofish.in" : domain;
  const [dkim, spfTxt, spfMx, dmarc] = await Promise.allSettled([
    dns.resolveTxt(`resend._domainkey.${target}`),
    dns.resolveTxt(`send.${target}`),
    dns.resolveMx(`send.${target}`),
    dns.resolveTxt(`_dmarc.${target}`),
  ]);
  return {
    checkedDomain: target,
    dkimFound: dkim.status === "fulfilled" && dkim.value.length > 0,
    spfTxtFound: spfTxt.status === "fulfilled" && spfTxt.value.length > 0,
    spfMxFound: spfMx.status === "fulfilled" && spfMx.value.length > 0,
    dmarcFound: dmarc.status === "fulfilled" && dmarc.value.length > 0,
  };
}

export async function GET(request: Request) {
  const auth = await requireAdmin(request, "settings", "view");
  if (!auth.ok) return auth.response;

  const status = getResendStatus();
  const dnsStatus = await checkResendDns(status.fromDomain);
  return NextResponse.json(
    { resend: status, dns: dnsStatus },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: Request) {
  const auth = await requireAdmin(request, "settings", "update");
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => ({}))) as { to?: string };
  const to = String(body.to || auth.user.email || "").trim().toLowerCase();
  const status = getResendStatus();
  const sent = await sendResendEmail({
    to,
    subject: "FissoFish Resend Email Diagnostic Test",
    text: `Success! Resend delivered this diagnostic email from domain ${status.fromDomain} at ${new Date().toISOString()}.`,
    html: `<div style="font-family:Arial,sans-serif;padding:20px;border:1px solid #e2e8f0;border-radius:12px;"><h2>FissoFish Email Test Passed</h2><p>Sender domain: <strong>${escapeHtml(status.fromDomain)}</strong></p><p>Time: ${new Date().toISOString()}</p></div>`,
    logTag: "admin-test-email",
  });

  const dnsStatus = await checkResendDns(status.fromDomain);
  return NextResponse.json(
    {
      ...sent,
      resend: status,
      dns: dnsStatus,
    },
    { status: sent.ok ? 200 : 502, headers: { "Cache-Control": "no-store" } }
  );
}
