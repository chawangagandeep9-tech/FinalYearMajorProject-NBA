/*
# Migration 023: Phase 3 — Central Data Integration & Automatic Data Mapping
# 1. Academic Year Master (CAY / CAYm1 / CAYm2 / LYG / LYGm1 / LYGm2 window control)
# 2. Course Master (central curriculum & VTU 2022 Scheme registry feeding C1, C2, C3, OBE)
# 3. Unified Evidence Repository (centralized C1–C9 reusable document vault)
# 4. Central Sync & Automatic Data Mapping audit log
# 5. Multi-tenant institution isolation (college_id) & authenticated RLS policies
*/

-- ─── 1. ACADEMIC YEAR MASTER ────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS academic_year_master (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id UUID REFERENCES colleges(id) ON DELETE CASCADE,
  academic_year TEXT NOT NULL,
  nba_label TEXT NOT NULL DEFAULT 'CAY'
    CHECK (nba_label IN ('CAY', 'CAYm1', 'CAYm2', 'LYG', 'LYGm1', 'LYGm2', 'Other')),
  start_date DATE,
  end_date DATE,
  is_active BOOLEAN NOT NULL DEFAULT false,
  is_locked BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_academic_year_master_college_year
  ON academic_year_master(college_id, academic_year);

-- ─── 2. CENTRAL COURSE MASTER ───────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS course_master (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id UUID REFERENCES colleges(id) ON DELETE CASCADE,
  course_code TEXT NOT NULL,
  course_name TEXT NOT NULL,
  branch TEXT NOT NULL DEFAULT 'cse',
  semester SMALLINT NOT NULL DEFAULT 1,
  scheme TEXT NOT NULL DEFAULT '2022',
  credits NUMERIC(4,1) NOT NULL DEFAULT 3,
  lecture_hours INTEGER NOT NULL DEFAULT 30,
  tutorial_hours INTEGER NOT NULL DEFAULT 0,
  lab_hours INTEGER NOT NULL DEFAULT 0,
  self_study_hours INTEGER NOT NULL DEFAULT 15,
  course_type TEXT NOT NULL DEFAULT 'core',
  category TEXT NOT NULL DEFAULT 'PC',
  co_count SMALLINT NOT NULL DEFAULT 0,
  is_mapped BOOLEAN NOT NULL DEFAULT false,
  academic_year TEXT DEFAULT '2025-26',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_course_master_college_code_branch
  ON course_master(college_id, course_code, branch);

-- ─── 3. CENTRAL EVIDENCE REPOSITORY ─────────────────────────────────────────

CREATE TABLE IF NOT EXISTS evidence_repository (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id UUID REFERENCES colleges(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_url TEXT,
  mime_type TEXT,
  file_size_bytes BIGINT DEFAULT 0,
  source_module TEXT NOT NULL DEFAULT 'repository'
    CHECK (source_module IN ('repository', 'faculty', 'student', 'course', 'facility', 'audit', 'governance')),
  source_record_id TEXT,
  academic_year TEXT DEFAULT '2025-26',
  criteria_tags TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  table_reference TEXT,
  verification_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (verification_status IN ('verified', 'pending', 'rejected')),
  uploaded_by TEXT,
  verified_by TEXT,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ─── 4. CENTRAL DATA AUTO-MAPPING AUDIT LOG ─────────────────────────────────

CREATE TABLE IF NOT EXISTS central_sync_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id UUID REFERENCES colleges(id) ON DELETE CASCADE,
  academic_year TEXT NOT NULL DEFAULT '2025-26',
  trigger_source TEXT NOT NULL,
  faculty_synced INTEGER NOT NULL DEFAULT 0,
  students_synced INTEGER NOT NULL DEFAULT 0,
  courses_synced INTEGER NOT NULL DEFAULT 0,
  evidence_synced INTEGER NOT NULL DEFAULT 0,
  criteria_updated TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  summary TEXT,
  synced_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ─── 5. MULTI-TENANT RLS POLICIES ───────────────────────────────────────────

DO $$
DECLARE
  tbl TEXT;
  pol RECORD;
  phase3_tables TEXT[] := ARRAY[
    'academic_year_master',
    'course_master',
    'evidence_repository',
    'central_sync_logs'
  ];
BEGIN
  FOREACH tbl IN ARRAY phase3_tables
  LOOP
    EXECUTE format(
      'CREATE INDEX IF NOT EXISTS idx_%s_college_id ON %I(college_id);',
      tbl, tbl
    );
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY;', tbl);

    FOR pol IN
      SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = tbl
    LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON %I;', pol.policyname, tbl);
    END LOOP;

    EXECUTE format(
      'CREATE POLICY "%s_select_isolated" ON %I FOR SELECT TO authenticated USING (public.is_super_admin() OR college_id = public.get_user_college_id());',
      tbl, tbl
    );

    EXECUTE format(
      'CREATE POLICY "%s_insert_isolated" ON %I FOR INSERT TO authenticated WITH CHECK (public.is_super_admin() OR (public.is_institution_writer() AND college_id = public.get_user_college_id()));',
      tbl, tbl
    );

    EXECUTE format(
      'CREATE POLICY "%s_update_isolated" ON %I FOR UPDATE TO authenticated USING (public.is_super_admin() OR (public.is_institution_writer() AND college_id = public.get_user_college_id())) WITH CHECK (public.is_super_admin() OR (public.is_institution_writer() AND college_id = public.get_user_college_id()));',
      tbl, tbl
    );

    EXECUTE format(
      'CREATE POLICY "%s_delete_isolated" ON %I FOR DELETE TO authenticated USING (public.is_super_admin() OR (public.is_faculty_manager() AND college_id = public.get_user_college_id()));',
      tbl, tbl
    );
  END LOOP;
END $$;
