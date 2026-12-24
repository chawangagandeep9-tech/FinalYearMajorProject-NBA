/*
# Migration 022 (Storage & Evidence + Atomic Dataset Import): Private Evidence Storage, Versioning, Access Audits & Transactional Import
# Filename: 20261204000000_022_evidence_storage_policies.sql
#
# Enforces:
#   1. Private Supabase Storage bucket `evidence-documents` (`public = false`, 20 MB max, strict MIME allowlist).
#   2. Institution-isolated `storage.objects` RLS policies (`(storage.foldername(name))[1] = get_user_college_id()::text`)
#      blocking anonymous access completely and preventing auditor/student writes or deletes.
#   3. Document versioning, checksums, private storage path tracking, and verification remarks on
#      `public.evidence_repository` and `public.faculty_documents`.
#   4. Append-only `public.document_access_audit_logs` table with tenant-scoped RLS.
#   5. Atomic, institution-scoped `public.commit_institution_dataset_import(...)` PostgreSQL RPC for Excel/CSV/JSON imports
#      plus unified `dataset_import_logs` insertion inside the same transaction.
*/

-- ─── 1. PRIVATE SUPABASE STORAGE BUCKET ─────────────────────────────────────────

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'evidence-documents',
  'evidence-documents',
  false,
  20971520, -- 20 MB per file
  ARRAY[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/csv',
    'image/png',
    'image/jpeg',
    'image/webp',
    'application/zip',
    'application/x-zip-compressed',
    'text/plain'
  ]
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- ─── 2. INSTITUTION-SCOPED STORAGE OBJECT RLS POLICIES ──────────────────────────

DROP POLICY IF EXISTS "evidence_objects_select_own_college" ON storage.objects;
DROP POLICY IF EXISTS "evidence_objects_insert_own_college" ON storage.objects;
DROP POLICY IF EXISTS "evidence_objects_update_own_college" ON storage.objects;
DROP POLICY IF EXISTS "evidence_objects_delete_own_college" ON storage.objects;

-- Only authenticated users belonging to the institution matching the top-level folder prefix `<college_id>/...` may read
CREATE POLICY "evidence_objects_select_own_college"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'evidence-documents'
    AND (
      public.is_super_admin()
      OR (storage.foldername(name))[1] = public.get_user_college_id()::text
    )
  );

-- Authenticated institutional contributors (excluding read-only auditors and students) may upload into `<college_id>/...`
CREATE POLICY "evidence_objects_insert_own_college"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'evidence-documents'
    AND public.get_user_role() NOT IN ('auditor', 'student')
    AND (
      public.is_super_admin()
      OR (storage.foldername(name))[1] = public.get_user_college_id()::text
    )
  );

-- Only non-auditor / non-student members of the owning institution may update objects (used during controlled version replacement)
CREATE POLICY "evidence_objects_update_own_college"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'evidence-documents'
    AND public.get_user_role() NOT IN ('auditor', 'student')
    AND (
      public.is_super_admin()
      OR (storage.foldername(name))[1] = public.get_user_college_id()::text
    )
  )
  WITH CHECK (
    bucket_id = 'evidence-documents'
    AND public.get_user_role() NOT IN ('auditor', 'student')
    AND (
      public.is_super_admin()
      OR (storage.foldername(name))[1] = public.get_user_college_id()::text
    )
  );

-- Only institutional coordinators, HODs, or admins may delete objects in their own institution prefix
CREATE POLICY "evidence_objects_delete_own_college"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'evidence-documents'
    AND public.get_user_role() IN ('super_admin', 'college_admin', 'nba_coordinator', 'iqac_coordinator', 'department_hod')
    AND (
      public.is_super_admin()
      OR (storage.foldername(name))[1] = public.get_user_college_id()::text
    )
  );

-- ─── 3. DOCUMENT VERSIONING & PRIVATE METADATA ON EVIDENCE TABLES ───────────────

ALTER TABLE IF EXISTS public.evidence_repository
  ADD COLUMN IF NOT EXISTS storage_bucket TEXT DEFAULT 'evidence-documents',
  ADD COLUMN IF NOT EXISTS storage_path TEXT,
  ADD COLUMN IF NOT EXISTS version_number INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS parent_document_id TEXT,
  ADD COLUMN IF NOT EXISTS is_latest_version BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS checksum_sha256 TEXT,
  ADD COLUMN IF NOT EXISTS document_category TEXT DEFAULT 'General',
  ADD COLUMN IF NOT EXISTS verification_remarks TEXT;

