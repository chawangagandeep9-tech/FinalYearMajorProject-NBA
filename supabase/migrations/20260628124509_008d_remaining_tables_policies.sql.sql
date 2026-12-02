-- NBA Accreditation System - Security Fix: Remaining Tables RLS Policies
-- Part 4: Add policies for tables that were missing them

-- COURSES - Scoped via subject's college
CREATE POLICY "courses_select_policy" ON courses FOR SELECT TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM subjects WHERE subjects.id = courses.subject_id AND subjects.college_id = get_user_college_id())
    OR is_super_admin()
  );

CREATE POLICY "courses_insert_policy" ON courses FOR INSERT TO authenticated 
  WITH CHECK (
    EXISTS (SELECT 1 FROM subjects WHERE subjects.id = courses.subject_id AND subjects.college_id = get_user_college_id())
  );

CREATE POLICY "courses_update_policy" ON courses FOR UPDATE TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM subjects WHERE subjects.id = courses.subject_id AND subjects.college_id = get_user_college_id())
  );

CREATE POLICY "courses_delete_policy" ON courses FOR DELETE TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM subjects WHERE subjects.id = courses.subject_id AND subjects.college_id = get_user_college_id())
  );

-- COURSE OUTCOMES - Scoped via subject's college
CREATE POLICY "course_outcomes_select_policy" ON course_outcomes FOR SELECT TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM subjects WHERE subjects.id = course_outcomes.subject_id AND subjects.college_id = get_user_college_id())
    OR is_super_admin()
  );

CREATE POLICY "course_outcomes_insert_policy" ON course_outcomes FOR INSERT TO authenticated 
  WITH CHECK (
    EXISTS (SELECT 1 FROM subjects WHERE subjects.id = course_outcomes.subject_id AND subjects.college_id = get_user_college_id())
  );

CREATE POLICY "course_outcomes_update_policy" ON course_outcomes FOR UPDATE TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM subjects WHERE subjects.id = course_outcomes.subject_id AND subjects.college_id = get_user_college_id())
  );

CREATE POLICY "course_outcomes_delete_policy" ON course_outcomes FOR DELETE TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM subjects WHERE subjects.id = course_outcomes.subject_id AND subjects.college_id = get_user_college_id())
  );

-- NBA SAR REPORTS - Scoped via department's college
CREATE POLICY "sar_select_policy" ON nba_sar_reports FOR SELECT TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM departments WHERE departments.id = nba_sar_reports.department_id AND departments.college_id = get_user_college_id())
    OR is_super_admin()
  );

CREATE POLICY "sar_insert_policy" ON nba_sar_reports FOR INSERT TO authenticated 
  WITH CHECK (
    EXISTS (SELECT 1 FROM departments WHERE departments.id = nba_sar_reports.department_id AND departments.college_id = get_user_college_id())
  );

CREATE POLICY "sar_update_policy" ON nba_sar_reports FOR UPDATE TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM departments WHERE departments.id = nba_sar_reports.department_id AND departments.college_id = get_user_college_id())
  );

CREATE POLICY "sar_delete_policy" ON nba_sar_reports FOR DELETE TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM departments WHERE departments.id = nba_sar_reports.department_id AND departments.college_id = get_user_college_id())
  );

-- CO-PO MAPPING - Scoped via CO's subject college
CREATE POLICY "co_po_mapping_select_policy" ON co_po_mapping FOR SELECT TO authenticated 
  USING (
    EXISTS (
      SELECT 1 FROM course_outcomes co
      JOIN subjects s ON s.id = co.subject_id
      WHERE co.id = co_po_mapping.co_id AND s.college_id = get_user_college_id()
    )
    OR is_super_admin()
  );

CREATE POLICY "co_po_mapping_insert_policy" ON co_po_mapping FOR INSERT TO authenticated 
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM course_outcomes co
      JOIN subjects s ON s.id = co.subject_id
      WHERE co.id = co_po_mapping.co_id AND s.college_id = get_user_college_id()
    )
  );

CREATE POLICY "co_po_mapping_update_policy" ON co_po_mapping FOR UPDATE TO authenticated 
  USING (
    EXISTS (
      SELECT 1 FROM course_outcomes co
      JOIN subjects s ON s.id = co.subject_id
      WHERE co.id = co_po_mapping.co_id AND s.college_id = get_user_college_id()
    )
  );

CREATE POLICY "co_po_mapping_delete_policy" ON co_po_mapping FOR DELETE TO authenticated 
  USING (
    EXISTS (
      SELECT 1 FROM course_outcomes co
      JOIN subjects s ON s.id = co.subject_id
      WHERE co.id = co_po_mapping.co_id AND s.college_id = get_user_college_id()
    )
  );

-- CO-PSO MAPPING - Scoped similarly
CREATE POLICY "co_pso_mapping_select_policy" ON co_pso_mapping FOR SELECT TO authenticated 
  USING (
    EXISTS (
      SELECT 1 FROM course_outcomes co
      JOIN subjects s ON s.id = co.subject_id
      WHERE co.id = co_pso_mapping.co_id AND s.college_id = get_user_college_id()
    )
    OR is_super_admin()
  );

