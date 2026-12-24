/*
# Migration 021: Phase 1 Foundation Fixes
# 1. Fix RLS helper functions (`auth_id = auth.uid() OR id = auth.uid()`)
# 2. Drop all unsafe `anon` / `USING (true)` policies across migrations 006–020
# 3. Implement strict multi-tenant institution isolation (`college_id`) on all tables
# 4. Enforce role-based write controls (`student`/`auditor` cannot mutate institutional data)
# 5. Standardize NBA GAPC V4.0 Tier-II C1–C9 (1000 Marks) criteria definitions
*/

-- ─── 1. FIX AUTH & TENANCY HELPER FUNCTIONS ─────────────────────────────────

CREATE OR REPLACE FUNCTION public.get_user_college_id()
RETURNS UUID
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT college_id FROM public.users WHERE auth_id = auth.uid() OR id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.get_user_role()
RETURNS TEXT
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT role::TEXT FROM public.users WHERE auth_id = auth.uid() OR id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.get_user_department_id()
RETURNS UUID
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT department_id FROM public.users WHERE auth_id = auth.uid() OR id = auth.uid() LIMIT 1;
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

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT COALESCE(public.get_user_role() IN ('super_admin', 'college_admin', 'nba_coordinator'), false);
$$;

CREATE OR REPLACE FUNCTION public.is_institution_writer()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT COALESCE(
    public.get_user_role() IN ('super_admin', 'college_admin', 'nba_coordinator', 'iqac_coordinator', 'department_hod', 'faculty'),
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
  SELECT COALESCE(
    public.get_user_role() IN ('super_admin', 'college_admin', 'nba_coordinator', 'department_hod'),
    false
  );
$$;

-- Keep auth.* helper functions consistent with public.*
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

-- Fix signup auto-profile trigger to support college_id & standardized role fallback
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_college_id UUID;
  v_role user_role;
BEGIN
  BEGIN
    v_college_id := NULLIF(NEW.raw_user_meta_data->>'college_id', '')::UUID;
  EXCEPTION WHEN OTHERS THEN
    v_college_id := NULL;
  END;

  BEGIN
    v_role := COALESCE(NULLIF(NEW.raw_user_meta_data->>'role', ''), 'faculty')::user_role;
  EXCEPTION WHEN OTHERS THEN
    v_role := 'faculty';
  END;

  -- Never allow self-escalation to super_admin via client signup metadata
  IF v_role = 'super_admin' THEN
    v_role := 'faculty';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.users WHERE auth_id = NEW.id OR id = NEW.id) THEN
    INSERT INTO public.users (
      id,
      auth_id,
      college_id,
      email,
      role,
      first_name,
      last_name,
      password_hash
    ) VALUES (
      NEW.id,
      NEW.id,
      v_college_id,
      NEW.email,
      v_role,
      COALESCE(NEW.raw_user_meta_data->>'first_name', split_part(NEW.email, '@', 1)),
      COALESCE(NEW.raw_user_meta_data->>'last_name', ''),
      'managed_by_supabase_auth'
    )
    ON CONFLICT (email) DO UPDATE
      SET auth_id = EXCLUDED.auth_id,
          college_id = COALESCE(public.users.college_id, EXCLUDED.college_id);
  ELSE
    UPDATE public.users
      SET auth_id = NEW.id,
          college_id = COALESCE(college_id, v_college_id)
      WHERE (id = NEW.id OR email = NEW.email) AND auth_id IS NULL;
  END IF;
  RETURN NEW;
END;
$$;

-- ─── 2. FIX CORE MULTI-TENANT RLS POLICIES (REMOVE COLLIDING 008c POLICIES) ─

-- COLLEGES: strict own-college read (or super_admin)
DROP POLICY IF EXISTS "colleges_select_policy" ON colleges;
DROP POLICY IF EXISTS "Users can view own college" ON colleges;
CREATE POLICY "colleges_select_isolated" ON colleges
  FOR SELECT TO authenticated
  USING (public.is_super_admin() OR id = public.get_user_college_id());

