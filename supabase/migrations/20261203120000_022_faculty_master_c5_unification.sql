/*
# Migration 022: Central Faculty Master Unification, Governance & Criterion 5 Snapshots
# Preserves already-applied migrations 019 and 020 while unifying legacy `faculty`
# records into `faculty_master` and linking Criterion 5 academic-year snapshots cleanly.
#
# Adds:
#   1. Faculty profile approval (`profile_approval_status`) and HOD verification (`hod_verified`)
#   2. Qualification certificate verification (`verification_status` on `faculty_qualifications`)
#   3. Immutable `faculty_change_history` audit trail
#   4. Explicit Criterion 5 snapshot provenance (`source_faculty_master_ids`, `verified_faculty_count`, `c5_snapshot_faculty_links`)
#   5. Migration of any remaining legacy `public.faculty` rows into `public.faculty_master`
*/

-- ─── 1. APPROVAL & VERIFICATION WORKFLOW COLUMNS ON CENTRAL TABLES ───────────

DO $$
BEGIN
  IF to_regclass('public.faculty_master') IS NOT NULL THEN
    ALTER TABLE public.faculty_master
      ADD COLUMN IF NOT EXISTS profile_approval_status text NOT NULL DEFAULT 'pending'
        CHECK (profile_approval_status IN ('pending', 'hod_verified', 'approved', 'rejected')),
      ADD COLUMN IF NOT EXISTS profile_approved_by text,
      ADD COLUMN IF NOT EXISTS profile_approved_at timestamptz,
      ADD COLUMN IF NOT EXISTS hod_verified boolean NOT NULL DEFAULT false,
      ADD COLUMN IF NOT EXISTS hod_verified_by text,
      ADD COLUMN IF NOT EXISTS hod_verified_at timestamptz,
      ADD COLUMN IF NOT EXISTS approval_remarks text;

    CREATE INDEX IF NOT EXISTS idx_faculty_master_approval_status
      ON public.faculty_master(college_id, profile_approval_status, hod_verified);
  END IF;

  IF to_regclass('public.faculty_qualifications') IS NOT NULL THEN
    ALTER TABLE public.faculty_qualifications
      ADD COLUMN IF NOT EXISTS verification_status text NOT NULL DEFAULT 'pending'
        CHECK (verification_status IN ('pending', 'verified', 'rejected')),
      ADD COLUMN IF NOT EXISTS verified_by text,
      ADD COLUMN IF NOT EXISTS verified_at timestamptz,
      ADD COLUMN IF NOT EXISTS verification_remarks text;
  END IF;

  IF to_regclass('public.faculty_documents') IS NOT NULL THEN
    ALTER TABLE public.faculty_documents
      ADD COLUMN IF NOT EXISTS verification_status text NOT NULL DEFAULT 'pending'
        CHECK (verification_status IN ('pending', 'verified', 'rejected'));
  END IF;
END $$;

