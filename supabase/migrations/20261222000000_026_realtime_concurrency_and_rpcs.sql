/*
# Migration 026: Realtime Publications, Optimistic Concurrency & Atomic RPC Transactions
# Filename: 20261222000000_026_realtime_concurrency_and_rpcs.sql
#
# Enables:
#   1. Supabase Realtime (`supabase_realtime` publication) across collaborative institutional tables
#      with `REPLICA IDENTITY FULL` on mutable tables so filtered UPDATE/DELETE events deliver cleanly.
#   2. Optimistic concurrency (`row_version` + auto-increment trigger) on `criterion_approvals`
#      and `faculty_master` to prevent silent lost updates under concurrent editing.
#   3. Atomic PostgreSQL RPC `public.create_evidence_document_version(...)` so demoting the previous
#      latest version and inserting the new version happen inside a single transaction.
#   4. Atomic PostgreSQL RPC `public.perform_criterion_approval(...)` enforcing RBAC, tenant isolation,
#      optional optimistic lock verification, and immutable `criterion_approval_history` logging.
#   5. Server-side `public.get_institution_readiness_summary(...)` SQL helper for fast dashboards & AI grounding.
*/

-- ─── 1. OPTIMISTIC CONCURRENCY COLUMNS & TRIGGERS ───────────────────────────────

ALTER TABLE IF EXISTS public.criterion_approvals
  ADD COLUMN IF NOT EXISTS row_version INTEGER NOT NULL DEFAULT 1;

ALTER TABLE IF EXISTS public.faculty_master
  ADD COLUMN IF NOT EXISTS row_version INTEGER NOT NULL DEFAULT 1;

CREATE OR REPLACE FUNCTION public.bump_row_version_and_timestamp()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.row_version := COALESCE(OLD.row_version, 0) + 1;
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF to_regclass('public.criterion_approvals') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS trg_criterion_approvals_row_version ON public.criterion_approvals;
    CREATE TRIGGER trg_criterion_approvals_row_version
      BEFORE UPDATE ON public.criterion_approvals
      FOR EACH ROW
      EXECUTE FUNCTION public.bump_row_version_and_timestamp();
  END IF;

  IF to_regclass('public.faculty_master') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS trg_faculty_master_row_version ON public.faculty_master;
    CREATE TRIGGER trg_faculty_master_row_version
      BEFORE UPDATE ON public.faculty_master
      FOR EACH ROW
      EXECUTE FUNCTION public.bump_row_version_and_timestamp();
  END IF;
END;
$$;

-- ─── 2. SUPABASE REALTIME PUBLICATION & REPLICA IDENTITY ────────────────────────

DO $$
DECLARE
  v_table TEXT;
  v_tables TEXT[] := ARRAY[
    'criterion_approvals',
    'criterion_approval_history',
    'faculty_master',
    'faculty_qualifications',
    'faculty_documents',
    'faculty_criterion_mapping',
    'criterion_evidence_mapping',
    'evidence_repository',
    'c4_students',
    'c5_faculty_metrics',
    'central_sync_logs',
    'notifications'
  ];
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOREACH v_table IN ARRAY v_tables LOOP
      IF to_regclass('public.' || v_table) IS NOT NULL THEN
        EXECUTE format('ALTER TABLE public.%I REPLICA IDENTITY FULL', v_table);

        IF NOT EXISTS (
          SELECT 1
          FROM pg_publication_tables
          WHERE pubname = 'supabase_realtime'
            AND schemaname = 'public'
            AND tablename = v_table
        ) THEN
          EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', v_table);
        END IF;
      END IF;
    END LOOP;
  END IF;
END;
$$;

-- ─── 3. ATOMIC EVIDENCE DOCUMENT VERSIONING RPC ─────────────────────────────────

