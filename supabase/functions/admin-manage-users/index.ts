// Supabase Edge Function: admin-manage-users
// Strictly super_admin-only + AAL2 MFA verified. Writes immutable admin_audit_logs.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function decodeJwtAal(token: string): string | null {
  try {
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return payload.aal ?? null;
  } catch {
    return null;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

  const authHeader = req.headers.get("Authorization") ?? "";
  const jwt = authHeader.replace(/^Bearer\s+/i, "");
  if (!jwt) return Response.json({ error: "Missing JWT" }, { status: 401, headers: cors });

  if (decodeJwtAal(jwt) !== "aal2") {
    return Response.json({ error: "2FA (AAL2) required" }, { status: 403, headers: cors });
  }

  const adminClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
  );

  const { data: userRes, error: authErr } = await adminClient.auth.getUser(jwt);
  if (authErr || !userRes?.user) {
    return Response.json({ error: "Unauthorized" }, { status: 401, headers: cors });
  }

  const { data: callerRole } = await adminClient
    .from("user_roles")
    .select("role")
    .eq("user_id", userRes.user.id)
    .maybeSingle();

  if (callerRole?.role !== "super_admin") {
    return Response.json({ error: "Only super_admin can manage admin accounts" }, { status: 403, headers: cors });
  }

  const body = await req.json();
  const action = String(body.action ?? "");

  if (action === "invite") {
    const { data: invited, error } = await adminClient.auth.admin.inviteUserByEmail(body.email);
    if (error || !invited.user) {
      return Response.json({ error: error?.message ?? "Invite failed" }, { status: 400, headers: cors });
    }
    await adminClient.from("user_roles").upsert({
      user_id: invited.user.id,
      role: body.role,
      created_by: userRes.user.id,
    });
    await adminClient.from("admin_audit_logs").insert({
      actor_user_id: userRes.user.id,
      actor_role: "super_admin",
      action: "admin_invite",
      resource: "admin_users",
      entity_id: invited.user.id,
      new_value: { email: body.email, role: body.role },
      reason: body.reason ?? null,
    });
    return Response.json({ ok: true, user_id: invited.user.id }, { headers: cors });
  }

  if (action === "change_role") {
    await adminClient.from("user_roles").upsert({
      user_id: body.user_id,
      role: body.role,
      created_by: userRes.user.id,
    });
    await adminClient.from("admin_audit_logs").insert({
      actor_user_id: userRes.user.id,
      actor_role: "super_admin",
      action: "admin_role_change",
      resource: "admin_users",
      entity_id: body.user_id,
      new_value: { role: body.role },
      reason: body.reason ?? null,
    });
    return Response.json({ ok: true }, { headers: cors });
  }

  return Response.json({ error: "Unsupported action" }, { status: 400, headers: cors });
});
