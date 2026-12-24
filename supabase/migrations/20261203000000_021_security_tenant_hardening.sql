/*
# Migration 021 (Corrective Hardening): Database Security, Auth Membership & Canonical Schema
# Resolves Findings A, B, and C without altering already-applied migrations 017, 019, or 020.
#
# Finding A protections enforced at PostgreSQL / RLS layer:
#   1. Revoke all anonymous (`anon`) access to private institutional tables.
#   2. Drop all unrestricted (`USING (true)`) and `anon_*` policies created in migrations 019 & 020.
#   3. Enforce authenticated access (`TO authenticated`) on every institutional table.
#   4. Enforce multi-tenant `college_id` ownership checks on every operation.
#   5. Restrict `faculty` users to their own / permitted records.
#   6. Restrict `department_hod` users to their assigned `department_id`.
#   7. Restrict `nba_coordinator` users to their assigned `program_id` / program assignments.
#   8. Restrict `auditor` users strictly to read-only (`SELECT`) access within their institution.
#   9. Protect PAN (`pan_no`) and APAAR (`apaar_id`) PII via `faculty_sensitive_pii`, trigger masking, and role-checked RPC/views.
#
# Finding B protections enforced at Auth / Profile layer:
#   - Standardizes `auth_id` linkage between `auth.users` and `public.users`.
#   - Adds `user_institution_memberships`, `coordinator_program_assignments`, and `institution_invitations`.
#   - Replaces `handle_new_auth_user()` so public self-signup can never self-assign admin/coordinator roles.
#   - Adds privilege-escalation prevention trigger on `public.users`.
#
# Finding C canonicalization:
#   - Establishes `colleges` (`college_id`) + `users` + `departments` + `programs` as the single canonical PostgreSQL schema.
#   - Synchronizes `faculty_master.college_id` <-> `faculty_master.institution_id` cleanly.
*/

-- ─── 1. REVOKE ANONYMOUS PRIVILEGES ACROSS PRIVATE TABLES ───────────────────────

REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public FROM anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon;

-- ─── 2. EXPLICITLY DROP UNRESTRICTED POLICIES FROM MIGRATIONS 017, 019, 020 ────

-- Migration 017 public signup insert bypass
DROP POLICY IF EXISTS "Allow signup profile creation" ON public.users;

-- Migration 019 unrestricted anon/authenticated policies
DROP POLICY IF EXISTS "anon_select_faculty_links" ON public.faculty_criterion_links;
DROP POLICY IF EXISTS "anon_insert_faculty_links" ON public.faculty_criterion_links;
DROP POLICY IF EXISTS "anon_update_faculty_links" ON public.faculty_criterion_links;
DROP POLICY IF EXISTS "anon_delete_faculty_links" ON public.faculty_criterion_links;

-- Migration 020 unrestricted anon/authenticated policies across all 9 Central Faculty Master tables
DO $$
DECLARE
  tbl text;
  m20_tables text[] := ARRAY[
    'faculty_master',
    'faculty_qualifications',
    'faculty_experience',
    'faculty_appointments',
    'faculty_documents',
    'faculty_contributions',
    'faculty_criterion_mapping',
    'criterion_evidence_mapping',
    'faculty_activity_records'
  ];
BEGIN
  FOREACH tbl IN ARRAY m20_tables LOOP
    IF to_regclass(format('public.%I', tbl)) IS NOT NULL THEN
      EXECUTE format('DROP POLICY IF EXISTS "anon_select_%s" ON public.%I;', tbl, tbl);
      EXECUTE format('DROP POLICY IF EXISTS "anon_insert_%s" ON public.%I;', tbl, tbl);
      EXECUTE format('DROP POLICY IF EXISTS "anon_update_%s" ON public.%I;', tbl, tbl);
      EXECUTE format('DROP POLICY IF EXISTS "anon_delete_%s" ON public.%I;', tbl, tbl);
      EXECUTE format('DROP POLICY IF EXISTS "%s_select_isolated" ON public.%I;', tbl, tbl);
      EXECUTE format('DROP POLICY IF EXISTS "%s_insert_isolated" ON public.%I;', tbl, tbl);
      EXECUTE format('DROP POLICY IF EXISTS "%s_update_isolated" ON public.%I;', tbl, tbl);
      EXECUTE format('DROP POLICY IF EXISTS "%s_delete_isolated" ON public.%I;', tbl, tbl);
    END IF;
  END LOOP;
END $$;

-- Drop any lingering permissive `anon` or `USING (true)` policies across public tables
DO $$
DECLARE
  pol RECORD;
BEGIN
  FOR pol IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND (
        'anon' = ANY(roles)
        OR policyname ILIKE '%anon%'
        OR policyname ILIKE '%allow all%'
        OR policyname ILIKE '%public access%'
      )
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I;', pol.policyname, pol.schemaname, pol.tablename);
  END LOOP;
END $$;

-- ─── 3. CANONICAL TENANT KEYS & AUTH MEMBERSHIP ARCHITECTURE (FINDING B & C) ──

-- Ensure canonical `auth_id` and `program_id` on `public.users`
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS auth_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS program_id UUID REFERENCES public.programs(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_auth_id_unique
  ON public.users(auth_id)
  WHERE auth_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_users_program ON public.users(program_id);

-- Canonical institution membership table (verified role + tenant + department + program)
CREATE TABLE IF NOT EXISTS public.user_institution_memberships (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  auth_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  college_id UUID NOT NULL REFERENCES public.colleges(id) ON DELETE CASCADE,
  department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  program_id UUID REFERENCES public.programs(id) ON DELETE SET NULL,
  role public.user_role NOT NULL DEFAULT 'faculty',
  is_active BOOLEAN NOT NULL DEFAULT true,
  is_primary BOOLEAN NOT NULL DEFAULT true,
  granted_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, college_id)
);

CREATE INDEX IF NOT EXISTS idx_uim_auth_id ON public.user_institution_memberships(auth_id);
CREATE INDEX IF NOT EXISTS idx_uim_college_role ON public.user_institution_memberships(college_id, role);

-- Backfill canonical membership rows for existing users assigned to a college
INSERT INTO public.user_institution_memberships (
  user_id, auth_id, college_id, department_id, program_id, role, is_active, is_primary
)
SELECT
  u.id,
  u.auth_id,
  u.college_id,
  u.department_id,
  u.program_id,
  u.role,
  COALESCE(u.is_active, true),
  true
FROM public.users u
WHERE u.college_id IS NOT NULL
ON CONFLICT (user_id, college_id) DO UPDATE
SET
  auth_id = EXCLUDED.auth_id,
  department_id = EXCLUDED.department_id,
  program_id = EXCLUDED.program_id,
  role = EXCLUDED.role,
  is_active = EXCLUDED.is_active,
  updated_at = NOW();

-- Program assignments for NBA Coordinators (supports 1 or more assigned programs per coordinator)
CREATE TABLE IF NOT EXISTS public.coordinator_program_assignments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  college_id UUID NOT NULL REFERENCES public.colleges(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  program_id UUID NOT NULL REFERENCES public.programs(id) ON DELETE CASCADE,
  assigned_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, program_id)
);

CREATE INDEX IF NOT EXISTS idx_cpa_user_active ON public.coordinator_program_assignments(user_id, is_active);
CREATE INDEX IF NOT EXISTS idx_cpa_program ON public.coordinator_program_assignments(program_id);

