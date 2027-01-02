import crypto from "node:crypto";
import { ensureAdminSchema, getAdminSql } from "@/lib/admin-db";
export {
  LEAD_STAGES,
  LEAD_STAGE_LABELS,
  TAMIL_NADU_EXPANSION_CITIES,
  SALES_TEMPLATES,
  normalizeIndianPhone10,
  type LeadStage,
  type ShopAcquisitionLead,
} from "@/lib/growth-constants";

let growthInit = false;
let growthPromise: Promise<void> | null = null;

export async function ensureGrowthSchema(): Promise<void> {
  if (growthInit) return;
  if (growthPromise) return growthPromise;
  growthPromise = (async () => {
    await ensureAdminSchema();
    const sql = getAdminSql();
    await sql`
      CREATE TABLE IF NOT EXISTS shop_acquisition_leads (
        id TEXT PRIMARY KEY,
        shop_name TEXT NOT NULL,
        owner_name TEXT NOT NULL DEFAULT '',
        phone_10 TEXT NOT NULL UNIQUE,
        category TEXT NOT NULL DEFAULT 'fish',
        city TEXT NOT NULL DEFAULT 'Coimbatore',
        area TEXT NOT NULL DEFAULT '',
        source TEXT NOT NULL DEFAULT 'field_visit',
        assigned_rep TEXT NOT NULL DEFAULT '',
        stage TEXT NOT NULL DEFAULT 'new_lead',
        follow_up_date DATE,
        notes TEXT NOT NULL DEFAULT '',
        created_by TEXT NOT NULL DEFAULT '',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`CREATE INDEX IF NOT EXISTS idx_leads_stage ON shop_acquisition_leads(stage)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_leads_city ON shop_acquisition_leads(city)`;
    growthInit = true;
  })().finally(() => {
    growthPromise = null;
  });
  return growthPromise;
}

export function makeLeadId(): string {
  return `lead_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
}
