-- Phase 16 & 17 Mirror Migration (Supabase PostgreSQL + RLS)
-- Additive only — zero destructive changes to existing tables or data.
-- Rollback: DROP TABLE IF EXISTS shop_acquisition_leads;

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
);

CREATE INDEX IF NOT EXISTS idx_leads_stage ON shop_acquisition_leads(stage);
CREATE INDEX IF NOT EXISTS idx_leads_city ON shop_acquisition_leads(city);

ALTER TABLE shop_acquisition_leads ENABLE ROW LEVEL SECURITY;

-- Strict admin-only RLS (customers and partners must never read acquisition CRM leads)
DROP POLICY IF EXISTS "leads_admin_only" ON shop_acquisition_leads;
CREATE POLICY "leads_admin_only"
  ON shop_acquisition_leads
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
        AND profiles.role IN ('super_admin', 'admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
        AND profiles.role IN ('super_admin', 'admin')
    )
  );

-- Seed operational gate flags (safe, default OFF)
INSERT INTO app_feature_flags (key, label, enabled_global, description)
VALUES
  ('maintenance_mode', 'Maintenance Mode', FALSE, 'Shows customer maintenance notice while keeping /admin access available.'),
  ('fissofish_delivery_network', 'FissoFish Central Delivery Network', FALSE, 'Keep OFF until verified riders, KYC & dispatch SOPs are operational.')
ON CONFLICT (key) DO NOTHING;
