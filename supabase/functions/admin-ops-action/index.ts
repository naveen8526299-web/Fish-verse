// Supabase Edge Function: admin-ops-action
// Executes audited mutations: shop approve/reject/suspend, order cancel/refund, customer block, PII reveal.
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

  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!jwt) return Response.json({ error: "Missing JWT" }, { status: 401, headers: cors });
  if (decodeJwtAal(jwt) !== "aal2") {
    return Response.json({ error: "2FA (AAL2) required" }, { status: 403, headers: cors });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
  );

  const { data: userRes, error: authErr } = await supabase.auth.getUser(jwt);
  if (authErr || !userRes?.user) {
    return Response.json({ error: "Unauthorized" }, { status: 401, headers: cors });
  }
  const actorId = userRes.user.id;
  const body = await req.json();
  const { resource, action, entity_id, reason, payload } = body;

  const permAction = action === "reveal_pii" ? "unmask_pii" : "update";
  const { data: allowed } = await supabase.rpc("has_admin_permission", {
    _user_id: actorId,
    _resource: resource,
    _action: permAction,
  });

  if (!allowed) {
    return Response.json({ error: `Permission denied for ${resource}:${permAction}` }, { status: 403, headers: cors });
  }

  const { data: roleRow } = await supabase.from("user_roles").select("role").eq("user_id", actorId).maybeSingle();
  let result: unknown = null;

  if (resource === "shops" && ["approve", "reject", "suspend"].includes(action)) {
    const nextStatus = action === "approve" ? "active" : action === "reject" ? "rejected" : "suspended";
    const { data } = await supabase.from("shops").update({ status: nextStatus, admin_notes: reason ?? null }).eq("id", entity_id).select().single();
    result = data;
  } else if (resource === "orders" && action === "cancel") {
    const { data } = await supabase.from("orders").update({ order_status: "cancelled", cancellation_reason: reason ?? "Cancelled by admin" }).eq("id", entity_id).select().single();
    result = data;
  } else if (resource === "customers" && action === "block") {
    const { data } = await supabase.from("profiles").update({ is_blocked: true, blocked_reason: reason ?? "Policy violation" }).eq("id", entity_id).select().single();
    result = data;
  } else if (resource === "orders" && action === "reveal_pii") {
    const { data } = await supabase.from("orders").select("id, invoice_no, customer_name, customer_phone, delivery_address, landmark, pincode").eq("id", entity_id).single();
    result = data;
  }

  await supabase.from("admin_audit_logs").insert({
    actor_user_id: actorId,
    actor_role: roleRow?.role ?? "unknown",
    action: `${resource}_${action}`,
    resource,
    entity_id: String(entity_id ?? ""),
    new_value: payload ?? { action },
    reason: reason ?? null,
    ip_address: req.headers.get("x-forwarded-for") ?? "unknown",
    user_agent: req.headers.get("user-agent") ?? "unknown",
  });

  return Response.json({ ok: true, result }, { headers: cors });
});
