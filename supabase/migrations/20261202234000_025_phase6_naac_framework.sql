/*
# Migration 025: Phase 6 — NAAC Extension (Standalone Configurable Framework)
# 1. Configurable NAAC Framework Profiles (Affiliated UG/PG, Autonomous, University)
# 2. Configurable QnM / QlM Metric Definitions (Criteria 1–7)
# 3. Institution-isolated NAAC Metric Responses, DVV Clarifications & IIQA/SSR/AQAR Reports
# 4. Authenticated multi-tenant RLS policies
*/

CREATE TABLE IF NOT EXISTS accreditation_framework_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id UUID REFERENCES colleges(id) ON DELETE CASCADE,
  framework_code TEXT NOT NULL DEFAULT 'naac_aff_ug',
  framework_name TEXT NOT NULL DEFAULT 'NAAC Revised Accreditation Framework (RAF)',
  institution_category TEXT NOT NULL DEFAULT 'affiliated_ug'
    CHECK (institution_category IN ('affiliated_ug', 'affiliated_pg', 'autonomous', 'university')),
  max_cgpa NUMERIC(3,2) NOT NULL DEFAULT 4.00,
  criterion_weights JSONB NOT NULL DEFAULT '{"1":100,"2":350,"3":120,"4":100,"5":130,"6":100,"7":100}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_naac_framework_college
  ON accreditation_framework_configs(college_id, framework_code);

CREATE TABLE IF NOT EXISTS naac_metric_definitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id UUID REFERENCES colleges(id) ON DELETE CASCADE,
  criterion_no SMALLINT NOT NULL CHECK (criterion_no BETWEEN 1 AND 7),
  key_indicator_code TEXT NOT NULL,
  key_indicator_name TEXT NOT NULL,
  metric_code TEXT NOT NULL,
  metric_title TEXT NOT NULL,
  metric_type TEXT NOT NULL CHECK (metric_type IN ('QnM', 'QlM')),
  weightage_marks NUMERIC(6,2) NOT NULL DEFAULT 10,
  benchmark_value NUMERIC(10,2) NOT NULL DEFAULT 100,
  unit TEXT DEFAULT '%',
  is_enabled BOOLEAN NOT NULL DEFAULT true,
  is_custom BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_naac_metric_def_college_code
  ON naac_metric_definitions(college_id, metric_code);

CREATE TABLE IF NOT EXISTS naac_metric_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id UUID REFERENCES colleges(id) ON DELETE CASCADE,
  metric_code TEXT NOT NULL,
  academic_year TEXT NOT NULL DEFAULT '2025-26',
  criterion_no SMALLINT NOT NULL CHECK (criterion_no BETWEEN 1 AND 7),
  metric_type TEXT NOT NULL CHECK (metric_type IN ('QnM', 'QlM')),
  numeric_value NUMERIC(10,2) DEFAULT 0,
  grade_level SMALLINT DEFAULT 0 CHECK (grade_level BETWEEN 0 AND 4),
  qualitative_narrative TEXT,
  calculated_gp NUMERIC(4,2) DEFAULT 0,
  weighted_points NUMERIC(8,2) DEFAULT 0,
  evidence_urls TEXT[] DEFAULT ARRAY[]::TEXT[],
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'submitted', 'verified', 'dvv_clarification')),
  verified_by TEXT,
  dvv_remarks TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_naac_resp_college_year_code
  ON naac_metric_responses(college_id, academic_year, metric_code);

CREATE TABLE IF NOT EXISTS naac_iiqa_aqar_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id UUID REFERENCES colleges(id) ON DELETE CASCADE,
  report_type TEXT NOT NULL CHECK (report_type IN ('IIQA', 'SSR', 'AQAR', 'DVV')),
  title TEXT NOT NULL,
  academic_year TEXT NOT NULL DEFAULT '2025-26',
  institution_category TEXT NOT NULL DEFAULT 'affiliated_ug',
  cgpa_snapshot NUMERIC(4,2) NOT NULL DEFAULT 0,
  letter_grade_snapshot TEXT NOT NULL DEFAULT 'D',
  accreditation_status TEXT NOT NULL DEFAULT 'Not Accredited',
  narratives JSONB DEFAULT '{}'::jsonb,
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DO $$
DECLARE
  tbl TEXT;
  pol RECORD;
  phase6_tables TEXT[] := ARRAY[
    'accreditation_framework_configs',
    'naac_metric_definitions',
    'naac_metric_responses',
    'naac_iiqa_aqar_reports'
  ];
BEGIN
  FOREACH tbl IN ARRAY phase6_tables
  LOOP
    EXECUTE format('CREATE INDEX IF NOT EXISTS idx_%s_college_id ON %I(college_id);', tbl, tbl);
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
