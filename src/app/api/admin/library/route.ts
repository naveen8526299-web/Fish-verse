import { NextResponse } from "next/server";
import { requireAdmin, writeAuditLog } from "@/lib/admin-auth";
import { mutateMarketplace, readMarketplace } from "@/lib/marketplace";

export async function GET(request: Request) {
  const auth = await requireAdmin(request, "catalogue", "view");
  if (!auth.ok) return auth.response;

  const state = await readMarketplace();
  return NextResponse.json(
    {
      fishLibrary: state.fishLibrary,
      pendingCount: state.fishLibrary.filter((f) => f.status === "PENDING").length,
      approvedCount: state.fishLibrary.filter((f) => f.status === "APPROVED").length,
    },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}

export async function POST(request: Request) {
  const auth = await requireAdmin(request, "catalogue", "update");
  if (!auth.ok) return auth.response;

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
    const saved = await mutateMarketplace((latest) => ({
      ...latest,
      fishLibrary: latest.fishLibrary.map((f) =>
        f.id === libraryItemId ? { ...f, status: nextStatus } : f
      ),
      products: latest.products.map((p) =>
        p.libraryItemId === libraryItemId
          ? { ...p, libraryApprovalStatus: nextStatus }
          : p
      ),
    }));

    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: `library_${action}`,
      resource: "catalogue",
      entityId: libraryItemId,
      oldValue: { status: target.status },
      newValue: { status: nextStatus },
      reason: typeof body.reason === "string" ? body.reason.slice(0, 300) : null,
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    }).catch(() => {});

    return NextResponse.json({
      fishLibrary: saved.fishLibrary,
      pendingCount: saved.fishLibrary.filter((f) => f.status === "PENDING").length,
      approvedCount: saved.fishLibrary.filter((f) => f.status === "APPROVED").length,
    });
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }
}
