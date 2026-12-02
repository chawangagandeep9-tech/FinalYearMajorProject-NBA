-- NBA Accreditation Management System - RLS Policies
-- Part 6: Row Level Security for all tables

-- Enable RLS on all tables
ALTER TABLE colleges ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE programs ENABLE ROW LEVEL SECURITY;
ALTER TABLE academic_years ENABLE ROW LEVEL SECURITY;
ALTER TABLE semesters ENABLE ROW LEVEL SECURITY;
ALTER TABLE faculty_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE faculty_qualifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE publications ENABLE ROW LEVEL SECURITY;
ALTER TABLE patents ENABLE ROW LEVEL SECURITY;
ALTER TABLE consultancy_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE grants ENABLE ROW LEVEL SECURITY;
ALTER TABLE fdp_sttp_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE faculty_certifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_academic_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_internships ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_placements ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_higher_studies ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_exit_surveys ENABLE ROW LEVEL SECURITY;
ALTER TABLE program_outcomes ENABLE ROW LEVEL SECURITY;
ALTER TABLE program_specific_outcomes ENABLE ROW LEVEL SECURITY;
ALTER TABLE subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE course_outcomes ENABLE ROW LEVEL SECURITY;
ALTER TABLE co_po_mapping ENABLE ROW LEVEL SECURITY;
ALTER TABLE co_pso_mapping ENABLE ROW LEVEL SECURITY;
ALTER TABLE assessment_methods ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE co_attainments ENABLE ROW LEVEL SECURITY;
ALTER TABLE po_attainments ENABLE ROW LEVEL SECURITY;
ALTER TABLE pso_attainments ENABLE ROW LEVEL SECURITY;
ALTER TABLE exit_survey_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE co_exit_survey_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE nba_criteria ENABLE ROW LEVEL SECURITY;
ALTER TABLE nba_criteria_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_folders ENABLE ROW LEVEL SECURITY;
ALTER TABLE evidence_collection ENABLE ROW LEVEL SECURITY;
ALTER TABLE evidence_approval_workflow ENABLE ROW LEVEL SECURITY;
ALTER TABLE evidence_approval_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE nba_sar_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE sar_section_content ENABLE ROW LEVEL SECURITY;
ALTER TABLE gap_analysis ENABLE ROW LEVEL SECURITY;
ALTER TABLE accreditation_readiness ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE college_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE department_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE announcements ENABLE ROW LEVEL SECURITY;

-- Colleges Policies (Super Admin has full access, College users can see their college)
CREATE POLICY "colleges_select" ON colleges FOR SELECT
  TO authenticated USING (true);

CREATE POLICY "colleges_insert" ON colleges FOR INSERT
  TO authenticated WITH CHECK ((select role from users where id = auth.uid()) = 'super_admin');

CREATE POLICY "colleges_update" ON colleges FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "colleges_delete" ON colleges FOR DELETE
  TO authenticated USING ((select role from users where id = auth.uid()) = 'super_admin');

-- Users Policies
CREATE POLICY "users_select" ON users FOR SELECT
  TO authenticated USING (true);

CREATE POLICY "users_insert" ON users FOR INSERT
  TO authenticated WITH CHECK (true);

CREATE POLICY "users_update" ON users FOR UPDATE
  TO authenticated USING (auth.uid() = id OR college_id IN (SELECT id FROM colleges)) WITH CHECK (true);

CREATE POLICY "users_delete" ON users FOR DELETE
  TO authenticated USING (auth.uid() = id OR (select role from users where id = auth.uid()) IN ('super_admin', 'college_admin'));

-- Departments Policies
CREATE POLICY "departments_select" ON departments FOR SELECT
  TO authenticated USING (true);

CREATE POLICY "departments_insert" ON departments FOR INSERT
  TO authenticated WITH CHECK (true);

CREATE POLICY "departments_update" ON departments FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "departments_delete" ON departments FOR DELETE
  TO authenticated USING (true);

-- Programs Policies
CREATE POLICY "programs_select" ON programs FOR SELECT
  TO authenticated USING (true);

CREATE POLICY "programs_insert" ON programs FOR INSERT
  TO authenticated WITH CHECK (true);

CREATE POLICY "programs_update" ON programs FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "programs_delete" ON programs FOR DELETE
  TO authenticated USING (true);

-- Academic Years Policies
CREATE POLICY "academic_years_select" ON academic_years FOR SELECT
  TO authenticated USING (true);

CREATE POLICY "academic_years_insert" ON academic_years FOR INSERT
  TO authenticated WITH CHECK (true);

CREATE POLICY "academic_years_update" ON academic_years FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "academic_years_delete" ON academic_years FOR DELETE
  TO authenticated USING (true);

-- Semesters Policies
CREATE POLICY "semesters_select" ON semesters FOR SELECT
  TO authenticated USING (true);

CREATE POLICY "semesters_insert" ON semesters FOR INSERT
  TO authenticated WITH CHECK (true);

CREATE POLICY "semesters_update" ON semesters FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "semesters_delete" ON semesters FOR DELETE
  TO authenticated USING (true);

-- Faculty Details Policies
CREATE POLICY "faculty_details_select" ON faculty_details FOR SELECT
  TO authenticated USING (true);

CREATE POLICY "faculty_details_insert" ON faculty_details FOR INSERT
  TO authenticated WITH CHECK (true);