-- Backfill single-program coordinator assignments if users.program_id is already set
INSERT INTO public.coordinator_program_assignments (college_id, user_id, program_id)
SELECT u.college_id, u.id, u.program_id
FROM public.users u
WHERE u.role = 'nba_coordinator'
  AND u.college_id IS NOT NULL
  AND u.program_id IS NOT NULL
ON CONFLICT (user_id, program_id) DO NOTHING;

-- Invitation workflow for administrator-approved elevated roles
CREATE TABLE IF NOT EXISTS public.institution_invitations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  college_id UUID NOT NULL REFERENCES public.colleges(id) ON DELETE CASCADE,
  department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  program_id UUID REFERENCES public.programs(id) ON DELETE SET NULL,
  email TEXT NOT NULL,
  assigned_role public.user_role NOT NULL DEFAULT 'faculty',
  invitation_code TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'revoked', 'expired')),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '14 days'),
  invited_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  accepted_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  accepted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_invitations_email_status ON public.institution_invitations(lower(email), status);
CREATE INDEX IF NOT EXISTS idx_invitations_code ON public.institution_invitations(invitation_code);

-- Prevent non-super-admin from creating super_admin invitations via RLS/constraint
ALTER TABLE public.institution_invitations DROP CONSTRAINT IF EXISTS chk_invitation_non_super_admin;
ALTER TABLE public.institution_invitations
  ADD CONSTRAINT chk_invitation_non_super_admin
  CHECK (assigned_role <> 'super_admin');

-- Canonicalize faculty_master.college_id <-> institution_id
DO $$
BEGIN
  IF to_regclass('public.faculty_master') IS NOT NULL THEN
    ALTER TABLE public.faculty_master
      ADD COLUMN IF NOT EXISTS college_id UUID REFERENCES public.colleges(id) ON DELETE CASCADE,
      ADD COLUMN IF NOT EXISTS department_ref_id UUID REFERENCES public.departments(id) ON DELETE SET NULL;

    -- Populate college_id from valid UUID institution_id where missing
    UPDATE public.faculty_master
    SET college_id = institution_id::uuid
    WHERE college_id IS NULL
      AND institution_id IS NOT NULL
      AND institution_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      AND EXISTS (SELECT 1 FROM public.colleges c WHERE c.id = institution_id::uuid);

    -- Populate institution_id from canonical college_id
    UPDATE public.faculty_master
    SET institution_id = college_id::text
    WHERE college_id IS NOT NULL
      AND (institution_id IS NULL OR institution_id <> college_id::text);

    CREATE INDEX IF NOT EXISTS idx_faculty_master_college ON public.faculty_master(college_id);
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.sync_faculty_master_tenant_keys()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_college UUID;
BEGIN
  caller_college := public.get_user_college_id();

  IF NEW.college_id IS NULL AND NEW.institution_id IS NOT NULL THEN
    IF NEW.institution_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
      NEW.college_id := NEW.institution_id::uuid;
    END IF;
  END IF;

  IF NEW.college_id IS NULL AND caller_college IS NOT NULL THEN
    NEW.college_id := caller_college;
  END IF;

  IF NEW.college_id IS NOT NULL THEN
    NEW.institution_id := NEW.college_id::text;
  END IF;

  -- Resolve canonical department_id string / department_ref_id if missing
  IF NEW.department_ref_id IS NULL AND NEW.department_id IS NOT NULL THEN
    IF NEW.department_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
      NEW.department_ref_id := NEW.department_id::uuid;
    END IF;
  END IF;

  IF NEW.department_ref_id IS NULL AND NEW.college_id IS NOT NULL AND NEW.department IS NOT NULL THEN
    SELECT d.id INTO NEW.department_ref_id
    FROM public.departments d
    WHERE d.college_id = NEW.college_id
      AND (lower(d.name) = lower(NEW.department) OR lower(d.code) = lower(NEW.department))
    LIMIT 1;
  END IF;

  IF NEW.department_id IS NULL AND NEW.department_ref_id IS NOT NULL THEN
    NEW.department_id := NEW.department_ref_id::text;
  END IF;

  RETURN NEW;
END;
$$;

-- ─── 4. DATABASE-VERIFIED AUTH & RBAC HELPER FUNCTIONS ──────────────────────────

CREATE OR REPLACE FUNCTION public.current_user_id()
RETURNS UUID
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT u.id
  FROM public.users u
  WHERE u.auth_id = auth.uid()
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.get_user_college_id()
RETURNS UUID
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT COALESCE(
    (
      SELECT m.college_id
      FROM public.user_institution_memberships m
      WHERE m.auth_id = auth.uid() AND m.is_active = true
      ORDER BY m.is_primary DESC, m.created_at ASC
      LIMIT 1
    ),
    (SELECT u.college_id FROM public.users u WHERE u.auth_id = auth.uid() LIMIT 1)
  );
$$;

CREATE OR REPLACE FUNCTION public.get_user_role()
RETURNS TEXT
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT COALESCE(
    (
      SELECT m.role::TEXT
      FROM public.user_institution_memberships m
      WHERE m.auth_id = auth.uid() AND m.is_active = true
      ORDER BY m.is_primary DESC, m.created_at ASC
      LIMIT 1
    ),
    (SELECT u.role::TEXT FROM public.users u WHERE u.auth_id = auth.uid() LIMIT 1)
  );
$$;

CREATE OR REPLACE FUNCTION public.get_user_department_id()
RETURNS UUID
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT COALESCE(
    (
      SELECT m.department_id
      FROM public.user_institution_memberships m
      WHERE m.auth_id = auth.uid() AND m.is_active = true
      ORDER BY m.is_primary DESC, m.created_at ASC
      LIMIT 1
    ),
    (SELECT u.department_id FROM public.users u WHERE u.auth_id = auth.uid() LIMIT 1)
  );
$$;

CREATE OR REPLACE FUNCTION public.get_user_program_id()
RETURNS UUID
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT COALESCE(
    (
      SELECT m.program_id
      FROM public.user_institution_memberships m
      WHERE m.auth_id = auth.uid() AND m.is_active = true
      ORDER BY m.is_primary DESC, m.created_at ASC
      LIMIT 1
    ),
    (SELECT u.program_id FROM public.users u WHERE u.auth_id = auth.uid() LIMIT 1)
  );
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT COALESCE(public.get_user_role() = 'super_admin', false);
$$;

CREATE OR REPLACE FUNCTION public.is_college_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT COALESCE(public.get_user_role() IN ('super_admin', 'college_admin'), false);
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT COALESCE(public.get_user_role() IN ('super_admin', 'college_admin', 'nba_coordinator'), false);
$$;

CREATE OR REPLACE FUNCTION public.is_auditor()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT COALESCE(public.get_user_role() = 'auditor', false);
$$;

CREATE OR REPLACE FUNCTION public.is_hod()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT COALESCE(public.get_user_role() = 'department_hod', false);
$$;

CREATE OR REPLACE FUNCTION public.is_nba_coordinator()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT COALESCE(public.get_user_role() = 'nba_coordinator', false);
$$;

CREATE OR REPLACE FUNCTION public.is_institution_writer()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  -- Explicitly EXCLUDES auditor and student
  SELECT COALESCE(
    public.get_user_role() IN (
      'super_admin',
      'college_admin',
      'nba_coordinator',
      'iqac_coordinator',
      'department_hod',
      'faculty'
    ),
    false
  );
