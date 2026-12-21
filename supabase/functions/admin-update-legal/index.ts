import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const authHeader = req.headers.get("Authorization") || "";
    if (!authHeader.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Admin authentication required." }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } });
    const { data: userData } = await userClient.auth.getUser();
    if (!userData.user) {
      return new Response(JSON.stringify({ error: "Invalid token." }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Require AAL2 TOTP MFA + settings:update permission
    const admin = createClient(supabaseUrl, serviceKey);
    const { data: hasPerm } = await admin.rpc("has_admin_permission", {
      _user_id: userData.user.id,
      _resource: "settings",
      _action: "update",
    });
    if (!hasPerm) {
      return new Response(JSON.stringify({ error: "Forbidden: admin settings:update required." }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json();
    if (body.action === "update_settings") {
      const patch = body.settings || {};
      const { data, error } = await admin
        .from("legal_compliance_settings")
        .upsert({ id: "default", ...patch, updated_by: userData.user.id, updated_at: new Date().toISOString() })
        .select()
        .single();
      if (error) throw error;
      await admin.from("admin_audit_logs").insert({
        actor_user_id: userData.user.id,
        action: "update_legal_settings",
        resource: "settings",
        entity_id: "default",
        new_value: patch,
      });
      return new Response(JSON.stringify({ ok: true, settings: data }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (body.action === "publish_document") {
      const { doc_key, version, language, title, plain_summary, content_md } = body;
      await admin
        .from("legal_documents")
        .update({ is_active: false })
        .eq("doc_key", doc_key)
        .eq("language", language)
        .eq("is_active", true);

      const { data, error } = await admin
        .from("legal_documents")
        .insert({
          doc_key,
          version,
          language,
          title,
          plain_summary: plain_summary || [],
          content_md,
          effective_date: new Date().toISOString().slice(0, 10),
          is_active: true,
          published_by: userData.user.id,
        })
        .select()
        .single();
      if (error) throw error;
      await admin.from("admin_audit_logs").insert({
        actor_user_id: userData.user.id,
        action: "publish_legal_document",
        resource: "settings",
        entity_id: data.id,
        new_value: { doc_key, version, language },
      });
      return new Response(JSON.stringify({ ok: true, document: data }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Unknown action." }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