-- ─── 2. FACULTY CHANGE HISTORY AUDIT TRAIL ────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.faculty_change_history (
  id text PRIMARY KEY,
  faculty_id text NOT NULL REFERENCES public.faculty_master(id) ON DELETE CASCADE,
  college_id uuid NOT NULL REFERENCES public.colleges(id) ON DELETE CASCADE,
  action_type text NOT NULL CHECK (
    action_type IN (
      'created',
      'updated',
      'hod_verified',
      'profile_approved',
      'profile_rejected',
      'qualification_added',
      'qualification_verified',
      'appointment_recorded',
      'document_uploaded',
      'document_verified',
      'archived',
      'c5_snapshot_synced'
    )
  ),
  field_changed text,
  previous_value text,
  new_value text,
  remarks text,
  actor_name text NOT NULL,
  actor_role text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_faculty_change_history_fac
  ON public.faculty_change_history(faculty_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_faculty_change_history_college
  ON public.faculty_change_history(college_id, created_at DESC);

ALTER TABLE public.faculty_change_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "faculty_history_select_hardened" ON public.faculty_change_history;
CREATE POLICY "faculty_history_select_hardened" ON public.faculty_change_history
  FOR SELECT TO authenticated
  USING (
    public.matches_user_college(college_id)
    AND EXISTS (
      SELECT 1 FROM public.faculty_master fm
      WHERE fm.id = faculty_change_history.faculty_id
        AND public.can_access_faculty_record(fm.college_id, fm.department_ref_id, fm.department, fm.email, fm.created_by)
    )
  );

DROP POLICY IF EXISTS "faculty_history_insert_hardened" ON public.faculty_change_history;
CREATE POLICY "faculty_history_insert_hardened" ON public.faculty_change_history
  FOR INSERT TO authenticated
  WITH CHECK (
    NOT public.is_auditor()
    AND public.is_institution_writer()
    AND COALESCE(college_id, public.get_user_college_id()) = public.get_user_college_id()
  );

-- ─── 3. CONNECT CRITERION 5 ACADEMIC-YEAR SNAPSHOTS TO FACULTY_MASTER ─────────

DO $$
DECLARE
  c5_tbl text;
  c5_tables text[] := ARRAY[
    'c5_faculty_metrics',
    'c5_faculty_cadre',
    'c5_faculty_qualification',
    'c5_faculty_retention'
  ];
BEGIN
  FOREACH c5_tbl IN ARRAY c5_tables LOOP
    IF to_regclass(format('public.%I', c5_tbl)) IS NOT NULL THEN
      EXECUTE format(
        'ALTER TABLE public.%I
           ADD COLUMN IF NOT EXISTS source_faculty_count integer DEFAULT 0,
           ADD COLUMN IF NOT EXISTS verified_faculty_count integer DEFAULT 0,
           ADD COLUMN IF NOT EXISTS source_faculty_master_ids text[] DEFAULT ''{}'',
           ADD COLUMN IF NOT EXISTS faculty_snapshot_json jsonb DEFAULT ''[]''::jsonb,
           ADD COLUMN IF NOT EXISTS is_verified_snapshot boolean NOT NULL DEFAULT false,
           ADD COLUMN IF NOT EXISTS synced_at timestamptz,
           ADD COLUMN IF NOT EXISTS synced_by text;',
        c5_tbl
      );
    END IF;
  END LOOP;
END $$;

-- Explicit relational bridge between Criterion 5 snapshots and faculty_master rows
CREATE TABLE IF NOT EXISTS public.c5_snapshot_faculty_links (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  college_id uuid NOT NULL REFERENCES public.colleges(id) ON DELETE CASCADE,
  academic_year text NOT NULL,
  snapshot_table text NOT NULL CHECK (
    snapshot_table IN (
      'c5_faculty_metrics',
      'c5_faculty_cadre',
      'c5_faculty_qualification',
      'c5_faculty_retention'
    )
  ),
  snapshot_record_id uuid,
  faculty_master_id text NOT NULL REFERENCES public.faculty_master(id) ON DELETE CASCADE,
  designation_at_snapshot text,
  qualification_at_snapshot text,
  was_hod_verified boolean NOT NULL DEFAULT false,
  was_profile_approved boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(college_id, academic_year, snapshot_table, faculty_master_id)
);

ALTER TABLE public.c5_snapshot_faculty_links ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "c5_links_select_hardened" ON public.c5_snapshot_faculty_links;
CREATE POLICY "c5_links_select_hardened" ON public.c5_snapshot_faculty_links
  FOR SELECT TO authenticated
  USING (public.matches_user_college(college_id));

DROP POLICY IF EXISTS "c5_links_write_hardened" ON public.c5_snapshot_faculty_links;
CREATE POLICY "c5_links_write_hardened" ON public.c5_snapshot_faculty_links
  FOR ALL TO authenticated
  USING (NOT public.is_auditor() AND public.is_institution_writer() AND public.matches_user_college(college_id))
  WITH CHECK (NOT public.is_auditor() AND public.is_institution_writer() AND public.matches_user_college(college_id));

-- Refresh faculty_master_safe view to include approval/verification flags while keeping PAN/APAAR masked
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
  fm.profile_approval_status,
  fm.profile_approved_by,
  fm.profile_approved_at,
  fm.hod_verified,
  fm.hod_verified_by,
  fm.hod_verified_at,
  fm.approval_remarks,
  fm.created_at,
  fm.updated_at
FROM public.faculty_master fm
LEFT JOIN public.faculty_sensitive_pii pii ON pii.faculty_master_id = fm.id;

-- ─── 4. BACKFILL ANY LEGACY `public.faculty` ROWS INTO `public.faculty_master` ─

DO $$
BEGIN
  IF to_regclass('public.faculty') IS NOT NULL
     AND to_regclass('public.faculty_master') IS NOT NULL THEN
    INSERT INTO public.faculty_master (
      id,
      faculty_id,
      name,
      email,
      phone,
      highest_degree,
      university,
      specialization,
      joining_date_institute,
      joining_date_department,
      designation_joining,
      present_designation,
      nature_of_association,
      currently_associated,
      department,
      college_id,
      institution_id,
      status,
      publications_count,
      patents_count,
      projects_count,
      profile_approval_status,
      hod_verified,
      created_at,
      updated_at
    )
    SELECT
      f.id::text,
      COALESCE(NULLIF(trim(f.employee_id), ''), 'FAC-LEG-' || left(f.id::text, 8)),
      f.name,
      f.email,
      f.phone,
      COALESCE(NULLIF(trim(f.qualification), ''), 'M.Tech'),
      'Affiliated University',
      COALESCE(NULLIF(trim(f.specialization), ''), 'Engineering'),
      COALESCE(f.joining_date, CURRENT_DATE),
      COALESCE(f.joining_date, CURRENT_DATE),
      COALESCE(NULLIF(trim(f.designation), ''), 'Assistant Professor'),
      COALESCE(NULLIF(trim(f.designation), ''), 'Assistant Professor'),
      'Regular',
      COALESCE(f.status, 'active') = 'active',
      COALESCE(NULLIF(trim(f.department), ''), 'Computer Science'),
      f.college_id,
      f.college_id::text,
      COALESCE(f.status, 'active'),
      COALESCE(f.publications, 0),
      COALESCE(f.patents, 0),
      COALESCE(f.projects, 0),
      'pending',
      false,
      COALESCE(f.created_at, now()),
      COALESCE(f.updated_at, now())
    FROM public.faculty f
    WHERE NOT EXISTS (
      SELECT 1 FROM public.faculty_master fm
      WHERE fm.id = f.id::text OR lower(fm.email) = lower(f.email)
    )
    ON CONFLICT DO NOTHING;

    COMMENT ON TABLE public.faculty IS 'DEPRECATED legacy table migrated into public.faculty_master via migration 022. Do not write or delete here.';
  END IF;
END $$;