$$;

CREATE OR REPLACE FUNCTION public.is_faculty_manager()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  -- Explicitly EXCLUDES auditor, faculty, and student
  SELECT COALESCE(
    public.get_user_role() IN ('super_admin', 'college_admin', 'nba_coordinator', 'department_hod'),
    false
  );
$$;

-- Checks whether caller owns the given institution
CREATE OR REPLACE FUNCTION public.matches_user_college(target_college_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT
    auth.uid() IS NOT NULL
    AND (
      public.is_super_admin()
      OR (
        target_college_id IS NOT NULL
        AND target_college_id = public.get_user_college_id()
      )
    );
$$;

-- Checks whether caller is allowed to access a department (UUID or name/code) within their institution
CREATE OR REPLACE FUNCTION public.can_access_department(
  target_college_id UUID,
  target_department_id UUID DEFAULT NULL,
  target_department_text TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
DECLARE
  v_role TEXT := public.get_user_role();
  v_user_college UUID := public.get_user_college_id();
  v_user_dept UUID := public.get_user_department_id();
  v_dept_name TEXT;
  v_dept_code TEXT;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN false;
  END IF;

  IF v_role = 'super_admin' THEN
    RETURN true;
  END IF;

  IF target_college_id IS NULL OR v_user_college IS NULL OR target_college_id <> v_user_college THEN
    RETURN false;
  END IF;

  IF v_role IN ('college_admin', 'nba_coordinator', 'iqac_coordinator', 'auditor') THEN
    RETURN true;
  END IF;

  IF v_role = 'department_hod' THEN
    IF v_user_dept IS NULL THEN
      RETURN false;
    END IF;
    IF target_department_id IS NOT NULL THEN
      RETURN target_department_id = v_user_dept;
    END IF;
    IF target_department_text IS NOT NULL THEN
      IF target_department_text = v_user_dept::TEXT THEN
        RETURN true;
      END IF;
      SELECT d.name, d.code INTO v_dept_name, v_dept_code
      FROM public.departments d
      WHERE d.id = v_user_dept;
      RETURN lower(target_department_text) IN (lower(COALESCE(v_dept_name, '')), lower(COALESCE(v_dept_code, '')));
    END IF;
    RETURN false;
  END IF;

  -- Faculty and students have narrower record-level rules on sensitive tables
  IF v_role = 'faculty' THEN
    IF v_user_dept IS NOT NULL AND target_department_id IS NOT NULL THEN
      RETURN target_department_id = v_user_dept;
    END IF;
    RETURN false;
  END IF;

  RETURN false;
END;
$$;

-- Checks whether caller can access a program (NBA Coordinator restricted to assigned program(s))
CREATE OR REPLACE FUNCTION public.can_access_program(
  target_college_id UUID,
  target_program_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
DECLARE
  v_role TEXT := public.get_user_role();
  v_user_college UUID := public.get_user_college_id();
  v_user_id UUID := public.current_user_id();
  v_user_dept UUID := public.get_user_department_id();
  v_user_prog UUID := public.get_user_program_id();
  v_prog_dept UUID;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN false;
  END IF;

  IF v_role = 'super_admin' THEN
    RETURN true;
  END IF;

  IF target_college_id IS NULL OR v_user_college IS NULL OR target_college_id <> v_user_college THEN
    RETURN false;
  END IF;

  IF v_role IN ('college_admin', 'iqac_coordinator', 'auditor') THEN
    RETURN true;
  END IF;

  IF v_role = 'nba_coordinator' THEN
    IF target_program_id IS NULL THEN
      RETURN false;
    END IF;
    RETURN (
      target_program_id = v_user_prog
      OR EXISTS (
        SELECT 1
        FROM public.coordinator_program_assignments cpa
        WHERE cpa.user_id = v_user_id
          AND cpa.program_id = target_program_id
          AND cpa.college_id = v_user_college
          AND cpa.is_active = true
      )
    );
  END IF;

  IF v_role = 'department_hod' THEN
    IF target_program_id IS NULL OR v_user_dept IS NULL THEN
      RETURN false;
    END IF;
    SELECT p.department_id INTO v_prog_dept
    FROM public.programs p
    WHERE p.id = target_program_id AND p.college_id = v_user_college;
    RETURN v_prog_dept = v_user_dept;
  END IF;

  IF v_role = 'faculty' THEN
    IF target_program_id IS NULL THEN
      RETURN false;
    END IF;
    IF v_user_prog IS NOT NULL AND v_user_prog = target_program_id THEN
      RETURN true;
    END IF;
    IF v_user_dept IS NOT NULL THEN
      SELECT p.department_id INTO v_prog_dept
      FROM public.programs p
      WHERE p.id = target_program_id AND p.college_id = v_user_college;
      RETURN v_prog_dept = v_user_dept;
    END IF;
    RETURN false;
  END IF;

  RETURN false;
END;
$$;

-- Checks whether a faculty member may access/edit a specific faculty_master row
CREATE OR REPLACE FUNCTION public.can_access_faculty_record(
  target_college_id UUID,
  target_department_id UUID,
  target_department_name TEXT,
  target_email TEXT,
  target_created_by TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
DECLARE
  v_role TEXT := public.get_user_role();
  v_user_college UUID := public.get_user_college_id();
  v_user_email TEXT;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN false;
  END IF;

  IF v_role = 'super_admin' THEN
    RETURN true;
  END IF;

  IF target_college_id IS NULL OR v_user_college IS NULL OR target_college_id <> v_user_college THEN
    RETURN false;
  END IF;

  IF v_role IN ('college_admin', 'nba_coordinator', 'iqac_coordinator', 'auditor') THEN
    RETURN true;
  END IF;

  IF v_role = 'department_hod' THEN
    RETURN public.can_access_department(target_college_id, target_department_id, target_department_name);
  END IF;

  IF v_role = 'faculty' THEN
    SELECT lower(u.email) INTO v_user_email
    FROM public.users u
    WHERE u.auth_id = auth.uid()
    LIMIT 1;

    RETURN (
      (target_email IS NOT NULL AND v_user_email IS NOT NULL AND lower(target_email) = v_user_email)
      OR (target_email IS NOT NULL AND lower(target_email) = lower(COALESCE(auth.jwt()->>'email', '')))
      OR (target_created_by IS NOT NULL AND target_created_by = auth.uid()::text)
    );
  END IF;

  RETURN false;
END;
$$;

-- Keep auth.* helpers mapped directly to canonical public.* functions
CREATE OR REPLACE FUNCTION auth.get_my_college_id()
RETURNS UUID
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT public.get_user_college_id();
$$;

CREATE OR REPLACE FUNCTION auth.get_my_role()
RETURNS TEXT
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT public.get_user_role();
$$;

CREATE OR REPLACE FUNCTION auth.get_my_department_id()
RETURNS UUID
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT public.get_user_department_id();
$$;

-- ─── 5. SECURE SIGNUP TRIGGER & INVITATION WORKFLOW (FINDING B) ────────────────

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_invite RECORD;
  v_invite_code TEXT;
  v_requested_role TEXT;
  v_assigned_role public.user_role := 'faculty';
  v_college_id UUID := NULL;
  v_department_id UUID := NULL;
  v_program_id UUID := NULL;
  v_user_row_id UUID;
BEGIN
  v_invite_code := NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'invitation_code', '')), '');
  v_requested_role := lower(COALESCE(NEW.raw_user_meta_data->>'role', 'faculty'));

  -- Check for an administrator-issued pending invitation matching email (and code if provided)
  SELECT * INTO v_invite
  FROM public.institution_invitations inv
  WHERE inv.status = 'pending'
    AND inv.expires_at > NOW()
    AND lower(inv.email) = lower(NEW.email)
    AND (v_invite_code IS NULL OR inv.invitation_code = v_invite_code)
  ORDER BY inv.created_at DESC
  LIMIT 1;

  IF FOUND THEN
    -- Invitation controls role, institution, department, and program
    v_assigned_role := CASE
      WHEN v_invite.assigned_role = 'super_admin' THEN 'faculty'::public.user_role
      ELSE v_invite.assigned_role
    END;
    v_college_id := v_invite.college_id;
    v_department_id := v_invite.department_id;
    v_program_id := v_invite.program_id;
  ELSE
    -- Public self-registration MUST NEVER self-assign privileged roles
    v_assigned_role := CASE
      WHEN v_requested_role = 'student' THEN 'student'::public.user_role
      ELSE 'faculty'::public.user_role
    END;
  END IF;

  -- Reconcile existing pre-provisioned user by email or create a new profile linked via auth_id
  SELECT id INTO v_user_row_id
  FROM public.users
  WHERE auth_id = NEW.id OR lower(email) = lower(NEW.email)
  LIMIT 1;

  IF v_user_row_id IS NULL THEN
    INSERT INTO public.users (
      auth_id,
      email,
      role,
      first_name,
      last_name,
      college_id,
      department_id,
      program_id,
      password_hash
    ) VALUES (
      NEW.id,
      NEW.email,
      v_assigned_role,
      COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'first_name'), ''), split_part(NEW.email, '@', 1)),
      COALESCE(NEW.raw_user_meta_data->>'last_name', ''),
      v_college_id,
      v_department_id,
      v_program_id,
      'managed_by_supabase_auth'
    )
    RETURNING id INTO v_user_row_id;
  ELSE
    UPDATE public.users
    SET
      auth_id = NEW.id,
      role = CASE WHEN v_invite.id IS NOT NULL THEN v_assigned_role ELSE role END,
      college_id = COALESCE(v_college_id, college_id),
      department_id = COALESCE(v_department_id, department_id),
      program_id = COALESCE(v_program_id, program_id),
      updated_at = NOW()
    WHERE id = v_user_row_id;
  END IF;

  -- Sync verified membership row when institution is known
  IF v_college_id IS NOT NULL THEN
    INSERT INTO public.user_institution_memberships (
      user_id, auth_id, college_id, department_id, program_id, role, is_active, is_primary
    ) VALUES (
      v_user_row_id, NEW.id, v_college_id, v_department_id, v_program_id, v_assigned_role, true, true
    )
    ON CONFLICT (user_id, college_id) DO UPDATE
    SET
      auth_id = EXCLUDED.auth_id,
      department_id = COALESCE(EXCLUDED.department_id, public.user_institution_memberships.department_id),
      program_id = COALESCE(EXCLUDED.program_id, public.user_institution_memberships.program_id),
      role = EXCLUDED.role,
      is_active = true,
      updated_at = NOW();
  END IF;

  IF v_invite.id IS NOT NULL THEN
    UPDATE public.institution_invitations
    SET status = 'accepted', accepted_by = v_user_row_id, accepted_at = NOW()
    WHERE id = v_invite.id;

    IF v_assigned_role = 'nba_coordinator' AND v_program_id IS NOT NULL THEN
      INSERT INTO public.coordinator_program_assignments (college_id, user_id, program_id)
      VALUES (v_college_id, v_user_row_id, v_program_id)
      ON CONFLICT (user_id, program_id) DO NOTHING;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_auth_user();

