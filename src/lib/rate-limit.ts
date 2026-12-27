import crypto from "node:crypto";
import { neon } from "@neondatabase/serverless";

let rateLimitTableReady = false;
let rateLimitInitPromise: Promise<void> | null = null;

function getDbUrl(): string | null {
  const url = (
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    ""
  ).trim();
  return url || null;
}

async function ensureRateLimitTable() {
  const url = getDbUrl();
  if (!url) return null;
  const sql = neon(url);
  if (rateLimitTableReady) return sql;
  if (!rateLimitInitPromise) {
    rateLimitInitPromise = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS api_rate_limits (
          bucket_key TEXT PRIMARY KEY,
          hit_count INT NOT NULL DEFAULT 1,
          window_started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          expires_at TIMESTAMPTZ NOT NULL
        )
      `;
      await sql`CREATE INDEX IF NOT EXISTS idx_api_rl_expires ON api_rate_limits (expires_at)`;
      rateLimitTableReady = true;
    })().catch((err) => {
      rateLimitInitPromise = null;
      throw err;
    });
  }
  await rateLimitInitPromise;
  return sql;
}

// Secondary per-instance fallback used only if Neon is momentarily unreachable
const fallbackBuckets = new Map<string, { count: number; expiresAt: number }>();

function checkMemoryFallback(key: string, maxHits: number, windowSeconds: number) {
  const now = Date.now();
  const cur = fallbackBuckets.get(key);
  if (!cur || cur.expiresAt <= now) {
    fallbackBuckets.set(key, { count: 1, expiresAt: now + windowSeconds * 1000 });
    return { allowed: true, remaining: Math.max(0, maxHits - 1), retryAfterSec: 0 };
  }
  cur.count += 1;
  fallbackBuckets.set(key, cur);
  if (cur.count > maxHits) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec: Math.max(1, Math.ceil((cur.expiresAt - now) / 1000)),
    };
  }
  return { allowed: true, remaining: Math.max(0, maxHits - cur.count), retryAfterSec: 0 };
}

/**
 * Shared, atomic PostgreSQL-backed sliding-window rate limiter.
 * Works across all serverless instances (not tied to one process memory).
 * Keys are SHA-256 hashed so raw IPs/emails are never persisted in plaintext.
 */
export async function checkSharedRateLimit(params: {
  scope: string;
  identifier: string;
  maxHits: number;
  windowSeconds: number;
}): Promise<{ allowed: boolean; remaining: number; retryAfterSec: number }> {
  const hashedId = crypto
    .createHash("sha256")
    .update(`${params.scope}|${params.identifier.toLowerCase()}`)
    .digest("hex")
    .slice(0, 32);
  const bucketKey = `${params.scope}:${hashedId}`;

  try {
    const sql = await ensureRateLimitTable();
    if (!sql) return checkMemoryFallback(bucketKey, params.maxHits, params.windowSeconds);

    const rows = (await sql`
      INSERT INTO api_rate_limits (bucket_key, hit_count, window_started_at, expires_at)
      VALUES (
        ${bucketKey},
        1,
        NOW(),
        NOW() + (${params.windowSeconds} || ' seconds')::interval
      )
      ON CONFLICT (bucket_key) DO UPDATE SET
        hit_count = CASE
          WHEN api_rate_limits.expires_at <= NOW() THEN 1
          ELSE api_rate_limits.hit_count + 1
        END,
        window_started_at = CASE
          WHEN api_rate_limits.expires_at <= NOW() THEN NOW()
          ELSE api_rate_limits.window_started_at
        END,
        expires_at = CASE
          WHEN api_rate_limits.expires_at <= NOW()
            THEN NOW() + (${params.windowSeconds} || ' seconds')::interval
          ELSE api_rate_limits.expires_at
        END
      RETURNING
        hit_count,
        GREATEST(1, CEIL(EXTRACT(EPOCH FROM (expires_at - NOW()))))::int AS retry_after
    `) as Array<{ hit_count: number; retry_after: number }>;

    const row = rows[0];
    const count = Number(row?.hit_count || 1);
    const retryAfterSec = Number(row?.retry_after || params.windowSeconds);
    if (count > params.maxHits) {
      return { allowed: false, remaining: 0, retryAfterSec };
    }
    return {
      allowed: true,
      remaining: Math.max(0, params.maxHits - count),
      retryAfterSec: 0,
    };
  } catch {
    return checkMemoryFallback(bucketKey, params.maxHits, params.windowSeconds);
  }
}
