/*
# Migration 022: Phase 2 — Complete C1–C9 Tables & Criterion-Level Approvals
# 1. Criterion-level approval workflow & immutable audit history (C1–C9)
# 2. Structured tables for C1 (Curriculum/PEOs), C2 (Teaching-Learning), C3 (Assessment & Attainment)
# 3. Dedicated tables for C8 (Continuous Improvement) and C9 (Student Support & Governance)
# 4. Strict multi-tenant institution isolation (`college_id`) & authenticated RLS policies
*/

-- ─── 1. CRITERION-LEVEL APPROVAL WORKFLOW ───────────────────────────────────

CREATE TABLE IF NOT EXISTS criterion_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id UUID REFERENCES colleges(id) ON DELETE CASCADE,
  criterion_no SMALLINT NOT NULL CHECK (criterion_no BETWEEN 1 AND 9),
  academic_year TEXT NOT NULL DEFAULT '2025-26',
  status TEXT NOT NULL DEFAULT 'incomplete'
    CHECK (status IN ('incomplete', 'draft', 'needs_verification', 'approved', 'rejected')),
  score_snapshot NUMERIC(6,2) NOT NULL DEFAULT 0,
  max_marks NUMERIC(6,2) NOT NULL DEFAULT 100,
  submitted_by TEXT,
  submitted_role TEXT,
  submitted_at TIMESTAMPTZ,
  reviewed_by TEXT,
  reviewed_role TEXT,
  reviewed_at TIMESTAMPTZ,
  remarks TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_criterion_approvals_college_year_crit
  ON criterion_approvals(college_id, academic_year, criterion_no);

CREATE TABLE IF NOT EXISTS criterion_approval_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id UUID REFERENCES colleges(id) ON DELETE CASCADE,
  criterion_no SMALLINT NOT NULL CHECK (criterion_no BETWEEN 1 AND 9),
  academic_year TEXT NOT NULL DEFAULT '2025-26',
  action TEXT NOT NULL
    CHECK (action IN ('save_draft', 'submit_for_verification', 'approve', 'reject', 'return_to_draft', 'audit_note')),
  from_status TEXT NOT NULL,
  to_status TEXT NOT NULL,
  actor_name TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  actor_id TEXT,
  remarks TEXT,
  score_snapshot NUMERIC(6,2) NOT NULL DEFAULT 0,
  max_marks NUMERIC(6,2) NOT NULL DEFAULT 100,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ─── 2. CRITERION 1, 2, 3 PERSISTENT RECORDS ────────────────────────────────

CREATE TABLE IF NOT EXISTS c1_curriculum_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id UUID REFERENCES colleges(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN ('vision_mission', 'peo_statement', 'dissemination', 'curriculum_gap')),
  title TEXT NOT NULL,
  code TEXT,
  description TEXT,
  peo_mission_mapping JSONB DEFAULT '{}'::jsonb,
  stakeholder_group TEXT,
  ncrf_hours INTEGER DEFAULT 0,
  ncrf_credits NUMERIC(4,1) DEFAULT 0,
  evidence_url TEXT,
  status TEXT NOT NULL DEFAULT 'verified' CHECK (status IN ('verified', 'pending')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS c2_pedagogy_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id UUID REFERENCES colleges(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN ('academic_calendar', 'pedagogical_initiative', 'learner_support', 'student_project')),
  title TEXT NOT NULL,
  course_code TEXT,
  academic_year TEXT DEFAULT '2025-26',
  target_group TEXT,
  ict_tool TEXT,
  impact_metric TEXT,
  participants_count INTEGER DEFAULT 0,
  adherence_percent NUMERIC(5,2) DEFAULT 0,
  evidence_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS c3_assessment_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id UUID REFERENCES colleges(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN ('co_formulation', 'cie_moderation', 'see_rubric', 'indirect_survey')),
  course_code TEXT NOT NULL,
  course_name TEXT NOT NULL,
  semester SMALLINT,
  bloom_coverage_percent NUMERIC(5,2) DEFAULT 0,
  direct_attainment NUMERIC(4,2) DEFAULT 0,
  indirect_attainment NUMERIC(4,2) DEFAULT 0,
  final_attainment NUMERIC(4,2) DEFAULT 0,
  target_level NUMERIC(4,2) DEFAULT 2.0,
  academic_year TEXT DEFAULT '2025-26',
  evidence_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ─── 3. CRITERION 8 & CRITERION 9 PERSISTENT RECORDS ────────────────────────

CREATE TABLE IF NOT EXISTS c8_improvement_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id UUID REFERENCES colleges(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN ('po_pso_action', 'academic_audit', 'outcome_trend')),
  title TEXT NOT NULL,
  target_outcome TEXT,
  academic_year TEXT DEFAULT '2025-26',
  baseline_value NUMERIC(6,2) DEFAULT 0,
  achieved_value NUMERIC(6,2) DEFAULT 0,
  target_value NUMERIC(6,2) DEFAULT 0,
  audit_type TEXT,
  action_taken TEXT,
  closure_status TEXT NOT NULL DEFAULT 'closed' CHECK (closure_status IN ('closed', 'in_progress', 'open')),
  evidence_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS c9_student_support_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id UUID REFERENCES colleges(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN ('first_year_sfr', 'mentoring_system', 'feedback_atr', 'governance_committee', 'budget_utilization')),
  title TEXT NOT NULL,
  academic_year TEXT DEFAULT '2025-26',
  ns1_students INTEGER DEFAULT 0,
  ns2_students INTEGER DEFAULT 0,
  rf4_faculty INTEGER DEFAULT 0,
  mentees_per_mentor NUMERIC(5,2) DEFAULT 0,
  response_rate NUMERIC(5,2) DEFAULT 0,
  budget_allocated_lakhs NUMERIC(10,2) DEFAULT 0,
  budget_utilized_lakhs NUMERIC(10,2) DEFAULT 0,
  atr_summary TEXT,
  evidence_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ─── 4. MULTI-TENANT RLS POLICIES FOR ALL NEW PHASE 2 TABLES ────────────────

DO $$
DECLARE
  tbl TEXT;
  pol RECORD;
  phase2_tables TEXT[] := ARRAY[
    'criterion_approvals',
    'criterion_approval_history',
    'c1_curriculum_records',
    'c2_pedagogy_records',
    'c3_assessment_records',
    'c8_improvement_records',
    'c9_student_support_records'
  ];
BEGIN
  FOREACH tbl IN ARRAY phase2_tables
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
