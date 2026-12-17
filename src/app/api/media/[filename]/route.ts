import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { getDataPath } from "@/lib/data-dir";
import { isNeonConfigured, readNeonMediaAsset } from "@/lib/neon-db";

const MIME_BY_EXT: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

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

  if (isNeonConfigured()) {
    try {
      const neonMedia = await readNeonMediaAsset(filename);
      if (neonMedia) {
        return new NextResponse(new Uint8Array(neonMedia.buffer), {
          status: 200,
          headers: {
            "Content-Type": neonMedia.contentType || mime,
            "Cache-Control": "public, max-age=31536000, immutable",
          },
        });
      }
    } catch {
      // Fallback to disk read
    }
  }

  const url = new URL(request.url);
  const bucket = url.searchParams.get("bucket");
  const candidatePaths = [
    ...(bucket === "shop-assets" ||
    bucket === "payment-proofs" ||
    bucket === "parcel-proofs" ||
    bucket === "quality-claims"
      ? [getDataPath("uploads", bucket, filename)]
      : []),
    getDataPath("uploads", "shop-assets", filename),
    getDataPath("uploads", "payment-proofs", filename),
    getDataPath("uploads", "parcel-proofs", filename),
    getDataPath("uploads", "quality-claims", filename),
    getDataPath("uploads", filename),
  ];

  for (const filePath of candidatePaths) {
    try {
      const data = await fs.readFile(filePath);
      return new NextResponse(data, {
        status: 200,
        headers: {
          "Content-Type": mime,
          "Cache-Control": "public, max-age=31536000, immutable",
        },
      });
    } catch {
      // Try next bucket path
    }
  }

  return NextResponse.json({ error: "Media file not found." }, { status: 404 });
}
