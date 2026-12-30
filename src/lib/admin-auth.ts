import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ensureAdminSchema, getAdminSql } from "./admin-db";
import { resolveServerSecret } from "./server-secrets";
import type {
  AdminResource,
  AdminRole,
  AdminSessionUser,
  PermissionAction,
  RolePermission,
} from "./admin-types";

export const ADMIN_COOKIE_NAME = "fisso_admin_session";
const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function getEncryptionKey(): Buffer {
  const material = resolveServerSecret("admin-encryption", [
    process.env.ADMIN_TOTP_KEY,
    process.env.ADMIN_SESSION_SECRET,
    process.env.DATABASE_URL,
  ]);
  return crypto.createHash("sha256").update(material).digest();
}

function getLegacyDecryptionKeys(): Buffer[] {
  const keys: Buffer[] = [];
  const seen = new Set<string>();
  const push = (buf: Buffer) => {
    const hex = buf.toString("hex");
    if (!seen.has(hex)) {
      seen.add(hex);
      keys.push(buf);
    }
  };
  // 1) Pre-Phase-6 formula (5ac2389): single SHA-256 directly of raw env secret without prefix
  for (const raw of [
    process.env.DATABASE_URL,
    process.env.ADMIN_SESSION_SECRET,
    process.env.ADMIN_TOTP_KEY,
  ]) {
    const trimmed = (raw || "").trim();
    if (trimmed) {
      push(crypto.createHash("sha256").update(trimmed).digest());
    }
  }
  // 2) Early Phase-6 formula: resolveServerSecret("admin-encryption", [DATABASE_URL])
  if ((process.env.DATABASE_URL || "").trim()) {
    const mat = resolveServerSecret("admin-encryption", [process.env.DATABASE_URL]);
    push(crypto.createHash("sha256").update(mat).digest());
  }
  // 3) Phase-6 formula when ADMIN_SESSION_SECRET preceded ADMIN_TOTP_KEY
  if ((process.env.ADMIN_SESSION_SECRET || "").trim()) {
    const mat = resolveServerSecret("admin-encryption", [process.env.ADMIN_SESSION_SECRET]);
    push(crypto.createHash("sha256").update(mat).digest());
  }
  return keys;
}

export function hashAdminPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${hash}`;
}

export function verifyAdminPassword(password: string, stored: string): boolean {
  if (!stored.startsWith("scrypt:")) return false;
  const parts = stored.split(":");
  if (parts.length !== 3) return false;
  const [, salt, hexHash] = parts;
  const computed = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hexHash, "hex");
  if (computed.length !== expected.length) return false;
  return crypto.timingSafeEqual(computed, expected);
}

export function encryptSecret(plain: string): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${tag.toString("hex")}:${enc.toString("hex")}`;
}

function decryptWithKey(payload: string, key: Buffer): string {
  const [ivHex, tagHex, encHex] = payload.split(":");
  if (!ivHex || !tagHex || !encHex) throw new Error("Invalid encrypted secret.");
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(ivHex, "hex"));
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  const plain = Buffer.concat([
    decipher.update(Buffer.from(encHex, "hex")),
    decipher.final(),
  ]);
  return plain.toString("utf8");
}

