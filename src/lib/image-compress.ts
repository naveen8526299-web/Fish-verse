"use client";

const ALLOWED_INPUT_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
]);

const MAX_RAW_BYTES = 12 * 1024 * 1024; // 12 MB pre-compression limit
const MAX_UPLOAD_BYTES = 4.5 * 1024 * 1024; // 4.5 MB post-compression limit

export async function compressPhotoToWebp800(file: File): Promise<{
  compressedFile: File;
  previewUrl: string;
  originalBytes: number;
  compressedBytes: number;
}> {
  if (!ALLOWED_INPUT_TYPES.has(file.type.toLowerCase())) {
    throw new Error(
      "Unsupported file type. Please choose a JPG, PNG, or WebP photo from camera or gallery."
    );
  }
  if (file.size <= 0 || file.size > MAX_RAW_BYTES) {
    throw new Error(
      "Photo is larger than 12 MB. Please take a closer photo or choose a smaller image."
    );
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new window.Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not read that photo. Please try another photo."));
      el.src = bitmapUrl;
    });

    const scale = img.naturalWidth > 800 ? 800 / img.naturalWidth : 1;
    const targetW = Math.max(1, Math.round(img.naturalWidth * scale));
    const targetH = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Photo compression failed in this browser. Try choosing another photo.");
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/webp", 0.8)
    );
    const finalBlob =
      blob && blob.size > 0
        ? blob
        : await new Promise<Blob | null>((resolve) =>
            canvas.toBlob((b) => resolve(b), "image/jpeg", 0.82)
          );

    if (!finalBlob || finalBlob.size === 0) {
      throw new Error("Could not compress photo. Please try another image.");
    }
    if (finalBlob.size > MAX_UPLOAD_BYTES) {
      throw new Error("Compressed photo is still over 4.5 MB. Choose a smaller photo.");
    }

    const base = file.name.replace(/\.[^.]+$/, "").slice(0, 28) || "fish-photo";
    const ext = finalBlob.type === "image/webp" ? "webp" : "jpg";
    const compressedFile = new File([finalBlob], `${base}.${ext}`, {
      type: finalBlob.type,
    });
    const previewUrl = URL.createObjectURL(compressedFile);

    return {
      compressedFile,
      previewUrl,
      originalBytes: file.size,
      compressedBytes: compressedFile.size,
    };
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export function uploadCompressedPhoto(params: {
  file: File;
  bucket: "shop-assets" | "payment-proofs" | "parcel-proofs" | "quality-claims";
  shopId: string;
  onProgress?: (pct: number) => void;
}): Promise<{ url: string; storage: string }> {
  return new Promise((resolve, reject) => {
    const fd = new FormData();
    fd.append("file", params.file);
    fd.append("bucket", params.bucket);
    fd.append("shopId", params.shopId);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/media");

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && params.onProgress) {
        const pct = Math.min(98, Math.max(5, Math.round((ev.loaded / ev.total) * 100)));
        params.onProgress(pct);
      }
    };

    xhr.onload = () => {
      try {
        const json = JSON.parse(xhr.responseText || "{}") as {
          url?: string;
          storage?: string;
          error?: string;
        };
        if (xhr.status >= 200 && xhr.status < 300 && json.url) {
          params.onProgress?.(100);
          resolve({ url: json.url, storage: json.storage || "cloud" });
        } else {
          reject(
            new Error(
              json.error || "Upload failed. Check your internet connection and try again."
            )
          );
        }
      } catch {
        reject(new Error("Upload failed. Please try again."));
      }
    };

    xhr.onerror = () => {
      reject(new Error("Network error while uploading photo. Check mobile data and try again."));
    };

    xhr.send(fd);
  });
}
