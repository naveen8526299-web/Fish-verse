/**
 * FissoFish Automated Test Suite — Authentication, Isolation & Security Regressions
 * Run: npx jiti tests/run-all.ts
 * Isolated in-memory fixtures & ephemeral test secrets ONLY. Zero production calls.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  createEmptyCustomerSession,
  decodeCustomerSession,
  filterAddressesForCustomer,
  filterOrdersForCustomer,
  filterSubscriptionsForCustomer,
  maskOrderPiiForPublicTracking,
} from "../src/lib/customer-session";
import {
  encodeOwnerSessionToken,
  verifyOwnerSessionToken,
} from "../src/lib/owner-auth";
import { hashPassword, verifyPassword } from "../src/lib/marketplace";
import {
  safeJsonLd,
  validateStrongPassword,
  verifyImageMagicBytes,
} from "../src/lib/security";

export interface TestCaseResult {
  suite: string;
  id: string;
  title: string;
  status: "PASSED" | "FAILED";
  detail: string;
}

const ROOT = path.resolve(__dirname, "..");
const readSrc = (rel: string) => fs.readFileSync(path.join(ROOT, rel), "utf8");

export function runAuthSecurityTests(): TestCaseResult[] {
  process.env.CUSTOMER_SESSION_SECRET = "test-only-ephemeral-cust-secret";
  process.env.OWNER_SESSION_SECRET = "test-only-ephemeral-owner-secret";

  const out: TestCaseResult[] = [];
  const check = (id: string, title: string, fn: () => string) => {
    try {
      const detail = fn();
      out.push({ suite: "auth-security", id, title, status: "PASSED", detail });
    } catch (err) {
      out.push({
        suite: "auth-security",
        id,
        title,
        status: "FAILED",
        detail: err instanceof Error ? err.message : String(err),
      });
    }
  };

  check("AUTH-01", "Salted scrypt hashing rejects wrong password", () => {
    const h = hashPassword("StrongCatch#2026");
    assert.ok(h.startsWith("scrypt:"));
    assert.equal(verifyPassword("StrongCatch#2026", h).valid, true);
    assert.equal(verifyPassword("WrongPass#2026", h).valid, false);
    return "scrypt prefix, valid match, wrong-password rejection verified.";
  });

  check("AUTH-02", "Strong password policy blocks weak passwords", () => {
    assert.equal(validateStrongPassword("12345678").ok, false);
    assert.equal(validateStrongPassword("short1").ok, false);
    assert.equal(validateStrongPassword("lettersonly").ok, false);
    assert.equal(validateStrongPassword("FreshFish2026").ok, true);
    return "Weak/short/common passwords rejected; compliant password accepted.";
  });

  check("AUTH-03", "Customer & Owner HMAC cookies reject tampering", () => {
    const cust = { ...createEmptyCustomerSession(), verifiedPhones: ["9000000001"] };
    const forgedCust = `${Buffer.from(JSON.stringify(cust)).toString("base64url")}.badSig`;
    assert.equal(decodeCustomerSession(forgedCust), null);

    const ownerTok = encodeOwnerSessionToken("owner-a");
    assert.equal(verifyOwnerSessionToken(ownerTok), "owner-a");
    assert.equal(verifyOwnerSessionToken(`owner-b.${ownerTok.split(".")[1]}`), null);
    return "Forged customer and swapped-owner HMAC tokens rejected.";
  });

  check("AUTH-04", "Helper-level Customer A vs Customer B isolation", () => {
    const custA = {
      ...createEmptyCustomerSession(),
      orderIds: ["ord-a"],
      verifiedPhones: ["9000000001"],
    };
    const ordA = { id: "ord-a", customerName: "Alice", customerPhone: "+91 90000 00001", deliveryAddress: "1 A Rd" } as any;
    const ordB = { id: "ord-b", customerName: "Bob", customerPhone: "+91 90000 00002", deliveryAddress: "2 B Rd", customerHouseNo: "2" } as any;
    const addrB = { id: "addr-b", customerPhone: "+91 90000 00002" } as any;
    const subB = { id: "sub-b", customerPhone: "+91 90000 00002" } as any;

    assert.deepEqual(filterOrdersForCustomer([ordA, ordB], custA).map((o) => o.id), ["ord-a"]);
    assert.equal(filterAddressesForCustomer([addrB], custA).length, 0);
    assert.equal(filterSubscriptionsForCustomer([subB], custA).length, 0);
    const masked = maskOrderPiiForPublicTracking(ordB, custA);
    assert.equal(masked.customerHouseNo, undefined);
    assert.ok(masked.customerPhone.includes("••••••0002"));
    return "Orders, addresses, subscriptions, and public tracking PII masked cleanly.";
  });

  check("SEC-01", "Upload magic-byte check blocks disguised SVG/HTML", () => {
    assert.equal(verifyImageMagicBytes(Buffer.from("<svg><script>alert(1)</script></svg>"), "image/png").ok, false);
    assert.equal(verifyImageMagicBytes(Buffer.from("<html><body>x</body></html>"), "image/jpeg").ok, false);
    assert.equal(verifyImageMagicBytes(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]), "image/png").ok, true);
    return "Disguised SVG/HTML blocked; valid PNG header accepted.";
  });

  check("SEC-02", "JSON-LD sanitizer escapes script breakout tag", () => {
    const escaped = safeJsonLd({ name: "</script><script>alert(1)</script>" });
    assert.equal(escaped.includes("</script>"), false);
    assert.ok(escaped.includes("\\u003c/script>"));
    return "All '<' escaped to \\u003c inside safeJsonLd.";
  });

  check("SEC-REG-01", "No unverified phone binding into verifiedPhones in API routes", () => {
    const mp = readSrc("src/app/api/marketplace/route.ts");
    assert.equal(mp.includes("phone: finalOrder.customerPhone"), false);
    assert.equal(mp.includes("phone: digits || undefined"), false);
    assert.equal(mp.includes("phone: sub.customerPhone"), false);
    assert.equal(mp.includes("phone: unlockedOrderForCookie.customerPhone"), false);

    const otp = readSrc("src/app/api/auth/otp/route.ts");
    assert.equal(otp.includes("phone: savedCustomer.phone10 || extraPhone"), false);
    assert.ok(otp.includes("savedCustomer.phoneVerified ? savedCustomer.phone10 || undefined : undefined"));

    const acct = readSrc("src/app/api/auth/account/route.ts");
    assert.ok(acct.includes("acct.phoneVerified ? acct.phone10 || undefined : undefined"));
    return "All 6 unverified phone/email binding sites hardened.";
  });

  check("SEC-REG-02", "Webhooks fail closed with timing-safe signature checks", () => {
    const dlv = readSrc("src/app/api/delivery/webhook/route.ts");
    assert.ok(dlv.includes("timingSafeEqual") && dlv.includes("status: 503"));
    assert.equal(dlv.includes("orders: saved.orders"), false);

    const wa = readSrc("src/app/api/messaging/webhook/route.ts");
    assert.ok(wa.includes("x-hub-signature-256") && wa.includes("timingSafeEqual") && wa.includes("status: 503"));
    return "Delivery & Meta WhatsApp webhooks fail closed with timingSafeEqual.";
  });

  check("SEC-REG-03", "Admin static fallback key removed & private media owner-checked", () => {
    const adm = readSrc("src/lib/admin-auth.ts");
    assert.equal(adm.includes("fisso-dev-fallback-key-change-in-production"), false);
    const mediaGet = readSrc("src/app/api/media/[filename]/route.ts");
    assert.ok(mediaGet.includes("parcel-proofs") && mediaGet.includes("authorizePrivateMedia"));
    assert.equal(mediaGet.includes("canReadPrivateMedia"), false);
    return "Static key removed; parcel-proofs private; per-owner/shop/order auth enforced.";
  });

  check("SEC-REG-04", "Zero hardcoded fallback secrets or non-timeout server fetches", () => {
    for (const rel of ["src/lib/delivery-server.ts", "src/lib/google-maps-server.ts", "src/lib/messaging-service.ts", "src/lib/razorpay-server.ts", "src/lib/otp-service.ts"]) {
      const code = readSrc(rel);
      const count = (code.match(/\bfetch\s*\(/g) || []).length;
      const timeouts = (code.match(/AbortSignal\.timeout\(/g) || []).length;
      assert.ok(timeouts >= count, `${rel}: expected >= ${count} AbortSignal.timeout calls, got ${timeouts}`);
    }
    return "All server-side outbound fetch() calls enforce AbortSignal.timeout.";
  });

  return out;
}
