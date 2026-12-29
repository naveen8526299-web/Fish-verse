import { extractIndian10Digits, LIVE_SITE_URL } from "./marketplace-types";
import { getOtpProviderStatus } from "./otp-service";

export type MessagingChannel = "whatsapp" | "sms";

export interface SendMessageResult {
  ok: boolean;
  mode: "live" | "wa_manual_fallback";
  provider: string;
  toPhone10: string;
  waLink: string;
  error?: string;
}

export function getMessagingProviderStatus() {
  const otp = getOtpProviderStatus();
  const hasVerifyToken = Boolean(process.env.WHATSAPP_VERIFY_TOKEN?.trim());
  const hasOfferTemplate = Boolean(process.env.WHATSAPP_TEMPLATE_OFFER?.trim());
  const hasOtpTemplate = Boolean(process.env.WHATSAPP_TEMPLATE_OTP?.trim());

  return {
    ...otp,
    whatsappVerifyTokenConfigured: hasVerifyToken,
    whatsappOfferTemplateConfigured: hasOfferTemplate,
    whatsappOtpTemplateConfigured: hasOtpTemplate,
    webhookUrl: `${LIVE_SITE_URL}/api/messaging/webhook`,
    requiredEnvKeys: {
      whatsappCloud: [
        "WHATSAPP_TOKEN",
        "WHATSAPP_PHONE_NUMBER_ID",
        "WHATSAPP_VERIFY_TOKEN",
        "WHATSAPP_TEMPLATE_OTP (optional)",
        "WHATSAPP_TEMPLATE_OFFER (optional)",
      ],
      smsIndia: [
        "FAST2SMS_API_KEY (easiest India setup)",
        "OR MSG91_AUTH_KEY + MSG91_TEMPLATE_ID",
        "OR TWILIO_ACCOUNT_SID + TWILIO_AUTH_TOKEN + TWILIO_FROM_NUMBER",
        "OR SMS_WEBHOOK_URL",
      ],
      email: ["RESEND_API_KEY", "RESEND_FROM_EMAIL (verified domain)"],
    },
  };
}

