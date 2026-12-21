// Supabase Edge Function: redeem-coupon
// Calls atomic PostgreSQL RPC redeem_coupon_atomic to prevent race-condition double usage.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const userClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: authHeader } } }
    );
    const { data: userData } = await userClient.auth.getUser();

    const body = await req.json();
    const { data, error } = await supabase.rpc("redeem_coupon_atomic", {
      _code: String(body.code ?? "").trim(),
      _order_id: body.order_id,
      _user_id: userData?.user?.id ?? null,
      _customer_phone: String(body.customer_phone ?? "").replace(/\D/g, "").slice(-10),
      _order_total: Number(body.order_total ?? 0),
      _area: body.area ?? null,
    });

    if (error) {
      return Response.json({ ok: false, error: error.message }, { status: 400, headers: cors });
    }
    return Response.json(data, { status: data?.ok ? 200 : 409, headers: cors });
  } catch {
    return Response.json({ ok: false, error: "Invalid request" }, { status: 400, headers: cors });
  }
});
