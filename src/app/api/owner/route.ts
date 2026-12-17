import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  hashPassword,
  MarketplaceShop,
  readMarketplace,
  writeMarketplace,
} from "@/lib/marketplace";

const COOKIE_NAME = "fv_owner_id";

export async function GET() {
  const cookieStore = await cookies();
  const ownerId = cookieStore.get(COOKIE_NAME)?.value;
  const state = await readMarketplace();

  if (!ownerId) {
    return NextResponse.json({ owner: null });
  }

  const owner = state.owners.find((o) => o.id === ownerId);
  if (!owner) {
    return NextResponse.json({ owner: null });
  }

  return NextResponse.json({
    owner: {
      id: owner.id,
      shopId: owner.shopId,
      name: owner.name,
      email: owner.email,
    },
  });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const state = await readMarketplace();
    const action = String(body.action || "");

    if (action === "logout") {
      const res = NextResponse.json({ owner: null });
      res.cookies.delete(COOKIE_NAME);
      return res;
    }

    if (action === "demo_login") {
      const demoOwner = state.owners[0];
      if (!demoOwner) {
        return NextResponse.json({ error: "No demo owner found." }, { status: 404 });
      }
      const res = NextResponse.json({
        owner: {
          id: demoOwner.id,
          shopId: demoOwner.shopId,
          name: demoOwner.name,
          email: demoOwner.email,
        },
      });
      res.cookies.set(COOKIE_NAME, demoOwner.id, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
      });
      return res;
    }

    if (action === "login") {
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");
      const owner = state.owners.find(
        (o) => o.email.toLowerCase() === email && o.passwordHash === hashPassword(password)
      );
      if (!owner) {
        return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
      }
      const res = NextResponse.json({
        owner: {
          id: owner.id,
          shopId: owner.shopId,
          name: owner.name,
          email: owner.email,
        },
      });
      res.cookies.set(COOKIE_NAME, owner.id, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
      });
      return res;
    }

    if (action === "signup") {
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");
      const ownerName = String(body.name || "").trim();
      const shopName = String(body.shopName || "").trim();
      if (!email || password.length < 6 || !ownerName || !shopName) {
        return NextResponse.json(
          { error: "Name, shop name, email, and 6+ char password are required." },
          { status: 400 }
        );
      }
      if (state.owners.some((o) => o.email.toLowerCase() === email)) {
        return NextResponse.json(
          { error: "An owner account with this email already exists." },
          { status: 409 }
        );
      }

      const shopId = crypto.randomUUID();
      const slug =
        shopName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "") || `shop-${Date.now()}`;

      const newShop: MarketplaceShop = {
        id: shopId,
        slug,
        name: shopName,
        tagline: "Fresh catch delivered daily",
        specialty: "Dam Fish • Sea Fish • Hygienic Cut",
        specialistType: "both",
        coverImage: "/images/seer-fish.webp",
        address: String(body.address || "Chennai, Tamil Nadu"),
        landmark: String(body.landmark || "Main Road"),
        city: "Chennai",
        pincode: "600090",
        lat: 13.012,
        lng: 80.245,
        mapsUrl: "https://maps.google.com/?q=13.012,80.245",
        phone: String(body.phone || "+91 98400 12345"),
        whatsapp: "919840012345",
        fssaiNumber: "12426008009901",
        upiId: `${slug}@okicici`,
        upiPayeeName: shopName,
        upiEnabled: true,
        razorpayEnabled: false,
        razorpayMode: "test",
        codEnabled: true,
        codMaxLimit: 2500,
        accentColor: "#FC8019",
        hours: "6:00 AM – 9:30 PM",
        isOpen: true,
        deliveryEnabled: true,
        isVerified: false,
        isSample: false,
        hourlySlotCap: 12,
        rating: 4.8,
        reviewCount: 1,
        maxDeliveryRadiusKm: 12,
        deliveryBaseFee: 25,
        deliveryPerKmFee: 8,
        freeDeliveryMinBill: 699,
        expressEtaNote: "25–35 mins chill-box delivery",
        slotTimings: "Morning 6–9 AM • Evening 5–8 PM",
      };

      const ownerId = crypto.randomUUID();
      await writeMarketplace({
        ...state,
        shops: [...state.shops, newShop],
        owners: [
          ...state.owners,
          {
            id: ownerId,
            shopId,
            name: ownerName,
            email,
            passwordHash: hashPassword(password),
          },
        ],
      });

      const res = NextResponse.json({
        owner: {
          id: ownerId,
          shopId,
          name: ownerName,
          email,
        },
      });
      res.cookies.set(COOKIE_NAME, ownerId, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
      });
      return res;
    }

    return NextResponse.json({ error: "Unsupported auth action." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Invalid auth payload." }, { status: 400 });
  }
}
