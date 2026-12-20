import { NextResponse } from "next/server";
import { mutateMarketplace, readMarketplace } from "@/lib/marketplace";

export async function GET() {
  const state = await readMarketplace();
  return NextResponse.json(
    {
      shops: state.shops.map((s) => ({
        id: s.id,
        slug: s.slug,
        name: s.name,
        city: s.city,
        pincode: s.pincode,
        phone: s.phone,
        status: s.status || "active",
        isDemo: Boolean(s.isDemo),
        isVerified: Boolean(s.isVerified),
      })),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const shopId = String(body.shopId || "").trim();
    const action = String(body.action || "");
    if (!shopId || !["approve", "reject", "pause", "mark_demo", "mark_real"].includes(action)) {
      return NextResponse.json({ error: "Invalid shopId or action." }, { status: 400 });
    }

    const saved = await mutateMarketplace((latest) => ({
      ...latest,
      shops: latest.shops.map((s) => {
        if (s.id !== shopId) return s;
        if (action === "approve") return { ...s, status: "active", isVerified: true, isOpen: true };
        if (action === "reject") return { ...s, status: "rejected", isOpen: false };
        if (action === "pause") return { ...s, status: "pending", isOpen: false };
        if (action === "mark_demo") return { ...s, isDemo: true };
        if (action === "mark_real") return { ...s, isDemo: false };
        return s;
      }),
    }));

    return NextResponse.json({
      shops: saved.shops.map((s) => ({
        id: s.id,
        slug: s.slug,
        name: s.name,
        city: s.city,
        pincode: s.pincode,
        phone: s.phone,
        status: s.status || "active",
        isDemo: Boolean(s.isDemo),
        isVerified: Boolean(s.isVerified),
      })),
    });
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }
}
