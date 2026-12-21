// Supabase Edge Function: seed-demo-ops-data
// Optional super_admin-only Coimbatore test seed (is_demo = true).
// Zero fake loginable shop owner Auth accounts created.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

function decodeJwtAal(token: string): string | null {
  try {
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return payload.aal ?? null;
  } catch {
    return null;
  }
}

Deno.serve(async (req) => {
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!jwt || decodeJwtAal(jwt) !== "aal2") {
    return Response.json({ error: "Super Admin AAL2 auth required" }, { status: 403 });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
  );

  const { data: userRes } = await supabase.auth.getUser(jwt);
  if (!userRes?.user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const { data: roleRow } = await supabase.from("user_roles").select("role").eq("user_id", userRes.user.id).maybeSingle();
  if (roleRow?.role !== "super_admin") {
    return Response.json({ error: "Only super_admin can run seed-demo-ops-data" }, { status: 403 });
  }

  await supabase.from("fish_catalogue").upsert([
    { name_en: "Vanjaram (Seer Fish)", name_ta: "வஞ்சரம்", category: "Sea", typical_net_yield_pct: 74, nutrition_source: "IFCT 2017", approval_status: "approved", is_demo: true },
    { name_en: "Rohu (Dam Carp)", name_ta: "ரோகு", category: "Dam", typical_net_yield_pct: 68, nutrition_source: "IFCT 2017", approval_status: "approved", is_demo: true },
  ], { onConflict: "id" });

  await supabase.from("shops").insert([
    { name: "Demo Kovai Sea Fresh", area: "Gandhipuram", pincode: "641012", lat: 11.01827, lng: 76.96777, status: "active", is_demo: true },
    { name: "Demo RS Puram Dam Catch", area: "RS Puram", pincode: "641002", lat: 11.0082, lng: 76.9496, status: "pending", is_demo: true },
  ]);

  return Response.json({ ok: true, note: "Coimbatore demo ops rows inserted (is_demo = true, zero auth accounts)." });
});
