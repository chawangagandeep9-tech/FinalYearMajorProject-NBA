-- NBA Accreditation System - Security Fix: Add Policies for All Remaining Tables
-- Part 5: Complete coverage for locked tables

-- ACCREDITATION READINESS - College-scoped
CREATE POLICY "accreditation_readiness_select" ON accreditation_readiness FOR SELECT TO authenticated 
  USING (college_id = get_user_college_id() OR is_super_admin());
CREATE POLICY "accreditation_readiness_insert" ON accreditation_readiness FOR INSERT TO authenticated 
  WITH CHECK (college_id = get_user_college_id());
CREATE POLICY "accreditation_readiness_update" ON accreditation_readiness FOR UPDATE TO authenticated 
  USING (college_id = get_user_college_id()) WITH CHECK (college_id = get_user_college_id());
CREATE POLICY "accreditation_readiness_delete" ON accreditation_readiness FOR DELETE TO authenticated 
  USING (college_id = get_user_college_id());

-- ANNOUNCEMENTS - College-scoped
CREATE POLICY "announcements_select" ON announcements FOR SELECT TO authenticated 
  USING (college_id = get_user_college_id() OR is_super_admin());
CREATE POLICY "announcements_insert" ON announcements FOR INSERT TO authenticated 
  WITH CHECK (college_id = get_user_college_id());
CREATE POLICY "announcements_update" ON announcements FOR UPDATE TO authenticated 
  USING (college_id = get_user_college_id()) WITH CHECK (college_id = get_user_college_id());
CREATE POLICY "announcements_delete" ON announcements FOR DELETE TO authenticated 
  USING (college_id = get_user_college_id());

-- ASSESSMENT METHODS - Scoped via subject's college
CREATE POLICY "assessment_methods_select" ON assessment_methods FOR SELECT TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM subjects WHERE subjects.id = assessment_methods.subject_id AND subjects.college_id = get_user_college_id())
    OR is_super_admin()
  );
CREATE POLICY "assessment_methods_insert" ON assessment_methods FOR INSERT TO authenticated 
  WITH CHECK (
    EXISTS (SELECT 1 FROM subjects WHERE subjects.id = assessment_methods.subject_id AND subjects.college_id = get_user_college_id())
  );
CREATE POLICY "assessment_methods_update" ON assessment_methods FOR UPDATE TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM subjects WHERE subjects.id = assessment_methods.subject_id AND subjects.college_id = get_user_college_id())
  );
CREATE POLICY "assessment_methods_delete" ON assessment_methods FOR DELETE TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM subjects WHERE subjects.id = assessment_methods.subject_id AND subjects.college_id = get_user_college_id())
  );

-- CO ATTAINMENTS - Scoped via course's subject
CREATE POLICY "co_attainments_select" ON co_attainments FOR SELECT TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM courses c JOIN subjects s ON s.id = c.subject_id WHERE c.id = co_attainments.course_id AND s.college_id = get_user_college_id())
    OR is_super_admin()
  );
CREATE POLICY "co_attainments_insert" ON co_attainments FOR INSERT TO authenticated 
  WITH CHECK (
    EXISTS (SELECT 1 FROM courses c JOIN subjects s ON s.id = c.subject_id WHERE c.id = co_attainments.course_id AND s.college_id = get_user_college_id())
  );
CREATE POLICY "co_attainments_update" ON co_attainments FOR UPDATE TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM courses c JOIN subjects s ON s.id = c.subject_id WHERE c.id = co_attainments.course_id AND s.college_id = get_user_college_id())
  );
CREATE POLICY "co_attainments_delete" ON co_attainments FOR DELETE TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM courses c JOIN subjects s ON s.id = c.subject_id WHERE c.id = co_attainments.course_id AND s.college_id = get_user_college_id())
  );

-- CO EXIT SURVEY RESPONSES - Scoped via student's college
CREATE POLICY "co_exit_survey_responses_select" ON co_exit_survey_responses FOR SELECT TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM student_details WHERE student_details.id = co_exit_survey_responses.student_id AND student_details.college_id = get_user_college_id())
    OR is_super_admin()
  );
