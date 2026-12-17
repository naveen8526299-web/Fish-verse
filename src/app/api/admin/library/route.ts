import { NextResponse } from "next/server";
import { readMarketplace, writeMarketplace } from "@/lib/marketplace";

export async function GET() {
  const state = await readMarketplace();
  return NextResponse.json(
    {
      fishLibrary: state.fishLibrary,
      pendingCount: state.fishLibrary.filter((f) => f.status === "PENDING").length,
      approvedCount: state.fishLibrary.filter((f) => f.status === "APPROVED").length,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const action = String(body.action || "");
    const libraryItemId = String(body.libraryItemId || "").trim();
    if (!libraryItemId || (action !== "approve" && action !== "reject")) {
      return NextResponse.json(
        { error: "Valid libraryItemId and action ('approve' | 'reject') required." },
        { status: 400 }
      );
    }

    const state = await readMarketplace();
    const target = state.fishLibrary.find((f) => f.id === libraryItemId);
    if (!target) {
      return NextResponse.json({ error: "Library submission not found." }, { status: 404 });
    }

    const nextStatus = action === "approve" ? "APPROVED" : "REJECTED";
    const saved = await writeMarketplace({
      ...state,
      fishLibrary: state.fishLibrary.map((f) =>
        f.id === libraryItemId ? { ...f, status: nextStatus } : f
      ),
      products: state.products.map((p) =>
        p.libraryItemId === libraryItemId
          ? { ...p, libraryApprovalStatus: nextStatus }
          : p
      ),
    });

    return NextResponse.json({
      fishLibrary: saved.fishLibrary,
      pendingCount: saved.fishLibrary.filter((f) => f.status === "PENDING").length,
      approvedCount: saved.fishLibrary.filter((f) => f.status === "APPROVED").length,
    });
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }
}
