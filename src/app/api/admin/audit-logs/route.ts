import { NextResponse } from "next/server";
import { ensureAdminSchema, getAdminSql } from "@/lib/admin-db";
import { requireAdmin } from "@/lib/admin-auth";

export async function GET(request: Request) {
  const auth = await requireAdmin(request, "audit_logs", "view");
  if (!auth.ok) return auth.response;
  await ensureAdminSchema();
  const sql = getAdminSql();

  const url = new URL(request.url);
  const search = (url.searchParams.get("search") || "").trim().toLowerCase();
  const resource = url.searchParams.get("resource") || "all";
  const action = url.searchParams.get("action") || "all";
  const page = Math.max(1, Number(url.searchParams.get("page") || 1));
  const limit = Math.max(1, Math.min(100, Number(url.searchParams.get("limit") || 25)));
  const offset = (page - 1) * limit;
  const pattern = `%${search}%`;

  const rows = await sql`
    SELECT * FROM admin_audit_logs
    WHERE (${resource} = 'all' OR resource = ${resource})
      AND (${action} = 'all' OR action = ${action})
      AND (${search} = '' OR LOWER(COALESCE(actor_email,'')) LIKE ${pattern} OR LOWER(action) LIKE ${pattern} OR LOWER(COALESCE(entity_id,'')) LIKE ${pattern} OR LOWER(COALESCE(reason,'')) LIKE ${pattern})
    ORDER BY created_at DESC
    LIMIT ${limit} OFFSET ${offset}
  `;
  const countRows = await sql`
    SELECT COUNT(*)::int AS total FROM admin_audit_logs
    WHERE (${resource} = 'all' OR resource = ${resource})
      AND (${action} = 'all' OR action = ${action})
      AND (${search} = '' OR LOWER(COALESCE(actor_email,'')) LIKE ${pattern} OR LOWER(action) LIKE ${pattern} OR LOWER(COALESCE(entity_id,'')) LIKE ${pattern} OR LOWER(COALESCE(reason,'')) LIKE ${pattern})
  `;

  return NextResponse.json({
    items: rows,
    total: Number(countRows[0]?.total || 0),
    page,
    limit,
  });
}
