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
      return new Response(JSON.stringify({ error: "Authentication required." }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } });
    const { data: userData } = await userClient.auth.getUser();
    if (!userData.user) {
      return new Response(JSON.stringify({ error: "Invalid session." }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json();
    const requestType = String(body.request_type || "access_export");
    const valid = ["access_export", "correction", "erasure", "consent_withdrawal", "nominee_update"];
    if (!valid.includes(requestType)) {
      return new Response(JSON.stringify({ error: "Invalid request_type." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const ticketNo = `DPR-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const admin = createClient(supabaseUrl, serviceKey);
    const { data, error } = await admin
      .from("data_principal_requests")
      .insert({
        ticket_no: ticketNo,
        user_id: userData.user.id,
        request_type: requestType,
        details: body.details ? String(body.details).slice(0, 1500) : null,
        status: "received",
      })
      .select()
      .single();

    if (error) throw error;
    return new Response(JSON.stringify({ ok: true, request: data }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
