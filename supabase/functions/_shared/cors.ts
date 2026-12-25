// Shared explicit CORS allowlist helper for Supabase Edge Functions
// @ts-nocheck

const PROD_ALLOWED_ORIGINS = new Set([
  "https://fissofish.in",
  "https://www.fissofish.in",
]);

const DEV_ALLOWED_ORIGINS = new Set([
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "http://localhost:5173",
]);

export function resolveAllowedOrigin(req?: Request): string {
  const origin = req?.headers.get("origin")?.trim() || "";
  if (PROD_ALLOWED_ORIGINS.has(origin)) return origin;
  const allowDev = Deno.env.get("ALLOW_DEV_CORS") === "true";
  if (allowDev && DEV_ALLOWED_ORIGINS.has(origin)) return origin;
  return "https://fissofish.in";
}

export function getCorsHeaders(
  req?: Request,
  extraHeaders = ""
): Record<string, string> {
  const baseHeaders = "authorization, x-client-info, apikey, content-type";
  return {
    "Access-Control-Allow-Origin": resolveAllowedOrigin(req),
    "Access-Control-Allow-Headers": extraHeaders
      ? `${baseHeaders}, ${extraHeaders}`
      : baseHeaders,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}
