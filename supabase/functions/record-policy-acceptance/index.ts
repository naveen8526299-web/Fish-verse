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
    const admin = createClient(supabaseUrl, serviceKey);

    let userId: string | null = null;
    if (authHeader.startsWith("Bearer ")) {
      const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } });
      const { data } = await userClient.auth.getUser();
      userId = data.user?.id ?? null;
    }

    const body = await req.json();
    const docKey = String(body.doc_key || "");
    const version = String(body.version || "1.0.0");
    const language = body.language === "ta" ? "ta" : "en";
    const readScrollCompleted = Boolean(body.read_scroll_completed);
    const readDurationSeconds = Math.max(0, Math.round(Number(body.read_duration_seconds || 0)));
    const checkboxConfirmed = Boolean(body.checkbox_confirmed);
    const age18Confirmed = Boolean(body.age_18_confirmed);
    const guestSessionId = body.guest_session_id ? String(body.guest_session_id).slice(0, 128) : null;

    if (!docKey || !checkboxConfirmed || !readScrollCompleted) {
      return new Response(
        JSON.stringify({ error: "Scroll completion and affirmative checkbox confirmation are required." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const ip = (req.headers.get("x-forwarded-for") || "unknown").split(",")[0].trim();
    const ua = (req.headers.get("user-agent") || "unknown").slice(0, 300);

    const { data, error } = await admin
      .from("policy_acceptances")
      .insert({
        user_id: userId,
        guest_session_id: guestSessionId,
        order_id: body.order_id || null,
        shop_id: body.shop_id || null,
        doc_key: docKey,
        version,
        language,
        read_scroll_completed: readScrollCompleted,
        read_duration_seconds: readDurationSeconds,
        checkbox_confirmed: checkboxConfirmed,
        age_18_confirmed: age18Confirmed,
        ip_address: ip,
        user_agent: ua,
      })
      .select()
      .single();

    if (error) throw error;
    return new Response(JSON.stringify({ ok: true, acceptance: data }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