CREATE POLICY "co_pso_mapping_insert_policy" ON co_pso_mapping FOR INSERT TO authenticated 
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM course_outcomes co
      JOIN subjects s ON s.id = co.subject_id
      WHERE co.id = co_pso_mapping.co_id AND s.college_id = get_user_college_id()
    )
  );

CREATE POLICY "co_pso_mapping_update_policy" ON co_pso_mapping FOR UPDATE TO authenticated 
  USING (
    EXISTS (
      SELECT 1 FROM course_outcomes co
      JOIN subjects s ON s.id = co.subject_id
      WHERE co.id = co_pso_mapping.co_id AND s.college_id = get_user_college_id()
    )
  );

CREATE POLICY "co_pso_mapping_delete_policy" ON co_pso_mapping FOR DELETE TO authenticated 
  USING (
    EXISTS (
      SELECT 1 FROM course_outcomes co
      JOIN subjects s ON s.id = co.subject_id
      WHERE co.id = co_pso_mapping.co_id AND s.college_id = get_user_college_id()
    )
  );

-- PUBLICATIONS - Scoped via faculty's college
CREATE POLICY "publications_select_policy" ON publications FOR SELECT TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM faculty_details WHERE faculty_details.id = publications.faculty_id AND faculty_details.college_id = get_user_college_id())
    OR is_super_admin()
  );

CREATE POLICY "publications_insert_policy" ON publications FOR INSERT TO authenticated 
  WITH CHECK (
    EXISTS (SELECT 1 FROM faculty_details WHERE faculty_details.id = publications.faculty_id AND faculty_details.college_id = get_user_college_id())
  );

CREATE POLICY "publications_update_policy" ON publications FOR UPDATE TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM faculty_details WHERE faculty_details.id = publications.faculty_id AND faculty_details.college_id = get_user_college_id())
  );

CREATE POLICY "publications_delete_policy" ON publications FOR DELETE TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM faculty_details WHERE faculty_details.id = publications.faculty_id AND faculty_details.college_id = get_user_college_id())
  );

-- PATENTS - Scoped via faculty's college
CREATE POLICY "patents_select_policy" ON patents FOR SELECT TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM faculty_details WHERE faculty_details.id = patents.faculty_id AND faculty_details.college_id = get_user_college_id())
    OR is_super_admin()
  );

CREATE POLICY "patents_insert_policy" ON patents FOR INSERT TO authenticated 
  WITH CHECK (
    EXISTS (SELECT 1 FROM faculty_details WHERE faculty_details.id = patents.faculty_id AND faculty_details.college_id = get_user_college_id())
  );

CREATE POLICY "patents_update_policy" ON patents FOR UPDATE TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM faculty_details WHERE faculty_details.id = patents.faculty_id AND faculty_details.college_id = get_user_college_id())
  );

CREATE POLICY "patents_delete_policy" ON patents FOR DELETE TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM faculty_details WHERE faculty_details.id = patents.faculty_id AND faculty_details.college_id = get_user_college_id())
  );

-- STUDENT PLACEMENTS - Scoped via student's college
CREATE POLICY "student_placements_select_policy" ON student_placements FOR SELECT TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM student_details WHERE student_details.id = student_placements.student_id AND student_details.college_id = get_user_college_id())
    OR is_super_admin()
  );

CREATE POLICY "student_placements_insert_policy" ON student_placements FOR INSERT TO authenticated 
  WITH CHECK (
    EXISTS (SELECT 1 FROM student_details WHERE student_details.id = student_placements.student_id AND student_details.college_id = get_user_college_id())
  );

CREATE POLICY "student_placements_update_policy" ON student_placements FOR UPDATE TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM student_details WHERE student_details.id = student_placements.student_id AND student_details.college_id = get_user_college_id())
  );

CREATE POLICY "student_placements_delete_policy" ON student_placements FOR DELETE TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM student_details WHERE student_details.id = student_placements.student_id AND student_details.college_id = get_user_college_id())
  );

-- STUDENT INTERNSHIPS - Scoped via student's college
CREATE POLICY "student_internships_select_policy" ON student_internships FOR SELECT TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM student_details WHERE student_details.id = student_internships.student_id AND student_details.college_id = get_user_college_id())
    OR is_super_admin()
  );

CREATE POLICY "student_internships_insert_policy" ON student_internships FOR INSERT TO authenticated 
  WITH CHECK (
    EXISTS (SELECT 1 FROM student_details WHERE student_details.id = student_internships.student_id AND student_details.college_id = get_user_college_id())
  );

CREATE POLICY "student_internships_update_policy" ON student_internships FOR UPDATE TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM student_details WHERE student_details.id = student_internships.student_id AND student_details.college_id = get_user_college_id())
  );

CREATE POLICY "student_internships_delete_policy" ON student_internships FOR DELETE TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM student_details WHERE student_details.id = student_internships.student_id AND student_details.college_id = get_user_college_id())
  );

-- USER SESSIONS - User can only see their own sessions
CREATE POLICY "user_sessions_select_policy" ON user_sessions FOR SELECT TO authenticated 
  USING (user_id = auth.uid() OR is_super_admin());

CREATE POLICY "user_sessions_insert_policy" ON user_sessions FOR INSERT TO authenticated 
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "user_sessions_delete_policy" ON user_sessions FOR DELETE TO authenticated 
  USING (user_id = auth.uid() OR is_super_admin());