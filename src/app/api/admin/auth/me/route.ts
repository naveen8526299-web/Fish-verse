import { NextResponse } from "next/server";
import { countAdminUsers, getAdminSession } from "@/lib/admin-auth";

export async function GET() {
  const totalAdmins = await countAdminUsers();
  const sess = await getAdminSession();
  if (!sess) {
    return NextResponse.json(
      { authenticated: false, needsBootstrap: totalAdmins === 0 },
      { headers: { "Cache-Control": "no-store" } }
    );
  }
  return NextResponse.json(
    {
      authenticated: true,
      needsBootstrap: false,
      user: sess.user,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
