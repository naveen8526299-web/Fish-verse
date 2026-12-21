import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { readMarketplace } from "@/lib/marketplace";
import type { CapacityMetrics } from "@/lib/marketplace-types";
import { getNeonScaleCounts, isNeonConfigured } from "@/lib/neon-db";
import { getSupabaseAdmin } from "@/lib/supabase-storage";

export async function GET(request: Request) {
  const auth = await requireAdmin(request, "overview", "view");
  if (!auth.ok) return auth.response;

  const [state, neonCounts] = await Promise.all([
    readMarketplace(),
    isNeonConfigured() ? getNeonScaleCounts().catch(() => null) : Promise.resolve(null),
  ]);

  const storageBackend: CapacityMetrics["storageBackend"] = getSupabaseAdmin()
    ? "supabase"
    : isNeonConfigured()
    ? "neon-postgres"
    : "local";

  const staffList = state.staffMembers || [];
  const metrics: CapacityMetrics = {
    customersCount: neonCounts?.customersCount ?? 0,
    ordersIndexedCount: Math.max(neonCounts?.ordersIndexedCount ?? 0, state.orders.length),
    addressesIndexedCount: Math.max(
      neonCounts?.addressesIndexedCount ?? 0,
      state.addresses.length
    ),
    shopsCount: state.shops.length,
    ownersCount: state.owners.length,
    staffMembersCount: staffList.length,
    activeStaffCount: staffList.filter((s) => s.active).length,
    productsCount: state.products.length,
    mediaAssetsCount: neonCounts?.mediaAssetsCount ?? 0,
    mediaTotalBytes: neonCounts?.mediaTotalBytes ?? 0,
    storageBackend,
    concurrencyMode: isNeonConfigured() ? "pg-optimistic-cas" : "local-queue",
    stateVersion: neonCounts?.stateVersion ?? 1,
  };

  return NextResponse.json(metrics, { headers: { "Cache-Control": "no-store" } });
}
