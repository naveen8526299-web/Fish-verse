import fs from "node:fs/promises";
import path from "node:path";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import { CUSTOMER_COOKIE_NAME, decodeCustomerSession } from "@/lib/customer-session";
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

const PRIVATE_BUCKETS = new Set(["payment-proofs", "quality-claims"]);

async function canReadPrivateMedia(): Promise<boolean> {
  const [state, adminSess, cookieStore] = await Promise.all([
    readMarketplace(),
    getAdminSession().catch(() => null),
    cookies(),
  ]);
  if (adminSess && adminSess.user.aal === "aal2") return true;
  if (await getAuthenticatedOwner(state)) return true;
  return Boolean(decodeCustomerSession(cookieStore.get(CUSTOMER_COOKIE_NAME)?.value));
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
  if (bucket && PRIVATE_BUCKETS.has(bucket)) {
    if (!(await canReadPrivateMedia())) {
      return NextResponse.json({ error: "Authentication required for private media." }, { status: 401 });
    }
  }

  if (isNeonConfigured()) {
    try {
      const neonMedia = await readNeonMediaAsset(filename);
      if (neonMedia) {
        const isPrivate = PRIVATE_BUCKETS.has(neonMedia.bucket);
        if (isPrivate && !(await canReadPrivateMedia())) {
          return NextResponse.json({ error: "Authentication required for private media." }, { status: 401 });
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
    } catch {
      // Fallback to disk read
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
    { filePath: getDataPath("uploads", "parcel-proofs", filename), isPrivate: false },
    { filePath: getDataPath("uploads", "payment-proofs", filename), isPrivate: true },
    { filePath: getDataPath("uploads", "quality-claims", filename), isPrivate: true },
    { filePath: getDataPath("uploads", filename), isPrivate: false },
  ];

  for (const candidate of candidatePaths) {
    try {
      const data = await fs.readFile(candidate.filePath);
      if (candidate.isPrivate && !(await canReadPrivateMedia())) {
        return NextResponse.json({ error: "Authentication required for private media." }, { status: 401 });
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
