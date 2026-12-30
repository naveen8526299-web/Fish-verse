import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  attachCustomerSessionCookie,
  getCustomerSession,
} from "@/lib/customer-session";
import {
  extractIndian10Digits,
  hashPassword,
  mutateMarketplace,
  readMarketplace,
  verifyPassword,
} from "@/lib/marketplace";
import {
  findNeonCustomerForLogin,
  isNeonConfigured,
  saveNeonMessage,
  updateNeonCustomerPassword,
  upsertNeonCustomerWithPassword,
} from "@/lib/neon-db";
import {
  issueOtpChallenge,
  type OtpChannel,
  verifyOtpChallenge,
} from "@/lib/otp-service";
import { checkSharedRateLimit } from "@/lib/rate-limit";
import {
  getClientIp,
  rateLimitExceededResponse,
  validateStrongPassword,
} from "@/lib/security";

/**
 * Customer Account Password Login / Signup + Forgot & Reset Password (OTP)
 * for BOTH Customer AND Shop Owner / Staff accounts.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const action = String(body.action || "");
    const ip = getClientIp(request);

    if (action === "customer_signup") {
      const rl = await checkSharedRateLimit({
        scope: "customer_signup",
        identifier: ip,
        maxHits: 6,
        windowSeconds: 3600,
      });
      if (!rl.allowed) return rateLimitExceededResponse(rl.retryAfterSec);
      if (!isNeonConfigured()) {
        return NextResponse.json(
          { error: "Database storage is not configured. Please use OTP sign-in or contact support." },
          { status: 503 }
        );
      }
      const fullName = String(body.fullName || "").trim();
      const email = String(body.email || "").trim().toLowerCase();
      const rawPhone = String(body.phone || "").trim();
      const phone10 = rawPhone ? extractIndian10Digits(rawPhone) || "" : "";
      const password = String(body.password || "");

      if (fullName.length < 2) {
        return NextResponse.json({ error: "Enter your full name (min 2 chars)." }, { status: 400 });
      }
      if ((!email || !email.includes("@")) && phone10.length !== 10) {
        return NextResponse.json(
          { error: "Provide a valid email address or 10-digit Indian mobile number." },
          { status: 400 }
        );
      }
      const pwCheck = validateStrongPassword(password);
      if (!pwCheck.ok) {
        return NextResponse.json({ error: pwCheck.error }, { status: 400 });
      }

      const existingEmail = email ? await findNeonCustomerForLogin(email) : null;
      const existingPhone = phone10.length === 10 ? await findNeonCustomerForLogin(phone10) : null;
      if (existingEmail?.passwordHash || existingPhone?.passwordHash) {
        return NextResponse.json(
          { error: "An account already exists. Please sign in or use Forgot Password." },
          { status: 409 }
        );
      }

      const saved = await upsertNeonCustomerWithPassword({
        fullName,
        email: email || undefined,
        phone10: phone10.length === 10 ? phone10 : undefined,
        passwordHash: hashPassword(password),
        marketingConsent: Boolean(body.marketingConsent),
        consentSource: "customer_signup",
      });

      const currentSession = await getCustomerSession();
      const res = NextResponse.json({
        ok: true,
        customer: {
          fullName: saved.fullName,
          email: saved.email,
          phone10: saved.phone10,
        },
        note: "Verify your phone or email via OTP to view historical guest orders.",
      });
      // SECURITY: Do NOT bind unverified phone/email into verifiedPhones/verifiedEmails on signup!
      // Instead store authenticated accountKey so orders placed while signed in stay synced anytime.
      attachCustomerSessionCookie(res, currentSession, {
        accountKey: saved.phoneKey,
        customerName: saved.fullName,
        displayEmail: saved.email || undefined,
        displayPhone: saved.phone10 || undefined,
      });
      return res;
    }

    if (action === "customer_login") {
      if (!isNeonConfigured()) {
        return NextResponse.json(
          { error: "Database storage is not configured." },
          { status: 503 }
        );
      }
      const identifier = String(body.identifier || body.email || body.phone || "").trim();
      const password = String(body.password || "");
      if (!identifier || !password) {
        return NextResponse.json(
          { error: "Enter your email/mobile number and password." },
          { status: 400 }
        );
      }
      const rlLogin = await checkSharedRateLimit({
        scope: "customer_login",
        identifier: `${ip}:${identifier.toLowerCase()}`,
        maxHits: 10,
        windowSeconds: 900,
      });
      if (!rlLogin.allowed) return rateLimitExceededResponse(rlLogin.retryAfterSec);

      const acct = await findNeonCustomerForLogin(identifier);
      if (!acct || !acct.passwordHash) {
        return NextResponse.json(
          { error: "Invalid email/mobile or password." },
          { status: 401 }
        );
      }
      const check = verifyPassword(password, acct.passwordHash);
      if (!check.valid) {
        return NextResponse.json(
          { error: "Invalid email/mobile or password." },
          { status: 401 }
        );
      }
      if (check.needsRehash) {
        await updateNeonCustomerPassword({
          email: acct.email,
          phone10: acct.phone10,
          passwordHash: hashPassword(password),
        }).catch(() => {});
      }

      const currentSession = await getCustomerSession();
      const res = NextResponse.json({
        ok: true,
        customer: {
          fullName: acct.fullName,
          email: acct.email,
          phone10: acct.phone10,
        },
      });
      // SECURITY: Only put verified email/phone into session verified arrays.
      // Authenticated accountKey links all orders created under this account across devices.
      attachCustomerSessionCookie(res, currentSession, {
        accountKey: acct.phoneKey,
        customerName: acct.fullName,
        email: acct.emailVerified ? acct.email : undefined,
        phone: acct.phoneVerified ? acct.phone10 || undefined : undefined,
        displayEmail: acct.email || undefined,
        displayPhone: acct.phone10 || undefined,
      });
      return res;
    }

    if (action === "request_reset_otp") {
      const rlOtp = await checkSharedRateLimit({
        scope: "reset_otp_req",
        identifier: ip,
        maxHits: 5,
        windowSeconds: 900,
      });
      if (!rlOtp.allowed) return rateLimitExceededResponse(rlOtp.retryAfterSec);
      const channelRaw = String(body.channel || "email");
      const channel: OtpChannel =
        channelRaw === "sms" || channelRaw === "whatsapp" ? channelRaw : "email";
      const destination = String(body.destination || "").trim();
      const normalized =
        channel === "email"
          ? destination.toLowerCase()
          : extractIndian10Digits(destination) || "";

      if (channel === "email" && !normalized.includes("@")) {
        return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
      }
      if (channel !== "email" && normalized.length !== 10) {
        return NextResponse.json(
          { error: "Enter a valid 10-digit Indian mobile number." },
          { status: 400 }
        );
      }

      const rlDest = await checkSharedRateLimit({
        scope: "reset_otp_dest",
        identifier: normalized,
        maxHits: 4,
        windowSeconds: 900,
      });
      if (!rlDest.allowed) return rateLimitExceededResponse(rlDest.retryAfterSec);

      const issued = await issueOtpChallenge({
        channel,
        destination: normalized,
        purpose: "password_reset",
      });

      await saveNeonMessage({
        id: `msg_otp_${crypto.randomUUID()}`,
        channel,
        direction: "outbound",
        recipientPhone10: channel !== "email" ? normalized : undefined,
        recipientEmail: channel === "email" ? normalized : undefined,
        body: "Password reset verification code sent.",
        status: issued.ok ? "sent" : "failed",
        provider: issued.ok ? issued.provider : "otp_service",
      }).catch(() => {});

      if (!issued.ok) {
        return NextResponse.json(
          { error: issued.error || "Could not send reset code." },
          { status: issued.status || 429 }
        );
      }

      return NextResponse.json({
        ok: true,
        destinationMasked: issued.maskedDestination,
        deliveryMode: issued.deliveryMode,
        provider: issued.provider,
        ...(process.env.NODE_ENV !== "production" && issued.previewOtp
          ? { devPreviewCode: issued.previewOtp }
          : {}),
      });
    }

    if (action === "confirm_reset_password") {
      const scope = body.scope === "partner" ? "partner" : "customer";
      const channelRaw = String(body.channel || "email");
      const channel: OtpChannel =
        channelRaw === "sms" || channelRaw === "whatsapp" ? channelRaw : "email";
      const destination = String(body.destination || "").trim();
      const code = String(body.code || "").trim();
      const newPassword = String(body.newPassword || "");

      const rlConfirm = await checkSharedRateLimit({
        scope: "reset_otp_confirm",
        identifier: ip,
        maxHits: 8,
        windowSeconds: 900,
      });
      if (!rlConfirm.allowed) return rateLimitExceededResponse(rlConfirm.retryAfterSec);

      const newPwCheck = validateStrongPassword(newPassword);
      if (!newPwCheck.ok) {
        return NextResponse.json({ error: newPwCheck.error }, { status: 400 });
      }
      if (!/^\d{6}$/.test(code)) {
        return NextResponse.json({ error: "Enter the 6-digit OTP code." }, { status: 400 });
      }

      const normalized =
        channel === "email"
          ? destination.toLowerCase()
          : extractIndian10Digits(destination) || "";

      if (channel !== "email" && normalized.length !== 10) {
        return NextResponse.json(
          { error: "Enter a valid 10-digit Indian mobile number." },
          { status: 400 }
        );
      }

      const check = await verifyOtpChallenge({
        destination: normalized,
        purpose: "password_reset",
        code,
      });

      if (!check.ok) {
        return NextResponse.json(
          { error: check.error || "Incorrect or expired OTP code." },
          { status: 400 }
        );
      }

      const nextHash = hashPassword(newPassword);

      if (scope === "partner") {
        const state = await readMarketplace();
        let matched = false;
        await mutateMarketplace((latest) => {
          const owners = latest.owners.map((o) => {
            const matchEmail = channel === "email" && o.email.toLowerCase() === normalized;
            const shop =
              channel !== "email" ? latest.shops.find((s) => s.id === o.shopId) : undefined;
            const matchPhone =
              channel !== "email" &&
              shop &&
              (extractIndian10Digits(shop.phone) === normalized ||
                extractIndian10Digits(shop.whatsapp) === normalized);
            if (matchEmail || matchPhone) {
              matched = true;
              return {
                ...o,
                passwordHash: nextHash,
                passwordUpdatedAt: new Date().toISOString(),
                ...(matchEmail
                  ? { emailVerified: true, emailVerifiedAt: new Date().toISOString() }
                  : {}),
              };
            }
            return o;
          });
          const staffMembers = (latest.staffMembers || []).map((s) => {
            const matchEmail = channel === "email" && s.email.toLowerCase() === normalized;
            const matchPhone =
              channel !== "email" && s.phone && extractIndian10Digits(s.phone) === normalized;
            if (matchEmail || matchPhone) {
              matched = true;
              return { ...s, passwordHash: nextHash };
            }
            return s;
          });
          return { ...latest, owners, staffMembers };
        });

        if (!matched) {
          return NextResponse.json(
            { error: "Could not complete password reset for that contact. Check your code and contact." },
            { status: 400 }
          );
        }

        return NextResponse.json({
          ok: true,
          message: "Password reset! You can now sign in to Fisso Partner with your new password.",
        });
      }

      const updated = await updateNeonCustomerPassword({
        email: channel === "email" ? normalized : undefined,
        phone10: channel !== "email" ? normalized : undefined,
        passwordHash: nextHash,
      });

      if (!updated) {
        return NextResponse.json(
          { error: "Could not save your new password. Please retry." },
          { status: 500 }
        );
      }

      return NextResponse.json({
        ok: true,
        emailVerified: channel === "email",
        message:
          channel === "email"
            ? "Email verified and password updated! You can now sign in with your new password."
            : "Password updated! You can now sign in with your new password.",
      });
    }

    return NextResponse.json({ error: "Invalid account action." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Account request failed. Please retry." }, { status: 500 });
  }
}
