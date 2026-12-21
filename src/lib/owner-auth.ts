import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import type { MarketplaceState, OwnerAccount, StaffRole } from "./marketplace-types";

export const OWNER_COOKIE_NAME = "fv_owner_id";

function getOwnerCookieSecret(): string {
  const material =
    process.env.OWNER_SESSION_SECRET ||
    process.env.CUSTOMER_SESSION_SECRET ||
    process.env.ADMIN_SESSION_SECRET ||
    process.env.DATABASE_URL ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "fisso-local-owner-cookie-secret";
  return crypto.createHash("sha256").update(`owner-session:${material}`).digest("hex");
}

function signAccountId(accountId: string): string {
  return crypto
    .createHmac("sha256", getOwnerCookieSecret())
    .update(accountId)
    .digest("base64url");
}

export function encodeOwnerSessionToken(accountId: string): string {
  return `${accountId}.${signAccountId(accountId)}`;
}

export function verifyOwnerSessionToken(rawCookie: string | undefined): string | null {
  if (!rawCookie) return null;
  const dot = rawCookie.lastIndexOf(".");
  if (dot <= 0) return null;
  const accountId = rawCookie.slice(0, dot);
  const sig = rawCookie.slice(dot + 1);
  if (!accountId || !sig) return null;
  const expected = signAccountId(accountId);
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  return accountId;
}

export function attachOwnerSessionCookie(res: NextResponse, accountId: string): void {
  res.cookies.set(OWNER_COOKIE_NAME, encodeOwnerSessionToken(accountId), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function getAuthenticatedOwner(
  state: MarketplaceState
): Promise<(OwnerAccount & { role: StaffRole }) | null> {
  const cookieStore = await cookies();
  const accountId = verifyOwnerSessionToken(cookieStore.get(OWNER_COOKIE_NAME)?.value);
  if (!accountId) return null;

  const owner = state.owners.find((o) => o.id === accountId);
  if (owner) {
    return { ...owner, role: owner.role || "OWNER" };
  }

  const staff = (state.staffMembers || []).find((s) => s.id === accountId && s.active);
  if (staff) {
    return {
      id: staff.id,
      shopId: staff.shopId,
      name: staff.name,
      email: staff.email,
      passwordHash: staff.passwordHash,
      role: staff.role,
    };
  }

  return null;
}

export async function requireOwnerForShop(
  state: MarketplaceState,
  targetShopId?: string,
  allowedRoles?: StaffRole[]
): Promise<
  | { ok: true; owner: OwnerAccount & { role: StaffRole } }
  | { ok: false; response: NextResponse }
> {
  const owner = await getAuthenticatedOwner(state);
  if (!owner) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Authentication required. Please sign in at /owner." },
        { status: 401 }
      ),
    };
  }
  if (targetShopId && owner.shopId !== targetShopId) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error:
            "Forbidden: your account belongs to another shop and cannot access or modify this shop's data.",
        },
        { status: 403 }
      ),
    };
  }
  if (allowedRoles && !allowedRoles.includes(owner.role)) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: `Permission denied for role ${owner.role}. Ask your Shop Owner or Manager.`,
        },
        { status: 403 }
      ),
    };
  }
  return { ok: true, owner };
}