CREATE INDEX IF NOT EXISTS idx_evidence_repo_storage_path
  ON public.evidence_repository(storage_path);
CREATE INDEX IF NOT EXISTS idx_evidence_repo_parent_doc
  ON public.evidence_repository(parent_document_id, version_number);
CREATE INDEX IF NOT EXISTS idx_evidence_repo_latest
  ON public.evidence_repository(college_id, is_latest_version);

ALTER TABLE IF EXISTS public.faculty_documents
  ADD COLUMN IF NOT EXISTS storage_bucket TEXT DEFAULT 'evidence-documents',
  ADD COLUMN IF NOT EXISTS storage_path TEXT,
  ADD COLUMN IF NOT EXISTS version_number INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS parent_document_id TEXT,
  ADD COLUMN IF NOT EXISTS is_latest_version BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS checksum_sha256 TEXT,
  ADD COLUMN IF NOT EXISTS verification_remarks TEXT;

CREATE INDEX IF NOT EXISTS idx_faculty_docs_storage_path
  ON public.faculty_documents(storage_path);
CREATE INDEX IF NOT EXISTS idx_faculty_docs_parent_doc
  ON public.faculty_documents(parent_document_id, version_number);

-- Clear any legacy placeholder public URLs so files resolve strictly via signed URLs
UPDATE public.evidence_repository
SET file_url = NULL
WHERE file_url LIKE 'data:%'
   OR file_url LIKE 'https://example.%'
   OR file_url LIKE '/mock/%';

-- ─── 4. DOCUMENT ACCESS & LIFECYCLE AUDIT LOGS ──────────────────────────────────

