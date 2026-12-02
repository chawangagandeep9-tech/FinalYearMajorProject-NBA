/*
# NBA Criterion 4 - Students' Performance Module

## Purpose
Creates a complete, self-contained single-tenant schema for NBA Criterion 4
(Students' Performance). Covers: student management, academic performance,
student progression (placements, higher studies, entrepreneurship), student
achievements, mentoring & support, and evidence management.

All tables use the single-tenant pattern (no user_id, no auth.users FK) matching
the existing `faculty` table from migration 011. RLS policies allow anon +
authenticated full CRUD so the no-auth demo app can read and write.

## New Tables
1. c4_students - Master student/USN database
2. c4_academic_records - Semester-wise academic performance
3. c4_placements - Placement tracking
4. c4_higher_studies - Higher studies tracking
5. c4_entrepreneurship - Entrepreneurship tracking
6. c4_achievements - Student achievements (hackathons, awards, patents, papers)
7. c4_mentor_allocations - Mentor-mentee allocation
8. c4_mentoring_sessions - Mentoring session records
9. c4_remedial_interventions - Remedial/intervention tracking for weak students
10. c4_evidence - Evidence documents for Criterion 4

## Security
- RLS enabled on every table with 4 policies (SELECT/INSERT/UPDATE/DELETE)
  for anon + authenticated, USING(true)/WITH CHECK(true) - single-tenant no-auth.

## Seed Data
- 12 sample students across 3 batches (2020, 2021, 2022) and 3 departments
- Academic records for key students (semesters 1-5)
- Placement records for completed students
- Higher studies, entrepreneurship, achievements, mentoring, remedial, evidence
*/

-- 1. c4_students
CREATE TABLE IF NOT EXISTS c4_students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  usn varchar UNIQUE NOT NULL,
  name text NOT NULL,
  email text,
  phone text,
  gender varchar(10),
  department text NOT NULL,
  batch_year integer NOT NULL,
  current_semester integer NOT NULL,
  section varchar(10),
  category varchar(50),
  admission_number varchar(50),
  status text NOT NULL DEFAULT 'active',
  cgpa numeric(4,2),
  sgpa numeric(4,2),
  backlogs integer NOT NULL DEFAULT 0,
  attendance_percentage numeric(5,2),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE c4_students ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "c4_students_select" ON c4_students;
CREATE POLICY "c4_students_select" ON c4_students FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "c4_students_insert" ON c4_students;
CREATE POLICY "c4_students_insert" ON c4_students FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "c4_students_update" ON c4_students;
CREATE POLICY "c4_students_update" ON c4_students FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "c4_students_delete" ON c4_students;
CREATE POLICY "c4_students_delete" ON c4_students FOR DELETE TO anon, authenticated USING (true);
CREATE INDEX IF NOT EXISTS idx_c4_students_department ON c4_students(department);
CREATE INDEX IF NOT EXISTS idx_c4_students_batch ON c4_students(batch_year);
CREATE INDEX IF NOT EXISTS idx_c4_students_status ON c4_students(status);

-- 2. c4_academic_records
CREATE TABLE IF NOT EXISTS c4_academic_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid REFERENCES c4_students(id) ON DELETE CASCADE,
  semester integer NOT NULL,
  academic_year varchar(20),
  sgpa numeric(4,2),
  cgpa numeric(4,2),
  total_credits integer,
  earned_credits integer,
  backlogs integer DEFAULT 0,
  cleared_backlogs integer DEFAULT 0,
  result varchar(5),
  attendance_percentage numeric(5,2),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE c4_academic_records ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "c4_academic_records_select" ON c4_academic_records;
CREATE POLICY "c4_academic_records_select" ON c4_academic_records FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "c4_academic_records_insert" ON c4_academic_records;
CREATE POLICY "c4_academic_records_insert" ON c4_academic_records FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "c4_academic_records_update" ON c4_academic_records;
CREATE POLICY "c4_academic_records_update" ON c4_academic_records FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "c4_academic_records_delete" ON c4_academic_records;
CREATE POLICY "c4_academic_records_delete" ON c4_academic_records FOR DELETE TO anon, authenticated USING (true);
CREATE INDEX IF NOT EXISTS idx_c4_academic_student ON c4_academic_records(student_id);

-- 3. c4_placements
CREATE TABLE IF NOT EXISTS c4_placements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid REFERENCES c4_students(id) ON DELETE CASCADE,
  company_name text NOT NULL,
  company_type varchar(50),
  designation varchar(100),
  package_lpa numeric(8,2),
  placement_type varchar(50),
  offer_date date,
  status varchar(50) DEFAULT 'placed',
  academic_year varchar(20),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE c4_placements ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "c4_placements_select" ON c4_placements;
