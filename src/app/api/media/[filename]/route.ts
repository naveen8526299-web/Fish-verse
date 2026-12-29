import fs from "node:fs/promises";
import path from "node:path";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import {
  CUSTOMER_COOKIE_NAME,
  decodeCustomerSession,
  doesOrderBelongToCustomer,
} from "@/lib/customer-session";
import { getDataPath } from "@/lib/data-dir";
import { readMarketplace } from "@/lib/marketplace";
import { isNeonConfigured, readNeonMediaAsset } from "@/lib/neon-db";
import { getAuthenticatedOwner } from "@/lib/owner-auth";

const MIME_BY_EXT: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

const PRIVATE_BUCKETS = new Set(["payment-proofs", "quality-claims", "parcel-proofs"]);

interface PrivateMediaMeta {
  ownerId?: string | null;
  shopId?: string | null;
  orderId?: string | null;
}

async function authorizePrivateMedia(
  filename: string,
  meta: PrivateMediaMeta
): Promise<{ allowed: boolean; status: 401 | 403 }> {
  const [state, adminSess, cookieStore] = await Promise.all([
    readMarketplace(),
    getAdminSession().catch(() => null),
    cookies(),
  ]);
  const owner = await getAuthenticatedOwner(state);
  const customerSess = decodeCustomerSession(cookieStore.get(CUSTOMER_COOKIE_NAME)?.value);

  if (!adminSess && !owner && !customerSess) {
    return { allowed: false, status: 401 };
  }

  // Super Admin (AAL2) may review all proofs for dispute handling
  if (adminSess && adminSess.user.aal === "aal2") {
    return { allowed: true, status: 403 };
  }

  // Shop Owner/Staff may view proofs strictly belonging to their own shop
  if (owner) {
    if (meta.shopId && meta.shopId === owner.shopId) {
      return { allowed: true, status: 403 };
    }
    const shopRefMatch =
      state.orders.some(
        (o) =>
          o.shopId === owner.shopId &&
          (o.paymentProofUrl?.includes(filename) || o.sealedParcelPhotoUrl?.includes(filename))
      ) ||
      state.freshnessClaims.some(
        (c) => c.shopId === owner.shopId && c.photoUrl?.includes(filename)
      );
    if (shopRefMatch) {
      return { allowed: true, status: 403 };
    }
  }

  // Customer may view proofs strictly uploaded by them or linked to their own order
  if (customerSess) {
    if (meta.ownerId && meta.ownerId === customerSess.customerId) {
      return { allowed: true, status: 403 };
    }
    if (meta.orderId) {
      const ord = state.orders.find((o) => o.id === meta.orderId);
      if (ord && doesOrderBelongToCustomer(ord, customerSess)) {
        return { allowed: true, status: 403 };
      }
    }
    const custRefMatch = state.orders.some(
      (o) =>
        doesOrderBelongToCustomer(o, customerSess) &&
        (o.paymentProofUrl?.includes(filename) || o.sealedParcelPhotoUrl?.includes(filename))
    );
    if (custRefMatch) {
      return { allowed: true, status: 403 };
    }
  }

  return { allowed: false, status: 403 };
}

export async function GET(
  request: Request,
  context: { params: Promise<{ filename: string }> }
) {
  const { filename } = await context.params;
  if (!/^[a-zA-Z0-9._-]+$/.test(filename) || filename.includes("..")) {
    return NextResponse.json({ error: "Invalid filename." }, { status: 400 });
  }

  const ext = path.extname(filename).toLowerCase();
  const mime = MIME_BY_EXT[ext];
  if (!mime) {
    return NextResponse.json({ error: "Unsupported file type." }, { status: 400 });
  }

  const url = new URL(request.url);
  const bucket = url.searchParams.get("bucket");

  if (isNeonConfigured()) {
    try {
      const neonMedia = await readNeonMediaAsset(filename);
      if (neonMedia) {
        const isPrivate = PRIVATE_BUCKETS.has(neonMedia.bucket);
        if (isPrivate) {
          const authz = await authorizePrivateMedia(filename, {
            ownerId: neonMedia.ownerId,
            shopId: neonMedia.shopId,
            orderId: neonMedia.orderId,
          });
          if (!authz.allowed) {
            return NextResponse.json(
              { error: authz.status === 401 ? "Authentication required." : "Forbidden: you do not own this media." },
              { status: authz.status }
            );
          }
        }
        return new NextResponse(new Uint8Array(neonMedia.buffer), {
          status: 200,
          headers: {
            "Content-Type": neonMedia.contentType || mime,
            "X-Content-Type-Options": "nosniff",
            "Content-Disposition": "inline",
            "Cache-Control": isPrivate
              ? "private, no-store"
              : "public, max-age=31536000, immutable",
          },
        });
      }
    } catch (err) {
      console.error("[media-get] neon read failed", err instanceof Error ? err.message : "unknown");
    }
  }

  if (bucket && PRIVATE_BUCKETS.has(bucket)) {
    const authz = await authorizePrivateMedia(filename, {});
    if (!authz.allowed) {
      return NextResponse.json(
        { error: authz.status === 401 ? "Authentication required." : "Forbidden." },
        { status: authz.status }
      );
    }
  }

  const candidatePaths: Array<{ filePath: string; isPrivate: boolean }> = [
    ...(bucket === "shop-assets" ||
    bucket === "payment-proofs" ||
    bucket === "parcel-proofs" ||
    bucket === "quality-claims"
      ? [{ filePath: getDataPath("uploads", bucket, filename), isPrivate: PRIVATE_BUCKETS.has(bucket) }]
      : []),
    { filePath: getDataPath("uploads", "shop-assets", filename), isPrivate: false },
    { filePath: getDataPath("uploads", "parcel-proofs", filename), isPrivate: true },
    { filePath: getDataPath("uploads", "payment-proofs", filename), isPrivate: true },
    { filePath: getDataPath("uploads", "quality-claims", filename), isPrivate: true },
    { filePath: getDataPath("uploads", filename), isPrivate: false },
  ];

  for (const candidate of candidatePaths) {
    try {
      const data = await fs.readFile(candidate.filePath);
      if (candidate.isPrivate) {
        const authz = await authorizePrivateMedia(filename, {});
        if (!authz.allowed) {
          return NextResponse.json(
            { error: authz.status === 401 ? "Authentication required." : "Forbidden." },
            { status: authz.status }
          );
        }
      }
      return new NextResponse(data, {
        status: 200,
        headers: {
          "Content-Type": mime,
          "X-Content-Type-Options": "nosniff",
          "Content-Disposition": "inline",
          "Cache-Control": candidate.isPrivate
            ? "private, no-store"
            : "public, max-age=31536000, immutable",
        },
      });
    } catch {
      // Try next bucket path
    }
  }

  return NextResponse.json({ error: "Media file not found." }, { status: 404 });
}
