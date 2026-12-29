import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { saveNeonMessage } from "@/lib/neon-db";

/**
 * Official Meta WhatsApp Cloud API Webhook Verification & Delivery Receipts.
 * Configure in Meta Developer Console -> WhatsApp -> Configuration:
 *   Callback URL: https://fissofish.in/api/messaging/webhook
 *   Verify Token: same value as WHATSAPP_VERIFY_TOKEN in Vercel Environment Variables
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");
  const expected = process.env.WHATSAPP_VERIFY_TOKEN?.trim();

  if (mode === "subscribe" && expected && token === expected && challenge) {
    return new Response(challenge, { status: 200, headers: { "Content-Type": "text/plain" } });
  }
  return NextResponse.json({ error: "Webhook verification failed." }, { status: 403 });
}

function verifyMetaSignature(rawBody: string, headerSig: string, appSecret: string): boolean {
  const provided = headerSig.trim().replace(/^sha256=/i, "");
  const expected = crypto.createHmac("sha256", appSecret).update(rawBody, "utf8").digest("hex");
  const a = Buffer.from(provided.toLowerCase(), "utf8");
  const b = Buffer.from(expected.toLowerCase(), "utf8");
  if (a.length === 0 || a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  try {
    const appSecret = (process.env.META_APP_SECRET || process.env.WHATSAPP_APP_SECRET || "").trim();
    if (!appSecret) {
      return NextResponse.json(
        { error: "META_APP_SECRET is not configured for WhatsApp webhook verification." },
        { status: 503 }
      );
    }

    const rawBody = await request.text();
    const sigHeader = request.headers.get("x-hub-signature-256") || "";
    if (!verifyMetaSignature(rawBody, sigHeader, appSecret)) {
      return NextResponse.json({ error: "Invalid WhatsApp webhook signature." }, { status: 401 });
    }

    const payload = JSON.parse(rawBody) as {
      entry?: Array<{
        changes?: Array<{
          value?: {
            messages?: Array<{ from?: string; text?: { body?: string } }>;
            statuses?: Array<{ id?: string; status?: string; recipient_id?: string }>;
          };
        }>;
      }>;
    };

    const optOuts: string[] = [];
    for (const entry of payload.entry || []) {
      for (const ch of entry.changes || []) {
        for (const msg of ch.value?.messages || []) {
          const text = String(msg.text?.body || "").trim();
          const upper = text.toUpperCase();
          if (upper === "STOP" || upper === "UNSUBSCRIBE") {
            if (msg.from) optOuts.push(msg.from);
          }
          if (msg.from && text) {
            await saveNeonMessage({
              id: `msg_in_${crypto.randomUUID()}`,
              channel: "whatsapp",
              direction: "inbound",
              recipientPhone10: msg.from,
              body: text,
              status: upper === "STOP" || upper === "UNSUBSCRIBE" ? "opt_out" : "received",
              provider: "whatsapp_cloud",
            }).catch(() => {});
          }
        }
      }
    }

    return NextResponse.json({ received: true, optOutsDetected: optOuts.length });
  } catch {
    return NextResponse.json({ error: "Invalid webhook payload." }, { status: 400 });
  }
}
