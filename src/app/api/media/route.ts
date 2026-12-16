import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { getDataPath } from "@/lib/data-dir";
import { readLiveStore, writeLiveStore } from "@/lib/store";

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

    const baseName = path
      .basename(file.name, path.extname(file.name))
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "-")
      .slice(0, 32) || "catch-photo";

    const filename = `${Date.now()}-${baseName}.${ext}`;
    const uploadDir = getDataPath("uploads");
    await fs.mkdir(uploadDir, { recursive: true });

    const buffer = Buffer.from(await file.arrayBuffer());
    await fs.writeFile(path.join(uploadDir, filename), buffer);

    const url = `/api/media/${filename}`;
    const store = await readLiveStore();
    await writeLiveStore({
      ...store,
      mediaAssets: [
        { filename, url, uploadedAt: new Date().toISOString() },
        ...store.mediaAssets.slice(0, 29),
      ],
    });

    return NextResponse.json({ filename, url });
  } catch {
    return NextResponse.json({ error: "Failed to store uploaded file." }, { status: 500 });
  }
}
