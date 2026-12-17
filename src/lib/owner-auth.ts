import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import type { MarketplaceState, OwnerAccount } from "./marketplace-types";

export const OWNER_COOKIE_NAME = "fv_owner_id";

export async function getAuthenticatedOwner(
  state: MarketplaceState
): Promise<OwnerAccount | null> {
  const cookieStore = await cookies();
  const ownerId = cookieStore.get(OWNER_COOKIE_NAME)?.value;
  if (!ownerId) return null;
  return state.owners.find((o) => o.id === ownerId) || null;
}

export async function requireOwnerForShop(
  state: MarketplaceState,
  targetShopId?: string
): Promise<
  | { ok: true; owner: OwnerAccount }
  | { ok: false; response: NextResponse }
> {
  const owner = await getAuthenticatedOwner(state);
  if (!owner) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Authentication required. Please sign in as a shop owner at /owner." },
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
            "Forbidden: your owner account belongs to another shop and cannot access or modify this shop's data.",
        },
        { status: 403 }
      ),
    };
  }
  return { ok: true, owner };
}