CREATE POLICY "co_exit_survey_responses_insert" ON co_exit_survey_responses FOR INSERT TO authenticated 
  WITH CHECK (
    EXISTS (SELECT 1 FROM student_details WHERE student_details.id = co_exit_survey_responses.student_id AND student_details.college_id = get_user_college_id())
  );

-- COLLEGE SETTINGS - Single row per college, college-scoped
CREATE POLICY "college_settings_select" ON college_settings FOR SELECT TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM colleges WHERE colleges.id = college_settings.college_id AND colleges.id = get_user_college_id())
    OR is_super_admin()
  );
CREATE POLICY "college_settings_insert" ON college_settings FOR INSERT TO authenticated 
  WITH CHECK (college_id = get_user_college_id());
CREATE POLICY "college_settings_update" ON college_settings FOR UPDATE TO authenticated 
  USING (college_id = get_user_college_id()) WITH CHECK (college_id = get_user_college_id());

-- CONSULTANCY PROJECTS - Scoped via faculty's college
CREATE POLICY "consultancy_projects_select" ON consultancy_projects FOR SELECT TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM faculty_details WHERE faculty_details.id = consultancy_projects.faculty_id AND faculty_details.college_id = get_user_college_id())
    OR is_super_admin()
  );
CREATE POLICY "consultancy_projects_insert" ON consultancy_projects FOR INSERT TO authenticated 
  WITH CHECK (
    EXISTS (SELECT 1 FROM faculty_details WHERE faculty_details.id = consultancy_projects.faculty_id AND faculty_details.college_id = get_user_college_id())
  );
CREATE POLICY "consultancy_projects_update" ON consultancy_projects FOR UPDATE TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM faculty_details WHERE faculty_details.id = consultancy_projects.faculty_id AND faculty_details.college_id = get_user_college_id())
  );
CREATE POLICY "consultancy_projects_delete" ON consultancy_projects FOR DELETE TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM faculty_details WHERE faculty_details.id = consultancy_projects.faculty_id AND faculty_details.college_id = get_user_college_id())
  );

-- DEPARTMENT SETTINGS - Scoped via department's college
CREATE POLICY "department_settings_select" ON department_settings FOR SELECT TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM departments WHERE departments.id = department_settings.department_id AND departments.college_id = get_user_college_id())
    OR is_super_admin()
  );
CREATE POLICY "department_settings_insert" ON department_settings FOR INSERT TO authenticated 
  WITH CHECK (
    EXISTS (SELECT 1 FROM departments WHERE departments.id = department_settings.department_id AND departments.college_id = get_user_college_id())
  );
CREATE POLICY "department_settings_update" ON department_settings FOR UPDATE TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM departments WHERE departments.id = department_settings.department_id AND departments.college_id = get_user_college_id())
  ) WITH CHECK (
    EXISTS (SELECT 1 FROM departments WHERE departments.id = department_settings.department_id AND departments.college_id = get_user_college_id())
  );

-- DOCUMENT FOLDERS - College-scoped
CREATE POLICY "document_folders_select" ON document_folders FOR SELECT TO authenticated 
  USING (college_id = get_user_college_id() OR is_super_admin());
CREATE POLICY "document_folders_insert" ON document_folders FOR INSERT TO authenticated 
  WITH CHECK (college_id = get_user_college_id());
CREATE POLICY "document_folders_update" ON document_folders FOR UPDATE TO authenticated 
  USING (college_id = get_user_college_id()) WITH CHECK (college_id = get_user_college_id());
CREATE POLICY "document_folders_delete" ON document_folders FOR DELETE TO authenticated 
  USING (college_id = get_user_college_id());

-- EVIDENCE APPROVAL WORKFLOW - Scoped via evidence's college
CREATE POLICY "evidence_approval_workflow_select" ON evidence_approval_workflow FOR SELECT TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM evidence_collection WHERE evidence_collection.id = evidence_approval_workflow.evidence_id AND evidence_collection.college_id = get_user_college_id())
    OR is_super_admin()
  );