export async function sendWhatsAppOrSmsMessage(params: {
  channel: MessagingChannel;
  toPhone: string;
  message: string;
  templateName?: string;
  templateParams?: string[];
}): Promise<SendMessageResult> {
  const phone10 = extractIndian10Digits(params.toPhone) || "";
  const waLink = `https://wa.me/91${phone10}?text=${encodeURIComponent(params.message)}`;

  if (phone10.length !== 10) {
    return {
      ok: false,
      mode: "wa_manual_fallback",
      provider: "invalid-phone",
      toPhone10: phone10,
      waLink,
      error: "Invalid 10-digit Indian phone number.",
    };
  }

  // 1. META WHATSAPP CLOUD API (preferred for WhatsApp offers & alerts)
  if (params.channel === "whatsapp") {
    const waToken = process.env.WHATSAPP_TOKEN?.trim();
    const waPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
    if (waToken && waPhoneId) {
      try {
        const bodyPayload =
          params.templateName
            ? {
                messaging_product: "whatsapp",
                to: `91${phone10}`,
                type: "template",
                template: {
                  name: params.templateName,
                  language: { code: "en" },
                  components: params.templateParams?.length
                    ? [
                        {
                          type: "body",
                          parameters: params.templateParams.map((t) => ({ type: "text", text: t })),
                        },
                      ]
                    : undefined,
                },
              }
            : {
                messaging_product: "whatsapp",
                to: `91${phone10}`,
                type: "text",
                text: { body: params.message, preview_url: true },
              };

        const res = await fetch(
          `https://graph.facebook.com/v20.0/${encodeURIComponent(waPhoneId)}/messages`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${waToken}`,
              "Content-Type": "application/json",
            },
            signal: AbortSignal.timeout(8000),
            body: JSON.stringify(bodyPayload),
          }
        );

        if (res.ok) {
          return {
            ok: true,
            mode: "live",
            provider: "meta-whatsapp-cloud",
            toPhone10: phone10,
            waLink,
          };
        }
        const errText = await res.text();
        return {
          ok: false,
          mode: "wa_manual_fallback",
          provider: "meta-whatsapp-cloud",
          toPhone10: phone10,
          waLink,
          error: `WhatsApp API (${res.status}): ${errText.slice(0, 140)}`,
        };
      } catch {
        return {
          ok: false,
          mode: "wa_manual_fallback",
          provider: "meta-whatsapp-cloud",
          toPhone10: phone10,
          waLink,
          error: "Could not reach Meta WhatsApp Cloud API.",
        };
      }
    }
  }

  // 2. FAST2SMS (Quick Promotional SMS for India)
  if (params.channel === "sms") {
    const fast2smsKey = process.env.FAST2SMS_API_KEY?.trim();
    if (fast2smsKey) {
      try {
        const res = await fetch("https://www.fast2sms.com/dev/bulkV2", {
          method: "POST",
          headers: {
            authorization: fast2smsKey,
            "Content-Type": "application/json",
          },
          signal: AbortSignal.timeout(8000),
          body: JSON.stringify({
            route: "q",
            message: params.message.slice(0, 480),
            language: "english",
            flash: 0,
            numbers: phone10,
          }),
        });
        if (res.ok) {
          return {
            ok: true,
            mode: "live",
            provider: "fast2sms",
            toPhone10: phone10,
            waLink,
          };
        }
        const errText = await res.text();
        return {
          ok: false,
          mode: "wa_manual_fallback",
          provider: "fast2sms",
          toPhone10: phone10,
          waLink,
          error: `Fast2SMS (${res.status}): ${errText.slice(0, 140)}`,
        };
      } catch {
        return {
          ok: false,
          mode: "wa_manual_fallback",
          provider: "fast2sms",
          toPhone10: phone10,
          waLink,
          error: "Could not reach Fast2SMS gateway.",
        };
      }
    }

    // 3. TWILIO SMS
    const twSid = process.env.TWILIO_ACCOUNT_SID?.trim();
    const twTok = process.env.TWILIO_AUTH_TOKEN?.trim();
    const twFrom = process.env.TWILIO_FROM_NUMBER?.trim();
    if (twSid && twTok && twFrom) {
      try {
        const auth = Buffer.from(`${twSid}:${twTok}`).toString("base64");
        const form = new URLSearchParams({
          To: `+91${phone10}`,
          From: twFrom,
          Body: params.message.slice(0, 480),
        });
        const res = await fetch(
          `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(twSid)}/Messages.json`,
          {
            method: "POST",
            headers: {
              Authorization: `Basic ${auth}`,
              "Content-Type": "application/x-www-form-urlencoded",
            },
            signal: AbortSignal.timeout(8000),
            body: form.toString(),
          }
        );
        if (res.ok) {
          return {
            ok: true,
            mode: "live",
            provider: "twilio",
            toPhone10: phone10,
            waLink,
          };
        }
      } catch {
        // Fall through to webhook / manual link
      }
    }

    // 4. GENERIC SMS WEBHOOK
    const hookUrl = process.env.SMS_WEBHOOK_URL?.trim();
    if (hookUrl) {
      try {
        const res = await fetch(hookUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(8000),
          body: JSON.stringify({ to: `+91${phone10}`, message: params.message }),
        });
        if (res.ok) {
          return {
            ok: true,
            mode: "live",
            provider: "sms-webhook",
            toPhone10: phone10,
            waLink,
          };
        }
      } catch {
        // Fall through
      }
    }
  }

  // Graceful fallback when live API secrets are not added yet
  return {
    ok: false,
    mode: "wa_manual_fallback",
    provider: params.channel === "whatsapp" ? "wa-smart-link" : "sms-not-configured",
    toPhone10: phone10,
    waLink,
  };
}