DROP POLICY IF EXISTS "colleges_update_policy" ON colleges;
DROP POLICY IF EXISTS "College admin manages own college" ON colleges;
CREATE POLICY "colleges_update_isolated" ON colleges
  FOR UPDATE TO authenticated
  USING (public.is_super_admin() OR (public.get_user_role() = 'college_admin' AND id = public.get_user_college_id()))
  WITH CHECK (public.is_super_admin() OR (public.get_user_role() = 'college_admin' AND id = public.get_user_college_id()));

-- USERS: fix auth_id matching + prevent role self-escalation
DROP POLICY IF EXISTS "users_select_policy" ON users;
DROP POLICY IF EXISTS "Users can view users in same college" ON users;
CREATE POLICY "users_select_isolated" ON users
  FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR (college_id IS NOT NULL AND college_id = public.get_user_college_id())
    OR auth_id = auth.uid()
    OR id = auth.uid()
  );

DROP POLICY IF EXISTS "users_insert_policy" ON users;
DROP POLICY IF EXISTS "Allow signup profile creation" ON users;
CREATE POLICY "users_insert_isolated" ON users
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_super_admin()
    OR (public.is_admin() AND college_id = public.get_user_college_id())
    OR ((auth_id = auth.uid() OR id = auth.uid()) AND role <> 'super_admin')
  );

DROP POLICY IF EXISTS "users_update_policy" ON users;
DROP POLICY IF EXISTS "Users can update own profile" ON users;
DROP POLICY IF EXISTS "College admin can manage college users" ON users;
DROP POLICY IF EXISTS "Super admin full access to users" ON users;
CREATE POLICY "users_update_isolated" ON users
  FOR UPDATE TO authenticated
  USING (
    public.is_super_admin()
    OR (public.is_admin() AND college_id = public.get_user_college_id())
    OR auth_id = auth.uid()
    OR id = auth.uid()
  )
  WITH CHECK (
    public.is_super_admin()
    OR (public.is_admin() AND college_id = public.get_user_college_id() AND role <> 'super_admin')
    OR ((auth_id = auth.uid() OR id = auth.uid()) AND role::TEXT = public.get_user_role())
  );

DROP POLICY IF EXISTS "users_delete_policy" ON users;
CREATE POLICY "users_delete_isolated" ON users
  FOR DELETE TO authenticated
  USING (
    public.is_super_admin()
    OR (public.is_admin() AND college_id = public.get_user_college_id() AND role <> 'super_admin')
  );

-- DEPARTMENTS, PROGRAMS, ACADEMIC_YEARS, SEMESTERS, SUBJECTS, FACULTY_DETAILS, STUDENT_DETAILS:
-- Drop permissive 008c policies and enforce college isolation + role write checks
DROP POLICY IF EXISTS "departments_select_policy" ON departments;
DROP POLICY IF EXISTS "departments_insert_policy" ON departments;
DROP POLICY IF EXISTS "departments_update_policy" ON departments;
DROP POLICY IF EXISTS "departments_delete_policy" ON departments;
DROP POLICY IF EXISTS "Users can view departments in own college" ON departments;
DROP POLICY IF EXISTS "Admins can manage departments" ON departments;
DROP POLICY IF EXISTS "HOD manages own department" ON departments;

CREATE POLICY "departments_select_isolated" ON departments FOR SELECT TO authenticated
  USING (public.is_super_admin() OR college_id = public.get_user_college_id());
CREATE POLICY "departments_insert_isolated" ON departments FOR INSERT TO authenticated
  WITH CHECK (public.is_super_admin() OR (public.is_admin() AND college_id = public.get_user_college_id()));
CREATE POLICY "departments_update_isolated" ON departments FOR UPDATE TO authenticated
  USING (
    public.is_super_admin()
    OR (public.is_admin() AND college_id = public.get_user_college_id())
    OR (public.get_user_role() = 'department_hod' AND id = public.get_user_department_id() AND college_id = public.get_user_college_id())
  )
  WITH CHECK (
    public.is_super_admin()
    OR (public.is_admin() AND college_id = public.get_user_college_id())
    OR (public.get_user_role() = 'department_hod' AND id = public.get_user_department_id() AND college_id = public.get_user_college_id())
  );
CREATE POLICY "departments_delete_isolated" ON departments FOR DELETE TO authenticated
  USING (public.is_super_admin() OR (public.is_admin() AND college_id = public.get_user_college_id()));

