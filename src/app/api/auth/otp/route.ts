import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  attachCustomerSessionCookie,
  CUSTOMER_COOKIE_NAME,
  getCustomerSession,
} from "@/lib/customer-session";
import {
  extractIndian10Digits,
  hashPassword,
  MarketplaceShop,
  MarketplaceState,
  mutateMarketplace,
  readMarketplace,
  StaffRole,
} from "@/lib/marketplace";
import { hasValidCoords } from "@/lib/marketplace-types";
import { upsertVerifiedCustomerAccount } from "@/lib/neon-db";
import {
  getOtpProviderStatus,
  issueOtpChallenge,
  OtpChannel,
  OtpPurpose,
  verifyOtpChallenge,
} from "@/lib/otp-service";
import { attachOwnerSessionCookie, getAuthenticatedOwner } from "@/lib/owner-auth";
import { checkSharedRateLimit } from "@/lib/rate-limit";
import { getClientIp, rateLimitExceededResponse, validateStrongPassword } from "@/lib/security";

function findOwnerOrWorker(
  state: MarketplaceState,
  channel: OtpChannel,
  normalizedDest: string
):
  | {
      found: true;
      paused?: boolean;
      account: {
        id: string;
        shopId: string;
        name: string;
        email: string;
        role: StaffRole;
      };
    }
  | { found: false } {
  if (channel === "email") {
    const owner = state.owners.find((o) => o.email.toLowerCase() === normalizedDest);
    if (owner) {
      return {
        found: true,
        account: {
          id: owner.id,
          shopId: owner.shopId,
          name: owner.name,
          email: owner.email,
          role: owner.role || "OWNER",
        },
      };
    }
    const staff = (state.staffMembers || []).find(
      (s) => s.email.toLowerCase() === normalizedDest
    );
    if (staff) {
      if (!staff.active) return { found: true, paused: true, account: { id: staff.id, shopId: staff.shopId, name: staff.name, email: staff.email, role: staff.role } };
      return {
        found: true,
        account: {
          id: staff.id,
          shopId: staff.shopId,
          name: staff.name,
          email: staff.email,
          role: staff.role,
        },
      };
    }
    return { found: false };
  }

  // Phone match (SMS or WhatsApp)
  const staffByPhone = (state.staffMembers || []).find(
    (s) => s.phone && extractIndian10Digits(s.phone) === normalizedDest
  );
  if (staffByPhone) {
    if (!staffByPhone.active) {
      return {
        found: true,
        paused: true,
        account: {
          id: staffByPhone.id,
          shopId: staffByPhone.shopId,
          name: staffByPhone.name,
          email: staffByPhone.email,
          role: staffByPhone.role,
        },
      };
    }
    return {
      found: true,
      account: {
        id: staffByPhone.id,
        shopId: staffByPhone.shopId,
        name: staffByPhone.name,
        email: staffByPhone.email,
        role: staffByPhone.role,
      },
    };
  }

  const shopByPhone = state.shops.find(
    (sh) =>
      extractIndian10Digits(sh.phone) === normalizedDest ||
      extractIndian10Digits(sh.whatsapp) === normalizedDest
  );
  if (shopByPhone) {
    const owner = state.owners.find((o) => o.shopId === shopByPhone.id);
    if (owner) {
      return {
        found: true,
        account: {
          id: owner.id,
          shopId: owner.shopId,
          name: owner.name,
          email: owner.email,
          role: owner.role || "OWNER",
        },
      };
    }
  }

  return { found: false };
}

function normalizeDestination(
  channel: OtpChannel,
  raw: string
): { ok: true; dest: string } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (channel === "email") {
    const email = trimmed.toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return { ok: false, error: "Enter a valid email address (e.g., name@gmail.com)." };
    }
    return { ok: true, dest: email };
  }
  const digits = extractIndian10Digits(trimmed);
  if (!digits) {
    return {
      ok: false,
      error: "Enter a valid 10-digit Indian mobile number starting with 6–9.",
    };
  }
  return { ok: true, dest: digits };
}

