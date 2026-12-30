import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  hashPassword,
  MarketplaceShop,
  mutateMarketplace,
  readMarketplace,
  StaffMember,
  verifyPassword,
} from "@/lib/marketplace";
import {
  ALL_ITEM_CATEGORIES,
  hasValidCoords,
  ITEM_CATEGORY_META,
  type ItemCategory,
} from "@/lib/marketplace-types";
import { createShopCategoryApprovalRequest } from "@/lib/categories-db";
import { verifyOtpChallenge } from "@/lib/otp-service";
import {
  attachOwnerSessionCookie,
  getAuthenticatedOwner,
  OWNER_COOKIE_NAME,
  requireOwnerForShop,
} from "@/lib/owner-auth";
import { normalizeIndianMobile } from "@/lib/phone";
import { checkSharedRateLimit } from "@/lib/rate-limit";
import {
  getClientIp,
  rateLimitExceededResponse,
  validateStrongPassword,
} from "@/lib/security";

const COOKIE_NAME = OWNER_COOKIE_NAME;
const MAX_STAFF_PER_SHOP = 50;

function sanitizeStaff(list: StaffMember[], shopId: string) {
  return list
    .filter((s) => s.shopId === shopId)
    .map(({ passwordHash: _pw, ...safe }) => safe);
}