CREATE POLICY "evidence_approval_workflow_insert" ON evidence_approval_workflow FOR INSERT TO authenticated 
  WITH CHECK (
    EXISTS (SELECT 1 FROM evidence_collection WHERE evidence_collection.id = evidence_approval_workflow.evidence_id AND evidence_collection.college_id = get_user_college_id())
  );
CREATE POLICY "evidence_approval_workflow_update" ON evidence_approval_workflow FOR UPDATE TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM evidence_collection WHERE evidence_collection.id = evidence_approval_workflow.evidence_id AND evidence_collection.college_id = get_user_college_id())
  );

-- EVIDENCE APPROVAL HISTORY - Scoped via workflow
CREATE POLICY "evidence_approval_history_select" ON evidence_approval_history FOR SELECT TO authenticated 
  USING (
    EXISTS (
      SELECT 1 FROM evidence_approval_workflow w
      JOIN evidence_collection e ON e.id = w.evidence_id
      WHERE w.id = evidence_approval_history.workflow_id AND e.college_id = get_user_college_id()
    )
    OR is_super_admin()
  );
CREATE POLICY "evidence_approval_history_insert" ON evidence_approval_history FOR INSERT TO authenticated 
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM evidence_approval_workflow w
      JOIN evidence_collection e ON e.id = w.evidence_id
      WHERE w.id = evidence_approval_history.workflow_id AND e.college_id = get_user_college_id()
    )
  );

-- EXIT SURVEY QUESTIONS - College-scoped
CREATE POLICY "exit_survey_questions_select" ON exit_survey_questions FOR SELECT TO authenticated 
  USING (college_id = get_user_college_id() OR is_super_admin());
CREATE POLICY "exit_survey_questions_insert" ON exit_survey_questions FOR INSERT TO authenticated 
  WITH CHECK (college_id = get_user_college_id());
CREATE POLICY "exit_survey_questions_update" ON exit_survey_questions FOR UPDATE TO authenticated 
  USING (college_id = get_user_college_id()) WITH CHECK (college_id = get_user_college_id());
CREATE POLICY "exit_survey_questions_delete" ON exit_survey_questions FOR DELETE TO authenticated 
  USING (college_id = get_user_college_id());

-- FACULTY CERTIFICATIONS - Scoped via faculty's college
CREATE POLICY "faculty_certifications_select" ON faculty_certifications FOR SELECT TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM faculty_details WHERE faculty_details.id = faculty_certifications.faculty_id AND faculty_details.college_id = get_user_college_id())
    OR is_super_admin()
  );
CREATE POLICY "faculty_certifications_insert" ON faculty_certifications FOR INSERT TO authenticated 
  WITH CHECK (
    EXISTS (SELECT 1 FROM faculty_details WHERE faculty_details.id = faculty_certifications.faculty_id AND faculty_details.college_id = get_user_college_id())
  );
CREATE POLICY "faculty_certifications_update" ON faculty_certifications FOR UPDATE TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM faculty_details WHERE faculty_details.id = faculty_certifications.faculty_id AND faculty_details.college_id = get_user_college_id())
  );
CREATE POLICY "faculty_certifications_delete" ON faculty_certifications FOR DELETE TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM faculty_details WHERE faculty_details.id = faculty_certifications.faculty_id AND faculty_details.college_id = get_user_college_id())
  );

-- FACULTY QUALIFICATIONS - Scoped via faculty's college
CREATE POLICY "faculty_qualifications_select" ON faculty_qualifications FOR SELECT TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM faculty_details WHERE faculty_details.id = faculty_qualifications.faculty_id AND faculty_details.college_id = get_user_college_id())
    OR is_super_admin()
  );
CREATE POLICY "faculty_qualifications_insert" ON faculty_qualifications FOR INSERT TO authenticated 
  WITH CHECK (
    EXISTS (SELECT 1 FROM faculty_details WHERE faculty_details.id = faculty_qualifications.faculty_id AND faculty_details.college_id = get_user_college_id())
  );
CREATE POLICY "faculty_qualifications_update" ON faculty_qualifications FOR UPDATE TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM faculty_details WHERE faculty_details.id = faculty_qualifications.faculty_id AND faculty_details.college_id = get_user_college_id())
  );
