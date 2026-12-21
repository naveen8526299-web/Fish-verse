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
    // Honeypot anti-spam check
    if (body.website_url && String(body.website_url).trim().length > 0) {
      return new Response(JSON.stringify({ error: "Spam detected." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const customerName = String(body.customer_name || "").trim();
    const description = String(body.description || "").trim();
    const category = String(body.category || "other");
    if (customerName.length < 2 || description.length < 10) {
      return new Response(
        JSON.stringify({ error: "Name and a description of at least 10 characters are required." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const year = new Date().getFullYear();
    const rand = String(Math.floor(1000 + Math.random() * 9000));
    const ticketNo = `GRV-${year}-${rand}`;
    const now = new Date();
    const ackDueAt = new Date(now.getTime() + 48 * 60 * 60 * 1000).toISOString();
    const resolveDueAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString();

    const { data, error } = await admin
      .from("grievance_tickets")
      .insert({
        ticket_no: ticketNo,
        user_id: userId,
        customer_name: customerName,
        customer_email: body.customer_email ? String(body.customer_email).trim() : null,
        customer_phone: body.customer_phone ? String(body.customer_phone).trim() : null,
        order_id: body.order_id || null,
        shop_id: body.shop_id || null,
        category,
        description,
        evidence_path: body.evidence_path || null,
        recorded_copy_sent_at: now.toISOString(),
        status: "open",
        ack_due_at: ackDueAt,
        resolve_due_at: resolveDueAt,
      })
      .select()
      .single();

    if (error) throw error;
    return new Response(JSON.stringify({ ok: true, ticket: data }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
