"use client";

import type { ConsentType, LegalLang } from "./legal-data";

export type CookieCategory = "necessary" | "functional" | "analytics" | "marketing";

export interface SavedCookiePrefs {
  deviceId: string;
  decided: boolean;
  policyVersion: string;
  updatedAt: string;
  language: LegalLang;
  categories: {
    necessary: true;
    functional: boolean;
    analytics: boolean;
    marketing: boolean;
  };
}

export const COOKIE_PREFS_KEY = "fisso_cookie_consent_v1";
export const OPEN_COOKIE_MODAL_EVENT = "fisso:open-cookie-settings";
export const CONSENT_CHANGED_EVENT = "fisso:consent-changed";

function generateDeviceId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `dev_${crypto.randomUUID()}`;
  }
  return `dev_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function getSavedCookiePrefs(): SavedCookiePrefs | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(COOKIE_PREFS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedCookiePrefs>;
    if (!parsed.deviceId || !parsed.categories) return null;
    return {
      deviceId: parsed.deviceId,
      decided: Boolean(parsed.decided),
      policyVersion: parsed.policyVersion || "1.0.0",
      updatedAt: parsed.updatedAt || new Date().toISOString(),
      language: parsed.language === "ta" ? "ta" : "en",
      categories: {
        necessary: true,
        functional: Boolean(parsed.categories.functional),
        analytics: Boolean(parsed.categories.analytics),
        marketing: Boolean(parsed.categories.marketing),
      },
    };
  } catch {
    return null;
  }
}

export function getOrCreateDeviceId(): string {
  const existing = getSavedCookiePrefs();
  if (existing?.deviceId) return existing.deviceId;
  const fresh: SavedCookiePrefs = {
    deviceId: generateDeviceId(),
    decided: false,
    policyVersion: "1.0.0",
    updatedAt: new Date().toISOString(),
    language: "en",
    categories: {
      necessary: true,
      functional: false,
      analytics: false,
      marketing: false,
    },
  };
  try {
    window.localStorage.setItem(COOKIE_PREFS_KEY, JSON.stringify(fresh));
  } catch {
    // Ignore storage quota errors
  }
  return fresh.deviceId;
}

/**
 * REAL technical consent guard.
 * Analytics, marketing, and optional functional scripts/keys MUST call this before executing.
 */
export function hasConsent(category: CookieCategory): boolean {
  if (category === "necessary") return true;
  const prefs = getSavedCookiePrefs();
  if (!prefs || !prefs.decided) return false;
  return Boolean(prefs.categories[category]);
}

export function runIfConsented(category: CookieCategory, fn: () => void): boolean {
  if (!hasConsent(category)) return false;
  fn();
  return true;
}

function purgeWithdrawnStorage(categories: SavedCookiePrefs["categories"]) {
  if (typeof window === "undefined") return;
  try {
    if (!categories.functional) {
      window.localStorage.removeItem("fisso_recent_searches");
      window.localStorage.removeItem("fishverse-lang");
    }
    if (!categories.analytics) {
      window.localStorage.removeItem("fisso_analytics_telemetry");
      document.cookie = "fisso_analytics_telemetry=; Max-Age=0; path=/";
    }
    if (!categories.marketing) {
      window.localStorage.removeItem("fisso_campaign_attr");
      document.cookie = "fisso_campaign_attr=; Max-Age=0; path=/";
    }
  } catch {
    // Ignore browser cleanup failure
  }
}

export async function saveCookiePreferences(params: {
  functional: boolean;
  analytics: boolean;
  marketing: boolean;
  language: LegalLang;
  source: "cookie_banner" | "cookie_settings" | "permissions_page";
  policyVersion?: string;
}): Promise<SavedCookiePrefs> {
  const deviceId = getOrCreateDeviceId();
  const next: SavedCookiePrefs = {
    deviceId,
    decided: true,
    policyVersion: params.policyVersion || "1.0.0",
    updatedAt: new Date().toISOString(),
    language: params.language,
    categories: {
      necessary: true,
      functional: params.functional,
      analytics: params.analytics,
      marketing: params.marketing,
    },
  };

  try {
    window.localStorage.setItem(COOKIE_PREFS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }

  // Immediately delete revoked browser storage / cookies
  purgeWithdrawnStorage(next.categories);

  // Dispatch live event so any listeners react immediately
  window.dispatchEvent(new CustomEvent(CONSENT_CHANGED_EVENT, { detail: next }));

  const entries: Array<{ consentType: ConsentType; granted: boolean }> = [
    { consentType: "cookie_necessary", granted: true },
    { consentType: "cookie_functional", granted: next.categories.functional },
    { consentType: "cookie_analytics", granted: next.categories.analytics },
    { consentType: "cookie_marketing", granted: next.categories.marketing },
  ];

  // Persist immutable append-only rows to backend
  await fetch("/api/legal/consent", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      deviceId,
      policyVersion: next.policyVersion,
      source: params.source,
      noticeLanguage: params.language,
      entries,
    }),
  }).catch(() => {});

  return next;
}

export async function logSingleConsent(params: {
  consentType: ConsentType;
  granted: boolean;
  language: LegalLang;
  source: "permissions_page" | "checkout" | "signup" | "partner_onboarding" | "cookie_settings";
  policyVersion?: string;
}): Promise<void> {
  const deviceId = getOrCreateDeviceId();
  await fetch("/api/legal/consent", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      deviceId,
      policyVersion: params.policyVersion || "1.0.0",
      source: params.source,
      noticeLanguage: params.language,
      entries: [{ consentType: params.consentType, granted: params.granted }],
    }),
  }).catch(() => {});
}

export function openCookieSettingsModal(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(OPEN_COOKIE_MODAL_EVENT));
  }
}
