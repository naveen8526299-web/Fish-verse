import { NextResponse } from "next/server";

const COMMON_WEAK_PASSWORDS = new Set([
  "12345678",
  "123456789",
  "1234567890",
  "password",
  "password1",
  "password123",
  "qwerty123",
  "qwertyuiop",
  "admin123",
  "welcome1",
  "india123",
  "fissofish",
  "fisso123",
  "11111111",
  "00000000",
]);

export function getClientIp(request: Request): string {
  const xff = request.headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 64);
  return "unknown";
}

export function validateStrongPassword(password: string): { ok: true } | { ok: false; error: string } {
  const pw = String(password || "");
  if (pw.length < 8) {
    return { ok: false, error: "Password must be at least 8 characters long." };
  }
  if (pw.length > 128) {
    return { ok: false, error: "Password must be 128 characters or fewer." };
  }
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) {
    return {
      ok: false,
      error: "Password must contain at least one letter and one number.",
    };
  }
  if (COMMON_WEAK_PASSWORDS.has(pw.toLowerCase())) {
    return {
      ok: false,
      error: "This password is too common. Please choose a stronger password.",
    };
  }
  return { ok: true };
}

/**
 * Verifies real binary image magic bytes against declared MIME type.
 * Prevents disguised SVG, HTML, JS, or executable uploads renamed as JPG/PNG/WebP.
 */
export function verifyImageMagicBytes(
  buffer: Buffer,
  declaredMime: string
): { ok: true } | { ok: false; error: string } {
  if (buffer.length < 12) {
    return { ok: false, error: "Uploaded file is too small or corrupted." };
  }

  // Block any SVG/HTML/XML/script preamble even if disguised
  const headText = buffer.subarray(0, Math.min(256, buffer.length)).toString("utf8").toLowerCase();
  if (
    headText.includes("<svg") ||
    headText.includes("<html") ||
    headText.includes("<script") ||
    headText.includes("<?xml")
  ) {
    return { ok: false, error: "SVG, HTML, and XML files are not permitted for security reasons." };
  }

  if (declaredMime === "image/jpeg") {
    const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    return isJpeg ? { ok: true } : { ok: false, error: "File contents do not match JPEG format." };
  }

  if (declaredMime === "image/png") {
    const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    const matches = sig.every((b, i) => buffer[i] === b);
    return matches ? { ok: true } : { ok: false, error: "File contents do not match PNG format." };
  }

  if (declaredMime === "image/webp") {
    const isRiff =
      buffer[0] === 0x52 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x46;
    const isWebp =
      buffer[8] === 0x57 && buffer[9] === 0x45 && buffer[10] === 0x42 && buffer[11] === 0x50;
    return isRiff && isWebp
      ? { ok: true }
      : { ok: false, error: "File contents do not match WebP format." };
  }

  return { ok: false, error: "Unsupported image format." };
}

/**
 * Prevents </script> breakout XSS when serializing structured data inside JSON-LD <script> tags.
 */
export function safeJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

export function rateLimitExceededResponse(retryAfterSec: number, message?: string): NextResponse {
  return NextResponse.json(
    {
      error:
        message ||
        `Too many requests. Please wait ${Math.max(1, retryAfterSec)} seconds and try again.`,
      code: "RATE_LIMITED",
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(Math.max(1, retryAfterSec)),
      },
    }
  );
}
