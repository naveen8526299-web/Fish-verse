import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import { CUSTOMER_COOKIE_NAME, decodeCustomerSession, doesOrderBelongToCustomer } from "@/lib/customer-session";
import { getDataPath } from "@/lib/data-dir";
import { readMarketplace } from "@/lib/marketplace";
import { getAuthenticatedOwner } from "@/lib/owner-auth";
import { readLiveStore, writeLiveStore } from "@/lib/store";
import { StorageBucketName, uploadToSupabaseBucket } from "@/lib/supabase-storage";
import { isNeonConfigured, saveNeonMediaAsset } from "@/lib/neon-db";
import { checkSharedRateLimit } from "@/lib/rate-limit";
import {
  getClientIp,
  rateLimitExceededResponse,
  verifyImageMagicBytes,
} from "@/lib/security";

const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const MAX_BYTES = 5 * 1024 * 1024; // 5MB

export async function POST(request: Request) {
  try {
    // SECURITY: Always authenticate BEFORE parsing multipart/form-data to block unauthenticated DoS/uploads
    const [state, adminSess, cookieStore] = await Promise.all([
      readMarketplace(),
      getAdminSession().catch(() => null),
      cookies(),
    ]);
    const owner = await getAuthenticatedOwner(state);
    const isAdmin = Boolean(adminSess && adminSess.user.aal === "aal2");
    const customerSess = decodeCustomerSession(cookieStore.get(CUSTOMER_COOKIE_NAME)?.value);

    if (!owner && !isAdmin && !customerSess) {
      return NextResponse.json(
        { error: "Authentication required. Please sign in before uploading files." },
        { status: 401 }
      );
    }

    const rlUpload = await checkSharedRateLimit({
      scope: "media_upload",
      identifier: `${getClientIp(request)}:${owner?.id || adminSess?.user.id || "cust"}`,
      maxHits: 30,
      windowSeconds: 600,
    });
    if (!rlUpload.allowed) return rateLimitExceededResponse(rlUpload.retryAfterSec);

    const formData = await request.formData();
    const file = formData.get("file");
    const rawBucket = String(formData.get("bucket") || "shop-assets");
    const bucket: StorageBucketName =
      rawBucket === "payment-proofs" ||
      rawBucket === "parcel-proofs" ||
      rawBucket === "quality-claims"
        ? rawBucket
        : "shop-assets";
    let scopeId = String(formData.get("shopId") || "public").replace(/[^a-zA-Z0-9_-]/g, "");
    const rawOrderId = String(formData.get("orderId") || "").trim();
    let linkedOrderId: string | null = null;
    let uploaderOwnerId: string | null = null;

    const isShopWriteBucket = bucket === "shop-assets" || bucket === "parcel-proofs";
    if (isShopWriteBucket) {
      if (!owner && !isAdmin) {
        return NextResponse.json(
          { error: "Authentication required. Only verified shop owners or admins can upload shop/parcel images." },
          { status: 401 }
        );
      }
      if (owner && !isAdmin) {
        if (scopeId && scopeId !== "public" && scopeId !== owner.shopId) {
          return NextResponse.json(
            { error: "Forbidden: cannot upload files into another shop's folder." },
            { status: 403 }
          );
        }
        scopeId = owner.shopId;
        uploaderOwnerId = owner.id;
      } else if (adminSess) {
        uploaderOwnerId = adminSess.user.id;
      }
    } else if (customerSess && !owner && !isAdmin) {
      uploaderOwnerId = customerSess.customerId;
      if (rawOrderId) {
        const order = state.orders.find((o) => o.id === rawOrderId);
        if (!order || !doesOrderBelongToCustomer(order, customerSess)) {
          return NextResponse.json(
            { error: "Forbidden: you can only upload proofs for your own orders." },
            { status: 403 }
          );
        }
        linkedOrderId = order.id;
        scopeId = order.shopId;
      } else {
        scopeId = `cust_${customerSess.customerId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 32)}`;
      }
    } else if (owner) {
      uploaderOwnerId = owner.id;
      scopeId = owner.shopId;
    } else if (adminSess) {
      uploaderOwnerId = adminSess.user.id;
    }

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No image file provided." }, { status: 400 });
    }

    const ext = ALLOWED_TYPES[file.type];
    if (!ext) {
      return NextResponse.json(
        { error: "Only JPG, PNG, and WebP images are supported." },
        { status: 400 }
      );
    }

    if (file.size <= 0 || file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Image must be between 1 byte and 5 MB." },
        { status: 400 }
      );
    }

    const filename = `${crypto.randomUUID()}.${ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());
    const sigCheck = verifyImageMagicBytes(buffer, file.type);
    if (!sigCheck.ok) {
      return NextResponse.json({ error: sigCheck.error }, { status: 400 });
    }
    const sha256 = crypto.createHash("sha256").update(buffer).digest("hex");

    // Prefer Supabase Storage bucket when configured
    const supabaseUpload = await uploadToSupabaseBucket({
      bucket,
      objectPath: `${scopeId}/${filename}`,
      buffer,
      contentType: file.type,
    });

    if (supabaseUpload) {
      return NextResponse.json({
        filename,
        bucket,
        storage: "supabase",
        url: supabaseUpload.publicUrl,
      });
    }

    // Persist uploaded images permanently in Neon Postgres with SHA-256 deduplication
    if (isNeonConfigured()) {
      const savedInNeon = await saveNeonMediaAsset({
        filename,
        bucket,
        contentType: file.type,
        buffer,
        sha256,
        ownerId: uploaderOwnerId,
        shopId: bucket === "shop-assets" || owner ? scopeId : linkedOrderId ? scopeId : null,
        orderId: linkedOrderId,
      });
      const finalName = savedInNeon.filename;
      return NextResponse.json({
        filename: finalName,
        bucket,
        storage: "neon-postgres",
        deduplicated: savedInNeon.deduplicated,
        url: `/api/media/${finalName}?bucket=${bucket}`,
      });
    }

    const url = `/api/media/${filename}?bucket=${bucket}`;

    // Serverless-safe /tmp or local .data fallback
    const uploadDir = getDataPath("uploads", bucket);
    await fs.mkdir(uploadDir, { recursive: true });
    await fs.writeFile(path.join(/*turbopackIgnore: true*/ uploadDir, filename), buffer);
    if (bucket === "shop-assets") {
      try {
        const store = await readLiveStore();
        await writeLiveStore({
          ...store,
          mediaAssets: [
            { filename, url, uploadedAt: new Date().toISOString() },
            ...store.mediaAssets.slice(0, 29),
          ],
        });
      } catch {
        // Non-blocking metadata log
      }
    }

    return NextResponse.json({ filename, bucket, storage: "local", url });
  } catch {
    return NextResponse.json({ error: "Failed to store uploaded file." }, { status: 500 });
  }
}