export async function GET() {
  const state = await readMarketplace();
  const account = await getAuthenticatedOwner(state);
  if (!account) {
    return NextResponse.json({ owner: null });
  }

  return NextResponse.json({
    owner: {
      id: account.id,
      shopId: account.shopId,
      name: account.name,
      email: account.email,
      role: account.role,
      emailVerified: Boolean(account.emailVerified),
    },
  });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const state = await readMarketplace();
    const action = String(body.action || "");

    if (action === "logout") {
      const res = NextResponse.json({ owner: null });
      res.cookies.delete(COOKIE_NAME);
      return res;
    }

    if (action === "login") {
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");
      const rlLogin = await checkSharedRateLimit({
        scope: "owner_login",
        identifier: `${getClientIp(request)}:${email}`,
        maxHits: 8,
        windowSeconds: 900,
      });
      if (!rlLogin.allowed) return rateLimitExceededResponse(rlLogin.retryAfterSec);

      const matchedOwner = state.owners.find((o) => o.email.toLowerCase() === email);
      const ownerCheck = matchedOwner ? verifyPassword(password, matchedOwner.passwordHash) : null;
      const owner = matchedOwner && ownerCheck?.valid ? matchedOwner : undefined;

      const matchedStaff = !owner
        ? (state.staffMembers || []).find((s) => s.email.toLowerCase() === email)
        : undefined;
      const staffCheck = matchedStaff ? verifyPassword(password, matchedStaff.passwordHash) : null;
      const staff = matchedStaff && staffCheck?.valid ? matchedStaff : undefined;

      if (staff && !staff.active) {
        return NextResponse.json(
          { error: "This staff account is paused. Ask your Shop Owner to re-activate it." },
          { status: 403 }
        );
      }

      const account = owner
        ? { id: owner.id, shopId: owner.shopId, name: owner.name, email: owner.email, role: owner.role || "OWNER" }
        : staff
        ? { id: staff.id, shopId: staff.shopId, name: staff.name, email: staff.email, role: staff.role }
        : null;

      if (!account) {
        return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
      }

      // Transparently upgrade legacy SHA-256 hashes to per-user salted scrypt
      if (owner && ownerCheck?.needsRehash) {
        const nextHash = hashPassword(password);
        await mutateMarketplace((latest) => ({
          ...latest,
          owners: latest.owners.map((o) => (o.id === owner.id ? { ...o, passwordHash: nextHash } : o)),
        })).catch(() => {});
      } else if (staff && staffCheck?.needsRehash) {
        const nextHash = hashPassword(password);
        await mutateMarketplace((latest) => ({
          ...latest,
          staffMembers: (latest.staffMembers || []).map((s) =>
            s.id === staff.id ? { ...s, passwordHash: nextHash } : s
          ),
        })).catch(() => {});
      }

      const res = NextResponse.json({ owner: account });
      attachOwnerSessionCookie(res, account.id);
      return res;
    }

    if (action === "add_staff") {
      const shopId = String(body.shopId || "");
      const auth = await requireOwnerForShop(state, shopId, ["OWNER", "MANAGER"]);
      if (!auth.ok) return auth.response;

      const name = String(body.name || "").trim();
      const email = String(body.email || "").trim().toLowerCase();
      const phone = String(body.phone || "").trim();
      const password = String(body.password || "");
      const rawRole = String(body.role || "BILLING");
      const role: StaffMember["role"] =
        rawRole === "MANAGER" || rawRole === "CUTTING_DESK" || rawRole === "DISPATCH"
          ? rawRole
          : "BILLING";

      const staffPwCheck = validateStrongPassword(password);
      if (name.length < 2 || !email.includes("@")) {
        return NextResponse.json(
          { error: "Staff name and valid email are required." },
          { status: 400 }
        );
      }
      if (!staffPwCheck.ok) {
        return NextResponse.json({ error: staffPwCheck.error }, { status: 400 });
      }

      let errorMsg: string | null = null;
      const saved = await mutateMarketplace((latest) => {
        const shopStaff = (latest.staffMembers || []).filter((s) => s.shopId === shopId);
        if (shopStaff.length >= MAX_STAFF_PER_SHOP) {
          errorMsg = `Staff limit reached (${MAX_STAFF_PER_SHOP} staff per shop). Remove inactive staff first.`;
          return latest;
        }
        const emailExists =
          latest.owners.some((o) => o.email.toLowerCase() === email) ||
          (latest.staffMembers || []).some((s) => s.email.toLowerCase() === email);
        if (emailExists) {
          errorMsg = "This email already belongs to another owner or staff account.";
          return latest;
        }
        const newStaff: StaffMember = {
          id: crypto.randomUUID(),
          shopId,
          name,
          email,
          phone: phone || undefined,
          passwordHash: hashPassword(password),
          role,
          active: true,
          createdAt: new Date().toISOString(),
        };
        return {
          ...latest,
          staffMembers: [newStaff, ...(latest.staffMembers || [])],
        };
      });

      if (errorMsg) {
        return NextResponse.json({ error: errorMsg }, { status: 409 });
      }
      return NextResponse.json({
        staffMembers: sanitizeStaff(saved.staffMembers, shopId),
      });
    }

    if (action === "toggle_staff") {
      const shopId = String(body.shopId || "");
      const staffId = String(body.staffId || "");
      const auth = await requireOwnerForShop(state, shopId, ["OWNER", "MANAGER"]);
      if (!auth.ok) return auth.response;

      const saved = await mutateMarketplace((latest) => ({
        ...latest,
        staffMembers: (latest.staffMembers || []).map((s) =>
          s.id === staffId && s.shopId === shopId ? { ...s, active: !s.active } : s
        ),
      }));
      return NextResponse.json({
        staffMembers: sanitizeStaff(saved.staffMembers, shopId),
      });
    }

    if (action === "delete_staff") {
      const shopId = String(body.shopId || "");
      const staffId = String(body.staffId || "");
      const auth = await requireOwnerForShop(state, shopId, ["OWNER", "MANAGER"]);
      if (!auth.ok) return auth.response;

      const saved = await mutateMarketplace((latest) => ({
        ...latest,
        staffMembers: (latest.staffMembers || []).filter(
          (s) => !(s.id === staffId && s.shopId === shopId)
        ),
      }));
      return NextResponse.json({
        staffMembers: sanitizeStaff(saved.staffMembers, shopId),
      });
    }

    if (action === "signup") {
      const rlSignup = await checkSharedRateLimit({
        scope: "owner_signup",
        identifier: getClientIp(request),
        maxHits: 5,
        windowSeconds: 3600,
      });
      if (!rlSignup.allowed) return rateLimitExceededResponse(rlSignup.retryAfterSec);

      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");
      const ownerName = String(body.name || "").trim();
      const shopName = String(body.shopName || "").trim();
      if (!email || !ownerName || !shopName) {
        return NextResponse.json(
          { error: "Name, shop name, and email are required." },
          { status: 400 }
        );
      }
      const signupPwCheck = validateStrongPassword(password);
      if (!signupPwCheck.ok) {
        return NextResponse.json({ error: signupPwCheck.error }, { status: 400 });
      }
      if (state.owners.some((o) => o.email.toLowerCase() === email)) {
        return NextResponse.json(
          { error: "An owner account with this email already exists." },
          { status: 409 }
        );
      }

      const emailOtpCode = String(body.emailOtpCode || "").trim();
      const rlVerify = await checkSharedRateLimit({
        scope: "owner_signup_otp_verify",
        identifier: `${getClientIp(request)}:${email}`,
        maxHits: 10,
        windowSeconds: 900,
      });
      if (!rlVerify.allowed) return rateLimitExceededResponse(rlVerify.retryAfterSec);

      if (!/^\d{6}$/.test(emailOtpCode)) {
        return NextResponse.json(
          { error: "Please verify your shop email with the 6-digit OTP code before registering." },
          { status: 400 }
        );
      }
      const otpCheck = await verifyOtpChallenge({
        destination: email,
        purpose: "owner_signup",
        code: emailOtpCode,
      });
      if (!otpCheck.ok) {
        return NextResponse.json(
          { error: otpCheck.error || "Invalid or expired email verification OTP." },
          { status: 400 }
        );
      }

      const shopId = crypto.randomUUID();
      const slug =
        shopName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "") || `shop-${Date.now()}`;

      const rawPrimary = String(body.phone || "").trim();
      const rawCare = String(body.customerCarePhone || rawPrimary).trim();
      const validCare = normalizeIndianMobile(rawCare);
      if (body.customerCarePhone && !validCare) {
        return NextResponse.json(
          { error: "Shop Customer Care Phone must be a valid 10-digit Indian mobile number (starting with 6–9)." },
          { status: 400 }
        );
      }
      const rawCareWa = String(body.customerCareWhatsapp || "").trim();
      const validCareWa = rawCareWa ? normalizeIndianMobile(rawCareWa) : validCare;
      if (rawCareWa && !validCareWa) {
        return NextResponse.json(
          { error: "Customer Care WhatsApp must be a valid 10-digit Indian mobile number." },
          { status: 400 }
        );
      }

      const rawLat = Number(body.lat);
      const rawLng = Number(body.lng);
      if (body.locationConfirmed === false || !hasValidCoords(body.lat, body.lng)) {
        return NextResponse.json(
          { error: "Please pin your exact shop location on the map (area search, tap map, or GPS) before registering." },
          { status: 400 }
        );
      }
      const shopLat = Number(rawLat.toFixed(6));
      const shopLng = Number(rawLng.toFixed(6));
      const shopAddress = String(body.address || "").trim();
      const shopArea = String(body.area || "").trim();
      const shopLandmark = String(body.landmark || "").trim();
      const shopCity = String(body.city || "").trim();
      const shopPincode = String(body.pincode || "").replace(/\D/g, "").slice(0, 6);
      if (!shopAddress) {
        return NextResponse.json({ error: "Shop door no. and street address are required." }, { status: 400 });
      }
      if (!shopArea) {
        return NextResponse.json({ error: "Shop area / locality is required." }, { status: 400 });
      }
      if (!shopCity) {
        return NextResponse.json({ error: "Shop city is required." }, { status: 400 });
      }
      if (shopPincode.length !== 6) {
        return NextResponse.json({ error: "Please enter a valid 6-digit shop pincode." }, { status: 400 });
      }
      const submittedMapsUrl = String(body.mapsUrl || "").trim();
      const shopMapsUrl =
        submittedMapsUrl || `https://www.google.com/maps?q=${shopLat},${shopLng}`;

      // Multi-category shop selection (restricted categories like pigeon require admin approval!)
      const rawCats = Array.isArray(body.shopCategories)
        ? (body.shopCategories as unknown[])
            .map(String)
            .filter((c): c is ItemCategory => ALL_ITEM_CATEGORIES.includes(c as ItemCategory))
        : (["fish"] as ItemCategory[]);
      const requestedCategories: ItemCategory[] = rawCats.length > 0 ? Array.from(new Set(rawCats)) : ["fish"];
      const immediatelyAllowedCategories = requestedCategories.filter(
        (c) => !ITEM_CATEGORY_META[c].requiresComplianceApproval
      );
      const restrictedRequested = requestedCategories.filter(
        (c) => ITEM_CATEGORY_META[c].requiresComplianceApproval
      );
      const effectiveCategories: ItemCategory[] =
        immediatelyAllowedCategories.length > 0 ? immediatelyAllowedCategories : ["fish"];
      const primaryCategory = effectiveCategories[0];
      const deliveryRadiusKm = Math.max(
        1,
        Math.min(50, Number(body.deliveryRadiusKm) || 12)
      );
      const deliveryEnabled =
        typeof body.deliveryEnabled === "boolean" ? body.deliveryEnabled : true;
      const allowPickup =
        typeof body.allowPickup === "boolean" ? body.allowPickup : true;
      const fssaiNumber = String(body.fssaiNumber || "").trim().slice(0, 30);
      const coverImg = String(body.coverImage || "").trim().startsWith("/")
        ? String(body.coverImage).trim()
        : ITEM_CATEGORY_META[primaryCategory].imageUrl;
      const shopTagline =
        String(body.tagline || "").trim().slice(0, 140) ||
        `Fresh ${effectiveCategories.map((c) => ITEM_CATEGORY_META[c].labelEn).join(", ")} delivered daily`;

      const newShop: MarketplaceShop = {
        id: shopId,
        slug,
        name: shopName,
        tagline: shopTagline,
        specialty: effectiveCategories.map((c) => ITEM_CATEGORY_META[c].labelEn).join(" • "),
        specialistType: "both",
        shopCategories: effectiveCategories,
        coverImage: coverImg,
        address: shopAddress,
        area: shopArea,
        landmark: shopLandmark,
        city: shopCity,
        pincode: shopPincode,
        lat: shopLat,
        lng: shopLng,
        mapsUrl: shopMapsUrl,
        phone: validCare ? `+91 ${validCare.slice(0, 5)} ${validCare.slice(5)}` : rawPrimary,
        whatsapp: validCareWa ? `91${validCareWa}` : validCare ? `91${validCare}` : "",
        customerCarePhone: validCare || undefined,
        customerCareWhatsapp: validCareWa || validCare || undefined,
        customerCareHours: String(body.customerCareHours || "6:30 AM – 8:30 PM IST").trim(),
        fssaiNumber,
        upiId: `${slug}@okicici`,
        upiPayeeName: shopName,
        upiEnabled: true,
        razorpayEnabled: false,
        razorpayMode: "test",
        codEnabled: true,
        codMaxLimit: 2500,
        accentColor: ITEM_CATEGORY_META[primaryCategory].accentColor,
        hours: String(body.hours || "6:30 AM – 9:00 PM").trim(),
        isOpen: false,
        deliveryEnabled,
        allowDelivery: deliveryEnabled,
        allowPickup,
        isVerified: false,
        isSample: false,
        isDemo: false,
        status: "pending",
        hourlySlotCap: 12,
        rating: 0,
        reviewCount: 0,
        maxDeliveryRadiusKm: deliveryRadiusKm,
        deliveryBaseFee: 25,
        deliveryPerKmFee: 8,
        freeDeliveryMinBill: 699,
        expressEtaNote: "25–35 mins chill-box delivery",
        slotTimings: "Morning 6–9 AM • Evening 5–8 PM",
      };

      const ownerId = crypto.randomUUID();
      let conflict = false;
      await mutateMarketplace((latest) => {
        const dup =
          latest.owners.some((o) => o.email.toLowerCase() === email) ||
          (latest.staffMembers || []).some((s) => s.email.toLowerCase() === email);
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
              email,
              passwordHash: hashPassword(password),
              role: "OWNER",
              emailVerified: true,
              emailVerifiedAt: new Date().toISOString(),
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

      if (restrictedRequested.length > 0) {
        for (const cat of restrictedRequested) {
          await createShopCategoryApprovalRequest({
            shopId,
            itemCategory: cat,
            complianceNote: "Requested during shop onboarding; requires admin legal/FSSAI review.",
          }).catch(() => {});
        }
      }

      const res = NextResponse.json({
        owner: {
          id: ownerId,
          shopId,
          name: ownerName,
          email,
          role: "OWNER",
          emailVerified: true,
        },
      });
      attachOwnerSessionCookie(res, ownerId);
      return res;
    }

    return NextResponse.json({ error: "Unsupported auth action." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Invalid auth payload." }, { status: 400 });
  }
}
