import { NextResponse } from "next/server";
import { requireAdmin, writeAuditLog } from "@/lib/admin-auth";
import {
  getComplianceOverviewAdmin,
  publishLegalDocumentVersion,
  updateDataRequestAdminDb,
  updateGrievanceTicketAdminDb,
  updateLegalComplianceSettings,
} from "@/lib/legal-db";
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
      const updated = await updateLegalComplianceSettings(patch, auth.user.id);
      await writeAuditLog({
        actorUserId: auth.user.id,
        actorEmail: auth.user.email,
        actorRole: auth.user.role,
        action: "update_legal_compliance_settings",
        resource: "settings",
        entityId: "default",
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