CREATE POLICY "c4_placements_select" ON c4_placements FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "c4_placements_insert" ON c4_placements;
CREATE POLICY "c4_placements_insert" ON c4_placements FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "c4_placements_update" ON c4_placements;
CREATE POLICY "c4_placements_update" ON c4_placements FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "c4_placements_delete" ON c4_placements;
CREATE POLICY "c4_placements_delete" ON c4_placements FOR DELETE TO anon, authenticated USING (true);
CREATE INDEX IF NOT EXISTS idx_c4_placements_student ON c4_placements(student_id);
CREATE INDEX IF NOT EXISTS idx_c4_placements_year ON c4_placements(academic_year);

-- 4. c4_higher_studies
CREATE TABLE IF NOT EXISTS c4_higher_studies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid REFERENCES c4_students(id) ON DELETE CASCADE,
  institution_name text NOT NULL,
  country varchar(100),
  program_name varchar(255),
  degree varchar(100),
  entrance_exam varchar(100),
  exam_score numeric(8,2),
  admission_date date,
  academic_year varchar(20),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE c4_higher_studies ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "c4_higher_studies_select" ON c4_higher_studies;
CREATE POLICY "c4_higher_studies_select" ON c4_higher_studies FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "c4_higher_studies_insert" ON c4_higher_studies;
CREATE POLICY "c4_higher_studies_insert" ON c4_higher_studies FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "c4_higher_studies_update" ON c4_higher_studies;
CREATE POLICY "c4_higher_studies_update" ON c4_higher_studies FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "c4_higher_studies_delete" ON c4_higher_studies;
CREATE POLICY "c4_higher_studies_delete" ON c4_higher_studies FOR DELETE TO anon, authenticated USING (true);
CREATE INDEX IF NOT EXISTS idx_c4_higher_studies_student ON c4_higher_studies(student_id);

