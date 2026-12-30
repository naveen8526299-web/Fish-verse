import crypto from "node:crypto";
import { resolveServerSecret } from "./server-secrets";
import {
  createNeonOtpChallenge,
  isNeonConfigured,
  verifyNeonOtpChallenge,
} from "./neon-db";

export type OtpChannel = "email" | "sms" | "whatsapp";
export type OtpPurpose = "customer_login" | "owner_login" | "owner_signup" | "password_reset";

interface MemoryOtpEntry {
  id: string;
  channel: OtpChannel;
  destination: string;
  purpose: OtpPurpose;
  codeHash: string;
  expiresAtMs: number;
  attempts: number;
  createdAtMs: number;
}

const memOtpStore = new Map<string, MemoryOtpEntry>();

function getOtpSecret(): string {
  return resolveServerSecret("otp-hmac", [
    process.env.OTP_SECRET,
    process.env.CUSTOMER_SESSION_SECRET,
    process.env.DATABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
  ]);
}

export function hashOtpCode(destination: string, purpose: OtpPurpose, code: string): string {
  return crypto
    .createHmac("sha256", getOtpSecret())
    .update(`${destination.toLowerCase()}|${purpose}|${code.trim()}`)
    .digest("hex");
}

export function generateOtp6(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function maskDestination(channel: OtpChannel, dest: string): string {
  if (channel === "email") {
    const [local, domain] = dest.split("@");
    if (!domain) return dest;
    const prefix = local.slice(0, 2);
    return `${prefix}${"*".repeat(Math.max(2, local.length - 2))}@${domain}`;
  }
  const d = dest.replace(/\D/g, "").slice(-10);
  return `+91 ${d.slice(0, 2)}••••${d.slice(-4)}`;
}

export function getOtpProviderStatus() {
  const hasResend = Boolean(process.env.RESEND_API_KEY?.trim());
  const hasEmailWebhook = Boolean(process.env.EMAIL_WEBHOOK_URL?.trim());
  const hasFast2Sms = Boolean(process.env.FAST2SMS_API_KEY?.trim());
  const hasMsg91 = Boolean(process.env.MSG91_AUTH_KEY?.trim() && process.env.MSG91_TEMPLATE_ID?.trim());
  const hasTwilio = Boolean(
    process.env.TWILIO_ACCOUNT_SID?.trim() &&
      process.env.TWILIO_AUTH_TOKEN?.trim() &&
      process.env.TWILIO_FROM_NUMBER?.trim()
  );
  const hasWhatsAppCloud = Boolean(
    process.env.WHATSAPP_TOKEN?.trim() && process.env.WHATSAPP_PHONE_NUMBER_ID?.trim()
  );
  const hasSmsWebhook = Boolean(process.env.SMS_WEBHOOK_URL?.trim());

  return {
    emailConfigured: hasResend || hasEmailWebhook,
    emailProvider: hasResend ? "resend" : hasEmailWebhook ? "webhook" : "sandbox-preview",
    smsConfigured: hasFast2Sms || hasMsg91 || hasTwilio || hasSmsWebhook,
    smsProvider: hasFast2Sms
      ? "fast2sms"
      : hasMsg91
      ? "msg91"
      : hasTwilio
      ? "twilio"
      : hasSmsWebhook
      ? "sms-webhook"
      : "sandbox-preview",
    whatsappConfigured: hasWhatsAppCloud,
    whatsappProvider: hasWhatsAppCloud ? "meta-whatsapp-cloud" : "sandbox-preview",
  };
}

export async function issueOtpChallenge(params: {
  channel: OtpChannel;
  destination: string;
  purpose: OtpPurpose;
}): Promise<
  | {
      ok: true;
      maskedDestination: string;
      deliveryMode: "live" | "demo_preview";
      provider: string;
      previewOtp?: string;
      setupHint?: string;
      expiresInSeconds: number;
    }
  | { ok: false; error: string; status: number }
> {
  const code = generateOtp6();
  const codeHash = hashOtpCode(params.destination, params.purpose, code);
  const id = crypto.randomUUID();
  const expiresInSeconds = 600;
  const expiresAtMs = Date.now() + expiresInSeconds * 1000;

  if (isNeonConfigured()) {
    const { tooSoon } = await createNeonOtpChallenge({
      id,
      channel: params.channel,
      destination: params.destination,
      purpose: params.purpose,
      codeHash,
      expiresAtIso: new Date(expiresAtMs).toISOString(),
    });
    if (tooSoon) {
      return {
        ok: false,
        status: 429,
        error: "Please wait 25 seconds before requesting another OTP.",
      };
    }
  } else {
    const key = `${params.destination}:${params.purpose}`;
    const prev = memOtpStore.get(key);
    if (prev && Date.now() - prev.createdAtMs < 25_000) {
      return {
        ok: false,
        status: 429,
        error: "Please wait 25 seconds before requesting another OTP.",
      };
    }
    memOtpStore.set(key, {
      id,
      channel: params.channel,
      destination: params.destination,
      purpose: params.purpose,
      codeHash,
      expiresAtMs,
      attempts: 0,
      createdAtMs: Date.now(),
    });
  }

  const masked = maskDestination(params.channel, params.destination);

  // 1. EMAIL OTP DELIVERY (Resend API / Custom Email Webhook)
  if (params.channel === "email") {
    const resendKey = process.env.RESEND_API_KEY?.trim();
    if (resendKey) {
      const from = process.env.RESEND_FROM_EMAIL?.trim() || "FissoFish <onboarding@resend.dev>";
      const purposeLabel =
        params.purpose === "password_reset"
          ? "reset your password"
          : params.purpose === "owner_signup"
          ? "register your FissoFish Partner shop"
          : params.purpose === "owner_login"
          ? "sign in to FissoFish Partner"
          : "sign in to FissoFish";
      try {
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${resendKey}`,
            "Content-Type": "application/json",
          },
          signal: AbortSignal.timeout(10000),
          body: JSON.stringify({
            from,
            to: [params.destination],
            reply_to: "vabnex.innovation@gmail.com",
            subject: `${code} is your FissoFish verification code`,
            text: `Your FissoFish 6-digit verification code to ${purposeLabel} is: ${code}\n\nValid for 10 minutes. Never share this code with anyone.\nIf you did not request this code, ignore this email.\n\n— FissoFish (https://fissofish.in)`,
            html: `
              <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:16px;background:#ffffff;">
                <h2 style="color:#102B2E;margin:0 0 10px;">FissoFish Verification Code</h2>
                <p style="color:#334155;font-size:15px;line-height:1.5;margin:0 0 16px;">
                  Use this 6-digit code to ${purposeLabel}:
                </p>
                <div style="margin:20px 0;padding:18px;background:#F8F7F2;border:1px solid #DCE3DD;border-radius:12px;text-align:center;font-size:34px;font-weight:800;letter-spacing:8px;color:#205651;font-family:monospace;">
                  ${code}
                </div>
                <p style="color:#64748b;font-size:13px;line-height:1.5;margin:0;">
                  Valid for 10 minutes. Never share this code with anyone.<br/>
                  If you did not request this, you can safely ignore this email.
                </p>
                <p style="color:#94a3b8;font-size:11px;margin:18px 0 0;border-top:1px solid #f1f5f9;padding-top:12px;">
                  FissoFish • Fresh Seafood &amp; Local Shops • https://fissofish.in
                </p>
              </div>
            `,
          }),
        });
        if (res.ok) {
          return {
            ok: true,
            maskedDestination: masked,
            deliveryMode: "live",
            provider: "resend",
            expiresInSeconds,
          };
        }
        const errBody = await res.text();
        console.error("[otp-resend] upstream error", res.status, /domain|verify|testing|own email/i.test(errBody) ? "domain_verification" : "other");
        if (res.status === 403 && /testing emails|own email|verify a domain|not verified/i.test(errBody)) {
          return {
            ok: false,
            status: 403,
            error:
              "Email OTP can only reach the admin test inbox until your sender domain is verified in Resend (resend.com/domains). Please use Create Account / Password sign-in right now.",
          };
        }
        if (res.status === 422) {
          return {
            ok: false,
            status: 422,
            error:
              "Sender email address is not verified in Resend yet. Please use Create Account / Password sign-in meanwhile.",
          };
        }
        if (res.status === 401) {
          return {
            ok: false,
            status: 502,
            error:
              "Email service key needs to be updated by the admin. Please use Password sign-in meanwhile.",
          };
        }
        return {
          ok: false,
          status: 502,
          error: "Email OTP delivery failed. Please check your email or use Password sign-in.",
        };
      } catch {
        return { ok: false, status: 502, error: "Could not reach email service. Please retry or use Password sign-in." };
      }
    }

    const emailWebhook = process.env.EMAIL_WEBHOOK_URL?.trim();
    if (emailWebhook) {
      const hookRes = await fetch(emailWebhook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(8000),
        body: JSON.stringify({ to: params.destination, otp: code, purpose: params.purpose }),
      });
      if (hookRes.ok) {
        return {
          ok: true,
          maskedDestination: masked,
          deliveryMode: "live",
          provider: "email-webhook",
          expiresInSeconds,
        };
      }
    }

    if (process.env.NODE_ENV === "production") {
      return {
        ok: false,
        status: 503,
        error:
          "Email OTP delivery provider is not configured on the server yet. Please use password sign-in or contact FissoFish support (+91 93632 28912).",
      };
    }

    return {
      ok: true,
      maskedDestination: masked,
      deliveryMode: "demo_preview",
      provider: "sandbox-preview",
      previewOtp: code,
      setupHint:
        "Email provider not linked yet. Add RESEND_API_KEY in Vercel Environment Variables to send real inbox emails.",
      expiresInSeconds,
    };
  }

  // 2. MESSAGE OTP DELIVERY (SMS: Fast2SMS / MSG91 / Twilio, or Meta WhatsApp Cloud API)
  const phone10 = params.destination.replace(/\D/g, "").slice(-10);

  if (params.channel === "whatsapp") {
    const waToken = process.env.WHATSAPP_TOKEN?.trim();
    const waPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
    if (waToken && waPhoneId) {
      try {
        const waRes = await fetch(
          `https://graph.facebook.com/v20.0/${encodeURIComponent(waPhoneId)}/messages`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${waToken}`,
              "Content-Type": "application/json",
            },
            signal: AbortSignal.timeout(8000),
            body: JSON.stringify({
              messaging_product: "whatsapp",
              to: `91${phone10}`,
              type: "text",
              text: {
                body: `Your Fisso verification OTP is ${code}. Valid for 10 minutes. Do not share it.`,
              },
            }),
          }
        );
        if (waRes.ok) {
          return {
            ok: true,
            maskedDestination: masked,
            deliveryMode: "live",
            provider: "meta-whatsapp-cloud",
            expiresInSeconds,
          };
        }
        const errBody = await waRes.text();
        console.error("[otp-wa] upstream error", waRes.status, errBody.length);
        return {
          ok: false,
          status: 502,
          error: "WhatsApp OTP delivery failed. Please try SMS or Email.",
        };
      } catch {
        return { ok: false, status: 502, error: "Could not reach WhatsApp Cloud API." };
      }
    }
  }

  const fast2smsKey = process.env.FAST2SMS_API_KEY?.trim();
  if (fast2smsKey) {
    try {
      const fRes = await fetch("https://www.fast2sms.com/dev/bulkV2", {
        method: "POST",
        headers: {
          authorization: fast2smsKey,
          "Content-Type": "application/json",
        },
        signal: AbortSignal.timeout(8000),
        body: JSON.stringify({
          route: "otp",
          variables_values: code,
          numbers: phone10,
        }),
      });
      if (fRes.ok) {
        return {
          ok: true,
          maskedDestination: masked,
          deliveryMode: "live",
          provider: "fast2sms",
          expiresInSeconds,
        };
      }
      const errBody = await fRes.text();
      console.error("[otp-fast2sms] upstream error", fRes.status, errBody.length);
      return {
        ok: false,
        status: 502,
        error: "SMS OTP delivery failed. Please try again shortly.",
      };
    } catch {
      return { ok: false, status: 502, error: "Could not reach Fast2SMS gateway." };
    }
  }

  const msg91Key = process.env.MSG91_AUTH_KEY?.trim();
  const msg91Tpl = process.env.MSG91_TEMPLATE_ID?.trim();
  if (msg91Key && msg91Tpl) {
    try {
      const mRes = await fetch("https://control.msg91.com/api/v5/otp", {
        method: "POST",
        headers: {
          authkey: msg91Key,
          "Content-Type": "application/json",
        },
        signal: AbortSignal.timeout(8000),
        body: JSON.stringify({
          template_id: msg91Tpl,
          mobile: `91${phone10}`,
          otp: code,
        }),
      });
      if (mRes.ok) {
        return {
          ok: true,
          maskedDestination: masked,
          deliveryMode: "live",
          provider: "msg91",
          expiresInSeconds,
        };
      }
      const errBody = await mRes.text();
      console.error("[otp-msg91] upstream error", mRes.status, errBody.length);
      return {
        ok: false,
        status: 502,
        error: "SMS OTP delivery failed. Please try again shortly.",
      };
    } catch {
      return { ok: false, status: 502, error: "Could not reach MSG91 gateway." };
    }
  }

  const twSid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const twTok = process.env.TWILIO_AUTH_TOKEN?.trim();
  const twFrom = process.env.TWILIO_FROM_NUMBER?.trim();
  if (twSid && twTok && twFrom) {
    try {
      const form = new URLSearchParams({
        To: `+91${phone10}`,
        From: twFrom,
        Body: `Your Fisso OTP is ${code}. Valid for 10 minutes.`,
      });
      const twRes = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(twSid)}/Messages.json`,
        {
          method: "POST",
          headers: {
            Authorization: `Basic ${Buffer.from(`${twSid}:${twTok}`).toString("base64")}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          signal: AbortSignal.timeout(8000),
          body: form.toString(),
        }
      );
      if (twRes.ok) {
        return {
          ok: true,
          maskedDestination: masked,
          deliveryMode: "live",
          provider: "twilio",
          expiresInSeconds,
        };
      }
      const errBody = await twRes.text();
      console.error("[otp-twilio] upstream error", twRes.status, errBody.length);
      return {
        ok: false,
        status: 502,
        error: "SMS OTP delivery failed. Please try again shortly.",
      };
    } catch {
      return { ok: false, status: 502, error: "Could not reach Twilio SMS gateway." };
    }
  }

  const smsWebhook = process.env.SMS_WEBHOOK_URL?.trim();
  if (smsWebhook) {
    try {
      const sRes = await fetch(smsWebhook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(8000),
        body: JSON.stringify({
          to: `+91${phone10}`,
          phone10,
          otp: code,
          purpose: params.purpose,
          message: `Your Fisso verification OTP is ${code}. Valid for 10 minutes.`,
        }),
      });
      if (sRes.ok) {
        return {
          ok: true,
          maskedDestination: masked,
          deliveryMode: "live",
          provider: "sms-webhook",
          expiresInSeconds,
        };
      }
      return {
        ok: false,
        status: 502,
        error: "SMS delivery failed. Please try again shortly or use email sign-in.",
      };
    } catch {
      return { ok: false, status: 502, error: "Could not reach SMS gateway." };
    }
  }

  if (process.env.NODE_ENV === "production") {
    return {
      ok: false,
      status: 503,
      error:
        "SMS / WhatsApp OTP delivery provider is not configured on the server yet. Please use email or password sign-in.",
    };
  }

  return {
    ok: true,
    maskedDestination: masked,
    deliveryMode: "demo_preview",
    provider: "sandbox-preview",
    previewOtp: code,
    setupHint:
      "Message OTP gateway not linked yet. Add FAST2SMS_API_KEY, MSG91_AUTH_KEY, TWILIO_ACCOUNT_SID, or WHATSAPP_TOKEN in Vercel Environment Variables for real phone SMS/WhatsApp delivery.",
    expiresInSeconds,
  };
}

export async function verifyOtpChallenge(params: {
  destination: string;
  purpose: OtpPurpose;
  code: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const cleanCode = params.code.replace(/\D/g, "").slice(0, 6);
  if (cleanCode.length !== 6) {
    return { ok: false, error: "Enter the 6-digit OTP code." };
  }
  const codeHash = hashOtpCode(params.destination, params.purpose, cleanCode);

  if (isNeonConfigured()) {
    const status = await verifyNeonOtpChallenge({
      destination: params.destination,
      purpose: params.purpose,
      codeHash,
    });
    if (status === "ok") return { ok: true };
    if (status === "expired") {
      return { ok: false, error: "This OTP has expired. Tap Resend OTP to get a fresh code." };
    }
    if (status === "too_many_attempts") {
      return { ok: false, error: "Too many wrong attempts. Request a new OTP code." };
    }
    if (status === "not_found") {
      return { ok: false, error: "No active OTP found. Please request an OTP first." };
    }
    return { ok: false, error: "Incorrect OTP code. Check the 6 digits and try again." };
  }

  const key = `${params.destination}:${params.purpose}`;
  const entry = memOtpStore.get(key);
  if (!entry) return { ok: false, error: "No active OTP found. Please request an OTP first." };
  if (entry.attempts >= 5) {
    return { ok: false, error: "Too many wrong attempts. Request a new OTP code." };
  }
  if (Date.now() > entry.expiresAtMs) {
    memOtpStore.delete(key);
    return { ok: false, error: "This OTP has expired. Tap Resend OTP to get a fresh code." };
  }
  if (entry.codeHash !== codeHash) {
    entry.attempts += 1;
    return { ok: false, error: "Incorrect OTP code. Check the 6 digits and try again." };
  }
  memOtpStore.delete(key);
  return { ok: true };
}
