import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import { readMarketplace } from "@/lib/marketplace";
import { getAuthenticatedOwner } from "@/lib/owner-auth";
import {
  isValidUuid,
  LiveCampaignRecord,
  LiveOrderRecord,
  LivePosTransaction,
  readLiveStore,
  writeLiveStore,
} from "@/lib/store";

async function isOwnerOrAdmin(): Promise<boolean> {
  const state = await readMarketplace();
  const owner = await getAuthenticatedOwner(state);
  if (owner) return true;
  const admin = await getAdminSession().catch(() => null);
  return Boolean(admin && admin.user.aal === "aal2");
}

export async function GET() {
  const [store, privileged] = await Promise.all([readLiveStore(), isOwnerOrAdmin()]);
  return NextResponse.json(
    privileged
      ? store
      : {
          ...store,
          orders: [],
          posTransactions: [],
        },
    {
      headers: {
        "Cache-Control": privileged ? "private, no-store" : "no-store",
      },
    }
  );
}

export async function PATCH(request: Request) {
  if (!(await isOwnerOrAdmin())) {
    return NextResponse.json(
      { error: "Authentication required. Sign in as Shop Owner or Admin to modify storefront settings." },
      { status: 401 }
    );
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const current = await readLiveStore();

    // 1. Update single product rate / stock / availability / image
    if ("productId" in body) {
      const { productId, pricePerKg, stockGrams, available, image } = body;
      if (!isValidUuid(productId)) {
        return NextResponse.json(
          { error: "Invalid productId: expected a valid UUID." },
          { status: 400 }
        );
      }

      const idx = current.products.findIndex((p) => p.id === productId);
      if (idx === -1) {
        return NextResponse.json(
          { error: "Product not found for provided productId." },
          { status: 404 }
        );
      }

      const nextPrice =
        pricePerKg !== undefined ? Number(pricePerKg) : current.products[idx].pricePerKg;
      const nextStock =
        stockGrams !== undefined ? Number(stockGrams) : current.products[idx].stockGrams;

      if (!Number.isFinite(nextPrice) || nextPrice < 0 || nextPrice > 100000) {
        return NextResponse.json(
          { error: "pricePerKg must be a valid non-negative number." },
          { status: 400 }
        );
      }
      if (!Number.isFinite(nextStock) || nextStock < 0 || nextStock > 10000000) {
        return NextResponse.json(
          { error: "stockGrams must be a valid non-negative number." },
          { status: 400 }
        );
      }

      const updatedProducts = [...current.products];
      updatedProducts[idx] = {
        ...updatedProducts[idx],
        pricePerKg: Math.round(nextPrice),
        stockGrams: Math.round(nextStock),
        available: typeof available === "boolean" ? available : updatedProducts[idx].available,
        image:
          typeof image === "string" && (image.startsWith("/images/") || image.startsWith("/api/media/"))
            ? image
            : updatedProducts[idx].image,
      };

      const saved = await writeLiveStore({ ...current, products: updatedProducts });
      return NextResponse.json(saved);
    }

    // 2. Update active offer & poster settings
    if ("offer" in body && typeof body.offer === "object" && body.offer !== null) {
      const o = body.offer as Record<string, unknown>;
      const saved = await writeLiveStore({
        ...current,
        offer: {
          title: typeof o.title === "string" ? o.title : current.offer.title,
          subtitle: typeof o.subtitle === "string" ? o.subtitle : current.offer.subtitle,
          promoCode:
            typeof o.promoCode === "string"
              ? o.promoCode.trim().toUpperCase()
              : current.offer.promoCode,
          discountPercent:
            typeof o.discountPercent === "number" && o.discountPercent >= 0 && o.discountPercent <= 80
              ? Math.round(o.discountPercent)
              : current.offer.discountPercent,
          minOrderINR:
            typeof o.minOrderINR === "number" && o.minOrderINR >= 0
              ? Math.round(o.minOrderINR)
              : current.offer.minOrderINR,
          active: typeof o.active === "boolean" ? o.active : current.offer.active,
        },
      });
      return NextResponse.json(saved);
    }

    // 3. Update store branding
    if ("branding" in body && typeof body.branding === "object" && body.branding !== null) {
      const b = body.branding as Record<string, unknown>;
      const saved = await writeLiveStore({
        ...current,
        branding: {
          ...current.branding,
          name: typeof b.name === "string" && b.name.trim() ? b.name.trim() : current.branding.name,
          branch:
            typeof b.branch === "string" && b.branch.trim()
              ? b.branch.trim()
              : current.branding.branch,
          city: typeof b.city === "string" && b.city.trim() ? b.city.trim() : current.branding.city,
          hours:
            typeof b.hours === "string" && b.hours.trim() ? b.hours.trim() : current.branding.hours,
          phone:
            typeof b.phone === "string" && b.phone.trim() ? b.phone.trim() : current.branding.phone,
        },
      });
      return NextResponse.json(saved);
    }

    // 4. Create persisted storefront order
    if ("newOrder" in body && typeof body.newOrder === "object" && body.newOrder !== null) {
      const ord = body.newOrder as Partial<LiveOrderRecord>;
      if (!ord.id || !ord.itemsSummary || typeof ord.estimatedTotalINR !== "number") {
        return NextResponse.json({ error: "Invalid order payload." }, { status: 400 });
      }
      const nextOrder: LiveOrderRecord = {
        id: String(ord.id),
        customerName: ord.customerName?.trim() || "Walk-in / QR Customer",
        phoneMasked: ord.phoneMasked || "+91 9840• ••000",
        itemsSummary: String(ord.itemsSummary),
        estimatedTotalINR: Math.round(ord.estimatedTotalINR),
        weighingApprovalRequired: Boolean(ord.weighingApprovalRequired),
        weighingApproved: !ord.weighingApprovalRequired,
        fulfillment: ord.fulfillment === "Delivery" ? "Delivery" : "Pickup",
        paymentMethod: String(ord.paymentMethod || "Cash on Pickup"),
        status: ord.weighingApprovalRequired ? "Pending Weighing" : "Ready",
        placedAt: new Date().toLocaleTimeString("en-IN", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };

      const saved = await writeLiveStore({
        ...current,
        orders: [nextOrder, ...current.orders.filter((o) => o.id !== nextOrder.id)].slice(0, 40),
      });
      return NextResponse.json(saved);
    }

    // 5. Approve / update existing order weight
    if ("approveOrderId" in body && typeof body.approveOrderId === "string") {
      const finalAmt =
        typeof body.finalWeightedTotalINR === "number" ? Math.round(body.finalWeightedTotalINR) : undefined;
      const saved = await writeLiveStore({
        ...current,
        orders: current.orders.map((o) =>
          o.id === body.approveOrderId
            ? {
                ...o,
                finalWeightedTotalINR: finalAmt ?? o.finalWeightedTotalINR ?? o.estimatedTotalINR,
                weighingApproved: true,
                status: "Ready",
              }
            : o
        ),
      });
      return NextResponse.json(saved);
    }

    // 6. Save / sync POS transaction (idempotent by txId)
    if ("newPosTx" in body && typeof body.newPosTx === "object" && body.newPosTx !== null) {
      const tx = body.newPosTx as Partial<LivePosTransaction>;
      if (!tx.txId || typeof tx.totalINR !== "number") {
        return NextResponse.json({ error: "Invalid POS transaction." }, { status: 400 });
      }
      const exists = current.posTransactions.some((t) => t.txId === tx.txId);
      if (exists) {
        return NextResponse.json(current);
      }
      const nextTx: LivePosTransaction = {
        txId: String(tx.txId),
        itemsSummary: String(tx.itemsSummary || "Counter Sale"),
        totalINR: Math.round(tx.totalINR),
        method: String(tx.method || "Cash"),
        offlineQueued: Boolean(tx.offlineQueued),
        createdAt:
          tx.createdAt ||
          new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }),
      };
      const saved = await writeLiveStore({
        ...current,
        posTransactions: [nextTx, ...current.posTransactions].slice(0, 50),
      });
      return NextResponse.json(saved);
    }

    // 7. Save or update AI Poster / Video Campaign & optionally push to TV
    if ("saveCampaign" in body && typeof body.saveCampaign === "object" && body.saveCampaign !== null) {
      const c = body.saveCampaign as Partial<LiveCampaignRecord>;
      if (!c.id || !c.headline) {
        return NextResponse.json({ error: "Invalid campaign payload." }, { status: 400 });
      }
      const record: LiveCampaignRecord = {
        id: String(c.id),
        productId: String(c.productId || ""),
        productName: String(c.productName || "Fresh Catch"),
        pricePerKg: Number(c.pricePerKg || 0),
        offerText: String(c.offerText || ""),
        language: c.language || "Tamil + English",
        theme: c.theme || "cyan",
        format: c.format || "Offer Poster",
        headline: String(c.headline),
        subline: String(c.subline || ""),
        voiceScript: String(c.voiceScript || ""),
        imageUrl: String(c.imageUrl || "/images/seer-fish.webp"),
        approved: Boolean(c.approved),
        pushedToTv: Boolean(c.pushedToTv),
        createdAt: c.createdAt || "Just now",
      };

      const nextTv = record.pushedToTv
        ? current.tvDevices.map((d, idx) =>
            idx === 0
              ? {
                  ...d,
                  status: "online" as const,
                  activePlaylist: `${record.headline} (${record.language})`,
                  lastHeartbeat: "Synced just now",
                }
              : d
          )
        : current.tvDevices;

      const saved = await writeLiveStore({
        ...current,
        campaigns: [record, ...current.campaigns.filter((x) => x.id !== record.id)].slice(0, 20),
        tvDevices: nextTv,
      });
      return NextResponse.json(saved);
    }

    // 8. Push playlist to specific TV device
    if ("tvDeviceId" in body && typeof body.tvDeviceId === "string") {
      const playlist = typeof body.playlist === "string" ? body.playlist : undefined;
      const saved = await writeLiveStore({
        ...current,
        tvDevices: current.tvDevices.map((d) =>
          d.id === body.tvDeviceId
            ? {
                ...d,
                status: "online",
                activePlaylist: playlist || d.activePlaylist,
                lastHeartbeat: "Synced just now",
              }
            : d
        ),
      });
      return NextResponse.json(saved);
    }

    return NextResponse.json({ error: "Unsupported update payload." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }
}