DROP POLICY IF EXISTS "programs_select_policy" ON programs;
DROP POLICY IF EXISTS "programs_insert_policy" ON programs;
DROP POLICY IF EXISTS "programs_update_policy" ON programs;
DROP POLICY IF EXISTS "programs_delete_policy" ON programs;
DROP POLICY IF EXISTS "Users can view programs in own college" ON programs;
DROP POLICY IF EXISTS "Admins and HOD can manage programs" ON programs;

CREATE POLICY "programs_select_isolated" ON programs FOR SELECT TO authenticated
  USING (public.is_super_admin() OR college_id = public.get_user_college_id());
CREATE POLICY "programs_insert_isolated" ON programs FOR INSERT TO authenticated
  WITH CHECK (public.is_super_admin() OR (public.is_faculty_manager() AND college_id = public.get_user_college_id()));
CREATE POLICY "programs_update_isolated" ON programs FOR UPDATE TO authenticated
  USING (public.is_super_admin() OR (public.is_faculty_manager() AND college_id = public.get_user_college_id()))
  WITH CHECK (public.is_super_admin() OR (public.is_faculty_manager() AND college_id = public.get_user_college_id()));
CREATE POLICY "programs_delete_isolated" ON programs FOR DELETE TO authenticated
  USING (public.is_super_admin() OR (public.is_admin() AND college_id = public.get_user_college_id()));

DROP POLICY IF EXISTS "academic_years_select_policy" ON academic_years;
DROP POLICY IF EXISTS "academic_years_insert_policy" ON academic_years;
DROP POLICY IF EXISTS "academic_years_update_policy" ON academic_years;
DROP POLICY IF EXISTS "academic_years_delete_policy" ON academic_years;
DROP POLICY IF EXISTS "Users can view academic years in own college" ON academic_years;
DROP POLICY IF EXISTS "Admins can manage academic years" ON academic_years;

CREATE POLICY "academic_years_select_isolated" ON academic_years FOR SELECT TO authenticated
  USING (public.is_super_admin() OR college_id = public.get_user_college_id());
CREATE POLICY "academic_years_write_isolated" ON academic_years FOR ALL TO authenticated
  USING (public.is_super_admin() OR (public.is_admin() AND college_id = public.get_user_college_id()))
  WITH CHECK (public.is_super_admin() OR (public.is_admin() AND college_id = public.get_user_college_id()));

-- Tighten write policies on 008c core tables so students/auditors cannot mutate records
DROP POLICY IF EXISTS "faculty_details_insert_policy" ON faculty_details;
DROP POLICY IF EXISTS "faculty_details_update_policy" ON faculty_details;
CREATE POLICY "faculty_details_insert_isolated" ON faculty_details FOR INSERT TO authenticated
  WITH CHECK (public.is_super_admin() OR (public.is_faculty_manager() AND college_id = public.get_user_college_id()));
CREATE POLICY "faculty_details_update_isolated" ON faculty_details FOR UPDATE TO authenticated
  USING (public.is_super_admin() OR (public.is_faculty_manager() AND college_id = public.get_user_college_id()))
  WITH CHECK (public.is_super_admin() OR (public.is_faculty_manager() AND college_id = public.get_user_college_id()));

DROP POLICY IF EXISTS "student_details_insert_policy" ON student_details;
DROP POLICY IF EXISTS "student_details_update_policy" ON student_details;
CREATE POLICY "student_details_insert_isolated" ON student_details FOR INSERT TO authenticated
  WITH CHECK (public.is_super_admin() OR (public.is_institution_writer() AND college_id = public.get_user_college_id()));
CREATE POLICY "student_details_update_isolated" ON student_details FOR UPDATE TO authenticated
  USING (public.is_super_admin() OR (public.is_institution_writer() AND college_id = public.get_user_college_id()))
  WITH CHECK (public.is_super_admin() OR (public.is_institution_writer() AND college_id = public.get_user_college_id()));

DROP POLICY IF EXISTS "subjects_insert_policy" ON subjects;
DROP POLICY IF EXISTS "subjects_update_policy" ON subjects;
CREATE POLICY "subjects_insert_isolated" ON subjects FOR INSERT TO authenticated
  WITH CHECK (public.is_super_admin() OR (public.is_institution_writer() AND college_id = public.get_user_college_id()));
