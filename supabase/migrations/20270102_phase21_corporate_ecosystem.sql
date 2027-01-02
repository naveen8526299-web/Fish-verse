-- Phase 21 Corporate Ecosystem Mirror Migration (Supabase PostgreSQL + RLS)
-- Additive only — zero destructive changes to existing tables.
-- Rollback: DROP TABLE IF EXISTS corporate_news_posts, career_applications, corporate_enquiries;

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
);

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
);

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
);

ALTER TABLE corporate_enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE career_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE corporate_news_posts ENABLE ROW LEVEL SECURITY;

-- Public may only insert enquiries/applications; only admin/super_admin may read or mutate.
DROP POLICY IF EXISTS "corp_enq_public_insert" ON corporate_enquiries;
CREATE POLICY "corp_enq_public_insert" ON corporate_enquiries FOR INSERT WITH CHECK (TRUE);
DROP POLICY IF EXISTS "corp_enq_admin_all" ON corporate_enquiries;
CREATE POLICY "corp_enq_admin_all" ON corporate_enquiries FOR ALL
  USING (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('super_admin', 'admin')));

DROP POLICY IF EXISTS "career_apps_public_insert" ON career_applications;
CREATE POLICY "career_apps_public_insert" ON career_applications FOR INSERT WITH CHECK (TRUE);
DROP POLICY IF EXISTS "career_apps_admin_all" ON career_applications;
CREATE POLICY "career_apps_admin_all" ON career_applications FOR ALL
  USING (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('super_admin', 'admin')));

-- Only published news is publicly readable; admins manage drafts.
DROP POLICY IF EXISTS "corp_news_public_read" ON corporate_news_posts;
CREATE POLICY "corp_news_public_read" ON corporate_news_posts FOR SELECT USING (status = 'published');
DROP POLICY IF EXISTS "corp_news_admin_all" ON corporate_news_posts;
CREATE POLICY "corp_news_admin_all" ON corporate_news_posts FOR ALL
  USING (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('super_admin', 'admin')));
