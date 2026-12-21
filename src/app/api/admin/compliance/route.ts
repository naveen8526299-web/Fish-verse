import { NextResponse } from "next/server";
import { requireAdmin, writeAuditLog } from "@/lib/admin-auth";
import {
  getComplianceOverviewAdmin,
  getLegalComplianceSettings,
  publishLegalDocumentVersion,
  updateDataRequestAdminDb,
  updateGrievanceTicketAdminDb,
  updateLegalComplianceSettings,
} from "@/lib/legal-db";
import { normalizeIndianMobile } from "@/lib/phone";
import type { LegalComplianceSettings, LegalDocKey, LegalLang } from "@/lib/legal-data";

export async function GET(request: Request) {
  const auth = await requireAdmin(request, "settings", "view");
  if (!auth.ok) return auth.response;
  const overview = await getComplianceOverviewAdmin();
  return NextResponse.json(overview, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  const auth = await requireAdmin(request, "settings", "update");
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const action = String(body.action || "");

    if (action === "update_settings") {
      const patch = (body.settings || {}) as Partial<LegalComplianceSettings>;
      const prev = await getLegalComplianceSettings();

      const changingHelpline =
        (patch.platformEscalationPhone !== undefined &&
          patch.platformEscalationPhone !== prev.platformEscalationPhone) ||
        (patch.platformEscalationWhatsapp !== undefined &&
          patch.platformEscalationWhatsapp !== prev.platformEscalationWhatsapp) ||
        (patch.grievanceOfficerPhone !== undefined &&
          patch.grievanceOfficerPhone !== prev.grievanceOfficerPhone);

      if (changingHelpline && auth.user.role !== "super_admin") {
        return NextResponse.json(
          { error: "Only super_admin can update platform escalation or grievance officer phone numbers." },
          { status: 403 }
        );
      }

      if (patch.platformEscalationPhone !== undefined) {
        const clean = normalizeIndianMobile(patch.platformEscalationPhone);
        if (!clean) {
          return NextResponse.json(
            { error: "Platform Escalation Phone must be a valid 10-digit Indian mobile number." },
            { status: 400 }
          );
        }
        patch.platformEscalationPhone = clean;
      }
      if (patch.platformEscalationWhatsapp !== undefined) {
        const clean = normalizeIndianMobile(patch.platformEscalationWhatsapp);
        if (!clean) {
          return NextResponse.json(
            { error: "Platform Escalation WhatsApp must be a valid 10-digit Indian mobile number." },
            { status: 400 }
          );
        }
        patch.platformEscalationWhatsapp = clean;
      }
      if (patch.grievanceOfficerPhone) {
        const clean = normalizeIndianMobile(patch.grievanceOfficerPhone);
        if (!clean) {
          return NextResponse.json(
            { error: "Grievance Officer Phone must be a valid 10-digit Indian mobile number." },
            { status: 400 }
          );
        }
        patch.grievanceOfficerPhone = clean;
      }

      const updated = await updateLegalComplianceSettings(patch, auth.user.id);
      await writeAuditLog({
        actorUserId: auth.user.id,
        actorEmail: auth.user.email,
        actorRole: auth.user.role,
        action: "update_legal_compliance_settings",
        resource: "settings",
        entityId: "default",
        oldValue: {
          platformEscalationPhone: prev.platformEscalationPhone,
          platformEscalationWhatsapp: prev.platformEscalationWhatsapp,
          grievanceOfficerPhone: prev.grievanceOfficerPhone,
        },
        newValue: patch,
        ipAddress: auth.ip,
        userAgent: auth.userAgent,
      }).catch(() => {});
      return NextResponse.json({ ok: true, settings: updated });
    }

    if (action === "publish_document") {
      const docKey = String(body.docKey || "") as LegalDocKey;
      const version = String(body.version || "").trim();
      const language: LegalLang = body.language === "ta" ? "ta" : "en";
      const title = String(body.title || "").trim();
      const plainSummary = Array.isArray(body.plainSummary)
        ? body.plainSummary.map((s) => String(s).trim()).filter(Boolean)
        : [];
      const contentMd = String(body.contentMd || "").trim();
      if (!docKey || !version || !title) {
        return NextResponse.json(
          { error: "docKey, version, and title are required." },
          { status: 400 }
        );
      }
      const published = await publishLegalDocumentVersion({
        docKey,
        version,
        language,
        title,
        plainSummary,
        contentMd,
        publishedBy: auth.user.id,
      });
      await writeAuditLog({
        actorUserId: auth.user.id,
        actorEmail: auth.user.email,
        actorRole: auth.user.role,
        action: "publish_legal_document",
        resource: "settings",
        entityId: published.id,
        newValue: { docKey, version, language },
        ipAddress: auth.ip,
        userAgent: auth.userAgent,
      }).catch(() => {});
      return NextResponse.json({ ok: true, document: published });
    }

    if (action === "update_grievance") {
      const ticketNo = String(body.ticketNo || "").trim();
      const status = String(body.status || "").trim();
      if (!ticketNo || !status) {
        return NextResponse.json({ error: "ticketNo and status required." }, { status: 400 });
      }
      await updateGrievanceTicketAdminDb({
        ticketNo,
        status,
        resolutionSummary: typeof body.resolutionSummary === "string" ? body.resolutionSummary.trim() : undefined,
      });
      await writeAuditLog({
        actorUserId: auth.user.id,
        actorEmail: auth.user.email,
        actorRole: auth.user.role,
        action: "update_grievance_ticket",
        resource: "support",
        entityId: ticketNo,
        newValue: { status, resolutionSummary: body.resolutionSummary },
        ipAddress: auth.ip,
        userAgent: auth.userAgent,
      }).catch(() => {});
      return NextResponse.json({ ok: true });
    }

    if (action === "update_data_request") {
      const ticketNo = String(body.ticketNo || "").trim();
      const status = String(body.status || "").trim();
      if (!ticketNo || !status) {
        return NextResponse.json({ error: "ticketNo and status required." }, { status: 400 });
      }
      await updateDataRequestAdminDb({
        ticketNo,
        status,
        responseNote: typeof body.responseNote === "string" ? body.responseNote.trim() : undefined,
      });
      await writeAuditLog({
        actorUserId: auth.user.id,
        actorEmail: auth.user.email,
        actorRole: auth.user.role,
        action: "update_data_principal_request",
        resource: "customers",
        entityId: ticketNo,
        newValue: { status, responseNote: body.responseNote },
        ipAddress: auth.ip,
        userAgent: auth.userAgent,
      }).catch(() => {});
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Unsupported compliance action." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Could not execute compliance update." }, { status: 500 });
  }
}