CREATE OR REPLACE FUNCTION public.create_evidence_document_version(
  p_college_id UUID,
  p_parent_document_id TEXT,
  p_file_name TEXT,
  p_storage_bucket TEXT,
  p_storage_path TEXT,
  p_mime_type TEXT,
  p_file_size_bytes BIGINT,
  p_checksum_sha256 TEXT,
  p_uploaded_by TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role TEXT := public.get_user_role();
  v_current RECORD;
  v_root_id TEXT;
  v_next_version INTEGER;
  v_inserted JSONB;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF v_role IN ('auditor', 'student') THEN
    RAISE EXCEPTION 'Role % cannot upload new evidence versions', v_role;
  END IF;

  IF NOT (public.is_super_admin() OR p_college_id = public.get_user_college_id()) THEN
    RAISE EXCEPTION 'Cross-tenant document version upload denied';
  END IF;

  -- Lock the anchor document row to serialize concurrent version uploads
  SELECT *
    INTO v_current
  FROM public.evidence_repository
  WHERE id::text = p_parent_document_id
    AND college_id = p_college_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Evidence document % not found for institution', p_parent_document_id;
  END IF;

  v_root_id := COALESCE(v_current.parent_document_id, v_current.id::text);

  SELECT COALESCE(MAX(version_number), 1) + 1
    INTO v_next_version
  FROM public.evidence_repository
  WHERE college_id = p_college_id
    AND (id::text = v_root_id OR parent_document_id = v_root_id);

  UPDATE public.evidence_repository
     SET is_latest_version = false
   WHERE college_id = p_college_id
     AND (id::text = v_root_id OR parent_document_id = v_root_id)
     AND is_latest_version = true;

  INSERT INTO public.evidence_repository (
    college_id,
    title,
    file_name,
    file_url,
    storage_bucket,
    storage_path,
    mime_type,
    file_size_bytes,
    checksum_sha256,
    version_number,
    parent_document_id,
    is_latest_version,
    source_module,
    source_record_id,
    academic_year,
    criteria_tags,
    document_category,
    table_reference,
    verification_status,
    uploaded_by
  )
  VALUES (
    p_college_id,
    v_current.title,
    p_file_name,
    NULL,
    COALESCE(p_storage_bucket, 'evidence-documents'),
    p_storage_path,
    p_mime_type,
    p_file_size_bytes,
    p_checksum_sha256,
    v_next_version,
    v_root_id,
    true,
    COALESCE(v_current.source_module, 'repository'),
    v_current.source_record_id,
    COALESCE(v_current.academic_year, '2025-26'),
    COALESCE(v_current.criteria_tags, ARRAY[]::TEXT[]),
    COALESCE(v_current.document_category, 'General'),
    v_current.table_reference,
    'pending',
    COALESCE(NULLIF(p_uploaded_by, ''), v_current.uploaded_by, 'Institutional Contributor')
  )
  RETURNING to_jsonb(evidence_repository.*) INTO v_inserted;

  RETURN v_inserted;
END;
$$;

REVOKE ALL ON FUNCTION public.create_evidence_document_version(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, BIGINT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_evidence_document_version(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, BIGINT, TEXT, TEXT) TO authenticated;

-- ─── 4. ATOMIC CRITERION APPROVAL WORKFLOW RPC ──────────────────────────────────

CREATE OR REPLACE FUNCTION public.perform_criterion_approval(
  p_college_id UUID,
  p_criterion_no INTEGER,
  p_academic_year TEXT,
  p_action TEXT,
  p_score_snapshot NUMERIC,
  p_max_marks NUMERIC,
  p_remarks TEXT DEFAULT NULL,
  p_expected_row_version INTEGER DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role TEXT := public.get_user_role();
  v_actor_name TEXT;
  v_existing RECORD;
  v_from_status TEXT := 'incomplete';
  v_next_status TEXT;
  v_clamped_score NUMERIC;
  v_approval JSONB;
  v_history JSONB;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT (public.is_super_admin() OR p_college_id = public.get_user_college_id()) THEN
    RAISE EXCEPTION 'Cross-tenant criterion approval access denied';
  END IF;

  IF p_criterion_no < 1 OR p_criterion_no > 9 THEN
    RAISE EXCEPTION 'Invalid NBA criterion number %. Expected 1 through 9.', p_criterion_no;
  END IF;

  -- Enforce RBAC on server side matching UI rules
  IF p_action IN ('save_draft', 'submit_for_verification') THEN
    IF v_role NOT IN ('super_admin', 'college_admin', 'nba_coordinator', 'iqac_coordinator', 'department_hod', 'faculty') THEN
      RAISE EXCEPTION 'Role % cannot save or submit C%', v_role, p_criterion_no;
    END IF;
  ELSIF p_action IN ('approve', 'reject', 'return_to_draft') THEN
    IF v_role NOT IN ('super_admin', 'college_admin', 'nba_coordinator', 'iqac_coordinator') THEN
      RAISE EXCEPTION 'Role % cannot approve, reject, or return C%', v_role, p_criterion_no;
    END IF;
  ELSIF p_action = 'audit_note' THEN
    IF v_role NOT IN ('super_admin', 'college_admin', 'nba_coordinator', 'iqac_coordinator', 'auditor') THEN
      RAISE EXCEPTION 'Role % cannot record audit observations', v_role;
    END IF;
  ELSE
    RAISE EXCEPTION 'Unsupported approval action: %', p_action;
  END IF;

  IF p_action IN ('reject', 'return_to_draft', 'audit_note') AND COALESCE(TRIM(p_remarks), '') = '' THEN
    RAISE EXCEPTION 'Remarks are required for action %', p_action;
  END IF;

  SELECT TRIM(CONCAT_WS(' ', first_name, last_name))
    INTO v_actor_name
  FROM public.users
  WHERE auth_id = auth.uid() OR id = auth.uid()
  LIMIT 1;
  v_actor_name := COALESCE(NULLIF(v_actor_name, ''), auth.jwt() ->> 'email', 'Authenticated User');

  SELECT *
    INTO v_existing
  FROM public.criterion_approvals
  WHERE college_id = p_college_id
    AND academic_year = p_academic_year
    AND criterion_no = p_criterion_no
  FOR UPDATE;

  IF FOUND THEN
    v_from_status := COALESCE(v_existing.status, 'incomplete');
    IF p_expected_row_version IS NOT NULL AND v_existing.row_version <> p_expected_row_version THEN
      RAISE EXCEPTION 'Conflict: C% was modified by another user (expected version %, current version %). Please refresh.',
        p_criterion_no, p_expected_row_version, v_existing.row_version;
    END IF;
  END IF;

  v_next_status := CASE p_action
    WHEN 'save_draft' THEN 'draft'
    WHEN 'return_to_draft' THEN 'draft'
    WHEN 'submit_for_verification' THEN 'needs_verification'
    WHEN 'approve' THEN 'approved'
    WHEN 'reject' THEN 'rejected'
    ELSE v_from_status
  END;

  v_clamped_score := ROUND(GREATEST(0, LEAST(p_max_marks, COALESCE(p_score_snapshot, 0)))::NUMERIC, 2);

  INSERT INTO public.criterion_approvals (
    college_id,
    criterion_no,
    academic_year,
    status,
    score_snapshot,
    max_marks,
    submitted_by,
    submitted_role,
    submitted_at,
    reviewed_by,
    reviewed_role,
    reviewed_at,
    remarks,
    updated_at
  )
  VALUES (
    p_college_id,
    p_criterion_no,
    p_academic_year,
    v_next_status,
    v_clamped_score,
    p_max_marks,
    CASE WHEN p_action IN ('save_draft', 'submit_for_verification') THEN v_actor_name ELSE NULL END,
    CASE WHEN p_action IN ('save_draft', 'submit_for_verification') THEN v_role ELSE NULL END,
    CASE WHEN p_action IN ('save_draft', 'submit_for_verification') THEN NOW() ELSE NULL END,
    CASE WHEN p_action IN ('approve', 'reject', 'return_to_draft', 'audit_note') THEN v_actor_name ELSE NULL END,
    CASE WHEN p_action IN ('approve', 'reject', 'return_to_draft', 'audit_note') THEN v_role ELSE NULL END,
    CASE WHEN p_action IN ('approve', 'reject', 'return_to_draft', 'audit_note') THEN NOW() ELSE NULL END,
    NULLIF(TRIM(COALESCE(p_remarks, '')), ''),
    NOW()
  )
  ON CONFLICT (college_id, academic_year, criterion_no)
  DO UPDATE SET
    status = EXCLUDED.status,
    score_snapshot = EXCLUDED.score_snapshot,
    max_marks = EXCLUDED.max_marks,
    submitted_by = COALESCE(EXCLUDED.submitted_by, criterion_approvals.submitted_by),
    submitted_role = COALESCE(EXCLUDED.submitted_role, criterion_approvals.submitted_role),
    submitted_at = COALESCE(EXCLUDED.submitted_at, criterion_approvals.submitted_at),
    reviewed_by = COALESCE(EXCLUDED.reviewed_by, criterion_approvals.reviewed_by),
    reviewed_role = COALESCE(EXCLUDED.reviewed_role, criterion_approvals.reviewed_role),
    reviewed_at = COALESCE(EXCLUDED.reviewed_at, criterion_approvals.reviewed_at),
    remarks = COALESCE(EXCLUDED.remarks, criterion_approvals.remarks)
  RETURNING to_jsonb(criterion_approvals.*) INTO v_approval;

  INSERT INTO public.criterion_approval_history (
    college_id,
    criterion_no,
    academic_year,
    action,
    from_status,
    to_status,
    actor_name,
    actor_role,
    actor_id,
    remarks,
    score_snapshot,
    max_marks,
    created_at
  )
  VALUES (
    p_college_id,
    p_criterion_no,
    p_academic_year,
    p_action,
    v_from_status,
    v_next_status,
    v_actor_name,
    v_role,
    auth.uid()::text,
    NULLIF(TRIM(COALESCE(p_remarks, '')), ''),
    v_clamped_score,
    p_max_marks,
    NOW()
  )
  RETURNING to_jsonb(criterion_approval_history.*) INTO v_history;

  RETURN jsonb_build_object(
    'approval', v_approval,
    'history', v_history
  );
END;
$$;

REVOKE ALL ON FUNCTION public.perform_criterion_approval(UUID, INTEGER, TEXT, TEXT, NUMERIC, NUMERIC, TEXT, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.perform_criterion_approval(UUID, INTEGER, TEXT, TEXT, NUMERIC, NUMERIC, TEXT, INTEGER) TO authenticated;

-- ─── 5. INSTITUTION READINESS SUMMARY SQL HELPER ────────────────────────────────

CREATE OR REPLACE FUNCTION public.get_institution_readiness_summary(
  p_college_id UUID,
  p_academic_year TEXT DEFAULT '2025-26'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_faculty_total INTEGER := 0;
  v_faculty_active INTEGER := 0;
  v_faculty_verified INTEGER := 0;
  v_evidence_total INTEGER := 0;
  v_evidence_verified INTEGER := 0;
  v_criteria_approved INTEGER := 0;
  v_total_score NUMERIC := 0;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT (public.is_super_admin() OR p_college_id = public.get_user_college_id()) THEN
    RAISE EXCEPTION 'Cross-tenant readiness summary access denied';
  END IF;

  SELECT
    COUNT(*),
    COUNT(*) FILTER (WHERE currently_associated IS DISTINCT FROM false),
    COUNT(*) FILTER (WHERE hod_verified = true AND profile_approval_status = 'approved')
    INTO v_faculty_total, v_faculty_active, v_faculty_verified
  FROM public.faculty_master
  WHERE college_id = p_college_id;

  SELECT
    COUNT(*),
    COUNT(*) FILTER (WHERE verification_status = 'verified')
    INTO v_evidence_total, v_evidence_verified
  FROM public.evidence_repository
  WHERE college_id = p_college_id
    AND is_latest_version = true;

  SELECT
    COUNT(*) FILTER (WHERE status = 'approved'),
    COALESCE(SUM(score_snapshot), 0)
    INTO v_criteria_approved, v_total_score
  FROM public.criterion_approvals
  WHERE college_id = p_college_id
    AND academic_year = p_academic_year;

  RETURN jsonb_build_object(
    'college_id', p_college_id,
    'academic_year', p_academic_year,
    'faculty_total', v_faculty_total,
    'faculty_active', v_faculty_active,
    'faculty_verified', v_faculty_verified,
    'evidence_total', v_evidence_total,
    'evidence_verified', v_evidence_verified,
    'criteria_approved', v_criteria_approved,
    'total_score', ROUND(v_total_score, 2),
    'computed_at', NOW()
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_institution_readiness_summary(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_institution_readiness_summary(UUID, TEXT) TO authenticated;
