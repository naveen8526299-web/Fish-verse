const DEFAULT_SANDBOX_FROM = "FissoFish <onboarding@resend.dev>";
const DEFAULT_REPLY_TO = "vabnex.innovation@gmail.com";

function stripWrappingQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

export function getResendConfig(): {
  apiKey: string;
  from: string;
  fromDomain: string;
  isSandboxSender: boolean;
} {
  const apiKey = stripWrappingQuotes(process.env.RESEND_API_KEY || "");
  const rawFrom = stripWrappingQuotes(process.env.RESEND_FROM_EMAIL || "");
  const from = rawFrom || DEFAULT_SANDBOX_FROM;
  const match = from.match(/@([A-Za-z0-9.-]+)/);
  const fromDomain = (match?.[1] || "resend.dev").toLowerCase();
  const isSandboxSender =
    fromDomain === "resend.dev" || from.toLowerCase().includes("onboarding@resend.dev");
  return { apiKey, from, fromDomain, isSandboxSender };
}

export function getResendStatus() {
  const cfg = getResendConfig();
  return {
    configured: Boolean(cfg.apiKey),
    fromDomain: cfg.fromDomain,
    isSandboxSender: cfg.isSandboxSender,
  };
}

export type ResendFailureReason =
  | "not_configured"
  | "domain_verification"
  | "invalid_from"
  | "invalid_api_key"
  | "rate_limited"
  | "network_error"
  | "other";

export interface ResendSendResult {
  ok: boolean;
  status: number;
  id?: string;
  reason?: ResendFailureReason;
  error?: string;
}

export async function sendResendEmail(params: {
  to: string | string[];
  subject: string;
  text: string;
  html: string;
  replyTo?: string;
  headers?: Record<string, string>;
  logTag?: string;
}): Promise<ResendSendResult> {
  const cfg = getResendConfig();
  const tag = params.logTag || "resend";

  if (!cfg.apiKey) {
    return {
      ok: false,
      status: 503,
      reason: "not_configured",
      error: "RESEND_API_KEY is not configured on the server.",
    };
  }

  const recipients = (Array.isArray(params.to) ? params.to : [params.to])
    .map((e) => e.trim().toLowerCase())
    .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));

  if (recipients.length === 0) {
    return {
      ok: false,
      status: 400,
      reason: "other",
      error: "No valid recipient email address provided.",
    };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cfg.apiKey}`,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(10000),
      body: JSON.stringify({
        from: cfg.from,
        to: recipients,
        reply_to: params.replyTo || DEFAULT_REPLY_TO,
        subject: params.subject,
        text: params.text,
        html: params.html,
        ...(params.headers ? { headers: params.headers } : {}),
      }),
    });

    if (res.ok) {
      const data = (await res.json().catch(() => ({}))) as { id?: string };
      return { ok: true, status: res.status, id: data.id };
    }

    const errText = await res.text().catch(() => "");
    let reason: ResendFailureReason = "other";
    let friendly = "Email delivery failed. Please retry or use Password sign-in.";

    if (
      res.status === 403 &&
      /testing emails|own email|verify a domain|not verified|domain is not verified/i.test(errText)
    ) {
      reason = "domain_verification";
      friendly = cfg.isSandboxSender
        ? "Resend is still in test mode (onboarding@resend.dev), so it can only email your Resend account inbox. Verify fissofish.in in Resend and set RESEND_FROM_EMAIL (e.g. FissoFish <noreply@fissofish.in>)."
        : `Domain "${cfg.fromDomain}" is not verified in Resend yet. Add Resend's DNS records in Hostinger and wait for Verified status.`;
    } else if (res.status === 422) {
      reason = "invalid_from";
      friendly = `Sender address domain ("${cfg.fromDomain}") was rejected by Resend. Verify the domain at resend.com/domains and check RESEND_FROM_EMAIL format.`;
    } else if (res.status === 401) {
      reason = "invalid_api_key";
      friendly = "Resend API key is invalid or revoked. Update RESEND_API_KEY in Vercel Environment Variables.";
    } else if (res.status === 429) {
      reason = "rate_limited";
      friendly = "Email service rate limit reached. Please wait a minute and retry.";
    }

    console.error(`[${tag}] upstream error`, res.status, reason, `fromDomain=${cfg.fromDomain}`);
    return { ok: false, status: res.status, reason, error: friendly };
  } catch {
    console.error(`[${tag}] network timeout/error`, `fromDomain=${cfg.fromDomain}`);
    return {
      ok: false,
      status: 502,
      reason: "network_error",
      error: "Could not reach Resend email service. Please retry.",
    };
  }
}
