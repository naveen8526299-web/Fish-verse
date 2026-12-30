import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { ensureAdminSchema, getAdminSql } from "@/lib/admin-db";
import {
  decryptSecretDetailed,
  encryptSecret,
  generateTotpSecret,
  generateTotpUri,
  getAdminSession,
  getClientMeta,
  raiseSecurityAlert,
  verifyTotpCode,
  writeAuditLog,
} from "@/lib/admin-auth";

export async function GET() {
  const sess = await getAdminSession();
  if (!sess) {
    return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  }
  await ensureAdminSchema();
  const sql = getAdminSql();

  const rows = await sql`
    SELECT totp_secret_enc, totp_enabled FROM admin_users WHERE id = ${sess.user.id} LIMIT 1
  `;
  if (rows.length === 0) return NextResponse.json({ error: "User not found." }, { status: 404 });

  if (rows[0].totp_enabled) {
    return NextResponse.json({ totpEnabled: true, aal: sess.user.aal });
  }

  let secret: string;
  if (rows[0].totp_secret_enc) {
    try {
      const dec = decryptSecretDetailed(String(rows[0].totp_secret_enc));
      secret = dec.plain;
      if (dec.usedLegacyKey) {
        await sql`UPDATE admin_users SET totp_secret_enc = ${encryptSecret(secret)}, updated_at = NOW() WHERE id = ${sess.user.id}`;
      }
    } catch {
      return NextResponse.json(
        {
          error: "Authenticator key could not be decrypted after the encryption key rotation. Please contact the system owner to re-enroll MFA safely.",
          code: "MFA_KEY_MISMATCH",
        },
        { status: 409 }
      );
    }
  } else {
    secret = generateTotpSecret();
    const enc = encryptSecret(secret);
    await sql`UPDATE admin_users SET totp_secret_enc = ${enc} WHERE id = ${sess.user.id}`;
  }

  const otpauthUri = generateTotpUri(secret, sess.user.email);
  const qrDataUrl = await QRCode.toDataURL(otpauthUri, {
    width: 240,
    margin: 2,
    color: { dark: "#061526", light: "#FFFFFF" },
  });

  return NextResponse.json({
    totpEnabled: false,
    secret,
    qrDataUrl,
    otpauthUri,
  });
}

export async function POST(request: Request) {
  const { ip, userAgent } = getClientMeta(request);
  const sess = await getAdminSession();
  if (!sess) {
    return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  }

  const body = (await request.json()) as { code?: string; mode?: "setup" | "verify" };
  const code = String(body.code || "").replace(/\s+/g, "");
  if (!/^\d{6}$/.test(code)) {
    return NextResponse.json({ error: "Enter the 6-digit authenticator code." }, { status: 400 });
  }

  await ensureAdminSchema();
  const sql = getAdminSql();
  const rows = await sql`
    SELECT totp_secret_enc, totp_enabled FROM admin_users WHERE id = ${sess.user.id} LIMIT 1
  `;
  const enc = rows[0]?.totp_secret_enc;
  if (!enc) {
    return NextResponse.json({ error: "Run MFA setup first." }, { status: 400 });
  }

  let dec: { plain: string; usedLegacyKey: boolean };
  try {
    dec = decryptSecretDetailed(String(enc));
  } catch {
    return NextResponse.json(
      {
        error: "Authenticator key could not be decrypted after the encryption key rotation. Please contact the system owner to re-enroll MFA safely.",
        code: "MFA_KEY_MISMATCH",
      },
      { status: 409 }
    );
  }
  const ok = verifyTotpCode(dec.plain, code);
  if (!ok) {
    await raiseSecurityAlert(
      `Failed MFA verification (${sess.user.email})`,
      `Invalid TOTP code submitted from IP ${ip}.`,
      "warning"
    ).catch(() => {});
    return NextResponse.json(
      { error: "Invalid 6-digit code. Check your authenticator clock and try again." },
      { status: 401 }
    );
  }

  if (dec.usedLegacyKey) {
    await sql`
      UPDATE admin_users SET totp_secret_enc = ${encryptSecret(dec.plain)}, totp_enabled = TRUE, mfa_verified_at = NOW(), updated_at = NOW()
      WHERE id = ${sess.user.id}
    `;
  } else {
    await sql`
      UPDATE admin_users SET totp_enabled = TRUE, mfa_verified_at = NOW(), updated_at = NOW()
      WHERE id = ${sess.user.id}
    `;
  }
  await sql`
    UPDATE admin_sessions SET aal = 'aal2', last_active_at = NOW()
    WHERE token_hash = ${sess.tokenHash}
  `;

  await writeAuditLog({
    actorUserId: sess.user.id,
    actorEmail: sess.user.email,
    actorRole: sess.user.role,
    action: rows[0]?.totp_enabled ? "mfa_verify_aal2" : "mfa_setup_aal2",
    resource: "auth",
    entityId: sess.user.id,
    newValue: { aal: "aal2" },
    ipAddress: ip,
    userAgent,
  });

  return NextResponse.json({ ok: true, aal: "aal2" });
}
