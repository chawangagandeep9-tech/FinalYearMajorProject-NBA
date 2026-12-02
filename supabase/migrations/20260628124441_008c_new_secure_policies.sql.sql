-- NBA Accreditation System - Security Fix: New Secure RLS Policies
-- Part 3: Create new secure multi-tenant policies

-- COLLEGES - Super admin only for WRITE, all authenticated for READ
CREATE POLICY "colleges_select_policy" ON colleges FOR SELECT TO authenticated USING (true);

CREATE POLICY "colleges_insert_policy" ON colleges FOR INSERT TO authenticated WITH CHECK (is_super_admin());

CREATE POLICY "colleges_update_policy" ON colleges FOR UPDATE TO authenticated 
  USING (is_super_admin() OR id = get_user_college_id()) 
  WITH CHECK (is_super_admin() OR id = get_user_college_id());

CREATE POLICY "colleges_delete_policy" ON colleges FOR DELETE TO authenticated USING (is_super_admin());

-- USERS - Multi-tenant with role-based access
CREATE POLICY "users_select_policy" ON users FOR SELECT TO authenticated 
  USING (college_id = get_user_college_id() OR is_super_admin());

CREATE POLICY "users_insert_policy" ON users FOR INSERT TO authenticated 
  WITH CHECK (college_id = get_user_college_id() OR is_super_admin());

CREATE POLICY "users_update_policy" ON users FOR UPDATE TO authenticated USING (
  id = auth.uid() OR 
  (college_id = get_user_college_id() AND is_admin()) OR
  is_super_admin()
) WITH CHECK (
  id = auth.uid() OR 
  (college_id = get_user_college_id() AND is_admin()) OR
  is_super_admin()
);

CREATE POLICY "users_delete_policy" ON users FOR DELETE TO authenticated USING (
  id = auth.uid() OR 
  (college_id = get_user_college_id() AND is_admin()) OR
  is_super_admin()
);

-- DEPARTMENTS - College-scoped
CREATE POLICY "departments_select_policy" ON departments FOR SELECT TO authenticated 
  USING (college_id = get_user_college_id() OR is_super_admin());

CREATE POLICY "departments_insert_policy" ON departments FOR INSERT TO authenticated 
  WITH CHECK (college_id = get_user_college_id());

CREATE POLICY "departments_update_policy" ON departments FOR UPDATE TO authenticated 
  USING (college_id = get_user_college_id()) WITH CHECK (college_id = get_user_college_id());

CREATE POLICY "departments_delete_policy" ON departments FOR DELETE TO authenticated 
  USING (college_id = get_user_college_id() AND is_admin());

-- PROGRAMS - College-scoped
CREATE POLICY "programs_select_policy" ON programs FOR SELECT TO authenticated 
  USING (college_id = get_user_college_id() OR is_super_admin());

CREATE POLICY "programs_insert_policy" ON programs FOR INSERT TO authenticated 
  WITH CHECK (college_id = get_user_college_id());

CREATE POLICY "programs_update_policy" ON programs FOR UPDATE TO authenticated 
  USING (college_id = get_user_college_id()) WITH CHECK (college_id = get_user_college_id());

CREATE POLICY "programs_delete_policy" ON programs FOR DELETE TO authenticated 
  USING (college_id = get_user_college_id() AND is_admin());

-- ACADEMIC YEARS - College-scoped
CREATE POLICY "academic_years_select_policy" ON academic_years FOR SELECT TO authenticated 
  USING (college_id = get_user_college_id() OR is_super_admin());

CREATE POLICY "academic_years_insert_policy" ON academic_years FOR INSERT TO authenticated 
  WITH CHECK (college_id = get_user_college_id());

CREATE POLICY "academic_years_update_policy" ON academic_years FOR UPDATE TO authenticated 
  USING (college_id = get_user_college_id()) WITH CHECK (college_id = get_user_college_id());

CREATE POLICY "academic_years_delete_policy" ON academic_years FOR DELETE TO authenticated 
  USING (college_id = get_user_college_id() AND is_admin());

-- SEMESTERS - College-scoped
CREATE POLICY "semesters_select_policy" ON semesters FOR SELECT TO authenticated 
  USING (college_id = get_user_college_id() OR is_super_admin());

CREATE POLICY "semesters_insert_policy" ON semesters FOR INSERT TO authenticated 
  WITH CHECK (college_id = get_user_college_id());

CREATE POLICY "semesters_update_policy" ON semesters FOR UPDATE TO authenticated 
  USING (college_id = get_user_college_id()) WITH CHECK (college_id = get_user_college_id());

CREATE POLICY "semesters_delete_policy" ON semesters FOR DELETE TO authenticated 
  USING (college_id = get_user_college_id() AND is_admin());

-- FACULTY DETAILS - College-scoped
CREATE POLICY "faculty_details_select_policy" ON faculty_details FOR SELECT TO authenticated 
  USING (college_id = get_user_college_id() OR is_super_admin());

CREATE POLICY "faculty_details_insert_policy" ON faculty_details FOR INSERT TO authenticated 
  WITH CHECK (college_id = get_user_college_id());

CREATE POLICY "faculty_details_update_policy" ON faculty_details FOR UPDATE TO authenticated 
  USING (college_id = get_user_college_id()) WITH CHECK (college_id = get_user_college_id());

CREATE POLICY "faculty_details_delete_policy" ON faculty_details FOR DELETE TO authenticated 
  USING (college_id = get_user_college_id() AND is_admin());

