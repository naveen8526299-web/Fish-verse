import { NextResponse } from "next/server";

/**
 * Official Meta WhatsApp Cloud API Webhook Verification & Delivery Receipts.
 * Configure in Meta Developer Console -> WhatsApp -> Configuration:
 *   Callback URL: https://fissofish.vercel.app/api/messaging/webhook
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
          const text = String(msg.text?.body || "").trim().toUpperCase();
          if (text === "STOP" || text === "UNSUBSCRIBE") {
            if (msg.from) optOuts.push(msg.from);
          }
        }
      }
    }

    return NextResponse.json({ received: true, optOutsDetected: optOuts.length });
  } catch {
    return NextResponse.json({ error: "Invalid webhook payload." }, { status: 400 });
  }
}
