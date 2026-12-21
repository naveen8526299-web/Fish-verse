import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { CUSTOMER_COOKIE_NAME, decodeCustomerSession } from "@/lib/customer-session";
import { OWNER_COOKIE_NAME, verifyOwnerSessionToken } from "@/lib/owner-auth";
import { mutateMarketplace, readMarketplace } from "@/lib/marketplace";
import { createDataPrincipalRequestDb, isLegalDbConfigured } from "@/lib/legal-db";
import { DEVICE_COOKIE_NAME, verifySignedDeviceCookie } from "@/lib/server-secrets";

/**
 * In-app Account Deletion endpoint for BOTH Customer and Partner apps.
 * Satisfies Apple App Store Guideline 5.1.1(v), Google Play Data Safety,
 * and India's DPDP Act 2023 erasure obligations.
 *
 * Non-statutory personal profile/login data is deactivated & anonymized
 * immediately; statutory tax invoices and append-only audit logs are retained
 * strictly as required by Indian law.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      scope?: "customer" | "partner";
      confirmText?: string;
      reason?: string;
    };
    const scope = body.scope === "partner" ? "partner" : "customer";
    const confirmText = String(body.confirmText || "").trim().toUpperCase();
    const reason = String(body.reason || "").trim().slice(0, 500);

    if (confirmText !== "DELETE") {
      return NextResponse.json(
        { error: 'Please type "DELETE" to confirm permanent account deletion.' },
        { status: 400 }
      );
    }

    const cookieStore = await cookies();

    if (scope === "partner") {
      const ownerId = verifyOwnerSessionToken(cookieStore.get(OWNER_COOKIE_NAME)?.value);
      if (!ownerId) {
        return NextResponse.json(
          { error: "Please sign in to your Partner account to delete it." },
          { status: 401 }
        );
      }

      const state = await readMarketplace();
      const owner = state.owners.find((o) => o.id === ownerId);
      const staff = (state.staffMembers || []).find((s) => s.id === ownerId);

      if (!owner && !staff) {
        return NextResponse.json({ error: "Partner account not found." }, { status: 404 });
      }

      const erasedTag = `deleted_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;
      const accountEmail = owner?.email || staff?.email;

      await mutateMarketplace((latest) => {
        if (owner) {
          const shopId = owner.shopId;
          const remainingOwners = latest.owners.filter((o) => o.id !== ownerId);
          const otherOwnerExists = remainingOwners.some((o) => o.shopId === shopId);
          return {
            ...latest,
            owners: remainingOwners,
            staffMembers: otherOwnerExists
              ? latest.staffMembers || []
              : (latest.staffMembers || []).map((s) =>
                  s.shopId === shopId ? { ...s, active: false } : s
                ),
            shops: otherOwnerExists
              ? latest.shops
              : latest.shops.map((s) =>
                  s.id === shopId
                    ? {
                        ...s,
                        isOpen: false,
                        openMode: "force_closed",
                        closedReason: "Account closed by owner",
                      }
                    : s
                ),
            orders: latest.orders.map((o) =>
              o.shopId === shopId ? { ...o, shopCarePhoneSnapshot: undefined } : o
            ),
          };
        }
        return {
          ...latest,
          staffMembers: (latest.staffMembers || []).filter((s) => s.id !== ownerId),
        };
      });

      let ticketNo = erasedTag;
      if (isLegalDbConfigured()) {
        const rec = await createDataPrincipalRequestDb({
          userId: ownerId,
          userEmail: accountEmail,
          requestType: "erasure",
          details: `Immediate Partner account deletion (${owner ? "OWNER" : "STAFF"}). ${reason}`,
        }).catch(() => null);
        if (rec?.ticketNo) ticketNo = rec.ticketNo;
      }

      const res = NextResponse.json({
        ok: true,
        scope: "partner",
        deleted: true,
        referenceId: ticketNo,
        message:
          "Your Partner login has been permanently deleted and your shop paused. Statutory tax invoices remain archived as required by Indian law.",
      });
      res.cookies.delete(OWNER_COOKIE_NAME);
      return res;
    }

    // Customer account deletion & immediate anonymization
    const customerSess = decodeCustomerSession(cookieStore.get(CUSTOMER_COOKIE_NAME)?.value);
    const signedDevice = verifySignedDeviceCookie(cookieStore.get(DEVICE_COOKIE_NAME)?.value);
    const principal = customerSess?.customerId || signedDevice;

    if (!principal) {
      return NextResponse.json(
        { error: "No active customer session found on this device." },
        { status: 400 }
      );
    }

    const phones = new Set(
      (customerSess?.verifiedPhones || []).map((p) => p.replace(/\D/g, "").slice(-10))
    );
    const addressIds = new Set(customerSess?.addressIds || []);
    const orderIds = new Set(customerSess?.orderIds || []);
    const subIds = new Set(customerSess?.subscriptionIds || []);

    await mutateMarketplace((latest) => ({
      ...latest,
      addresses: latest.addresses.filter((a) => {
        const p = a.customerPhone.replace(/\D/g, "").slice(-10);
        return !addressIds.has(a.id) && !phones.has(p);
      }),
      subscriptions: latest.subscriptions.filter((s) => {
        const p = s.customerPhone.replace(/\D/g, "").slice(-10);
        return !subIds.has(s.id) && !phones.has(p);
      }),
      orders: latest.orders.map((o) => {
        const p = o.customerPhone.replace(/\D/g, "").slice(-10);
        if (orderIds.has(o.id) || (p.length === 10 && phones.has(p))) {
          return {
            ...o,
            customerName: "Deleted Customer",
            customerPhone: "",
            customerAltWhatsapp: undefined,
            customerHouseNo: undefined,
            customerStreet: undefined,
            customerLandmark: undefined,
            customerMapsUrl: undefined,
            deliveryAddress: "Anonymized upon account deletion",
          };
        }
        return o;
      }),
    }));

    let ticketNo = `del_${crypto.randomBytes(4).toString("hex")}`;
    if (isLegalDbConfigured()) {
      const rec = await createDataPrincipalRequestDb({
        userId: principal,
        userEmail: customerSess?.customerEmail,
        requestType: "erasure",
        details: `Immediate Customer account & PII deletion completed. ${reason}`,
      }).catch(() => null);
      if (rec?.ticketNo) ticketNo = rec.ticketNo;
    }

    const res = NextResponse.json({
      ok: true,
      scope: "customer",
      deleted: true,
      referenceId: ticketNo,
      message:
        "Your profile, saved addresses, and active session have been permanently deleted. Statutory tax invoices remain anonymized per Indian law.",
    });
    res.cookies.delete(CUSTOMER_COOKIE_NAME);
    res.cookies.delete(DEVICE_COOKIE_NAME);
    return res;
  } catch {
    return NextResponse.json({ error: "Account deletion failed. Please retry." }, { status: 500 });
  }
}