CREATE POLICY "faculty_qualifications_delete" ON faculty_qualifications FOR DELETE TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM faculty_details WHERE faculty_details.id = faculty_qualifications.faculty_id AND faculty_details.college_id = get_user_college_id())
  );

-- FDP STTP RECORDS - Scoped via faculty's college
CREATE POLICY "fdp_sttp_records_select" ON fdp_sttp_records FOR SELECT TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM faculty_details WHERE faculty_details.id = fdp_sttp_records.faculty_id AND faculty_details.college_id = get_user_college_id())
    OR is_super_admin()
  );
CREATE POLICY "fdp_sttp_records_insert" ON fdp_sttp_records FOR INSERT TO authenticated 
  WITH CHECK (
    EXISTS (SELECT 1 FROM faculty_details WHERE faculty_details.id = fdp_sttp_records.faculty_id AND faculty_details.college_id = get_user_college_id())
  );
CREATE POLICY "fdp_sttp_records_update" ON fdp_sttp_records FOR UPDATE TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM faculty_details WHERE faculty_details.id = fdp_sttp_records.faculty_id AND faculty_details.college_id = get_user_college_id())
  );
CREATE POLICY "fdp_sttp_records_delete" ON fdp_sttp_records FOR DELETE TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM faculty_details WHERE faculty_details.id = fdp_sttp_records.faculty_id AND faculty_details.college_id = get_user_college_id())
  );

-- GAP ANALYSIS - College-scoped
CREATE POLICY "gap_analysis_select" ON gap_analysis FOR SELECT TO authenticated 
  USING (college_id = get_user_college_id() OR is_super_admin());
CREATE POLICY "gap_analysis_insert" ON gap_analysis FOR INSERT TO authenticated 
  WITH CHECK (college_id = get_user_college_id());
CREATE POLICY "gap_analysis_update" ON gap_analysis FOR UPDATE TO authenticated 
  USING (college_id = get_user_college_id()) WITH CHECK (college_id = get_user_college_id());
CREATE POLICY "gap_analysis_delete" ON gap_analysis FOR DELETE TO authenticated 
  USING (college_id = get_user_college_id());

-- GRANTS - Scoped via faculty's college
CREATE POLICY "grants_select" ON grants FOR SELECT TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM faculty_details WHERE faculty_details.id = grants.faculty_id AND faculty_details.college_id = get_user_college_id())
    OR is_super_admin()
  );
CREATE POLICY "grants_insert" ON grants FOR INSERT TO authenticated 
  WITH CHECK (
    EXISTS (SELECT 1 FROM faculty_details WHERE faculty_details.id = grants.faculty_id AND faculty_details.college_id = get_user_college_id())
  );
CREATE POLICY "grants_update" ON grants FOR UPDATE TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM faculty_details WHERE faculty_details.id = grants.faculty_id AND faculty_details.college_id = get_user_college_id())
  );
CREATE POLICY "grants_delete" ON grants FOR DELETE TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM faculty_details WHERE faculty_details.id = grants.faculty_id AND faculty_details.college_id = get_user_college_id())
  );

-- NBA CRITERIA CONFIG - College-scoped
CREATE POLICY "nba_criteria_config_select" ON nba_criteria_config FOR SELECT TO authenticated 
  USING (college_id = get_user_college_id() OR is_super_admin());
CREATE POLICY "nba_criteria_config_insert" ON nba_criteria_config FOR INSERT TO authenticated 
  WITH CHECK (college_id = get_user_college_id());
CREATE POLICY "nba_criteria_config_update" ON nba_criteria_config FOR UPDATE TO authenticated 
  USING (college_id = get_user_college_id()) WITH CHECK (college_id = get_user_college_id());
CREATE POLICY "nba_criteria_config_delete" ON nba_criteria_config FOR DELETE TO authenticated 
  USING (college_id = get_user_college_id());

-- NOTIFICATION PREFERENCES - User-specific
CREATE POLICY "notification_preferences_select" ON notification_preferences FOR SELECT TO authenticated 
  USING (user_id = auth.uid() OR is_super_admin());
CREATE POLICY "notification_preferences_insert" ON notification_preferences FOR INSERT TO authenticated 
  WITH CHECK (user_id = auth.uid());
