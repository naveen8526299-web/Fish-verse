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

export async function POST(request: Request) {
  try {
    const payload = (await request.json()) as {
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