-- Prevent client-side privilege escalation on public.users UPDATE
CREATE OR REPLACE FUNCTION public.prevent_user_privilege_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_role TEXT := public.get_user_role();
  v_caller_college UUID := public.get_user_college_id();
BEGIN
  -- Allow postgres/service_role backend maintenance
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.auth_id IS DISTINCT FROM OLD.auth_id THEN
    RAISE EXCEPTION 'Cannot reassign auth_id';
  END IF;

  IF v_caller_role = 'super_admin' THEN
    RETURN NEW;
  END IF;

  IF v_caller_role = 'college_admin' AND OLD.college_id = v_caller_college THEN
    -- College admin cannot elevate anyone to super_admin or move users to another college
    IF NEW.role = 'super_admin' OR NEW.college_id IS DISTINCT FROM OLD.college_id THEN
      RAISE EXCEPTION 'Forbidden privilege or tenant modification';
    END IF;
    RETURN NEW;
  END IF;

  -- Non-admins updating their own profile cannot alter role, college_id, department_id, or program_id
  IF NEW.role IS DISTINCT FROM OLD.role
     OR NEW.college_id IS DISTINCT FROM OLD.college_id
     OR NEW.department_id IS DISTINCT FROM OLD.department_id
     OR NEW.program_id IS DISTINCT FROM OLD.program_id THEN
    RAISE EXCEPTION 'Users cannot self-modify role, institution, department, or program assignments';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_user_privilege_escalation ON public.users;
CREATE TRIGGER trg_prevent_user_privilege_escalation
  BEFORE UPDATE ON public.users
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_user_privilege_escalation();