-- 5. c4_entrepreneurship
CREATE TABLE IF NOT EXISTS c4_entrepreneurship (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid REFERENCES c4_students(id) ON DELETE CASCADE,
  venture_name text NOT NULL,
  description text,
  sector varchar(100),
  funding_amount numeric(12,2),
  funding_source varchar(100),
  start_date date,
  status varchar(50) DEFAULT 'ideation',
  academic_year varchar(20),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE c4_entrepreneurship ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "c4_entrepreneurship_select" ON c4_entrepreneurship;
CREATE POLICY "c4_entrepreneurship_select" ON c4_entrepreneurship FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "c4_entrepreneurship_insert" ON c4_entrepreneurship;
CREATE POLICY "c4_entrepreneurship_insert" ON c4_entrepreneurship FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "c4_entrepreneurship_update" ON c4_entrepreneurship;
CREATE POLICY "c4_entrepreneurship_update" ON c4_entrepreneurship FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "c4_entrepreneurship_delete" ON c4_entrepreneurship;
CREATE POLICY "c4_entrepreneurship_delete" ON c4_entrepreneurship FOR DELETE TO anon, authenticated USING (true);
CREATE INDEX IF NOT EXISTS idx_c4_entrepreneurship_student ON c4_entrepreneurship(student_id);

-- 6. c4_achievements
CREATE TABLE IF NOT EXISTS c4_achievements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid REFERENCES c4_students(id) ON DELETE CASCADE,
  achievement_type varchar(50) NOT NULL,
  title text NOT NULL,
  description text,
  organization varchar(255),
  level varchar(50),
  achievement_date date,
  outcome varchar(50),
  evidence_url text,
  academic_year varchar(20),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE c4_achievements ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "c4_achievements_select" ON c4_achievements;
CREATE POLICY "c4_achievements_select" ON c4_achievements FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "c4_achievements_insert" ON c4_achievements;
CREATE POLICY "c4_achievements_insert" ON c4_achievements FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "c4_achievements_update" ON c4_achievements;
CREATE POLICY "c4_achievements_update" ON c4_achievements FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "c4_achievements_delete" ON c4_achievements;
CREATE POLICY "c4_achievements_delete" ON c4_achievements FOR DELETE TO anon, authenticated USING (true);
CREATE INDEX IF NOT EXISTS idx_c4_achievements_student ON c4_achievements(student_id);
CREATE INDEX IF NOT EXISTS idx_c4_achievements_type ON c4_achievements(achievement_type);

-- 7. c4_mentor_allocations
CREATE TABLE IF NOT EXISTS c4_mentor_allocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mentor_name text NOT NULL,
  mentor_email text,
  mentee_id uuid REFERENCES c4_students(id) ON DELETE CASCADE,
  academic_year varchar(20),
  allocated_date date,
  status varchar(20) DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE c4_mentor_allocations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "c4_mentor_allocations_select" ON c4_mentor_allocations;
CREATE POLICY "c4_mentor_allocations_select" ON c4_mentor_allocations FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "c4_mentor_allocations_insert" ON c4_mentor_allocations;
CREATE POLICY "c4_mentor_allocations_insert" ON c4_mentor_allocations FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "c4_mentor_allocations_update" ON c4_mentor_allocations;
CREATE POLICY "c4_mentor_allocations_update" ON c4_mentor_allocations FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "c4_mentor_allocations_delete" ON c4_mentor_allocations;
CREATE POLICY "c4_mentor_allocations_delete" ON c4_mentor_allocations FOR DELETE TO anon, authenticated USING (true);
CREATE INDEX IF NOT EXISTS idx_c4_mentor_alloc_mentee ON c4_mentor_allocations(mentee_id);

-- 8. c4_mentoring_sessions
CREATE TABLE IF NOT EXISTS c4_mentoring_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  allocation_id uuid REFERENCES c4_mentor_allocations(id) ON DELETE CASCADE,
  session_date date NOT NULL,
  topic varchar(255),
  discussion_summary text,
  action_items text,
  student_feedback text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE c4_mentoring_sessions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "c4_mentoring_sessions_select" ON c4_mentoring_sessions;
CREATE POLICY "c4_mentoring_sessions_select" ON c4_mentoring_sessions FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "c4_mentoring_sessions_insert" ON c4_mentoring_sessions;
CREATE POLICY "c4_mentoring_sessions_insert" ON c4_mentoring_sessions FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "c4_mentoring_sessions_update" ON c4_mentoring_sessions;
CREATE POLICY "c4_mentoring_sessions_update" ON c4_mentoring_sessions FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "c4_mentoring_sessions_delete" ON c4_mentoring_sessions;
CREATE POLICY "c4_mentoring_sessions_delete" ON c4_mentoring_sessions FOR DELETE TO anon, authenticated USING (true);
CREATE INDEX IF NOT EXISTS idx_c4_mentoring_sessions_alloc ON c4_mentoring_sessions(allocation_id);

-- 9. c4_remedial_interventions
CREATE TABLE IF NOT EXISTS c4_remedial_interventions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid REFERENCES c4_students(id) ON DELETE CASCADE,
  intervention_type varchar(50) NOT NULL,
  subject varchar(255),
  reason text,
  start_date date,
  end_date date,
  outcome varchar(50),
  notes text,
  academic_year varchar(20),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE c4_remedial_interventions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "c4_remedial_interventions_select" ON c4_remedial_interventions;
CREATE POLICY "c4_remedial_interventions_select" ON c4_remedial_interventions FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "c4_remedial_interventions_insert" ON c4_remedial_interventions;
CREATE POLICY "c4_remedial_interventions_insert" ON c4_remedial_interventions FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "c4_remedial_interventions_update" ON c4_remedial_interventions;
CREATE POLICY "c4_remedial_interventions_update" ON c4_remedial_interventions FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "c4_remedial_interventions_delete" ON c4_remedial_interventions;
CREATE POLICY "c4_remedial_interventions_delete" ON c4_remedial_interventions FOR DELETE TO anon, authenticated USING (true);
CREATE INDEX IF NOT EXISTS idx_c4_remedial_student ON c4_remedial_interventions(student_id);

-- 10. c4_evidence
CREATE TABLE IF NOT EXISTS c4_evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  evidence_type varchar(20),
  file_name varchar(255),
  file_url text,
  file_size bigint,
  criterion_section varchar(100),
  academic_year varchar(20),
  verification_status varchar(20) DEFAULT 'pending',
  verified_by varchar(255),
  verified_at timestamptz,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE c4_evidence ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "c4_evidence_select" ON c4_evidence;
CREATE POLICY "c4_evidence_select" ON c4_evidence FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "c4_evidence_insert" ON c4_evidence;
CREATE POLICY "c4_evidence_insert" ON c4_evidence FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "c4_evidence_update" ON c4_evidence;
CREATE POLICY "c4_evidence_update" ON c4_evidence FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "c4_evidence_delete" ON c4_evidence;
CREATE POLICY "c4_evidence_delete" ON c4_evidence FOR DELETE TO anon, authenticated USING (true);
CREATE INDEX IF NOT EXISTS idx_c4_evidence_status ON c4_evidence(verification_status);
CREATE INDEX IF NOT EXISTS idx_c4_evidence_section ON c4_evidence(criterion_section);


-- ============ STRICT NO-DEMO-DATA POLICY ============
-- All schema tables, indexes, relationships, and RLS policies are created above.
-- Institutional business records must be imported or entered by authorized users.
