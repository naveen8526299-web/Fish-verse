import crypto from "node:crypto";
import { ensureAdminSchema, getAdminSql } from "@/lib/admin-db";
export {
  ENQUIRY_TYPES,
  EMPLOYMENT_TYPES,
  isValidEmail,
  slugifyNewsTitle,
} from "@/lib/corporate-constants";

let corpInit = false;
let corpPromise: Promise<void> | null = null;

export async function ensureCorporateSchema(): Promise<void> {
  if (corpInit) return;
  if (corpPromise) return corpPromise;
  corpPromise = (async () => {
    await ensureAdminSchema();
    const sql = getAdminSql();

    await sql`
      CREATE TABLE IF NOT EXISTS corporate_enquiries (
        id TEXT PRIMARY KEY,
        enquiry_type TEXT NOT NULL,
        organisation TEXT NOT NULL DEFAULT '',
        contact_name TEXT NOT NULL,
        email TEXT NOT NULL,
        phone TEXT NOT NULL DEFAULT '',
        city TEXT NOT NULL DEFAULT '',
        message TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'new',
        admin_notes TEXT NOT NULL DEFAULT '',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`
      CREATE TABLE IF NOT EXISTS career_applications (
        id TEXT PRIMARY KEY,
        full_name TEXT NOT NULL,
        email TEXT NOT NULL,
        phone TEXT NOT NULL DEFAULT '',
        role_area TEXT NOT NULL,
        employment_type TEXT NOT NULL DEFAULT 'full_time',
        location TEXT NOT NULL DEFAULT 'Coimbatore',
        portfolio_url TEXT NOT NULL DEFAULT '',
        summary TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'received',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`
      CREATE TABLE IF NOT EXISTS corporate_news_posts (
        id TEXT PRIMARY KEY,
        slug TEXT NOT NULL UNIQUE,
        title TEXT NOT NULL,
        summary TEXT NOT NULL,
        content TEXT NOT NULL,
        author_name TEXT NOT NULL DEFAULT 'FissoFish Team',
        status TEXT NOT NULL DEFAULT 'draft',
        published_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`CREATE INDEX IF NOT EXISTS idx_corp_enq_status ON corporate_enquiries(status)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_career_apps_status ON career_applications(status)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_corp_news_status ON corporate_news_posts(status)`;
    corpInit = true;
  })().finally(() => {
    corpPromise = null;
  });
  return corpPromise;
}

export function makeCorpId(prefix: "enq" | "app" | "news"): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
}
