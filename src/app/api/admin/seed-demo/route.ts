import { NextResponse } from "next/server";
import { requireAdmin, writeAuditLog } from "@/lib/admin-auth";
import { seedDemoOpsData } from "@/lib/admin-seed";

export async function POST(request: Request) {
  const auth = await requireAdmin(request, "settings", "update");
  if (!auth.ok) return auth.response;

  if (!["super_admin", "admin"].includes(auth.user.role)) {
    return NextResponse.json({ error: "Only super_admin or admin can seed demo ops data." }, { status: 403 });
  }

  const res = await seedDemoOpsData();
  await writeAuditLog({
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: "seed_demo_ops_data",
    resource: "settings",
    entityId: "coimbatore-demo-ops",
    newValue: res.seeded,
    reason: "Idempotent Coimbatore demo ops seed (is_demo = true)",
    ipAddress: auth.ip,
    userAgent: auth.userAgent,
  });

  return NextResponse.json({ ok: true, ...res });
}
