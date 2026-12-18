import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { getDataPath } from "@/lib/data-dir";
import { readLiveStore, writeLiveStore } from "@/lib/store";
import { StorageBucketName, uploadToSupabaseBucket } from "@/lib/supabase-storage";
import { isNeonConfigured, saveNeonMediaAsset } from "@/lib/neon-db";

const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const MAX_BYTES = 5 * 1024 * 1024; // 5MB

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const rawBucket = String(formData.get("bucket") || "shop-assets");
    const bucket: StorageBucketName =
      rawBucket === "payment-proofs" ||
      rawBucket === "parcel-proofs" ||
      rawBucket === "quality-claims"
        ? rawBucket
        : "shop-assets";
    const scopeId = String(formData.get("shopId") || "public").replace(/[^a-zA-Z0-9_-]/g, "");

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

    const baseName =
      path
        .basename(file.name, path.extname(file.name))
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, "-")
        .slice(0, 32) || "upload";

    const filename = `${Date.now()}-${baseName}.${ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());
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
    await fs.writeFile(path.join(uploadDir, filename), buffer);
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