export function decryptSecretDetailed(payload: string): {
  plain: string;
  usedLegacyKey: boolean;
} {
  const primary = getEncryptionKey();
  let lastErr: unknown;
  try {
    return { plain: decryptWithKey(payload, primary), usedLegacyKey: false };
  } catch (primaryErr) {
    lastErr = primaryErr;
  }
  const primaryHex = primary.toString("hex");
  for (const legacyKey of getLegacyDecryptionKeys()) {
    if (legacyKey.toString("hex") === primaryHex) continue;
    try {
      return { plain: decryptWithKey(payload, legacyKey), usedLegacyKey: true };
    } catch {
      // Try next historical derivation
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("Unable to decrypt secret.");
}

export function decryptSecret(payload: string): string {
  return decryptSecretDetailed(payload).plain;
}

function base32Encode(buf: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (let i = 0; i < buf.length; i++) {
    value = (value << 8) | buf[i];
    bits += 8;
    while (bits >= 5) {
      out += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

function base32Decode(str: string): Buffer {
  const cleaned = str.replace(/=+$/g, "").replace(/\s+/g, "").toUpperCase();
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of cleaned) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

export function generateTotpSecret(): string {
  return base32Encode(crypto.randomBytes(20));
}

export function generateTotpUri(secret: string, email: string): string {
  const issuer = encodeURIComponent("Fisso Ops");
  const label = encodeURIComponent(`Fisso Ops:${email}`);
  return `otpauth://totp/${label}?secret=${secret}&issuer=${issuer}&algorithm=SHA1&digits=6&period=30`;
}

export function computeTotpCode(secret: string, counter: number): string {
  const key = base32Decode(secret);
  const buf = Buffer.alloc(8);
  buf.writeUInt32BE(Math.floor(counter / 0x100000000), 0);
  buf.writeUInt32BE(counter & 0xffffffff, 4);
  const hmac = crypto.createHmac("sha1", key).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(code % 1_000_000).padStart(6, "0");
}

export function verifyTotpCode(secret: string, token: string): boolean {
  const clean = String(token || "").replace(/\s+/g, "");
  if (!/^\d{6}$/.test(clean)) return false;
  const step = Math.floor(Date.now() / 1000 / 30);
  for (let delta = -1; delta <= 1; delta++) {
    const candidate = computeTotpCode(secret, step + delta);
    if (
      candidate.length === clean.length &&
      crypto.timingSafeEqual(Buffer.from(candidate), Buffer.from(clean))
    ) {
      return true;
    }
  }
  return false;
}

export function hashSessionToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function getClientMeta(request?: Request): { ip: string; userAgent: string } {
  if (!request) return { ip: "unknown", userAgent: "unknown" };
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = (forwarded ? forwarded.split(",")[0] : request.headers.get("x-real-ip") || "unknown").trim();
  const userAgent = (request.headers.get("user-agent") || "unknown").slice(0, 300);
  return { ip, userAgent };
}

export async function writeAuditLog(params: {
  actorUserId?: string | null;
  actorEmail?: string | null;
  actorRole?: string | null;
  action: string;
  resource: string;
  entityId?: string | null;
  oldValue?: unknown;
  newValue?: unknown;
  reason?: string | null;
  ipAddress?: string;
  userAgent?: string;
}): Promise<void> {
  await ensureAdminSchema();
  const sql = getAdminSql();
  const id = `aud_${crypto.randomUUID()}`;
  await sql`
    INSERT INTO admin_audit_logs (
      id, actor_user_id, actor_email, actor_role, action, resource,
      entity_id, old_value, new_value, reason, ip_address, user_agent
    ) VALUES (
      ${id},
      ${params.actorUserId ?? null},
      ${params.actorEmail ?? null},
      ${params.actorRole ?? null},
      ${params.action},
      ${params.resource},
      ${params.entityId ?? null},
      ${params.oldValue !== undefined ? JSON.stringify(params.oldValue) : null}::jsonb,
      ${params.newValue !== undefined ? JSON.stringify(params.newValue) : null}::jsonb,
      ${params.reason ?? null},
      ${params.ipAddress ?? "unknown"},
      ${params.userAgent ?? "unknown"}
    )
  `;
}

export async function raiseSecurityAlert(title: string, detail: string, severity: "warning" | "critical" = "warning"): Promise<void> {
  await ensureAdminSchema();
  const sql = getAdminSql();
  const id = `alr_${crypto.randomUUID()}`;
  await sql`
    INSERT INTO admin_alerts (id, severity, category, title, detail, status, is_demo)
    VALUES (${id}, ${severity}, 'security', ${title}, ${detail}, 'open', FALSE)
  `;
}

export async function createAdminSession(params: {
  userId: string;
  aal: "aal1" | "aal2";
  ip: string;
  userAgent: string;
}): Promise<{ rawToken: string; expiresAt: Date }> {
  await ensureAdminSchema();
  const sql = getAdminSql();
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + 12 * 60 * 60 * 1000);
  await sql`
    INSERT INTO admin_sessions (token_hash, user_id, aal, read_only_support, ip_address, user_agent, last_active_at, expires_at)
    VALUES (${tokenHash}, ${params.userId}, ${params.aal}, FALSE, ${params.ip}, ${params.userAgent}, NOW(), ${expiresAt.toISOString()})
  `;
  return { rawToken, expiresAt };
}

export async function setAdminSessionCookie(rawToken: string, expiresAt: Date): Promise<void> {
  const store = await cookies();
  store.set(ADMIN_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function clearAdminSessionCookie(): Promise<void> {
  const store = await cookies();
  store.set(ADMIN_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function getAdminSession(): Promise<{
  user: AdminSessionUser;
  tokenHash: string;
} | null> {
  await ensureAdminSchema();
  const store = await cookies();
  const rawToken = store.get(ADMIN_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  const sql = getAdminSql();
  const tokenHash = hashSessionToken(rawToken);

  const secRows = await sql`SELECT value FROM admin_settings WHERE key = 'session_security' LIMIT 1`;
  const sec = (secRows[0]?.value as { idleWarnMinutes?: number; idleLogoutMinutes?: number } | undefined) || {};
  const idleWarnMinutes = Number(sec.idleWarnMinutes || 20);
  const idleLogoutMinutes = Number(sec.idleLogoutMinutes || 30);

  const rows = await sql`
    SELECT
      s.token_hash, s.aal, s.read_only_support, s.last_active_at, s.expires_at,
      u.id, u.email, u.full_name, u.active, u.totp_enabled,
      ur.role
    FROM admin_sessions s
    JOIN admin_users u ON u.id = s.user_id
    JOIN user_roles ur ON ur.user_id = u.id
    WHERE s.token_hash = ${tokenHash}
    LIMIT 1
  `;

  if (rows.length === 0) return null;
  const r = rows[0];

  const now = Date.now();
  const exp = new Date(String(r.expires_at)).getTime();
  const lastActive = new Date(String(r.last_active_at)).getTime();
  const idleExpired = now - lastActive > idleLogoutMinutes * 60 * 1000;

  if (!r.active || exp < now || idleExpired) {
    await sql`DELETE FROM admin_sessions WHERE token_hash = ${tokenHash}`;
    return null;
  }

  await sql`UPDATE admin_sessions SET last_active_at = NOW() WHERE token_hash = ${tokenHash}`;

  const permRows = await sql`
    SELECT role, resource, can_view, can_create, can_update, can_delete, can_export, can_unmask_pii
    FROM role_permissions
    WHERE role = ${String(r.role)}
  `;

  const permissions: RolePermission[] = permRows.map((p) => ({
    role: String(p.role) as AdminRole,
    resource: String(p.resource) as AdminResource,
    can_view: Boolean(p.can_view),
    can_create: Boolean(p.can_create),
    can_update: Boolean(p.can_update),
    can_delete: Boolean(p.can_delete),
    can_export: Boolean(p.can_export),
    can_unmask_pii: Boolean(p.can_unmask_pii),
  }));

  return {
    tokenHash,
    user: {
      id: String(r.id),
      email: String(r.email),
      fullName: String(r.full_name),
      role: String(r.role) as AdminRole,
      active: Boolean(r.active),
      totpEnabled: Boolean(r.totp_enabled),
      aal: (String(r.aal) === "aal2" ? "aal2" : "aal1"),
      readOnlySupport: Boolean(r.read_only_support),
      permissions,
      idleWarnMinutes,
      idleLogoutMinutes,
    },
  };
}

export async function requireAdmin(
  request: Request,
  resource: AdminResource,
  action: PermissionAction,
  options?: { allowAal1?: boolean; allowReadOnlyWrite?: boolean }
): Promise<
  | { ok: true; user: AdminSessionUser; tokenHash: string; ip: string; userAgent: string }
  | { ok: false; response: NextResponse }
> {
  const { ip, userAgent } = getClientMeta(request);
  const sess = await getAdminSession();
  if (!sess) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Admin authentication required. Please sign in at /admin/login." },
        { status: 401 }
      ),
    };
  }

  if (!options?.allowAal1 && sess.user.aal !== "aal2") {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: "2FA verification required (AAL2). Complete TOTP setup or verification first.",
          code: sess.user.totpEnabled ? "MFA_VERIFY_REQUIRED" : "MFA_SETUP_REQUIRED",
        },
        { status: 403 }
      ),
    };
  }

  const isWrite = action === "create" || action === "update" || action === "delete";
  if (isWrite && sess.user.readOnlySupport && !options?.allowReadOnlyWrite) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Blocked: Read-Only Support Mode is active. Turn off Read-Only mode to make changes." },
        { status: 403 }
      ),
    };
  }

  const perm = sess.user.permissions.find((p) => p.resource === resource);
  const allowed = Boolean(
    perm &&
      (action === "view"
        ? perm.can_view
        : action === "create"
        ? perm.can_create
        : action === "update"
        ? perm.can_update
        : action === "delete"
        ? perm.can_delete
        : action === "export"
        ? perm.can_export
        : perm.can_unmask_pii)
  );

  if (!allowed) {
    await raiseSecurityAlert(
      `Unauthorized admin access attempt (${resource}:${action})`,
      `User ${sess.user.email} (${sess.user.role}) attempted ${action} on ${resource} from ${ip}.`,
      "warning"
    ).catch(() => {});
    return {
      ok: false,
      response: NextResponse.json(
        { error: `Permission denied: role "${sess.user.role}" cannot ${action} ${resource}.` },
        { status: 403 }
      ),
    };
  }

  return { ok: true, user: sess.user, tokenHash: sess.tokenHash, ip, userAgent };
}