CREATE POLICY "notification_preferences_update" ON notification_preferences FOR UPDATE TO authenticated 
  USING (user_id = auth.uid());

-- NOTIFICATION TEMPLATES - College-scoped
CREATE POLICY "notification_templates_select" ON notification_templates FOR SELECT TO authenticated 
  USING (college_id = get_user_college_id() OR is_super_admin());
CREATE POLICY "notification_templates_insert" ON notification_templates FOR INSERT TO authenticated 
  WITH CHECK (college_id = get_user_college_id());
CREATE POLICY "notification_templates_update" ON notification_templates FOR UPDATE TO authenticated 
  USING (college_id = get_user_college_id()) WITH CHECK (college_id = get_user_college_id());
CREATE POLICY "notification_templates_delete" ON notification_templates FOR DELETE TO authenticated 
  USING (college_id = get_user_college_id());

-- PO ATTAINMENTS - Scoped via PO's college
CREATE POLICY "po_attainments_select" ON po_attainments FOR SELECT TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM program_outcomes WHERE program_outcomes.id = po_attainments.po_id AND program_outcomes.college_id = get_user_college_id())
    OR is_super_admin()
  );
CREATE POLICY "po_attainments_insert" ON po_attainments FOR INSERT TO authenticated 
  WITH CHECK (
    EXISTS (SELECT 1 FROM program_outcomes WHERE program_outcomes.id = po_attainments.po_id AND program_outcomes.college_id = get_user_college_id())
  );
CREATE POLICY "po_attainments_update" ON po_attainments FOR UPDATE TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM program_outcomes WHERE program_outcomes.id = po_attainments.po_id AND program_outcomes.college_id = get_user_college_id())
  );
CREATE POLICY "po_attainments_delete" ON po_attainments FOR DELETE TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM program_outcomes WHERE program_outcomes.id = po_attainments.po_id AND program_outcomes.college_id = get_user_college_id())
  );

-- PSO ATTAINMENTS - Scoped via PSO's college
CREATE POLICY "pso_attainments_select" ON pso_attainments FOR SELECT TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM program_specific_outcomes WHERE program_specific_outcomes.id = pso_attainments.pso_id AND program_specific_outcomes.college_id = get_user_college_id())
    OR is_super_admin()
  );
CREATE POLICY "pso_attainments_insert" ON pso_attainments FOR INSERT TO authenticated 
  WITH CHECK (
    EXISTS (SELECT 1 FROM program_specific_outcomes WHERE program_specific_outcomes.id = pso_attainments.pso_id AND program_specific_outcomes.college_id = get_user_college_id())
  );
CREATE POLICY "pso_attainments_update" ON pso_attainments FOR UPDATE TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM program_specific_outcomes WHERE program_specific_outcomes.id = pso_attainments.pso_id AND program_specific_outcomes.college_id = get_user_college_id())
  );
CREATE POLICY "pso_attainments_delete" ON pso_attainments FOR DELETE TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM program_specific_outcomes WHERE program_specific_outcomes.id = pso_attainments.pso_id AND program_specific_outcomes.college_id = get_user_college_id())
  );

-- SAR SECTION CONTENT - Scoped via report's department
CREATE POLICY "sar_section_content_select" ON sar_section_content FOR SELECT TO authenticated 
  USING (
    EXISTS (
      SELECT 1 FROM nba_sar_reports r
      JOIN departments d ON d.id = r.department_id
      WHERE r.id = sar_section_content.report_id AND d.college_id = get_user_college_id()
    )
    OR is_super_admin()
  );
CREATE POLICY "sar_section_content_insert" ON sar_section_content FOR INSERT TO authenticated 
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM nba_sar_reports r
      JOIN departments d ON d.id = r.department_id
      WHERE r.id = sar_section_content.report_id AND d.college_id = get_user_college_id()
    )
  );
CREATE POLICY "sar_section_content_update" ON sar_section_content FOR UPDATE TO authenticated 
  USING (
    EXISTS (
      SELECT 1 FROM nba_sar_reports r
      JOIN departments d ON d.id = r.department_id
      WHERE r.id = sar_section_content.report_id AND d.college_id = get_user_college_id()
    )
  );
