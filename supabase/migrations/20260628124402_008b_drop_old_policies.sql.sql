-- NBA Accreditation System - Security Fix: Drop Old Policies
-- Part 2: Drop existing overly-permissive policies

DROP POLICY IF EXISTS academic_years_select ON academic_years;
DROP POLICY IF EXISTS academic_years_insert ON academic_years;
DROP POLICY IF EXISTS academic_years_update ON academic_years;
DROP POLICY IF EXISTS academic_years_delete ON academic_years;

DROP POLICY IF EXISTS departments_select ON departments;
DROP POLICY IF EXISTS departments_insert ON departments;
DROP POLICY IF EXISTS departments_update ON departments;
DROP POLICY IF EXISTS departments_delete ON departments;

DROP POLICY IF EXISTS programs_select ON programs;
DROP POLICY IF EXISTS programs_insert ON programs;
DROP POLICY IF EXISTS programs_update ON programs;
DROP POLICY IF EXISTS programs_delete ON programs;

DROP POLICY IF EXISTS semesters_select ON semesters;
DROP POLICY IF EXISTS semesters_insert ON semesters;
DROP POLICY IF EXISTS semesters_update ON semesters;
DROP POLICY IF EXISTS semesters_delete ON semesters;

DROP POLICY IF EXISTS faculty_details_select ON faculty_details;
DROP POLICY IF EXISTS faculty_details_insert ON faculty_details;
DROP POLICY IF EXISTS faculty_details_update ON faculty_details;
DROP POLICY IF EXISTS faculty_details_delete ON faculty_details;

DROP POLICY IF EXISTS student_details_select ON student_details;
DROP POLICY IF EXISTS student_details_insert ON student_details;
DROP POLICY IF EXISTS student_details_update ON student_details;
DROP POLICY IF EXISTS student_details_delete ON student_details;

DROP POLICY IF EXISTS courses_select ON courses;
DROP POLICY IF EXISTS courses_insert ON courses;
DROP POLICY IF EXISTS courses_update ON courses;
DROP POLICY IF EXISTS courses_delete ON courses;

DROP POLICY IF EXISTS course_outcomes_select ON course_outcomes;
DROP POLICY IF EXISTS course_outcomes_insert ON course_outcomes;
DROP POLICY IF EXISTS course_outcomes_update ON course_outcomes;
DROP POLICY IF EXISTS course_outcomes_delete ON course_outcomes;

DROP POLICY IF EXISTS subjects_select ON subjects;
DROP POLICY IF EXISTS subjects_insert ON subjects;
DROP POLICY IF EXISTS subjects_update ON subjects;
DROP POLICY IF EXISTS subjects_delete ON subjects;

DROP POLICY IF EXISTS documents_select ON documents;
DROP POLICY IF EXISTS documents_insert ON documents;
DROP POLICY IF EXISTS documents_update ON documents;
DROP POLICY IF EXISTS documents_delete ON documents;

DROP POLICY IF EXISTS evidence_select ON evidence_collection;
DROP POLICY IF EXISTS evidence_insert ON evidence_collection;
DROP POLICY IF EXISTS evidence_update ON evidence_collection;
DROP POLICY IF EXISTS evidence_delete ON evidence_collection;

DROP POLICY IF EXISTS nba_criteria_select ON nba_criteria;
DROP POLICY IF EXISTS nba_criteria_insert ON nba_criteria;
DROP POLICY IF EXISTS nba_criteria_update ON nba_criteria;
DROP POLICY IF EXISTS nba_criteria_delete ON nba_criteria;

DROP POLICY IF EXISTS sar_select ON nba_sar_reports;
DROP POLICY IF EXISTS sar_insert ON nba_sar_reports;
DROP POLICY IF EXISTS sar_update ON nba_sar_reports;
DROP POLICY IF EXISTS sar_delete ON nba_sar_reports;

DROP POLICY IF EXISTS co_po_mapping_select ON co_po_mapping;
DROP POLICY IF EXISTS co_po_mapping_insert ON co_po_mapping;
DROP POLICY IF EXISTS co_po_mapping_update ON co_po_mapping;
DROP POLICY IF EXISTS co_po_mapping_delete ON co_po_mapping;

DROP POLICY IF EXISTS co_pso_mapping_select ON co_pso_mapping;
DROP POLICY IF EXISTS co_pso_mapping_insert ON co_pso_mapping;
DROP POLICY IF EXISTS co_pso_mapping_update ON co_pso_mapping;
DROP POLICY IF EXISTS co_pso_mapping_delete ON co_pso_mapping;

DROP POLICY IF EXISTS program_outcomes_select ON program_outcomes;
DROP POLICY IF EXISTS program_outcomes_insert ON program_outcomes;
DROP POLICY IF EXISTS program_outcomes_update ON program_outcomes;
DROP POLICY IF EXISTS program_outcomes_delete ON program_outcomes;

DROP POLICY IF EXISTS pso_select ON program_specific_outcomes;
DROP POLICY IF EXISTS pso_insert ON program_specific_outcomes;
DROP POLICY IF EXISTS pso_update ON program_specific_outcomes;
DROP POLICY IF EXISTS pso_delete ON program_specific_outcomes;

DROP POLICY IF EXISTS tasks_select ON tasks;
DROP POLICY IF EXISTS tasks_insert ON tasks;
DROP POLICY IF EXISTS tasks_update ON tasks;
DROP POLICY IF EXISTS tasks_delete ON tasks;

DROP POLICY IF EXISTS colleges_select ON colleges;
DROP POLICY IF EXISTS colleges_insert ON colleges;
DROP POLICY IF EXISTS colleges_update ON colleges;
DROP POLICY IF EXISTS colleges_delete ON colleges;

DROP POLICY IF EXISTS users_select ON users;
DROP POLICY IF EXISTS users_insert ON users;
DROP POLICY IF EXISTS users_update ON users;
DROP POLICY IF EXISTS users_delete ON users;