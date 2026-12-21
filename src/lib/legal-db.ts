import crypto from "node:crypto";
import { neon } from "@neondatabase/serverless";
import {
  LEGAL_COMPLIANCE_DEFAULTS,
  type ConsentType,
  type LegalComplianceSettings,
  type LegalDocKey,
  type LegalLang,
} from "./legal-data";

let schemaReady: Promise<void> | null = null;

function getSql() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not configured.");
  return neon(url);
}

export function isLegalDbConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

export async function ensureLegalSchema(): Promise<void> {
  if (!isLegalDbConfigured()) return;
  if (!schemaReady) {
    schemaReady = (async () => {
      const sql = getSql();
      await sql`
        CREATE TABLE IF NOT EXISTS legal_compliance_settings (
          id TEXT PRIMARY KEY DEFAULT 'default',
          legal_entity_name TEXT NOT NULL DEFAULT 'VABNEX Innovations',
          platform_name TEXT NOT NULL DEFAULT 'FissoFish',
          operator_url TEXT NOT NULL DEFAULT 'https://vabnex.lovable.app',
          registered_office_address TEXT NOT NULL DEFAULT 'Gandhipuram, Coimbatore, Tamil Nadu 641012',
          grievance_officer_name TEXT NOT NULL DEFAULT 'Naveen S.V',
          grievance_officer_designation TEXT NOT NULL DEFAULT 'Founder & Grievance Officer',
          grievance_officer_email TEXT NOT NULL DEFAULT 'vabnex.innovation@gmail.com',
          grievance_officer_phone TEXT DEFAULT '9363228912',
          platform_escalation_phone TEXT NOT NULL DEFAULT '9363228912',
          platform_escalation_whatsapp TEXT NOT NULL DEFAULT '9363228912',
          platform_escalation_hours TEXT NOT NULL DEFAULT '8:00 AM – 9:00 PM IST',
          dpo_email TEXT NOT NULL DEFAULT 'vabnex.innovation@gmail.com',
          platform_fssai_no TEXT DEFAULT '',
          platform_gstin TEXT DEFAULT '',
          platform_cin TEXT DEFAULT '',
          refund_claim_window_hours INT NOT NULL DEFAULT 2,
          refund_bank_days TEXT NOT NULL DEFAULT '5–7 business days',
          governing_city TEXT NOT NULL DEFAULT 'Coimbatore, Tamil Nadu',
          cookie_retention_days INT NOT NULL DEFAULT 180,
          dpb_portal_url TEXT NOT NULL DEFAULT 'https://dpbi.gov.in',
          nch_url TEXT NOT NULL DEFAULT 'https://consumerhelpline.gov.in',
          website_url TEXT NOT NULL DEFAULT 'https://fissofish.in',
          updated_by TEXT,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await sql`INSERT INTO legal_compliance_settings (id) VALUES ('default') ON CONFLICT (id) DO NOTHING`;
      await sql`ALTER TABLE legal_compliance_settings ADD COLUMN IF NOT EXISTS platform_escalation_phone TEXT NOT NULL DEFAULT '9363228912'`;
      await sql`ALTER TABLE legal_compliance_settings ADD COLUMN IF NOT EXISTS platform_escalation_whatsapp TEXT NOT NULL DEFAULT '9363228912'`;
      await sql`ALTER TABLE legal_compliance_settings ADD COLUMN IF NOT EXISTS platform_escalation_hours TEXT NOT NULL DEFAULT '8:00 AM – 9:00 PM IST'`;
      await sql`UPDATE legal_compliance_settings SET grievance_officer_phone = '9363228912' WHERE id = 'default' AND (grievance_officer_phone IS NULL OR trim(grievance_officer_phone) = '')`;
      await sql`UPDATE legal_compliance_settings SET website_url = 'https://fissofish.in' WHERE id = 'default' AND website_url = 'https://fissofish.vercel.app'`;

      await sql`
        CREATE TABLE IF NOT EXISTS legal_documents (
          id TEXT PRIMARY KEY,
          doc_key TEXT NOT NULL,
          version TEXT NOT NULL DEFAULT '1.0.0',
          language TEXT NOT NULL,
          title TEXT NOT NULL,
          plain_summary JSONB NOT NULL DEFAULT '[]'::jsonb,
          content_md TEXT NOT NULL DEFAULT '',
          effective_date DATE NOT NULL DEFAULT CURRENT_DATE,
          is_active BOOLEAN NOT NULL DEFAULT TRUE,
          published_by TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;

      await sql`
        CREATE TABLE IF NOT EXISTS policy_acceptances (
          id TEXT PRIMARY KEY,
          user_id TEXT,
          guest_session_id TEXT,
          order_id TEXT,
          shop_id TEXT,
          doc_key TEXT NOT NULL,
          version TEXT NOT NULL,
          language TEXT NOT NULL DEFAULT 'en',
          read_scroll_completed BOOLEAN NOT NULL DEFAULT FALSE,
          read_duration_seconds INT NOT NULL DEFAULT 0,
          checkbox_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
          age_18_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
          ip_address TEXT,
          user_agent TEXT,
          accepted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;

      await sql`
        CREATE TABLE IF NOT EXISTS user_consent_logs (
          id TEXT PRIMARY KEY,
          user_id TEXT,
          device_id TEXT NOT NULL,
          consent_type TEXT NOT NULL,
          granted BOOLEAN NOT NULL,
          policy_version TEXT NOT NULL DEFAULT '1.0.0',
          source TEXT NOT NULL,
          notice_language TEXT NOT NULL DEFAULT 'en',
          ip_address TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;

      await sql`
        CREATE TABLE IF NOT EXISTS data_principal_requests (
          id TEXT PRIMARY KEY,
          ticket_no TEXT UNIQUE NOT NULL,
          user_id TEXT NOT NULL,
          user_email TEXT,
          request_type TEXT NOT NULL,
          details TEXT,
          status TEXT NOT NULL DEFAULT 'received',
          response_note TEXT,
          sla_due_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '30 days'),
          resolved_at TIMESTAMPTZ,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;

      await sql`
        CREATE TABLE IF NOT EXISTS grievance_tickets (
          id TEXT PRIMARY KEY,
          ticket_no TEXT UNIQUE NOT NULL,
          user_id TEXT,
          customer_name TEXT NOT NULL,
          customer_email TEXT,
          customer_phone TEXT,
          order_id TEXT,
          shop_id TEXT,
          category TEXT NOT NULL,
          description TEXT NOT NULL,
          evidence_path TEXT,
          recorded_copy_sent_at TIMESTAMPTZ,
          status TEXT NOT NULL DEFAULT 'open',
          ack_due_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '48 hours'),
          resolve_due_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '30 days'),
          acknowledged_at TIMESTAMPTZ,
          resolved_at TIMESTAMPTZ,
          resolution_summary TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;

      // Append-only triggers on policy_acceptances & user_consent_logs
      await sql`
        CREATE OR REPLACE FUNCTION prevent_legal_log_mutation()
        RETURNS TRIGGER LANGUAGE plpgsql AS $$
        BEGIN
          RAISE EXCEPTION 'Table % is strictly append-only.', TG_TABLE_NAME;
        END;
        $$
      `;
      await sql`DROP TRIGGER IF EXISTS trg_immutable_policy_acceptances ON policy_acceptances`;
      await sql`
        CREATE TRIGGER trg_immutable_policy_acceptances
          BEFORE UPDATE OR DELETE ON policy_acceptances
          FOR EACH ROW EXECUTE FUNCTION prevent_legal_log_mutation()
      `;
      await sql`DROP TRIGGER IF EXISTS trg_immutable_user_consent_logs ON user_consent_logs`;
      await sql`
        CREATE TRIGGER trg_immutable_user_consent_logs
          BEFORE UPDATE OR DELETE ON user_consent_logs
          FOR EACH ROW EXECUTE FUNCTION prevent_legal_log_mutation()
      `;
    })().catch((err) => {
      schemaReady = null;
      throw err;
    });
  }
  await schemaReady;
}

export async function getLegalComplianceSettings(): Promise<LegalComplianceSettings> {
  if (!isLegalDbConfigured()) return LEGAL_COMPLIANCE_DEFAULTS;
  try {
    await ensureLegalSchema();
    const sql = getSql();
    const rows = await sql`SELECT * FROM legal_compliance_settings WHERE id = 'default' LIMIT 1`;
    if (!rows || rows.length === 0) return LEGAL_COMPLIANCE_DEFAULTS;
    const r = rows[0] as Record<string, unknown>;
    return {
      legalEntityName: String(r.legal_entity_name || LEGAL_COMPLIANCE_DEFAULTS.legalEntityName),
      platformName: String(r.platform_name || LEGAL_COMPLIANCE_DEFAULTS.platformName),
      operatorUrl: String(r.operator_url || LEGAL_COMPLIANCE_DEFAULTS.operatorUrl),
      registeredOfficeAddress: String(r.registered_office_address || LEGAL_COMPLIANCE_DEFAULTS.registeredOfficeAddress),
      grievanceOfficerName: String(r.grievance_officer_name || LEGAL_COMPLIANCE_DEFAULTS.grievanceOfficerName),
      grievanceOfficerDesignation: String(r.grievance_officer_designation || LEGAL_COMPLIANCE_DEFAULTS.grievanceOfficerDesignation),
      grievanceOfficerEmail: String(r.grievance_officer_email || LEGAL_COMPLIANCE_DEFAULTS.grievanceOfficerEmail),
      grievanceOfficerPhone: String(r.grievance_officer_phone || LEGAL_COMPLIANCE_DEFAULTS.grievanceOfficerPhone),
      platformEscalationPhone: String(r.platform_escalation_phone || LEGAL_COMPLIANCE_DEFAULTS.platformEscalationPhone),
      platformEscalationWhatsapp: String(r.platform_escalation_whatsapp || LEGAL_COMPLIANCE_DEFAULTS.platformEscalationWhatsapp),
      platformEscalationHours: String(r.platform_escalation_hours || LEGAL_COMPLIANCE_DEFAULTS.platformEscalationHours),
      dpoEmail: String(r.dpo_email || LEGAL_COMPLIANCE_DEFAULTS.dpoEmail),
      platformFssaiNo: String(r.platform_fssai_no || ""),
      platformGstin: String(r.platform_gstin || ""),
      platformCin: String(r.platform_cin || ""),
      refundClaimWindowHours: Number(r.refund_claim_window_hours || 2),
      refundBankDays: String(r.refund_bank_days || LEGAL_COMPLIANCE_DEFAULTS.refundBankDays),
      governingCity: String(r.governing_city || LEGAL_COMPLIANCE_DEFAULTS.governingCity),
      cookieRetentionDays: Number(r.cookie_retention_days || 180),
      dpbPortalUrl: String(r.dpb_portal_url || LEGAL_COMPLIANCE_DEFAULTS.dpbPortalUrl),
      nchUrl: String(r.nch_url || LEGAL_COMPLIANCE_DEFAULTS.nchUrl),
      websiteUrl: String(r.website_url || LEGAL_COMPLIANCE_DEFAULTS.websiteUrl),
    };
  } catch {
    return LEGAL_COMPLIANCE_DEFAULTS;
  }
}

export async function updateLegalComplianceSettings(
  patch: Partial<LegalComplianceSettings>,
  updatedBy: string
): Promise<LegalComplianceSettings> {
  await ensureLegalSchema();
  const current = await getLegalComplianceSettings();
  const next: LegalComplianceSettings = { ...current, ...patch };
  const sql = getSql();
  await sql`
    UPDATE legal_compliance_settings SET
      legal_entity_name = ${next.legalEntityName},
      platform_name = ${next.platformName},
      operator_url = ${next.operatorUrl},
      registered_office_address = ${next.registeredOfficeAddress},
      grievance_officer_name = ${next.grievanceOfficerName},
      grievance_officer_designation = ${next.grievanceOfficerDesignation},
      grievance_officer_email = ${next.grievanceOfficerEmail},
      grievance_officer_phone = ${next.grievanceOfficerPhone},
      platform_escalation_phone = ${next.platformEscalationPhone},
      platform_escalation_whatsapp = ${next.platformEscalationWhatsapp},
      platform_escalation_hours = ${next.platformEscalationHours},
      dpo_email = ${next.dpoEmail},
      platform_fssai_no = ${next.platformFssaiNo},
      platform_gstin = ${next.platformGstin},
      platform_cin = ${next.platformCin},
      refund_claim_window_hours = ${next.refundClaimWindowHours},
      refund_bank_days = ${next.refundBankDays},
      governing_city = ${next.governingCity},
      cookie_retention_days = ${next.cookieRetentionDays},
      dpb_portal_url = ${next.dpbPortalUrl},
      nch_url = ${next.nchUrl},
      website_url = ${next.websiteUrl},
      updated_by = ${updatedBy},
      updated_at = NOW()
    WHERE id = 'default'
  `;
  return next;
}

export async function getActiveDocVersions(): Promise<Record<string, string>> {
  const defaults: Record<string, string> = {
    terms: "1.0.0",
    partner_terms: "1.0.0",
    privacy: "1.0.0",
    cookies: "1.0.0",
    refund_policy: "1.0.0",
    shipping_delivery: "1.0.0",
    food_safety: "1.0.0",
    grievance_charter: "1.0.0",
  };
  if (!isLegalDbConfigured()) return defaults;
  try {
    await ensureLegalSchema();
    const sql = getSql();
    const rows = await sql`SELECT doc_key, version FROM legal_documents WHERE is_active = TRUE`;
    for (const r of rows as Array<{ doc_key: string; version: string }>) {
      defaults[r.doc_key] = r.version;
    }
  } catch {
    // fallback to defaults
  }
  return defaults;
}

export interface PublishedLegalDocRecord {
  docKey: string;
  language: string;
  version: string;
  title: string;
  plainSummary: string[];
  contentMd: string;
  effectiveDate: string;
}

export async function getActiveLegalDocuments(): Promise<Record<string, PublishedLegalDocRecord>> {
  const out: Record<string, PublishedLegalDocRecord> = {};
  if (!isLegalDbConfigured()) return out;
  try {
    await ensureLegalSchema();
    const sql = getSql();
    const rows = await sql`
      SELECT doc_key, language, version, title, plain_summary, content_md, effective_date
      FROM legal_documents
      WHERE is_active = TRUE
    `;
    for (const r of rows as Array<Record<string, unknown>>) {
      const key = `${String(r.doc_key)}:${String(r.language)}`;
      out[key] = {
        docKey: String(r.doc_key),
        language: String(r.language),
        version: String(r.version || "1.0.0"),
        title: String(r.title || ""),
        plainSummary: Array.isArray(r.plain_summary)
          ? (r.plain_summary as unknown[]).map((x) => String(x))
          : [],
        contentMd: String(r.content_md || ""),
        effectiveDate: r.effective_date
          ? String(r.effective_date).slice(0, 10)
          : new Date().toISOString().slice(0, 10),
      };
    }
  } catch {
    // fallback to static defaults
  }
  return out;
}

export async function publishLegalDocumentVersion(params: {
  docKey: LegalDocKey;
  version: string;
  language: LegalLang;
  title: string;
  plainSummary: string[];
  contentMd: string;
  publishedBy: string;
}) {
  await ensureLegalSchema();
  const sql = getSql();
  await sql`
    UPDATE legal_documents
    SET is_active = FALSE
    WHERE doc_key = ${params.docKey} AND language = ${params.language} AND is_active = TRUE
  `;
  const id = `doc_${crypto.randomUUID()}`;
  await sql`
    INSERT INTO legal_documents (id, doc_key, version, language, title, plain_summary, content_md, is_active, published_by)
    VALUES (
      ${id}, ${params.docKey}, ${params.version}, ${params.language},
      ${params.title}, ${JSON.stringify(params.plainSummary)}::jsonb,
      ${params.contentMd}, TRUE, ${params.publishedBy}
    )
  `;
  return { id, ...params };
}

export async function recordPolicyAcceptanceDb(params: {
  userId?: string | null;
  guestSessionId?: string | null;
  orderId?: string | null;
  shopId?: string | null;
  docKey: string;
  version: string;
  language: LegalLang;
  readScrollCompleted: boolean;
  readDurationSeconds: number;
  checkboxConfirmed: boolean;
  age18Confirmed: boolean;
  ipAddress: string;
  userAgent: string;
}) {
  await ensureLegalSchema();
  const sql = getSql();
  const id = `acc_${crypto.randomUUID()}`;
  await sql`
    INSERT INTO policy_acceptances (
      id, user_id, guest_session_id, order_id, shop_id, doc_key, version, language,
      read_scroll_completed, read_duration_seconds, checkbox_confirmed, age_18_confirmed,
      ip_address, user_agent
    ) VALUES (
      ${id}, ${params.userId ?? null}, ${params.guestSessionId ?? null},
      ${params.orderId ?? null}, ${params.shopId ?? null}, ${params.docKey},
      ${params.version}, ${params.language}, ${params.readScrollCompleted},
      ${params.readDurationSeconds}, ${params.checkboxConfirmed}, ${params.age18Confirmed},
      ${params.ipAddress}, ${params.userAgent}
    )
  `;
  return { id, docKey: params.docKey, version: params.version, acceptedAt: new Date().toISOString() };
}

export async function recordConsentLogsDb(params: {
  userId?: string | null;
  deviceId: string;
  policyVersion: string;
  source: string;
  noticeLanguage: LegalLang;
  ipAddress: string;
  entries: Array<{ consentType: ConsentType; granted: boolean }>;
}) {
  await ensureLegalSchema();
  const sql = getSql();
  for (const e of params.entries) {
    const id = `cns_${crypto.randomUUID()}`;
    await sql`
      INSERT INTO user_consent_logs (
        id, user_id, device_id, consent_type, granted, policy_version, source, notice_language, ip_address
      ) VALUES (
        ${id}, ${params.userId ?? null}, ${params.deviceId}, ${e.consentType},
        ${e.granted}, ${params.policyVersion}, ${params.source}, ${params.noticeLanguage}, ${params.ipAddress}
      )
    `;
  }
}

export async function getUserEffectiveConsents(principalKey: string) {
  if (!isLegalDbConfigured()) return [];
  await ensureLegalSchema();
  const sql = getSql();
  const rows = await sql`
    SELECT DISTINCT ON (consent_type)
      consent_type, granted, policy_version, source, notice_language, created_at
    FROM user_consent_logs
    WHERE COALESCE(user_id, device_id) = ${principalKey}
    ORDER BY consent_type, created_at DESC
  `;
  return rows;
}

export async function createGrievanceTicketDb(params: {
  userId?: string | null;
  customerName: string;
  customerEmail?: string;
  customerPhone?: string;
  orderId?: string;
  shopId?: string;
  category: string;
  description: string;
  evidencePath?: string;
}) {
  await ensureLegalSchema();
  const sql = getSql();
  const id = `grv_${crypto.randomUUID()}`;
  const ticketNo = `GRV-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`;
  const now = new Date();
  const ackDueAt = new Date(now.getTime() + 48 * 60 * 60 * 1000).toISOString();
  const resolveDueAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString();

  await sql`
    INSERT INTO grievance_tickets (
      id, ticket_no, user_id, customer_name, customer_email, customer_phone,
      order_id, shop_id, category, description, evidence_path, recorded_copy_sent_at,
      status, ack_due_at, resolve_due_at
    ) VALUES (
      ${id}, ${ticketNo}, ${params.userId ?? null}, ${params.customerName},
      ${params.customerEmail ?? null}, ${params.customerPhone ?? null},
      ${params.orderId ?? null}, ${params.shopId ?? null},
      ${params.category}, ${params.description}, ${params.evidencePath ?? null},
      NOW(), 'open', ${ackDueAt}, ${resolveDueAt}
    )
  `;
  return {
    id,
    ticketNo,
    category: params.category,
    description: params.description,
    customerName: params.customerName,
    customerEmail: params.customerEmail,
    customerPhone: params.customerPhone,
    orderId: params.orderId,
    status: "open",
    createdAt: now.toISOString(),
    ackDueAt,
    resolveDueAt,
  };
}

export async function createDataPrincipalRequestDb(params: {
  userId: string;
  userEmail?: string;
  requestType: string;
  details?: string;
}) {
  await ensureLegalSchema();
  const sql = getSql();
  const id = `dpr_${crypto.randomUUID()}`;
  const ticketNo = `DPR-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`;
  const slaDueAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
  await sql`
    INSERT INTO data_principal_requests (id, ticket_no, user_id, user_email, request_type, details, status, sla_due_at)
    VALUES (${id}, ${ticketNo}, ${params.userId}, ${params.userEmail ?? null}, ${params.requestType}, ${params.details ?? null}, 'received', ${slaDueAt})
  `;
  return { id, ticketNo, requestType: params.requestType, status: "received", slaDueAt, createdAt: new Date().toISOString() };
}

export async function getComplianceOverviewAdmin() {
  if (!isLegalDbConfigured()) {
    return {
      settings: LEGAL_COMPLIANCE_DEFAULTS,
      documents: [],
      acceptances: [],
      consents: [],
      dataRequests: [],
      grievances: [],
    };
  }
  await ensureLegalSchema();
  const sql = getSql();
  const [settings, documents, acceptances, consents, dataRequests, grievances] = await Promise.all([
    getLegalComplianceSettings(),
    sql`SELECT id, doc_key, version, language, title, plain_summary, is_active, effective_date, created_at FROM legal_documents ORDER BY created_at DESC LIMIT 60`,
    sql`SELECT * FROM policy_acceptances ORDER BY accepted_at DESC LIMIT 100`,
    sql`SELECT * FROM user_consent_logs ORDER BY created_at DESC LIMIT 120`,
    sql`SELECT * FROM data_principal_requests ORDER BY created_at DESC LIMIT 80`,
    sql`SELECT * FROM grievance_tickets ORDER BY created_at DESC LIMIT 100`,
  ]);
  return { settings, documents, acceptances, consents, dataRequests, grievances };
}

export async function lookupGrievanceTicketDb(ticketNo: string, contact: string) {
  await ensureLegalSchema();
  const sql = getSql();
  const cleanTicket = ticketNo.trim().toUpperCase();
  const cleanContact = contact.trim().toLowerCase();
  const phoneDigits = cleanContact.replace(/\D/g, "").slice(-10);
  const rows = await sql`
    SELECT ticket_no, category, description, customer_name, status, ack_due_at, resolve_due_at,
           acknowledged_at, resolved_at, resolution_summary, created_at, customer_email, customer_phone
    FROM grievance_tickets
    WHERE UPPER(ticket_no) = ${cleanTicket}
    LIMIT 1
  `;
  if (!rows || rows.length === 0) return null;
  const r = rows[0] as Record<string, unknown>;
  const dbEmail = String(r.customer_email || "").toLowerCase();
  const dbPhone = String(r.customer_phone || "").replace(/\D/g, "").slice(-10);
  const emailOk = dbEmail && cleanContact.includes("@") && dbEmail === cleanContact;
  const phoneOk = dbPhone && phoneDigits.length === 10 && dbPhone === phoneDigits;
  if (!emailOk && !phoneOk) return null;
  return {
    ticketNo: String(r.ticket_no),
    category: String(r.category),
    description: String(r.description),
    customerName: String(r.customer_name),
    status: String(r.status),
    ackDueAt: String(r.ack_due_at),
    resolveDueAt: String(r.resolve_due_at),
    acknowledgedAt: r.acknowledged_at ? String(r.acknowledged_at) : null,
    resolvedAt: r.resolved_at ? String(r.resolved_at) : null,
    resolutionSummary: r.resolution_summary ? String(r.resolution_summary) : null,
    createdAt: String(r.created_at),
  };
}

export async function updateGrievanceTicketAdminDb(params: {
  ticketNo: string;
  status: string;
  resolutionSummary?: string;
}) {
  await ensureLegalSchema();
  const sql = getSql();
  if (params.status === "acknowledged") {
    await sql`
      UPDATE grievance_tickets
      SET status = 'acknowledged', acknowledged_at = COALESCE(acknowledged_at, NOW()),
          resolution_summary = COALESCE(${params.resolutionSummary ?? null}, resolution_summary)
      WHERE ticket_no = ${params.ticketNo}
    `;
  } else if (params.status === "resolved" || params.status === "closed") {
    await sql`
      UPDATE grievance_tickets
      SET status = ${params.status}, resolved_at = NOW(),
          acknowledged_at = COALESCE(acknowledged_at, NOW()),
          resolution_summary = ${params.resolutionSummary ?? null}
      WHERE ticket_no = ${params.ticketNo}
    `;
  } else {
    await sql`
      UPDATE grievance_tickets
      SET status = ${params.status},
          resolution_summary = COALESCE(${params.resolutionSummary ?? null}, resolution_summary)
      WHERE ticket_no = ${params.ticketNo}
    `;
  }
}

export async function updateDataRequestAdminDb(params: {
  ticketNo: string;
  status: string;
  responseNote?: string;
}) {
  await ensureLegalSchema();
  const sql = getSql();
  await sql`
    UPDATE data_principal_requests
    SET status = ${params.status},
        response_note = COALESCE(${params.responseNote ?? null}, response_note),
        resolved_at = CASE WHEN ${params.status} IN ('completed','rejected') THEN NOW() ELSE resolved_at END
    WHERE ticket_no = ${params.ticketNo}
  `;
}

export async function getUserLatestAcceptancesDb(principalId: string) {
  if (!isLegalDbConfigured()) return {};
  try {
    await ensureLegalSchema();
    const sql = getSql();
    const rows = await sql`
      SELECT DISTINCT ON (doc_key) doc_key, version, accepted_at
      FROM policy_acceptances
      WHERE user_id = ${principalId} OR guest_session_id = ${principalId}
      ORDER BY doc_key, accepted_at DESC
    `;
    const map: Record<string, string> = {};
    for (const r of rows as Array<{ doc_key: string; version: string }>) {
      map[r.doc_key] = r.version;
    }
    return map;
  } catch {
    return {};
  }
}

export async function exportUserDataDb(principalId: string) {
  await ensureLegalSchema();
  const sql = getSql();
  const [acceptances, consents, dprs, grievances] = await Promise.all([
    sql`SELECT doc_key, version, language, read_scroll_completed, read_duration_seconds, age_18_confirmed, accepted_at FROM policy_acceptances WHERE user_id = ${principalId} OR guest_session_id = ${principalId} ORDER BY accepted_at DESC`,
    sql`SELECT consent_type, granted, policy_version, source, notice_language, created_at FROM user_consent_logs WHERE user_id = ${principalId} OR device_id = ${principalId} ORDER BY created_at DESC`,
    sql`SELECT ticket_no, request_type, status, details, sla_due_at, created_at FROM data_principal_requests WHERE user_id = ${principalId} ORDER BY created_at DESC`,
    sql`SELECT ticket_no, category, status, description, ack_due_at, resolve_due_at, created_at FROM grievance_tickets WHERE user_id = ${principalId} ORDER BY created_at DESC`,
  ]);
  return {
    exportedAt: new Date().toISOString(),
    operator: "VABNEX Innovations (FissoFish)",
    policyAcceptances: acceptances,
    consentLogs: consents,
    dataPrincipalRequests: dprs,
    grievanceTickets: grievances,
  };
}