CREATE POLICY "subjects_update_isolated" ON subjects FOR UPDATE TO authenticated
  USING (public.is_super_admin() OR (public.is_institution_writer() AND college_id = public.get_user_college_id()))
  WITH CHECK (public.is_super_admin() OR (public.is_institution_writer() AND college_id = public.get_user_college_id()));

-- ─── 3. ADD college_id & INSTITUTION-ISOLATED RLS TO TABLES FROM 011–020 ─────

DO $$
DECLARE
  tbl text;
  isolated_tables text[] := ARRAY[
    'faculty',
    'c4_students',
    'c4_academic_records',
    'c4_placements',
    'c4_higher_studies',
    'c4_entrepreneurship',
    'c4_achievements',
    'c4_mentor_allocations',
    'c4_mentoring_sessions',
    'c4_remedial_interventions',
    'c4_evidence',
    'c4_professional_activities',
    'c4_batch_metrics',
    'c4_calculation_history',
    'c5_faculty_metrics',
    'c5_faculty_cadre',
    'c5_faculty_qualification',
    'c5_faculty_retention',
    'c5_innovations',
    'c5_fdp_activities',
    'c5_research_publications',
    'c5_research_projects',
    'c5_calculation_history',
    'c6_laboratories',
    'c6_equipment',
    'c6_technical_staff',
    'c6_maintenance_records',
    'c6_project_labs',
    'c6_safety_checklists',
    'c6_evidence',
    'c6_marks',
    'c6_calculation_history',
    'faculty_criterion_links',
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
  pol RECORD;
BEGIN
  FOREACH tbl IN ARRAY isolated_tables LOOP
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = tbl) THEN
      -- 1. Add college_id UUID FK if missing
      EXECUTE format(
        'ALTER TABLE %I ADD COLUMN IF NOT EXISTS college_id UUID REFERENCES colleges(id) ON DELETE CASCADE;',
        tbl
      );
      EXECUTE format(
        'CREATE INDEX IF NOT EXISTS idx_%s_college_id ON %I(college_id);',
        tbl, tbl
      );

      -- 2. Enable RLS
      EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY;', tbl);

      -- 3. Drop ALL existing permissive/anon policies on this table
      FOR pol IN
        SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = tbl
      LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON %I;', pol.policyname, tbl);
      END LOOP;

      -- 4. Create strict multi-tenant authenticated policies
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
    END IF;
  END LOOP;
END $$;

-- Sync faculty_master.institution_id -> college_id automatically when UUID is supplied
CREATE OR REPLACE FUNCTION public.sync_faculty_master_college_id()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.college_id IS NULL THEN
    IF NEW.institution_id IS NOT NULL AND NEW.institution_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
      NEW.college_id := NEW.institution_id::UUID;
    ELSE
      NEW.college_id := public.get_user_college_id();
    END IF;
  END IF;
  IF NEW.institution_id IS NULL AND NEW.college_id IS NOT NULL THEN
    NEW.institution_id := NEW.college_id::TEXT;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_faculty_master_college_id ON faculty_master;
CREATE TRIGGER trg_sync_faculty_master_college_id
  BEFORE INSERT OR UPDATE ON faculty_master
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_faculty_master_college_id();

