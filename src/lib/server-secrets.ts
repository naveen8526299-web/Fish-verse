import crypto from "node:crypto";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";

export const DEVICE_COOKIE_NAME = "fv_device";

const globalForSecrets = globalThis as typeof globalThis & {
  __fissoDevFallbackSecret?: string;
};

/**
 * Resolves a server signing secret from environment variables without any
 * static hardcoded string literal in production.
 * In development (non-prod), generates one ephemeral CSPRNG secret per process.
 */
export function resolveServerSecret(purpose: string, candidates: Array<string | undefined>): string {
  const configured = candidates.map((c) => (c || "").trim()).find((c) => c.length > 0);
  if (configured) {
    return crypto.createHash("sha256").update(`${purpose}:${configured}`).digest("hex");
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      `Missing server signing secret for "${purpose}". Configure CUSTOMER_SESSION_SECRET / OWNER_SESSION_SECRET / DATABASE_URL in environment variables.`
    );
  }
  if (!globalForSecrets.__fissoDevFallbackSecret) {
    globalForSecrets.__fissoDevFallbackSecret = crypto.randomBytes(32).toString("hex");
  }
  return crypto
    .createHash("sha256")
    .update(`${purpose}:${globalForSecrets.__fissoDevFallbackSecret}`)
    .digest("hex");
}

function signDeviceId(deviceId: string): string {
  const secret = resolveServerSecret("device-cookie", [
    process.env.CUSTOMER_SESSION_SECRET,
    process.env.OWNER_SESSION_SECRET,
    process.env.ADMIN_SESSION_SECRET,
    process.env.DATABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
  ]);
  return crypto.createHmac("sha256", secret).update(deviceId).digest("base64url");
}

export function verifySignedDeviceCookie(rawCookie: string | undefined): string | null {
  if (!rawCookie) return null;
  const dot = rawCookie.lastIndexOf(".");
  if (dot <= 0) return null;
  const id = rawCookie.slice(0, dot);
  const sig = rawCookie.slice(dot + 1);
  if (!id || !sig || id.length > 128) return null;
  const expected = signDeviceId(id);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  return id;
}

export async function getVerifiedDeviceId(): Promise<string | null> {
  try {
    const store = await cookies();
    return verifySignedDeviceCookie(store.get(DEVICE_COOKIE_NAME)?.value);
  } catch {
    return null;
  }
}

export function attachSignedDeviceCookie(res: NextResponse, deviceId: string): void {
  const safeId = deviceId.trim().slice(0, 128);
  if (!safeId) return;
  const token = `${safeId}.${signDeviceId(safeId)}`;
  res.cookies.set(DEVICE_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 180,
  });
}
