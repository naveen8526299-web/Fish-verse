-- =========================================================================
-- FISSOFISH — SHARED RATE LIMITING & SECURITY HARDENING MIGRATION
-- Idempotent: safe to re-run, never deletes existing business data.
-- =========================================================================

CREATE TABLE IF NOT EXISTS public.api_rate_limits (
  bucket_key TEXT PRIMARY KEY,
  hit_count INT NOT NULL DEFAULT 1,
  window_started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_api_rl_expires
  ON public.api_rate_limits (expires_at);

-- Lock down api_rate_limits strictly to server/service_role (no anon/authenticated client access)
ALTER TABLE public.api_rate_limits ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "deny_all_client_rate_limits" ON public.api_rate_limits;
CREATE POLICY "deny_all_client_rate_limits"
  ON public.api_rate_limits FOR ALL
  USING (FALSE)
  WITH CHECK (FALSE);

-- Add optional password_changed_at tracking to profiles/owners when tables exist
DO $$
BEGIN
  IF to_regclass('public.profiles') IS NOT NULL THEN
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMPTZ;
  END IF;
END $$;