-- Replace single-tenant global unique constraints with per-college unique constraints
ALTER TABLE faculty_master DROP CONSTRAINT IF EXISTS faculty_master_faculty_id_key;
ALTER TABLE faculty_master DROP CONSTRAINT IF EXISTS faculty_master_email_key;
CREATE UNIQUE INDEX IF NOT EXISTS uq_faculty_master_college_fac_id ON faculty_master(college_id, faculty_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_faculty_master_college_email ON faculty_master(college_id, email);

ALTER TABLE c4_students DROP CONSTRAINT IF EXISTS c4_students_usn_key;
CREATE UNIQUE INDEX IF NOT EXISTS uq_c4_students_college_usn ON c4_students(college_id, usn);

ALTER TABLE c4_batch_metrics DROP CONSTRAINT IF EXISTS c4_batch_metrics_academic_year_batch_year_key;
CREATE UNIQUE INDEX IF NOT EXISTS uq_c4_batch_metrics_college ON c4_batch_metrics(college_id, academic_year, batch_year);

ALTER TABLE c5_faculty_metrics DROP CONSTRAINT IF EXISTS c5_faculty_metrics_academic_year_department_key;
CREATE UNIQUE INDEX IF NOT EXISTS uq_c5_metrics_college ON c5_faculty_metrics(college_id, academic_year, department);

ALTER TABLE c5_faculty_cadre DROP CONSTRAINT IF EXISTS c5_faculty_cadre_academic_year_department_key;
CREATE UNIQUE INDEX IF NOT EXISTS uq_c5_cadre_college ON c5_faculty_cadre(college_id, academic_year, department);

ALTER TABLE c5_faculty_qualification DROP CONSTRAINT IF EXISTS c5_faculty_qualification_academic_year_department_key;
CREATE UNIQUE INDEX IF NOT EXISTS uq_c5_qual_college ON c5_faculty_qualification(college_id, academic_year, department);

ALTER TABLE c5_faculty_retention DROP CONSTRAINT IF EXISTS c5_faculty_retention_batch_year_department_key;
CREATE UNIQUE INDEX IF NOT EXISTS uq_c5_retention_college ON c5_faculty_retention(college_id, batch_year, department);

ALTER TABLE c6_laboratories DROP CONSTRAINT IF EXISTS c6_laboratories_lab_name_academic_year_key;
CREATE UNIQUE INDEX IF NOT EXISTS uq_c6_labs_college ON c6_laboratories(college_id, lab_name, academic_year);

ALTER TABLE c6_safety_checklists DROP CONSTRAINT IF EXISTS c6_safety_checklists_lab_name_academic_year_key;
CREATE UNIQUE INDEX IF NOT EXISTS uq_c6_safety_college ON c6_safety_checklists(college_id, lab_name, academic_year);

ALTER TABLE c6_marks DROP CONSTRAINT IF EXISTS c6_marks_sub_criterion_department_academic_year_key;
CREATE UNIQUE INDEX IF NOT EXISTS uq_c6_marks_college ON c6_marks(college_id, sub_criterion, department, academic_year);

-- ─── 4. STANDARDIZE NBA GAPC V4.0 TIER-II C1–C9 (1000 MARKS) ────────────────
DELETE FROM nba_criteria WHERE criterion_number BETWEEN 1 AND 9 AND is_sub_criterion = false;

INSERT INTO nba_criteria (criterion_number, name, description, weightage, max_marks, order_index, is_sub_criterion) VALUES
(1, 'Outcome-Based Curriculum', 'Vision, Mission, PEOs, curriculum design, and NcRF alignment with POs & PSOs.', 12.00, 120, 1, false),
(2, 'Outcome-Based Teaching-Learning', 'Delivery methods, pedagogical initiatives, ICT/LMS usage, and experiential learning.', 12.00, 120, 2, false),
(3, 'Outcome-Based Assessment', 'Assessment mechanisms, CIE/SEE rubrics, CO formulation, and CO-PO/PSO attainment.', 12.00, 120, 3, false),
(4, 'Students'' Performance', 'Enrolment ratio, success rate, API, placement, higher studies, entrepreneurship & activities.', 12.00, 120, 4, false),
(5, 'Faculty Information', 'Student-Faculty Ratio (SFR), Faculty Qualification Index (FQI), Cadre Proportion (1:2:6) & Retention.', 10.00, 100, 5, false),
(6, 'Faculty Contributions', 'Indexed research publications, sponsored R&D projects, consultancy, patents & FDP/STTP programs.', 12.00, 120, 6, false),
(7, 'Facilities and Technical Support', 'Adequacy of laboratories, computing facilities, maintenance, safety measures & technical staff.', 10.00, 100, 7, false),
(8, 'Continuous Improvement', 'Actions taken based on PO/PSO attainment evaluation, academic audits & remedial improvements.', 8.00, 80, 8, false),
(9, 'Student Support Systems and Governance', 'Mentoring/proctoring, feedback mechanisms, first-year support, governance & financial resources.', 12.00, 120, 9, false)
ON CONFLICT (criterion_number) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  weightage = EXCLUDED.weightage,
  max_marks = EXCLUDED.max_marks,
  order_index = EXCLUDED.order_index;