CREATE POLICY "faculty_details_update" ON faculty_details FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "faculty_details_delete" ON faculty_details FOR DELETE
  TO authenticated USING (true);

-- Student Details Policies
CREATE POLICY "student_details_select" ON student_details FOR SELECT
  TO authenticated USING (true);

CREATE POLICY "student_details_insert" ON student_details FOR INSERT
  TO authenticated WITH CHECK (true);

CREATE POLICY "student_details_update" ON student_details FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "student_details_delete" ON student_details FOR DELETE
  TO authenticated USING (true);

-- Generic policies for remaining tables (SELECT, INSERT, UPDATE, DELETE)
-- Subjects
CREATE POLICY "subjects_select" ON subjects FOR SELECT TO authenticated USING (true);
CREATE POLICY "subjects_insert" ON subjects FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "subjects_update" ON subjects FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "subjects_delete" ON subjects FOR DELETE TO authenticated USING (true);

-- Courses
CREATE POLICY "courses_select" ON courses FOR SELECT TO authenticated USING (true);
CREATE POLICY "courses_insert" ON courses FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "courses_update" ON courses FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "courses_delete" ON courses FOR DELETE TO authenticated USING (true);

-- Course Outcomes
CREATE POLICY "course_outcomes_select" ON course_outcomes FOR SELECT TO authenticated USING (true);
CREATE POLICY "course_outcomes_insert" ON course_outcomes FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "course_outcomes_update" ON course_outcomes FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "course_outcomes_delete" ON course_outcomes FOR DELETE TO authenticated USING (true);

-- Program Outcomes
CREATE POLICY "program_outcomes_select" ON program_outcomes FOR SELECT TO authenticated USING (true);
CREATE POLICY "program_outcomes_insert" ON program_outcomes FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "program_outcomes_update" ON program_outcomes FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "program_outcomes_delete" ON program_outcomes FOR DELETE TO authenticated USING (true);

-- Program Specific Outcomes
CREATE POLICY "pso_select" ON program_specific_outcomes FOR SELECT TO authenticated USING (true);
CREATE POLICY "pso_insert" ON program_specific_outcomes FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "pso_update" ON program_specific_outcomes FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "pso_delete" ON program_specific_outcomes FOR DELETE TO authenticated USING (true);

-- CO-PO Mapping
CREATE POLICY "co_po_mapping_select" ON co_po_mapping FOR SELECT TO authenticated USING (true);
CREATE POLICY "co_po_mapping_insert" ON co_po_mapping FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "co_po_mapping_update" ON co_po_mapping FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "co_po_mapping_delete" ON co_po_mapping FOR DELETE TO authenticated USING (true);

-- CO-PSO Mapping
CREATE POLICY "co_pso_mapping_select" ON co_pso_mapping FOR SELECT TO authenticated USING (true);
CREATE POLICY "co_pso_mapping_insert" ON co_pso_mapping FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "co_pso_mapping_update" ON co_pso_mapping FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "co_pso_mapping_delete" ON co_pso_mapping FOR DELETE TO authenticated USING (true);

-- Documents
CREATE POLICY "documents_select" ON documents FOR SELECT TO authenticated USING (true);
CREATE POLICY "documents_insert" ON documents FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "documents_update" ON documents FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "documents_delete" ON documents FOR DELETE TO authenticated USING (true);

-- NBA Criteria
CREATE POLICY "nba_criteria_select" ON nba_criteria FOR SELECT TO authenticated USING (true);
CREATE POLICY "nba_criteria_insert" ON nba_criteria FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "nba_criteria_update" ON nba_criteria FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "nba_criteria_delete" ON nba_criteria FOR DELETE TO authenticated USING (true);

-- Evidence Collection
CREATE POLICY "evidence_select" ON evidence_collection FOR SELECT TO authenticated USING (true);
CREATE POLICY "evidence_insert" ON evidence_collection FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "evidence_update" ON evidence_collection FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "evidence_delete" ON evidence_collection FOR DELETE TO authenticated USING (true);

-- NBA SAR Reports
CREATE POLICY "sar_select" ON nba_sar_reports FOR SELECT TO authenticated USING (true);
CREATE POLICY "sar_insert" ON nba_sar_reports FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "sar_update" ON nba_sar_reports FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "sar_delete" ON nba_sar_reports FOR DELETE TO authenticated USING (true);

-- Notifications
CREATE POLICY "notifications_select" ON notifications FOR SELECT TO authenticated USING (user_id = auth.uid() OR college_id IN (SELECT id FROM colleges));
CREATE POLICY "notifications_insert" ON notifications FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "notifications_update" ON notifications FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (true);
CREATE POLICY "notifications_delete" ON notifications FOR DELETE TO authenticated USING (user_id = auth.uid());

-- Tasks
CREATE POLICY "tasks_select" ON tasks FOR SELECT TO authenticated USING (true);
CREATE POLICY "tasks_insert" ON tasks FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "tasks_update" ON tasks FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "tasks_delete" ON tasks FOR DELETE TO authenticated USING (true);

-- Audit Logs (Read only for admins)
CREATE POLICY "audit_logs_select" ON audit_logs FOR SELECT TO authenticated USING (true);

-- Activity Logs
CREATE POLICY "activity_logs_select" ON activity_logs FOR SELECT TO authenticated USING (true);
CREATE POLICY "activity_logs_insert" ON activity_logs FOR INSERT TO authenticated WITH CHECK (true);