-- Explicit invitation redemption RPC for authenticated users
CREATE OR REPLACE FUNCTION public.accept_institution_invitation(p_invitation_code TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_invite RECORD;
  v_user_id UUID;
  v_user_email TEXT;
  v_safe_role public.user_role;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT id, email INTO v_user_id, v_user_email
  FROM public.users
  WHERE auth_id = auth.uid()
  LIMIT 1;

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authenticated profile not found';
  END IF;

  SELECT * INTO v_invite
  FROM public.institution_invitations
  WHERE invitation_code = trim(p_invitation_code)
    AND status = 'pending'
    AND expires_at > NOW()
    AND lower(email) = lower(v_user_email)
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid, expired, or mismatched invitation code';
  END IF;

  v_safe_role := CASE
    WHEN v_invite.assigned_role = 'super_admin' THEN 'faculty'::public.user_role
    ELSE v_invite.assigned_role
  END;

  UPDATE public.users
  SET
    role = v_safe_role,
    college_id = v_invite.college_id,
    department_id = COALESCE(v_invite.department_id, department_id),
    program_id = COALESCE(v_invite.program_id, program_id),
    updated_at = NOW()
  WHERE id = v_user_id;

  INSERT INTO public.user_institution_memberships (
    user_id, auth_id, college_id, department_id, program_id, role, is_active, is_primary
  ) VALUES (
    v_user_id, auth.uid(), v_invite.college_id, v_invite.department_id, v_invite.program_id, v_safe_role, true, true
  )
  ON CONFLICT (user_id, college_id) DO UPDATE
  SET
    department_id = COALESCE(EXCLUDED.department_id, public.user_institution_memberships.department_id),
    program_id = COALESCE(EXCLUDED.program_id, public.user_institution_memberships.program_id),
    role = EXCLUDED.role,
    is_active = true,
    updated_at = NOW();

  IF v_safe_role = 'nba_coordinator' AND v_invite.program_id IS NOT NULL THEN
    INSERT INTO public.coordinator_program_assignments (college_id, user_id, program_id)
    VALUES (v_invite.college_id, v_user_id, v_invite.program_id)
    ON CONFLICT (user_id, program_id) DO NOTHING;
  END IF;

  UPDATE public.institution_invitations
  SET status = 'accepted', accepted_by = v_user_id, accepted_at = NOW()
  WHERE id = v_invite.id;

  RETURN jsonb_build_object(
    'college_id', v_invite.college_id,
    'department_id', v_invite.department_id,
    'program_id', v_invite.program_id,
    'role', v_safe_role::text
  );
END;
$$;

-- ─── 6. PAN & APAAR SENSITIVE PII PROTECTION (FINDING A #9) ───────────────────

CREATE OR REPLACE FUNCTION public.mask_pan_value(raw_pan TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN raw_pan IS NULL OR length(trim(raw_pan)) = 0 THEN NULL
    WHEN length(trim(raw_pan)) <= 4 THEN repeat('*', length(trim(raw_pan)))
    ELSE 'XXXXX' || right(trim(raw_pan), 4)
  END;
$$;

CREATE OR REPLACE FUNCTION public.mask_apaar_value(raw_apaar TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN raw_apaar IS NULL OR length(trim(raw_apaar)) = 0 THEN NULL
    WHEN length(trim(raw_apaar)) <= 4 THEN repeat('*', length(trim(raw_apaar)))
    ELSE 'APAAR-****' || right(trim(raw_apaar), 4)
  END;
$$;

-- Dedicated PII store isolated from broad faculty listing & read-only auditor queries
CREATE TABLE IF NOT EXISTS public.faculty_sensitive_pii (
  faculty_master_id TEXT PRIMARY KEY REFERENCES public.faculty_master(id) ON DELETE CASCADE,
  college_id UUID NOT NULL REFERENCES public.colleges(id) ON DELETE CASCADE,
  department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  faculty_email TEXT,
  pan_no TEXT,
  apaar_id TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by TEXT
);

CREATE INDEX IF NOT EXISTS idx_faculty_pii_college ON public.faculty_sensitive_pii(college_id);

CREATE OR REPLACE FUNCTION public.can_access_faculty_pii(
  target_college_id UUID,
  target_department_id UUID,
  target_email TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
DECLARE
  v_role TEXT := public.get_user_role();
  v_user_college UUID := public.get_user_college_id();
  v_user_email TEXT;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN false;
  END IF;

  -- Auditors and students must NEVER access unmasked PAN / APAAR numbers
  IF v_role IN ('auditor', 'student') OR v_role IS NULL THEN
    RETURN false;
  END IF;

  IF v_role = 'super_admin' THEN
    RETURN true;
  END IF;

  IF target_college_id IS NULL OR v_user_college IS NULL OR target_college_id <> v_user_college THEN
    RETURN false;
  END IF;

  IF v_role IN ('college_admin', 'nba_coordinator') THEN
    RETURN true;
  END IF;

  IF v_role = 'department_hod' THEN
    RETURN target_department_id IS NOT NULL AND target_department_id = public.get_user_department_id();
  END IF;

  IF v_role = 'faculty' THEN
    SELECT lower(u.email) INTO v_user_email FROM public.users u WHERE u.auth_id = auth.uid() LIMIT 1;
    RETURN target_email IS NOT NULL AND (
      lower(target_email) = COALESCE(v_user_email, '')
      OR lower(target_email) = lower(COALESCE(auth.jwt()->>'email', ''))
    );
  END IF;

  RETURN false;
END;
$$;

-- Trigger on faculty_master: moves plaintext PAN & APAAR into protected table & masks columns in faculty_master
CREATE OR REPLACE FUNCTION public.protect_faculty_master_pii()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_raw_pan TEXT;
  v_raw_apaar TEXT;
BEGIN
  v_raw_pan := NULLIF(trim(COALESCE(NEW.pan_no, '')), '');
  v_raw_apaar := NULLIF(trim(COALESCE(NEW.apaar_id, '')), '');

  -- Ignore already-masked placeholders when updating unrelated faculty fields
  IF v_raw_pan IS NOT NULL AND v_raw_pan NOT LIKE 'XXXXX%' AND v_raw_pan NOT LIKE '****%' THEN
    NEW.pan_no := public.mask_pan_value(v_raw_pan);
  END IF;

  IF v_raw_apaar IS NOT NULL AND v_raw_apaar NOT LIKE 'APAAR-****%' THEN
    NEW.apaar_id := public.mask_apaar_value(v_raw_apaar);
  END IF;

  IF NEW.college_id IS NOT NULL AND (
    (v_raw_pan IS NOT NULL AND v_raw_pan NOT LIKE 'XXXXX%' AND v_raw_pan NOT LIKE '****%')
    OR (v_raw_apaar IS NOT NULL AND v_raw_apaar NOT LIKE 'APAAR-****%')
  ) THEN
    INSERT INTO public.faculty_sensitive_pii (
      faculty_master_id, college_id, department_id, faculty_email, pan_no, apaar_id, updated_at, updated_by
    ) VALUES (
      NEW.id,
      NEW.college_id,
      NEW.department_ref_id,
      NEW.email,
      CASE WHEN v_raw_pan IS NOT NULL AND v_raw_pan NOT LIKE 'XXXXX%' AND v_raw_pan NOT LIKE '****%' THEN v_raw_pan ELSE NULL END,
      CASE WHEN v_raw_apaar IS NOT NULL AND v_raw_apaar NOT LIKE 'APAAR-****%' THEN v_raw_apaar ELSE NULL END,
      NOW(),
      auth.uid()::text
    )
    ON CONFLICT (faculty_master_id) DO UPDATE
    SET
      college_id = EXCLUDED.college_id,
      department_id = COALESCE(EXCLUDED.department_id, public.faculty_sensitive_pii.department_id),
      faculty_email = EXCLUDED.faculty_email,
      pan_no = COALESCE(EXCLUDED.pan_no, public.faculty_sensitive_pii.pan_no),
      apaar_id = COALESCE(EXCLUDED.apaar_id, public.faculty_sensitive_pii.apaar_id),
      updated_at = NOW(),
      updated_by = auth.uid()::text;
  END IF;

  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF to_regclass('public.faculty_master') IS NOT NULL THEN
    -- Migrate any existing plaintext PAN/APAAR rows from faculty_master into protected PII store and mask in place
    INSERT INTO public.faculty_sensitive_pii (
      faculty_master_id, college_id, department_id, faculty_email, pan_no, apaar_id
    )
    SELECT
      fm.id,
      fm.college_id,
      fm.department_ref_id,
      fm.email,
      CASE WHEN fm.pan_no IS NOT NULL AND fm.pan_no NOT LIKE 'XXXXX%' THEN fm.pan_no ELSE NULL END,
      CASE WHEN fm.apaar_id IS NOT NULL AND fm.apaar_id NOT LIKE 'APAAR-****%' THEN fm.apaar_id ELSE NULL END
    FROM public.faculty_master fm
    WHERE fm.college_id IS NOT NULL
      AND (
        (fm.pan_no IS NOT NULL AND fm.pan_no NOT LIKE 'XXXXX%')
        OR (fm.apaar_id IS NOT NULL AND fm.apaar_id NOT LIKE 'APAAR-****%')
      )
    ON CONFLICT (faculty_master_id) DO UPDATE
    SET
      pan_no = COALESCE(EXCLUDED.pan_no, public.faculty_sensitive_pii.pan_no),
      apaar_id = COALESCE(EXCLUDED.apaar_id, public.faculty_sensitive_pii.apaar_id),
      updated_at = NOW();

    UPDATE public.faculty_master
    SET
      pan_no = public.mask_pan_value(pan_no),
      apaar_id = public.mask_apaar_value(apaar_id)
    WHERE (pan_no IS NOT NULL AND pan_no NOT LIKE 'XXXXX%')
       OR (apaar_id IS NOT NULL AND apaar_id NOT LIKE 'APAAR-****%');

    DROP TRIGGER IF EXISTS trg_01_sync_faculty_master_tenant_keys ON public.faculty_master;
    CREATE TRIGGER trg_01_sync_faculty_master_tenant_keys
      BEFORE INSERT OR UPDATE ON public.faculty_master
      FOR EACH ROW
      EXECUTE FUNCTION public.sync_faculty_master_tenant_keys();

    DROP TRIGGER IF EXISTS trg_02_protect_faculty_master_pii ON public.faculty_master;
    CREATE TRIGGER trg_02_protect_faculty_master_pii
      BEFORE INSERT OR UPDATE ON public.faculty_master
      FOR EACH ROW
      EXECUTE FUNCTION public.protect_faculty_master_pii();
  END IF;
END $$;

-- Masked view + strictly role-gated PII retrieval RPC
CREATE OR REPLACE VIEW public.faculty_master_safe
WITH (security_invoker = true) AS
SELECT
  fm.id,
  fm.faculty_id,
  fm.name,
  fm.email,
  fm.phone,
  CASE
    WHEN public.can_access_faculty_pii(fm.college_id, fm.department_ref_id, fm.email)
      THEN COALESCE(pii.pan_no, fm.pan_no)
    ELSE public.mask_pan_value(fm.pan_no)
  END AS pan_no,
  CASE
    WHEN public.can_access_faculty_pii(fm.college_id, fm.department_ref_id, fm.email)
      THEN COALESCE(pii.apaar_id, fm.apaar_id)
    ELSE public.mask_apaar_value(fm.apaar_id)
  END AS apaar_id,
  fm.highest_degree,
  fm.university,
  fm.specialization,
  fm.joining_date_institute,
  fm.joining_date_department,
  fm.experience_institute_years,
  fm.total_teaching_experience,
  fm.total_industry_experience,
  fm.designation_joining,
  fm.present_designation,
  fm.date_designated_prof,
  fm.nature_of_association,
  fm.contract_type,
  fm.currently_associated,
  fm.date_of_leaving,
  fm.department,
  fm.department_id,
  fm.college_id,
  fm.institution_id,
  fm.status,
  fm.publications_count,
  fm.patents_count,
  fm.projects_count,
  fm.api_score,
  fm.created_at,
  fm.updated_at
FROM public.faculty_master fm
LEFT JOIN public.faculty_sensitive_pii pii ON pii.faculty_master_id = fm.id;

-- ─── 7. HARDENED RLS POLICIES ACROSS ALL INSTITUTIONAL TABLES (FINDING A) ─────

-- Membership, Coordinator Assignments, Invitations
ALTER TABLE public.user_institution_memberships ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "uim_select" ON public.user_institution_memberships;
CREATE POLICY "uim_select" ON public.user_institution_memberships
  FOR SELECT TO authenticated
  USING (
    auth_id = auth.uid()
    OR public.is_super_admin()
    OR (public.is_college_admin() AND public.matches_user_college(college_id))
  );

DROP POLICY IF EXISTS "uim_admin_write" ON public.user_institution_memberships;
CREATE POLICY "uim_admin_write" ON public.user_institution_memberships
  FOR ALL TO authenticated
  USING (
    public.is_super_admin()
    OR (public.is_college_admin() AND public.matches_user_college(college_id))
  )
  WITH CHECK (
    public.is_super_admin()
    OR (public.is_college_admin() AND public.matches_user_college(college_id) AND role <> 'super_admin')
  );

ALTER TABLE public.coordinator_program_assignments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "cpa_select" ON public.coordinator_program_assignments;
CREATE POLICY "cpa_select" ON public.coordinator_program_assignments
  FOR SELECT TO authenticated
  USING (public.matches_user_college(college_id));

DROP POLICY IF EXISTS "cpa_admin_write" ON public.coordinator_program_assignments;
CREATE POLICY "cpa_admin_write" ON public.coordinator_program_assignments
  FOR ALL TO authenticated
  USING (public.is_college_admin() AND public.matches_user_college(college_id))
  WITH CHECK (public.is_college_admin() AND public.matches_user_college(college_id));

ALTER TABLE public.institution_invitations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "invitations_admin_all" ON public.institution_invitations;
CREATE POLICY "invitations_admin_all" ON public.institution_invitations
  FOR ALL TO authenticated
  USING (public.is_college_admin() AND public.matches_user_college(college_id))
  WITH CHECK (public.is_college_admin() AND public.matches_user_college(college_id) AND assigned_role <> 'super_admin');

-- Sensitive PAN/APAAR PII Table
ALTER TABLE public.faculty_sensitive_pii ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "faculty_pii_select" ON public.faculty_sensitive_pii;
CREATE POLICY "faculty_pii_select" ON public.faculty_sensitive_pii
  FOR SELECT TO authenticated
  USING (public.can_access_faculty_pii(college_id, department_id, faculty_email));

DROP POLICY IF EXISTS "faculty_pii_write" ON public.faculty_sensitive_pii;
CREATE POLICY "faculty_pii_write" ON public.faculty_sensitive_pii
  FOR ALL TO authenticated
  USING (
    NOT public.is_auditor()
    AND public.can_access_faculty_pii(college_id, department_id, faculty_email)
    AND public.is_institution_writer()
  )
  WITH CHECK (
    NOT public.is_auditor()
    AND public.can_access_faculty_pii(college_id, department_id, faculty_email)
    AND public.is_institution_writer()
  );

-- Core Tables: users, departments, programs (HOD -> department; NBA Coordinator -> assigned program; Auditor -> SELECT only)
DROP POLICY IF EXISTS "departments_select_isolated" ON public.departments;
DROP POLICY IF EXISTS "departments_insert_isolated" ON public.departments;
DROP POLICY IF EXISTS "departments_update_isolated" ON public.departments;
DROP POLICY IF EXISTS "departments_delete_isolated" ON public.departments;

CREATE POLICY "departments_select_hardened" ON public.departments
  FOR SELECT TO authenticated
  USING (public.can_access_department(college_id, id, name));

CREATE POLICY "departments_insert_hardened" ON public.departments
  FOR INSERT TO authenticated
  WITH CHECK (
    NOT public.is_auditor()
    AND public.is_college_admin()
    AND public.matches_user_college(college_id)
  );

CREATE POLICY "departments_update_hardened" ON public.departments
  FOR UPDATE TO authenticated
  USING (
    NOT public.is_auditor()
    AND public.matches_user_college(college_id)
    AND (
      public.is_college_admin()
      OR (public.is_hod() AND id = public.get_user_department_id())
    )
  )
  WITH CHECK (
    NOT public.is_auditor()
    AND public.matches_user_college(college_id)
  );

CREATE POLICY "departments_delete_hardened" ON public.departments
  FOR DELETE TO authenticated
  USING (
    NOT public.is_auditor()
    AND public.is_college_admin()
    AND public.matches_user_college(college_id)
  );

DROP POLICY IF EXISTS "programs_select_isolated" ON public.programs;
DROP POLICY IF EXISTS "programs_insert_isolated" ON public.programs;
DROP POLICY IF EXISTS "programs_update_isolated" ON public.programs;
DROP POLICY IF EXISTS "programs_delete_isolated" ON public.programs;

CREATE POLICY "programs_select_hardened" ON public.programs
  FOR SELECT TO authenticated
  USING (public.can_access_program(college_id, id));

CREATE POLICY "programs_insert_hardened" ON public.programs
  FOR INSERT TO authenticated
  WITH CHECK (
    NOT public.is_auditor()
    AND public.matches_user_college(college_id)
    AND (
      public.is_college_admin()
      OR (public.is_hod() AND department_id = public.get_user_department_id())
    )
  );

CREATE POLICY "programs_update_hardened" ON public.programs
  FOR UPDATE TO authenticated
  USING (
    NOT public.is_auditor()
    AND public.can_access_program(college_id, id)
    AND public.get_user_role() IN ('super_admin', 'college_admin', 'nba_coordinator', 'department_hod')
  )
  WITH CHECK (
    NOT public.is_auditor()
    AND public.matches_user_college(college_id)
  );

CREATE POLICY "programs_delete_hardened" ON public.programs
  FOR DELETE TO authenticated
  USING (
    NOT public.is_auditor()
    AND public.is_college_admin()
    AND public.matches_user_college(college_id)
  );

-- Program-scoped OBE tables (program_outcomes, program_specific_outcomes, courses, subjects, etc.)
DO $$
DECLARE
  ptbl TEXT;
  program_scoped_tables TEXT[] := ARRAY[
    'program_outcomes',
    'program_specific_outcomes',
    'courses',
    'subjects',
    'co_attainments',
    'po_attainments',
    'pso_attainments'
  ];
  has_program_id BOOLEAN;
  has_college_id BOOLEAN;
BEGIN
  FOREACH ptbl IN ARRAY program_scoped_tables LOOP
    IF to_regclass(format('public.%I', ptbl)) IS NOT NULL THEN
      SELECT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = ptbl AND column_name = 'program_id'
      ) INTO has_program_id;
      SELECT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = ptbl AND column_name = 'college_id'
      ) INTO has_college_id;

      IF has_college_id AND has_program_id THEN
        EXECUTE format('DROP POLICY IF EXISTS "%s_select_isolated" ON public.%I;', ptbl, ptbl);
        EXECUTE format('DROP POLICY IF EXISTS "%s_insert_isolated" ON public.%I;', ptbl, ptbl);
        EXECUTE format('DROP POLICY IF EXISTS "%s_update_isolated" ON public.%I;', ptbl, ptbl);
        EXECUTE format('DROP POLICY IF EXISTS "%s_delete_isolated" ON public.%I;', ptbl, ptbl);

        EXECUTE format(
          'CREATE POLICY "%s_select_hardened" ON public.%I FOR SELECT TO authenticated USING (public.can_access_program(college_id, program_id));',
          ptbl, ptbl
        );
        EXECUTE format(
          'CREATE POLICY "%s_insert_hardened" ON public.%I FOR INSERT TO authenticated WITH CHECK (NOT public.is_auditor() AND public.is_institution_writer() AND public.can_access_program(college_id, program_id));',
          ptbl, ptbl
        );
        EXECUTE format(
          'CREATE POLICY "%s_update_hardened" ON public.%I FOR UPDATE TO authenticated USING (NOT public.is_auditor() AND public.is_institution_writer() AND public.can_access_program(college_id, program_id)) WITH CHECK (NOT public.is_auditor() AND public.is_institution_writer() AND public.can_access_program(college_id, program_id));',
          ptbl, ptbl
        );
        EXECUTE format(
          'CREATE POLICY "%s_delete_hardened" ON public.%I FOR DELETE TO authenticated USING (NOT public.is_auditor() AND public.is_faculty_manager() AND public.can_access_program(college_id, program_id));',
          ptbl, ptbl
        );
      END IF;
    END IF;
  END LOOP;
END $$;

-- Central Faculty Master (`faculty_master`): College + Dept + Faculty Own Record + Read-Only Auditor
DO $$
BEGIN
  IF to_regclass('public.faculty_master') IS NOT NULL THEN
    ALTER TABLE public.faculty_master ENABLE ROW LEVEL SECURITY;

    CREATE POLICY "faculty_master_select_hardened" ON public.faculty_master
      FOR SELECT TO authenticated
      USING (
        public.can_access_faculty_record(college_id, department_ref_id, department, email, created_by)
      );

    CREATE POLICY "faculty_master_insert_hardened" ON public.faculty_master
      FOR INSERT TO authenticated
      WITH CHECK (
        NOT public.is_auditor()
        AND public.is_institution_writer()
        AND (
          public.is_super_admin()
          OR COALESCE(college_id, public.get_user_college_id()) = public.get_user_college_id()
        )
        AND (
          public.get_user_role() IN ('super_admin', 'college_admin', 'nba_coordinator', 'iqac_coordinator')
          OR (public.is_hod() AND public.can_access_department(COALESCE(college_id, public.get_user_college_id()), department_ref_id, department))
          OR (public.get_user_role() = 'faculty' AND lower(email) = lower(COALESCE(auth.jwt()->>'email', '')))
        )
      );

    CREATE POLICY "faculty_master_update_hardened" ON public.faculty_master
      FOR UPDATE TO authenticated
      USING (
        NOT public.is_auditor()
        AND public.is_institution_writer()
        AND public.can_access_faculty_record(college_id, department_ref_id, department, email, created_by)
      )
      WITH CHECK (
        NOT public.is_auditor()
        AND public.is_institution_writer()
        AND public.matches_user_college(college_id)
      );

    CREATE POLICY "faculty_master_delete_hardened" ON public.faculty_master
      FOR DELETE TO authenticated
      USING (
        NOT public.is_auditor()
        AND public.is_faculty_manager()
        AND public.can_access_faculty_record(college_id, department_ref_id, department, email, created_by)
      );
  END IF;
END $$;

-- 8 Central Faculty Master Child Tables linked to `faculty_master(id)`
DO $$
DECLARE
  ftbl TEXT;
  f_child_tables TEXT[] := ARRAY[
    'faculty_qualifications',
    'faculty_experience',
    'faculty_appointments',
    'faculty_documents',
    'faculty_contributions',
    'faculty_criterion_mapping',
    'faculty_activity_records'
  ];
BEGIN
  FOREACH ftbl IN ARRAY f_child_tables LOOP
    IF to_regclass(format('public.%I', ftbl)) IS NOT NULL
       AND EXISTS (
         SELECT 1 FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = ftbl AND column_name = 'faculty_id'
       ) THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', ftbl);

      EXECUTE format($sql$
        CREATE POLICY "%s_select_hardened" ON public.%I
          FOR SELECT TO authenticated
          USING (
            public.matches_user_college(college_id)
            AND EXISTS (
              SELECT 1 FROM public.faculty_master fm
              WHERE fm.id = %I.faculty_id
                AND public.can_access_faculty_record(fm.college_id, fm.department_ref_id, fm.department, fm.email, fm.created_by)
            )
          );
      $sql$, ftbl, ftbl, ftbl);

      EXECUTE format($sql$
        CREATE POLICY "%s_insert_hardened" ON public.%I
          FOR INSERT TO authenticated
          WITH CHECK (
            NOT public.is_auditor()
            AND public.is_institution_writer()
            AND (
              public.is_super_admin()
              OR COALESCE(college_id, public.get_user_college_id()) = public.get_user_college_id()
            )
            AND EXISTS (
              SELECT 1 FROM public.faculty_master fm
              WHERE fm.id = %I.faculty_id
                AND public.can_access_faculty_record(fm.college_id, fm.department_ref_id, fm.department, fm.email, fm.created_by)
            )
          );
      $sql$, ftbl, ftbl, ftbl);

      EXECUTE format($sql$
        CREATE POLICY "%s_update_hardened" ON public.%I
          FOR UPDATE TO authenticated
          USING (
            NOT public.is_auditor()
            AND public.is_institution_writer()
            AND public.matches_user_college(college_id)
            AND EXISTS (
              SELECT 1 FROM public.faculty_master fm
              WHERE fm.id = %I.faculty_id
                AND public.can_access_faculty_record(fm.college_id, fm.department_ref_id, fm.department, fm.email, fm.created_by)
            )
          )
          WITH CHECK (
            NOT public.is_auditor()
            AND public.is_institution_writer()
            AND public.matches_user_college(college_id)
          );
      $sql$, ftbl, ftbl, ftbl);

      EXECUTE format($sql$
        CREATE POLICY "%s_delete_hardened" ON public.%I
          FOR DELETE TO authenticated
          USING (
            NOT public.is_auditor()
            AND public.is_institution_writer()
            AND public.matches_user_college(college_id)
            AND EXISTS (
              SELECT 1 FROM public.faculty_master fm
              WHERE fm.id = %I.faculty_id
                AND public.can_access_faculty_record(fm.college_id, fm.department_ref_id, fm.department, fm.email, fm.created_by)
            )
          );
      $sql$, ftbl, ftbl, ftbl);
    END IF;
  END LOOP;
END $$;

-- Criterion Evidence Mapping & Legacy Criterion Links (Institution-scoped; read-only for Auditors)
DO $$
DECLARE
  etbl TEXT;
  ev_tables TEXT[] := ARRAY['criterion_evidence_mapping', 'faculty_criterion_links'];
BEGIN
  FOREACH etbl IN ARRAY ev_tables LOOP
    IF to_regclass(format('public.%I', etbl)) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS college_id UUID REFERENCES public.colleges(id) ON DELETE CASCADE;', etbl);
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', etbl);

      EXECUTE format($sql$
        CREATE POLICY "%s_select_hardened" ON public.%I
          FOR SELECT TO authenticated
          USING (public.matches_user_college(college_id));
      $sql$, etbl, etbl);

      EXECUTE format($sql$
        CREATE POLICY "%s_insert_hardened" ON public.%I
          FOR INSERT TO authenticated
          WITH CHECK (
            NOT public.is_auditor()
            AND public.is_institution_writer()
            AND COALESCE(college_id, public.get_user_college_id()) = public.get_user_college_id()
          );
      $sql$, etbl, etbl);

      EXECUTE format($sql$
        CREATE POLICY "%s_update_hardened" ON public.%I
          FOR UPDATE TO authenticated
          USING (
            NOT public.is_auditor()
            AND public.is_institution_writer()
            AND public.matches_user_college(college_id)
          )
          WITH CHECK (
            NOT public.is_auditor()
            AND public.is_institution_writer()
            AND public.matches_user_college(college_id)
          );
      $sql$, etbl, etbl);

      EXECUTE format($sql$
        CREATE POLICY "%s_delete_hardened" ON public.%I
          FOR DELETE TO authenticated
          USING (
            NOT public.is_auditor()
            AND public.is_faculty_manager()
            AND public.matches_user_college(college_id)
          );
      $sql$, etbl, etbl);
    END IF;
  END LOOP;
END $$;

-- Enforce `NOT public.is_auditor()` on remaining institutional tables (c1..c9, central data, approvals, NAAC, SaaS)
DO $$
DECLARE
  tbl TEXT;
  inst_tables TEXT[] := ARRAY[
    'academic_year_master',
    'course_master',
    'evidence_repository',
    'central_sync_logs',
    'criterion_approvals',
    'criterion_approval_logs',
    'c1_curriculum_metrics',
    'c2_pedagogy_records',
    'c3_assessment_records',
    'c4_students',
    'c4_batch_metrics',
    'c4_calculations',
    'c5_faculty_metrics',
    'c5_faculty_cadre',
    'c5_faculty_qualification',
    'c5_faculty_retention',
    'c5_fdp_records',
    'c5_research_publications',
    'c5_calculations',
    'c6_laboratories',
    'c6_equipment',
    'c6_technical_staff',
    'c6_maintenance_records',
    'c6_project_labs',
    'c6_safety_checklists',
    'c6_evidence',
    'c6_marks',
    'c6_calculations',
    'c8_improvement_actions',
    'c9_student_support_records',
    'accreditation_frameworks',
    'naac_metric_definitions',
    'naac_metric_responses',
    'naac_iiqa_aqar_cycles',
    'tenant_backups'
  ];
BEGIN
  FOREACH tbl IN ARRAY inst_tables LOOP
    IF to_regclass(format('public.%I', tbl)) IS NOT NULL
       AND EXISTS (
         SELECT 1 FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = tbl AND column_name = 'college_id'
       ) THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "%s_select_isolated" ON public.%I;', tbl, tbl);
      EXECUTE format('DROP POLICY IF EXISTS "%s_insert_isolated" ON public.%I;', tbl, tbl);
      EXECUTE format('DROP POLICY IF EXISTS "%s_update_isolated" ON public.%I;', tbl, tbl);
      EXECUTE format('DROP POLICY IF EXISTS "%s_delete_isolated" ON public.%I;', tbl, tbl);
      EXECUTE format('DROP POLICY IF EXISTS "%s_admin_write" ON public.%I;', tbl, tbl);

      EXECUTE format(
        'CREATE POLICY "%s_select_hardened" ON public.%I FOR SELECT TO authenticated USING (public.matches_user_college(college_id));',
        tbl, tbl
      );
      EXECUTE format(
        'CREATE POLICY "%s_insert_hardened" ON public.%I FOR INSERT TO authenticated WITH CHECK (NOT public.is_auditor() AND public.is_institution_writer() AND COALESCE(college_id, public.get_user_college_id()) = public.get_user_college_id());',
        tbl, tbl
      );
      EXECUTE format(
        'CREATE POLICY "%s_update_hardened" ON public.%I FOR UPDATE TO authenticated USING (NOT public.is_auditor() AND public.is_institution_writer() AND public.matches_user_college(college_id)) WITH CHECK (NOT public.is_auditor() AND public.is_institution_writer() AND public.matches_user_college(college_id));',
        tbl, tbl
      );
      EXECUTE format(
        'CREATE POLICY "%s_delete_hardened" ON public.%I FOR DELETE TO authenticated USING (NOT public.is_auditor() AND public.is_admin() AND public.matches_user_college(college_id));',
        tbl, tbl
      );
    END IF;
  END LOOP;
END $$;
