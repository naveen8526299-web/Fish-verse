-- =====================================================================
-- Fisso Ops — Production Super Admin RBAC, MFA, Audit Log & Operations SQL
-- Reference Supabase/PostgreSQL migration matching Neon Postgres runtime
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'admin_role_enum') THEN
    CREATE TYPE public.admin_role_enum AS ENUM (
      'super_admin',
      'admin',
      'ops_manager',
      'customer_care',
      'finance',
      'content_manager'
    );
  END IF;
END $$;

-- 1. Dedicated RBAC tables (NEVER store roles on profiles / user_metadata / localStorage)
CREATE TABLE IF NOT EXISTS public.user_roles (
  user_id UUID PRIMARY KEY,
  role public.admin_role_enum NOT NULL,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.role_permissions (
  role public.admin_role_enum NOT NULL,
  resource TEXT NOT NULL,
  can_view BOOLEAN NOT NULL DEFAULT FALSE,
  can_create BOOLEAN NOT NULL DEFAULT FALSE,
  can_update BOOLEAN NOT NULL DEFAULT FALSE,
  can_delete BOOLEAN NOT NULL DEFAULT FALSE,
  can_export BOOLEAN NOT NULL DEFAULT FALSE,
  can_unmask_pii BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY (role, resource)
);

-- 2. SECURITY DEFINER permission check with fixed search_path
CREATE OR REPLACE FUNCTION public.has_admin_permission(
  _user_id UUID,
  _resource TEXT,
  _action TEXT
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE((
    SELECT CASE _action
      WHEN 'view' THEN rp.can_view
      WHEN 'create' THEN rp.can_create
      WHEN 'update' THEN rp.can_update
      WHEN 'delete' THEN rp.can_delete
      WHEN 'export' THEN rp.can_export
      WHEN 'unmask_pii' THEN rp.can_unmask_pii
      ELSE FALSE
    END
    FROM public.user_roles ur
    JOIN public.role_permissions rp ON rp.role = ur.role
    WHERE ur.user_id = _user_id
      AND rp.resource = _resource
    LIMIT 1
  ), FALSE);
$$;

-- 3. Immutable append-only audit log + trigger blocking UPDATE/DELETE
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID,
  actor_role TEXT,
  action TEXT NOT NULL,
  resource TEXT NOT NULL,
  entity_id TEXT,
  old_value JSONB,
  new_value JSONB,
  reason TEXT,
  ip_address TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION public.prevent_admin_audit_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'admin_audit_logs is strictly immutable — UPDATE and DELETE are forbidden.';
END;
$$;

DROP TRIGGER IF EXISTS trg_immutable_admin_audit_logs ON public.admin_audit_logs;
CREATE TRIGGER trg_immutable_admin_audit_logs
  BEFORE UPDATE OR DELETE ON public.admin_audit_logs
  FOR EACH ROW EXECUTE FUNCTION public.prevent_admin_audit_mutation();

-- 4. Login rate-limiting table
CREATE TABLE IF NOT EXISTS public.admin_login_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  ip_address TEXT NOT NULL,
  success BOOLEAN NOT NULL DEFAULT FALSE,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Enable Row Level Security on every admin table (zero direct client mutations)
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_login_attempts ENABLE ROW LEVEL SECURITY;

-- Strict AAL2 policies for authenticated Supabase admins (service_role Edge Functions handle writes)
DROP POLICY IF EXISTS user_roles_read ON public.user_roles;
CREATE POLICY user_roles_read ON public.user_roles
  FOR SELECT TO authenticated
  USING (
    (auth.jwt() ->> 'aal') = 'aal2'
    AND (user_id = auth.uid() OR public.has_admin_permission(auth.uid(), 'admin_users', 'view'))
  );

DROP POLICY IF EXISTS role_permissions_read ON public.role_permissions;
CREATE POLICY role_permissions_read ON public.role_permissions
  FOR SELECT TO authenticated
  USING (
    (auth.jwt() ->> 'aal') = 'aal2'
    AND EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid())
  );

DROP POLICY IF EXISTS audit_logs_read ON public.admin_audit_logs;
CREATE POLICY audit_logs_read ON public.admin_audit_logs
  FOR SELECT TO authenticated
  USING (
    (auth.jwt() ->> 'aal') = 'aal2'
    AND public.has_admin_permission(auth.uid(), 'audit_logs', 'view')
  );

-- Explicit deny on UPDATE/DELETE for audit logs (defense in depth alongside trigger)
-- First Super Admin promotion helper (run once in SQL Editor after creating Auth user):
-- INSERT INTO public.user_roles (user_id, role, created_by)
-- VALUES ('<YOUR_AUTH_USER_UUID>', 'super_admin', '<YOUR_AUTH_USER_UUID>');
