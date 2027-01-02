const DEFAULT_SITE = "https://fissofish.in";

/**
 * Normalizes a referral code safely (uppercase alphanumeric, 4–20 chars).
 */
export function sanitizeReferralCode(raw: string | null | undefined): string {
  if (!raw) return "";
  const cleaned = String(raw).trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  return cleaned.length >= 4 && cleaned.length <= 20 ? cleaned : "";
}

export function buildReferralShareUrl(code: string, siteUrl = DEFAULT_SITE): string {
  const safe = sanitizeReferralCode(code);
  if (!safe) return siteUrl;
  return `${siteUrl.replace(/\/+$/, "")}/ref/${encodeURIComponent(safe)}`;
}

export function buildReferralWhatsAppUrl(code: string, siteUrl = DEFAULT_SITE): string {
  const safe = sanitizeReferralCode(code);
  const url = buildReferralShareUrl(safe, siteUrl);
  const text = safe
    ? `Order fresh fish, chicken, mutton & eggs on FissoFish! Use my referral link (${safe}) so we both earn rewards after your first delivered order: ${url}`
    : `Discover fresh local food shops on FissoFish: ${siteUrl}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
