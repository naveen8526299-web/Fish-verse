/**
 * Shared HTML escaping & URL sanitization helpers to prevent stored/reflected XSS
 * in printable invoices, cutting slips, and dynamic external links.
 */
export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Allows only safe https:// (or relative /) URLs.
 * Blocks javascript:, data:, vbscript:, and unknown schemes.
 */
export function sanitizeHttpsUrl(raw: unknown): string {
  const value = String(raw ?? "").trim();
  if (!value) return "";
  if (value.startsWith("/") && !value.startsWith("//")) return value;
  try {
    const parsed = new URL(value);
    if (parsed.protocol === "https:") return parsed.toString();
    return "";
  } catch {
    return "";
  }
}