export async function GET() {
  const [state, customerSession] = await Promise.all([readMarketplace(), getCustomerSession()]);
  const owner = await getAuthenticatedOwner(state);
  const providers = getOtpProviderStatus();

  const activeEmail = customerSession.customerEmail || customerSession.verifiedEmails?.[0] || null;
  const emailVerified = Boolean(
    activeEmail
      ? (customerSession.verifiedEmails || []).some(
          (e) => e.toLowerCase() === activeEmail.toLowerCase()
        )
      : (customerSession.verifiedEmails || []).length > 0
  );

  return NextResponse.json(
    {
      providers,
      customer: {
        signedIn:
          Boolean(customerSession.accountKey) ||
          customerSession.verifiedPhones.length > 0 ||
          (customerSession.verifiedEmails || []).length > 0,
        name: customerSession.customerName || null,
        email: activeEmail,
        phone: customerSession.verifiedPhones[0] || customerSession.customerPhone || null,
        phoneVerified: customerSession.verifiedPhones.length > 0,
        emailVerified,
      },
      owner: owner
        ? {
            id: owner.id,
            shopId: owner.shopId,
            name: owner.name,
            email: owner.email,
            role: owner.role,
          }
        : null,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const action = String(body.action || "");

    if (action === "logout_customer") {
      const res = NextResponse.json({ ok: true });
      res.cookies.delete(CUSTOMER_COOKIE_NAME);
      return res;
    }

    const rawChannel = String(body.channel || "email");
    const channel: OtpChannel =
      rawChannel === "sms" || rawChannel === "whatsapp" ? rawChannel : "email";

    const rawPurpose = String(body.purpose || "customer_login");
    const purpose: OtpPurpose =
      rawPurpose === "owner_login" || rawPurpose === "owner_signup"
        ? rawPurpose
        : "customer_login";

    const norm = normalizeDestination(channel, String(body.destination || ""));
    if (!norm.ok) {
      return NextResponse.json({ error: norm.error }, { status: 400 });
    }
    const destination = norm.dest;
    const state = await readMarketplace();

    if (action === "send") {
      const rlSend = await checkSharedRateLimit({
        scope: "otp_send",
        identifier: `${getClientIp(request)}:${destination}`,
        maxHits: 5,
        windowSeconds: 900,
      });
      if (!rlSend.allowed) return rateLimitExceededResponse(rlSend.retryAfterSec);
      if (purpose === "owner_login") {
        const match = findOwnerOrWorker(state, channel, destination);
        if (match.found && match.paused) {
          return NextResponse.json(
            { error: "This staff worker account is currently paused by the Shop Owner." },
            { status: 403 }
          );
        }
        // Prevent account enumeration: return neutral response if account not found
        if (!match.found) {
          return NextResponse.json({
            ok: true,
            maskedDestination: destination.includes("@") ? "your email" : "your mobile",
            deliveryMode: "live",
            provider: "neutral",
            expiresInSeconds: 600,
          });
        }
      }

      if (purpose === "owner_signup" && channel === "email") {
        const exists =
          state.owners.some((o) => o.email.toLowerCase() === destination) ||
          (state.staffMembers || []).some((s) => s.email.toLowerCase() === destination);
        if (exists) {
          return NextResponse.json(
            { error: "An Owner or Staff account with this email already exists. Please Sign In instead." },
            { status: 409 }
          );
        }
      }

      const issued = await issueOtpChallenge({ channel, destination, purpose });
      if (!issued.ok) {
        return NextResponse.json({ error: issued.error }, { status: issued.status });
      }
      return NextResponse.json(issued);
    }

    if (action === "verify") {
      const rlVerify = await checkSharedRateLimit({
        scope: "otp_verify",
        identifier: `${getClientIp(request)}:${destination}`,
        maxHits: 10,
        windowSeconds: 900,
      });
      if (!rlVerify.allowed) return rateLimitExceededResponse(rlVerify.retryAfterSec);
      const code = String(body.code || "");
      const check = await verifyOtpChallenge({ destination, purpose, code });
      if (!check.ok) {
        return NextResponse.json({ error: check.error }, { status: 400 });
      }

      if (purpose === "customer_login") {
        const customerSession = await getCustomerSession();
        // SECURITY: Only persist & trust the destination that was actually OTP-verified!
        const verifiedPhone = channel !== "email" ? destination : undefined;
        const verifiedEmail = channel === "email" ? destination : undefined;
        const fullName = String(body.name || "").trim() || "Customer";

        const savedCustomer = await upsertVerifiedCustomerAccount({
          phone10: verifiedPhone,
          email: verifiedEmail,
          fullName,
          emailVerified: channel === "email",
          phoneVerified: channel !== "email",
        });

        const res = NextResponse.json({
          ok: true,
          verified: true,
          customer: {
            name: savedCustomer.fullName,
            email: savedCustomer.email,
            phone: savedCustomer.phone10 ? `+91 ${savedCustomer.phone10}` : undefined,
            emailVerified: savedCustomer.emailVerified,
            phoneVerified: savedCustomer.phoneVerified,
          },
        });
        attachCustomerSessionCookie(res, customerSession, {
          accountKey:
            customerSession.accountKey ||
            (savedCustomer.phoneVerified && savedCustomer.phone10
              ? savedCustomer.phone10
              : savedCustomer.email
              ? `email:${savedCustomer.email}`
              : undefined),
          phone: savedCustomer.phoneVerified ? savedCustomer.phone10 || undefined : undefined,
          email: savedCustomer.emailVerified ? savedCustomer.email || undefined : undefined,
          customerName: savedCustomer.fullName,
        });
        return res;
      }

      if (purpose === "owner_login") {
        const match = findOwnerOrWorker(state, channel, destination);
        if (!match.found || match.paused) {
          return NextResponse.json(
            { error: "Owner or Staff account not found or is paused." },
            { status: 403 }
          );
        }
        const res = NextResponse.json({
          ok: true,
          verified: true,
          owner: match.account,
        });
        attachOwnerSessionCookie(res, match.account.id);
        return res;
      }

      if (purpose === "owner_signup") {
        const ownerName = String(body.name || "").trim();
        const shopName = String(body.shopName || "").trim();
        const city = String(body.city || "").trim();
        const shopAddress = String(body.address || "").trim();
        const shopArea = String(body.area || "").trim();
        const shopLandmark = String(body.landmark || "").trim();
        const shopPincode = String(body.pincode || "").replace(/\D/g, "").slice(0, 6);
        const phoneInput = String(body.phone || (channel !== "email" ? destination : ""));
        const emailInput =
          channel === "email"
            ? destination
            : String(body.email || "").trim().toLowerCase();
        const passwordInput = String(body.password || "");
        if (passwordInput) {
          const pwCheck = validateStrongPassword(passwordInput);
          if (!pwCheck.ok) {
            return NextResponse.json({ error: pwCheck.error }, { status: 400 });
          }
        }

        if (ownerName.length < 2 || shopName.length < 2 || !emailInput.includes("@")) {
          return NextResponse.json(
            { error: "Owner name, shop name, and email are required to finish registration." },
            { status: 400 }
          );
        }
        if (body.locationConfirmed === false || !hasValidCoords(body.lat, body.lng)) {
          return NextResponse.json(
            { error: "Please pin your exact shop location on the map before finishing registration." },
            { status: 400 }
          );
        }
        if (!shopAddress || !shopArea || !city || shopPincode.length !== 6) {
          return NextResponse.json(
            { error: "Shop address, area/locality, city, and 6-digit pincode are required." },
            { status: 400 }
          );
        }

        const shopLat = Number(Number(body.lat).toFixed(6));
        const shopLng = Number(Number(body.lng).toFixed(6));
        const shopId = crypto.randomUUID();
        const ownerId = crypto.randomUUID();
        const slug =
          shopName
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "") || `shop-${Date.now()}`;
        const phone10 = extractIndian10Digits(phoneInput) || "";

        const newShop: MarketplaceShop = {
          id: shopId,
          slug,
          name: shopName,
          tagline: "Fresh catch delivered daily",
          specialty: "Dam Fish • Sea Fish • Hygienic Cut",
          specialistType: "both",
          coverImage: "/images/seer-fish.webp",
          address: shopAddress,
          area: shopArea,
          landmark: shopLandmark,
          city,
          pincode: shopPincode,
          lat: shopLat,
          lng: shopLng,
          mapsUrl:
            String(body.mapsUrl || "").trim() ||
            `https://www.google.com/maps?q=${shopLat},${shopLng}`,
          phone: phone10 ? `+91 ${phone10.slice(0, 5)} ${phone10.slice(5)}` : "",
          whatsapp: phone10 ? `91${phone10}` : "",
          fssaiNumber: "",
          upiId: `${slug}@okicici`,
          upiPayeeName: shopName,
          upiEnabled: true,
          razorpayEnabled: false,
          razorpayMode: "test",
          codEnabled: true,
          codMaxLimit: 2500,
          accentColor: "#10B981",
          hours: "6:00 AM – 9:30 PM",
          isOpen: false,
          deliveryEnabled: true,
          isVerified: false,
          isSample: false,
          isDemo: false,
          status: "pending",
          hourlySlotCap: 12,
          rating: 0,
          reviewCount: 0,
          maxDeliveryRadiusKm: 12,
          deliveryBaseFee: 25,
          deliveryPerKmFee: 8,
          freeDeliveryMinBill: 699,
          expressEtaNote: "25–35 mins chill-box delivery",
          slotTimings: "Morning 6–9 AM • Evening 5–8 PM",
        };

        let conflict = false;
        await mutateMarketplace((latest) => {
          const dup =
            latest.owners.some((o) => o.email.toLowerCase() === emailInput) ||
            (latest.staffMembers || []).some((s) => s.email.toLowerCase() === emailInput);
          if (dup) {
            conflict = true;
            return latest;
          }
          return {
            ...latest,
            shops: [...latest.shops, newShop],
            owners: [
              ...latest.owners,
              {
                id: ownerId,
                shopId,
                name: ownerName,
                email: emailInput,
                passwordHash: hashPassword(
                  passwordInput.length >= 6 ? passwordInput : crypto.randomUUID()
                ),
                role: "OWNER",
                emailVerified: channel === "email",
                ...(channel === "email" ? { emailVerifiedAt: new Date().toISOString() } : {}),
              },
            ],
          };
        });

        if (conflict) {
          return NextResponse.json(
            { error: "An account with this email already exists." },
            { status: 409 }
          );
        }

        const res = NextResponse.json({
          ok: true,
          verified: true,
          owner: {
            id: ownerId,
            shopId,
            name: ownerName,
            email: emailInput,
            role: "OWNER" as StaffRole,
            emailVerified: channel === "email",
          },
          shop: newShop,
        });
        attachOwnerSessionCookie(res, ownerId);
        return res;
      }
    }

    return NextResponse.json({ error: "Unsupported OTP action." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }
}