CREATE POLICY "sar_section_content_delete" ON sar_section_content FOR DELETE TO authenticated 
  USING (
    EXISTS (
      SELECT 1 FROM nba_sar_reports r
      JOIN departments d ON d.id = r.department_id
      WHERE r.id = sar_section_content.report_id AND d.college_id = get_user_college_id()
    )
  );

-- STUDENT ACADEMIC RECORDS - Scoped via student's college
CREATE POLICY "student_academic_records_select" ON student_academic_records FOR SELECT TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM student_details WHERE student_details.id = student_academic_records.student_id AND student_details.college_id = get_user_college_id())
    OR is_super_admin()
  );
CREATE POLICY "student_academic_records_insert" ON student_academic_records FOR INSERT TO authenticated 
  WITH CHECK (
    EXISTS (SELECT 1 FROM student_details WHERE student_details.id = student_academic_records.student_id AND student_details.college_id = get_user_college_id())
  );
CREATE POLICY "student_academic_records_update" ON student_academic_records FOR UPDATE TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM student_details WHERE student_details.id = student_academic_records.student_id AND student_details.college_id = get_user_college_id())
  );
CREATE POLICY "student_academic_records_delete" ON student_academic_records FOR DELETE TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM student_details WHERE student_details.id = student_academic_records.student_id AND student_details.college_id = get_user_college_id())
  );

-- STUDENT ASSESSMENTS - Scoped via student's college
CREATE POLICY "student_assessments_select" ON student_assessments FOR SELECT TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM student_details WHERE student_details.id = student_assessments.student_id AND student_details.college_id = get_user_college_id())
    OR is_super_admin()
  );
CREATE POLICY "student_assessments_insert" ON student_assessments FOR INSERT TO authenticated 
  WITH CHECK (
    EXISTS (SELECT 1 FROM student_details WHERE student_details.id = student_assessments.student_id AND student_details.college_id = get_user_college_id())
  );
CREATE POLICY "student_assessments_update" ON student_assessments FOR UPDATE TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM student_details WHERE student_details.id = student_assessments.student_id AND student_details.college_id = get_user_college_id())
  );
CREATE POLICY "student_assessments_delete" ON student_assessments FOR DELETE TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM student_details WHERE student_details.id = student_assessments.student_id AND student_details.college_id = get_user_college_id())
  );

-- STUDENT EXIT SURVEYS - Scoped via student's college
CREATE POLICY "student_exit_surveys_select" ON student_exit_surveys FOR SELECT TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM student_details WHERE student_details.id = student_exit_surveys.student_id AND student_details.college_id = get_user_college_id())
    OR is_super_admin()
  );
CREATE POLICY "student_exit_surveys_insert" ON student_exit_surveys FOR INSERT TO authenticated 
  WITH CHECK (
    EXISTS (SELECT 1 FROM student_details WHERE student_details.id = student_exit_surveys.student_id AND student_details.college_id = get_user_college_id())
  );

-- STUDENT HIGHER STUDIES - Scoped via student's college
CREATE POLICY "student_higher_studies_select" ON student_higher_studies FOR SELECT TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM student_details WHERE student_details.id = student_higher_studies.student_id AND student_details.college_id = get_user_college_id())
    OR is_super_admin()
  );
CREATE POLICY "student_higher_studies_insert" ON student_higher_studies FOR INSERT TO authenticated 
  WITH CHECK (
    EXISTS (SELECT 1 FROM student_details WHERE student_details.id = student_higher_studies.student_id AND student_details.college_id = get_user_college_id())
  );
CREATE POLICY "student_higher_studies_update" ON student_higher_studies FOR UPDATE TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM student_details WHERE student_details.id = student_higher_studies.student_id AND student_details.college_id = get_user_college_id())
  );
CREATE POLICY "student_higher_studies_delete" ON student_higher_studies FOR DELETE TO authenticated 
  USING (
    EXISTS (SELECT 1 FROM student_details WHERE student_details.id = student_higher_studies.student_id AND student_details.college_id = get_user_college_id())
  );