-- STUDENT DETAILS - College-scoped
CREATE POLICY "student_details_select_policy" ON student_details FOR SELECT TO authenticated 
  USING (college_id = get_user_college_id() OR is_super_admin());

CREATE POLICY "student_details_insert_policy" ON student_details FOR INSERT TO authenticated 
  WITH CHECK (college_id = get_user_college_id());

CREATE POLICY "student_details_update_policy" ON student_details FOR UPDATE TO authenticated 
  USING (college_id = get_user_college_id()) WITH CHECK (college_id = get_user_college_id());

CREATE POLICY "student_details_delete_policy" ON student_details FOR DELETE TO authenticated 
  USING (college_id = get_user_college_id() AND is_admin());

-- SUBJECTS - College-scoped
CREATE POLICY "subjects_select_policy" ON subjects FOR SELECT TO authenticated 
  USING (college_id = get_user_college_id() OR is_super_admin());

CREATE POLICY "subjects_insert_policy" ON subjects FOR INSERT TO authenticated 
  WITH CHECK (college_id = get_user_college_id());

CREATE POLICY "subjects_update_policy" ON subjects FOR UPDATE TO authenticated 
  USING (college_id = get_user_college_id()) WITH CHECK (college_id = get_user_college_id());

CREATE POLICY "subjects_delete_policy" ON subjects FOR DELETE TO authenticated 
  USING (college_id = get_user_college_id() AND is_admin());

-- DOCUMENTS - College-scoped
CREATE POLICY "documents_select_policy" ON documents FOR SELECT TO authenticated 
  USING (college_id = get_user_college_id() OR is_super_admin());

CREATE POLICY "documents_insert_policy" ON documents FOR INSERT TO authenticated 
  WITH CHECK (college_id = get_user_college_id());

CREATE POLICY "documents_update_policy" ON documents FOR UPDATE TO authenticated 
  USING (college_id = get_user_college_id()) WITH CHECK (college_id = get_user_college_id());

CREATE POLICY "documents_delete_policy" ON documents FOR DELETE TO authenticated 
  USING (college_id = get_user_college_id());

-- EVIDENCE COLLECTION - College-scoped
CREATE POLICY "evidence_select_policy" ON evidence_collection FOR SELECT TO authenticated 
  USING (college_id = get_user_college_id() OR is_super_admin());

CREATE POLICY "evidence_insert_policy" ON evidence_collection FOR INSERT TO authenticated 
  WITH CHECK (college_id = get_user_college_id());

CREATE POLICY "evidence_update_policy" ON evidence_collection FOR UPDATE TO authenticated 
  USING (college_id = get_user_college_id()) WITH CHECK (college_id = get_user_college_id());

CREATE POLICY "evidence_delete_policy" ON evidence_collection FOR DELETE TO authenticated 
  USING (college_id = get_user_college_id());

-- NBA CRITERIA - Global reference data (read-only for all)
CREATE POLICY "nba_criteria_select_policy" ON nba_criteria FOR SELECT TO authenticated USING (true);

CREATE POLICY "nba_criteria_insert_policy" ON nba_criteria FOR INSERT TO authenticated WITH CHECK (is_super_admin());

CREATE POLICY "nba_criteria_update_policy" ON nba_criteria FOR UPDATE TO authenticated 
  USING (is_super_admin()) WITH CHECK (is_super_admin());

CREATE POLICY "nba_criteria_delete_policy" ON nba_criteria FOR DELETE TO authenticated USING (is_super_admin());

-- TASKS - College-scoped
CREATE POLICY "tasks_select_policy" ON tasks FOR SELECT TO authenticated 
  USING (college_id = get_user_college_id() OR is_super_admin());

CREATE POLICY "tasks_insert_policy" ON tasks FOR INSERT TO authenticated 
  WITH CHECK (college_id = get_user_college_id());

CREATE POLICY "tasks_update_policy" ON tasks FOR UPDATE TO authenticated 
  USING (college_id = get_user_college_id()) WITH CHECK (college_id = get_user_college_id());

CREATE POLICY "tasks_delete_policy" ON tasks FOR DELETE TO authenticated 
  USING (college_id = get_user_college_id());

-- PROGRAM OUTCOMES - College-scoped
CREATE POLICY "program_outcomes_select_policy" ON program_outcomes FOR SELECT TO authenticated 
  USING (college_id = get_user_college_id() OR is_super_admin());

CREATE POLICY "program_outcomes_insert_policy" ON program_outcomes FOR INSERT TO authenticated 
  WITH CHECK (college_id = get_user_college_id());

CREATE POLICY "program_outcomes_update_policy" ON program_outcomes FOR UPDATE TO authenticated 
  USING (college_id = get_user_college_id()) WITH CHECK (college_id = get_user_college_id());

CREATE POLICY "program_outcomes_delete_policy" ON program_outcomes FOR DELETE TO authenticated 
  USING (college_id = get_user_college_id());

-- PROGRAM SPECIFIC OUTCOMES - College-scoped
CREATE POLICY "pso_select_policy" ON program_specific_outcomes FOR SELECT TO authenticated 
  USING (college_id = get_user_college_id() OR is_super_admin());

CREATE POLICY "pso_insert_policy" ON program_specific_outcomes FOR INSERT TO authenticated 
  WITH CHECK (college_id = get_user_college_id());

CREATE POLICY "pso_update_policy" ON program_specific_outcomes FOR UPDATE TO authenticated 
  USING (college_id = get_user_college_id()) WITH CHECK (college_id = get_user_college_id());

CREATE POLICY "pso_delete_policy" ON program_specific_outcomes FOR DELETE TO authenticated 
  USING (college_id = get_user_college_id());