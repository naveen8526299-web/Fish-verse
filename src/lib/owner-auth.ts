import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import type { MarketplaceState, OwnerAccount, StaffRole } from "./marketplace-types";

export const OWNER_COOKIE_NAME = "fv_owner_id";

export async function getAuthenticatedOwner(
  state: MarketplaceState
): Promise<(OwnerAccount & { role: StaffRole }) | null> {
  const cookieStore = await cookies();
  const accountId = cookieStore.get(OWNER_COOKIE_NAME)?.value;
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
