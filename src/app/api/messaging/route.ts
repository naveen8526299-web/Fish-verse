import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { readMarketplace } from "@/lib/marketplace";
import { getAuthenticatedOwner } from "@/lib/owner-auth";
import { getAdminSession } from "@/lib/admin-auth";
import { listNeonMessages, listOptedOutPhones, saveNeonMessage } from "@/lib/neon-db";
import {
  getMessagingProviderStatus,
  sendWhatsAppOrSmsMessage,
  type MessagingChannel,
} from "@/lib/messaging-service";
import { extractIndian10Digits, LIVE_SITE_URL } from "@/lib/marketplace-types";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  if (searchParams.get("history") === "1") {
    const state = await readMarketplace();
    const owner = await getAuthenticatedOwner(state);
    const admin = await getAdminSession().catch(() => null);
    if (!owner && (!admin || admin.user.aal !== "aal2")) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    const messages = await listNeonMessages({
      shopId: owner ? owner.shopId : undefined,
      limit: 100,
    }).catch(() => []);
    return NextResponse.json({ messages }, { headers: { "Cache-Control": "no-store" } });
  }
  return NextResponse.json(getMessagingProviderStatus(), {
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(request: Request) {
  try {
    const state = await readMarketplace();
    const owner = await getAuthenticatedOwner(state);
    const admin = await getAdminSession().catch(() => null);

    if (!owner && (!admin || admin.user.aal !== "aal2")) {
      return NextResponse.json(
        { error: "Sign in as a Shop Owner (/partner) or Admin (/admin) to send messages." },
        { status: 401 }
      );
    }

    const body = (await request.json()) as {
      action?: "send_test_message" | "send_offer_blast";
      channel?: MessagingChannel;
      phone?: string;
      audience?: "all" | "repeat" | "vip";
      message?: string;
      couponCode?: string;
      title?: string;
    };

    const channel: MessagingChannel = body.channel === "sms" ? "sms" : "whatsapp";

    if (body.action === "send_test_message") {
      const phone = String(body.phone || "");
      const text =
        String(body.message || "").trim() ||
        "Test message from Fisso! Your WhatsApp/SMS gateway is connected and working.";
      const res = await sendWhatsAppOrSmsMessage({ channel, toPhone: phone, message: text });
      await saveNeonMessage({
        id: `msg_${crypto.randomUUID()}`,
        shopId: owner?.shopId,
        channel,
        direction: "outbound",
        recipientPhone10: phone,
        body: text,
        status: res.ok ? (res.mode === "live" ? "sent" : "queued_link") : "failed",
        provider: res.provider,
      }).catch(() => {});
      return NextResponse.json(res);
    }

    if (body.action === "send_offer_blast") {
      const msg = String(body.message || "").trim();
      if (msg.length < 5) {
        return NextResponse.json({ error: "Write a short offer message (min 5 chars)." }, { status: 400 });
      }

      const shop = owner ? state.shops.find((s) => s.id === owner.shopId) : undefined;
      const shopOrders = owner ? state.orders.filter((o) => o.shopId === owner.shopId) : state.orders;

      // Deduplicate customers by 10-digit Indian mobile number
      const byPhone = new Map<string, { name: string; phone10: string; count: number }>();
      for (const o of shopOrders) {
        const p10 = extractIndian10Digits(o.customerPhone);
        if (!p10 || p10.length !== 10) continue;
        const cur = byPhone.get(p10) || { name: o.customerName, phone10: p10, count: 0 };
        cur.count += 1;
        cur.name = o.customerName || cur.name;
        byPhone.set(p10, cur);
      }

      const optedOut = await listOptedOutPhones().catch(() => new Set<string>());
      const aud = body.audience || "all";
      const targets = Array.from(byPhone.values())
        .filter((c) => !optedOut.has(c.phone10))
        .filter((c) =>
          aud === "vip" ? c.count >= 5 : aud === "repeat" ? c.count >= 2 : true
        );

      const shopUrl = shop ? `${LIVE_SITE_URL}/s/${shop.slug}` : LIVE_SITE_URL;
      const templateName = process.env.WHATSAPP_TEMPLATE_OFFER?.trim() || undefined;
      const results = [];
      let liveSent = 0;
      let fallbackLinks = 0;

      for (const c of targets.slice(0, 50)) {
        const personalized = `${msg.replace(/\{\{name\}\}/gi, c.name)}\n\n${
          body.couponCode ? `Use Code: *${body.couponCode.toUpperCase()}*\n` : ""
        }Order fresh now: ${shopUrl}\n\nReply STOP to opt out.`;

        const sendRes = await sendWhatsAppOrSmsMessage({
          channel,
          toPhone: c.phone10,
          message: personalized,
          templateName: channel === "whatsapp" ? templateName : undefined,
          templateParams: templateName ? [c.name, msg, shopUrl] : undefined,
        });

        if (sendRes.mode === "live" && sendRes.ok) liveSent += 1;
        else fallbackLinks += 1;

        await saveNeonMessage({
          id: `msg_${crypto.randomUUID()}`,
          shopId: owner?.shopId,
          channel,
          direction: "outbound",
          recipientPhone10: c.phone10,
          recipientName: c.name,
          body: personalized,
          status: sendRes.ok ? (sendRes.mode === "live" ? "sent" : "queued_link") : "failed",
          provider: sendRes.provider,
        }).catch(() => {});

        results.push({
          name: c.name,
          phoneMasked: `+91 ••••• •${c.phone10.slice(-4)}`,
          orderCount: c.count,
          mode: sendRes.mode,
          ok: sendRes.ok,
          provider: sendRes.provider,
          waLink: sendRes.waLink,
        });
      }

      return NextResponse.json({
        ok: true,
        channel,
        audience: aud,
        totalRecipients: targets.length,
        liveSent,
        fallbackLinks,
        broadcastCopyText: `${msg}${body.couponCode ? `\nUse Code: *${body.couponCode.toUpperCase()}*` : ""}\nOrder fresh now: ${shopUrl}`,
        results,
      });
    }

    return NextResponse.json({ error: "Invalid messaging action." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Messaging request failed." }, { status: 500 });
  }
}