CREATE TABLE IF NOT EXISTS public.document_access_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id UUID NOT NULL REFERENCES public.colleges(id) ON DELETE CASCADE,
  document_id TEXT NOT NULL,
  document_title TEXT,
  storage_path TEXT,
  action TEXT NOT NULL CHECK (
    action IN (
      'upload',
      'new_version',
      'signed_url_generated',
      'download',
      'preview',
      'verify',
      'reject',
      'delete',
      'map_criterion'
    )
  ),
  actor_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_name TEXT,
  actor_role TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_doc_access_logs_college
  ON public.document_access_audit_logs(college_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_doc_access_logs_doc
  ON public.document_access_audit_logs(document_id, created_at DESC);

ALTER TABLE public.document_access_audit_logs ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE public.document_access_audit_logs FROM anon;

DROP POLICY IF EXISTS "doc_audit_select_own_college" ON public.document_access_audit_logs;
DROP POLICY IF EXISTS "doc_audit_insert_own_college" ON public.document_access_audit_logs;

CREATE POLICY "doc_audit_select_own_college"
  ON public.document_access_audit_logs FOR SELECT TO authenticated
  USING (public.matches_user_college(college_id));

CREATE POLICY "doc_audit_insert_own_college"
  ON public.document_access_audit_logs FOR INSERT TO authenticated
  WITH CHECK (
    public.matches_user_college(college_id)
    AND (actor_user_id IS NULL OR actor_user_id = auth.uid())
  );

-- ─── 5. TRANSACTION-SAFE INSTITUTIONAL DATASET IMPORT RPC ───────────────────────

CREATE OR REPLACE FUNCTION public.commit_institution_dataset_import(
  p_college_id UUID,
  p_entity_type TEXT,
  p_rows JSONB,
  p_conflict_resolution TEXT DEFAULT 'skip',
  p_file_name TEXT DEFAULT 'dataset.xlsx',
  p_file_format TEXT DEFAULT 'xlsx',
  p_total_rows INTEGER DEFAULT 0
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role TEXT;
  v_imported INTEGER := 0;
  v_skipped INTEGER := 0;
  v_row JSONB;
  v_mode TEXT;
  v_fac_id TEXT;
  v_existing_id TEXT;
  v_log_id UUID;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required to commit institutional dataset imports.';
  END IF;

  IF p_college_id IS NULL THEN
    RAISE EXCEPTION 'Valid institution college_id is required for dataset import.';
  END IF;

  v_role := public.get_user_role();
  IF v_role IN ('auditor', 'student') THEN
    RAISE EXCEPTION 'Role % is not authorized to import institutional datasets.', v_role;
  END IF;

  IF NOT public.matches_user_college(p_college_id) THEN
    RAISE EXCEPTION 'Cross-tenant dataset import denied for institution %.', p_college_id;
  END IF;

  IF p_rows IS NULL OR jsonb_typeof(p_rows) <> 'array' THEN
    RAISE EXCEPTION 'p_rows must be a valid JSON array.';
  END IF;

  v_mode := CASE WHEN lower(coalesce(p_conflict_resolution, 'skip')) = 'update' THEN 'update' ELSE 'skip' END;

  FOR v_row IN SELECT * FROM jsonb_array_elements(p_rows)
  LOOP
    IF p_entity_type = 'faculty' THEN
      v_fac_id := coalesce(
        nullif(v_row->>'faculty_id', ''),
        nullif(v_row->>'employee_id', ''),
        'FAC-' || upper(substr(md5(coalesce(v_row->>'email', v_row->>'name', gen_random_uuid()::text)), 1, 8))
      );

      SELECT id INTO v_existing_id
      FROM public.faculty_master
      WHERE lower(email) = lower(coalesce(v_row->>'email', ''))
        AND (college_id = p_college_id OR college_id IS NULL)
      LIMIT 1;

      IF v_existing_id IS NOT NULL THEN
        IF v_mode = 'skip' THEN
          v_skipped := v_skipped + 1;
          CONTINUE;
        END IF;

        UPDATE public.faculty_master SET
          name = coalesce(nullif(v_row->>'name', ''), name),
          phone = coalesce(nullif(v_row->>'phone', ''), phone),
          highest_degree = coalesce(nullif(v_row->>'highest_degree', ''), highest_degree),
          university = coalesce(nullif(v_row->>'university', ''), university),
          specialization = coalesce(nullif(v_row->>'specialization', ''), specialization),
          joining_date_institute = coalesce(nullif(v_row->>'joining_date_institute', '')::date, joining_date_institute),
          joining_date_department = coalesce(nullif(v_row->>'joining_date_department', '')::date, joining_date_department),
          designation_joining = coalesce(nullif(v_row->>'designation_joining', ''), designation_joining),
          present_designation = coalesce(nullif(v_row->>'present_designation', ''), present_designation),
          date_designated_prof = coalesce(nullif(v_row->>'date_designated_prof', '')::date, date_designated_prof),
          nature_of_association = coalesce(nullif(v_row->>'nature_of_association', ''), nature_of_association),
          contract_type = coalesce(nullif(v_row->>'contract_type', ''), contract_type),
          currently_associated = CASE
            WHEN lower(coalesce(v_row->>'currently_associated', '')) IN ('no', 'false', '0') THEN false
            ELSE true
          END,
          date_of_leaving = coalesce(nullif(v_row->>'date_of_leaving', '')::date, date_of_leaving),
          department = coalesce(nullif(v_row->>'department', ''), department),
          publications_count = coalesce(nullif(v_row->>'publications_count', '')::integer, nullif(v_row->>'publications', '')::integer, publications_count),
          patents_count = coalesce(nullif(v_row->>'patents_count', '')::integer, nullif(v_row->>'patents', '')::integer, patents_count),
          projects_count = coalesce(nullif(v_row->>'projects_count', '')::integer, nullif(v_row->>'projects', '')::integer, projects_count),
          college_id = p_college_id,
          updated_at = now(),
          updated_by = auth.uid()::text
        WHERE id = v_existing_id;
        v_imported := v_imported + 1;
      ELSE
        INSERT INTO public.faculty_master (
          id,
          faculty_id,
          name,
          email,
          phone,
          pan_no,
          apaar_id,
          highest_degree,
          university,
          specialization,
          joining_date_institute,
          joining_date_department,
          designation_joining,
          present_designation,
          date_designated_prof,
          nature_of_association,
          contract_type,
          currently_associated,
          date_of_leaving,
          department,
          college_id,
          institution_id,
          status,
          publications_count,
          patents_count,
          projects_count,
          created_by
        ) VALUES (
          coalesce(nullif(v_row->>'id', ''), 'fac-' || replace(gen_random_uuid()::text, '-', '')),
          v_fac_id,
          coalesce(nullif(v_row->>'name', ''), 'Faculty Member'),
          lower(coalesce(v_row->>'email', v_fac_id || '@institution.edu.in')),
          nullif(v_row->>'phone', ''),
          nullif(v_row->>'pan_no', ''),
          nullif(v_row->>'apaar_id', ''),
          coalesce(nullif(v_row->>'highest_degree', ''), 'M.Tech'),
          coalesce(nullif(v_row->>'university', ''), 'Recognized University'),
          coalesce(nullif(v_row->>'specialization', ''), coalesce(nullif(v_row->>'department', ''), 'Engineering')),
          coalesce(nullif(v_row->>'joining_date_institute', '')::date, CURRENT_DATE),
          nullif(v_row->>'joining_date_department', '')::date,
          coalesce(nullif(v_row->>'designation_joining', ''), coalesce(nullif(v_row->>'present_designation', ''), 'Assistant Professor')),
          coalesce(nullif(v_row->>'present_designation', ''), 'Assistant Professor'),
          nullif(v_row->>'date_designated_prof', '')::date,
          coalesce(nullif(v_row->>'nature_of_association', ''), 'Regular'),
          coalesce(nullif(v_row->>'contract_type', ''), 'Full-time'),
          CASE WHEN lower(coalesce(v_row->>'currently_associated', '')) IN ('no', 'false', '0') THEN false ELSE true END,
          nullif(v_row->>'date_of_leaving', '')::date,
          coalesce(nullif(v_row->>'department', ''), 'Computer Science'),
          p_college_id,
          p_college_id::text,
          'active',
          coalesce(nullif(v_row->>'publications_count', '')::integer, nullif(v_row->>'publications', '')::integer, 0),
          coalesce(nullif(v_row->>'patents_count', '')::integer, nullif(v_row->>'patents', '')::integer, 0),
          coalesce(nullif(v_row->>'projects_count', '')::integer, nullif(v_row->>'projects', '')::integer, 0),
          auth.uid()::text
        );
        v_imported := v_imported + 1;
      END IF;

    ELSIF p_entity_type = 'evidence' THEN
      INSERT INTO public.evidence_repository (
        college_id,
        title,
        file_name,
        mime_type,
        file_size_bytes,
        source_module,
        academic_year,
        criteria_tags,
        document_category,
        verification_status,
        uploaded_by
      ) VALUES (
        p_college_id,
        coalesce(nullif(v_row->>'name', ''), 'Evidence Record'),
        coalesce(nullif(v_row->>'name', ''), 'evidence.pdf'),
        coalesce(nullif(v_row->>'mime_type', ''), 'application/pdf'),
        coalesce(nullif(v_row->>'file_size_bytes', '')::bigint, 0),
        'repository',
        coalesce(nullif(v_row->>'academic_year', ''), '2025-26'),
        ARRAY[upper(coalesce(nullif(v_row->>'criterion', ''), 'C1'))]::TEXT[],
        coalesce(nullif(v_row->>'category', ''), 'General'),
        CASE
          WHEN lower(coalesce(v_row->>'status', '')) = 'verified' AND v_role IN ('super_admin', 'college_admin', 'nba_coordinator', 'iqac_coordinator') THEN 'verified'
          WHEN lower(coalesce(v_row->>'status', '')) = 'rejected' AND v_role IN ('super_admin', 'college_admin', 'nba_coordinator', 'iqac_coordinator') THEN 'rejected'
          ELSE 'pending'
        END,
        coalesce(nullif(v_row->>'uploadedBy', ''), auth.uid()::text)
      );
      v_imported := v_imported + 1;

    ELSE
      RAISE EXCEPTION 'Transactional RPC batch import is not enabled for entity type "%"; use scoped table handler.', p_entity_type;
    END IF;
  END LOOP;

  INSERT INTO public.dataset_import_logs (
    college_id,
    entity_type,
    file_name,
    file_format,
    total_rows,
    imported_rows,
    skipped_rows,
    error_count,
    conflict_resolution,
    imported_by
  ) VALUES (
    p_college_id,
    p_entity_type,
    coalesce(p_file_name, 'dataset.xlsx'),
    coalesce(p_file_format, 'xlsx'),
    greatest(p_total_rows, v_imported + v_skipped),
    v_imported,
    v_skipped,
    0,
    v_mode,
    auth.uid()
  )
  RETURNING id INTO v_log_id;

  RETURN jsonb_build_object(
    'log_id', v_log_id,
    'imported_rows', v_imported,
    'skipped_rows', v_skipped,
    'status', 'completed'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.commit_institution_dataset_import(UUID, TEXT, JSONB, TEXT, TEXT, TEXT, INTEGER) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.commit_institution_dataset_import(UUID, TEXT, JSONB, TEXT, TEXT, TEXT, INTEGER) FROM anon;
GRANT EXECUTE ON FUNCTION public.commit_institution_dataset_import(UUID, TEXT, JSONB, TEXT, TEXT, TEXT, INTEGER) TO authenticated;
