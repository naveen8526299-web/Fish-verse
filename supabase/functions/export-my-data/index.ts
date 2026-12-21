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
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData.user) {
      return new Response(JSON.stringify({ error: "Invalid session." }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const uid = userData.user.id;
    const admin = createClient(supabaseUrl, serviceKey);
    const [profile, addresses, orders, reviews, acceptances, consents, dprs, grievances] = await Promise.all([
      admin.from("profiles").select("*").eq("id", uid).maybeSingle(),
      admin.from("customer_addresses").select("*").eq("user_id", uid),
      admin.from("orders").select("*").eq("customer_id", uid),
      admin.from("reviews").select("*").eq("customer_id", uid),
      admin.from("policy_acceptances").select("*").eq("user_id", uid),
      admin.from("user_consent_logs").select("*").eq("user_id", uid),
      admin.from("data_principal_requests").select("*").eq("user_id", uid),
      admin.from("grievance_tickets").select("*").eq("user_id", uid),
    ]);

    return new Response(
      JSON.stringify({
        exported_at: new Date().toISOString(),
        operator: "VABNEX Innovations (FissoFish)",
        user: { id: uid, email: userData.user.email },
        profile: profile.data,
        addresses: addresses.data || [],
        orders: orders.data || [],
        reviews: reviews.data || [],
        policy_acceptances: acceptances.data || [],
        consent_logs: consents.data || [],
        data_principal_requests: dprs.data || [],
        grievance_tickets: grievances.data || [],
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