export async function checkLoginRateLimit(email: string, ip: string): Promise<{
  blocked: boolean;
  failures: number;
  maxFailedLogins: number;
  lockoutMinutes: number;
}> {
  await ensureAdminSchema();
  const sql = getAdminSql();
  const secRows = await sql`SELECT value FROM admin_settings WHERE key = 'session_security' LIMIT 1`;
  const sec = (secRows[0]?.value as { maxFailedLogins?: number; lockoutMinutes?: number } | undefined) || {};
  const maxFailedLogins = Number(sec.maxFailedLogins || 5);
  const lockoutMinutes = Number(sec.lockoutMinutes || 15);

  const rows = await sql`
    SELECT COUNT(*)::int AS c
    FROM admin_login_attempts
    WHERE success = FALSE
      AND created_at >= NOW() - (${lockoutMinutes} || ' minutes')::interval
      AND (LOWER(email) = LOWER(${email}) OR ip_address = ${ip})
  `;
  const failures = Number(rows[0]?.c || 0);
  return {
    blocked: failures >= maxFailedLogins,
    failures,
    maxFailedLogins,
    lockoutMinutes,
  };
}

export async function recordLoginAttempt(email: string, ip: string, success: boolean, reason?: string): Promise<void> {
  await ensureAdminSchema();
  const sql = getAdminSql();
  const id = `la_${crypto.randomUUID()}`;
  await sql`
    INSERT INTO admin_login_attempts (id, email, ip_address, success, reason)
    VALUES (${id}, ${email.toLowerCase()}, ${ip}, ${success}, ${reason ?? null})
  `;
  if (!success) {
    const check = await checkLoginRateLimit(email, ip);
    if (check.blocked) {
      await raiseSecurityAlert(
        `Admin login lockout triggered (${email})`,
        `${check.failures} failed attempts from IP ${ip} within ${check.lockoutMinutes}m.`,
        "critical"
      );
    }
  }
}

export async function countAdminUsers(): Promise<number> {
  await ensureAdminSchema();
  const sql = getAdminSql();
  const rows = await sql`SELECT COUNT(*)::int AS c FROM admin_users`;
  return Number(rows[0]?.c || 0);
}
