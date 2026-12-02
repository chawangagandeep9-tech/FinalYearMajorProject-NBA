/*
# NBA Criterion 5 - Faculty Performance Evaluation (100 marks)

## Overview
This migration creates all tables needed for NBA Criterion 5 (Faculty) evaluation,
covering sub-criteria 5.1 through 5.7.1 with official NBA scoring formulas.

## New Tables

### c5_faculty_metrics
Yearly faculty strength data per department for SFR calculation.
- academic_year, department, sanctioned_intake, enrolled_students, total_faculty, adjunct_faculty, visiting_faculty
- Used for 5.1 Student-Faculty Ratio (20 marks)

### c5_faculty_cadre
Cadre distribution (Professor, Associate Professor, Assistant Professor) per department per year.
- academic_year, department, professors, associate_professors, assistant_professors, total_sanctioned
- Used for 5.2 Faculty Cadre Proportion (15 marks)

### c5_faculty_qualification
Qualification distribution (Ph.D, PG, UG) per department per year.
- academic_year, department, phd_count, pg_count, ug_count, total_faculty
- Used for 5.3 Faculty Qualification (20 marks)

### c5_faculty_retention
Retention tracking per batch year - joined, left, retained.
- batch_year, department, joined_count, left_count, retained_count, total_at_start
- Used for 5.4 Faculty Retention (15 marks)

### c5_innovations
Innovations by faculty in teaching and learning.
- id, faculty_name, department, academic_year, innovation_type, title, description, impact, evidence_url
- Used for 5.5 Innovations by Faculty (10 marks)

### c5_fdp_activities
Faculty Development Programs / training / STTPs attended by faculty.
- id, faculty_name, department, academic_year, program_type, title, organizer, duration_days, mode, start_date, end_date, evidence_url
- Used for 5.6 Faculty Development Programs (10 marks)

### c5_research_publications
Academic research - publications by faculty.
- id, faculty_name, department, academic_year, publication_type, title, journal_name, indexed_in, co_authors, doi, publication_date, evidence_url
- Used for 5.7 Research & Development (10 marks)

### c5_research_projects
Sponsored research projects.
- id, faculty_name, department, academic_year, project_title, funding_agency, amount_sanctioned, duration_months, status, evidence_url
- Used for 5.7.1 Academic Research component

### c5_calculation_history
Audit trail of NBA Criterion 5 score calculations.
- criterion_key, total_earned, total_max, sub_scores (jsonb), calculated_by, notes

## Security
- All tables: RLS enabled, single-tenant no-auth (TO anon, authenticated) matching the existing c4_* pattern.
- 4 CRUD policies per table (select, insert, update, delete).
*/

-- 5.1 Student-Faculty Ratio
CREATE TABLE IF NOT EXISTS c5_faculty_metrics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  academic_year text NOT NULL,
  department text NOT NULL DEFAULT 'all',
  sanctioned_intake integer NOT NULL DEFAULT 0,
  enrolled_students integer NOT NULL DEFAULT 0,
  total_faculty integer NOT NULL DEFAULT 0,
  adjunct_faculty integer NOT NULL DEFAULT 0,
  visiting_faculty integer NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  UNIQUE(academic_year, department)
);

-- 5.2 Faculty Cadre
CREATE TABLE IF NOT EXISTS c5_faculty_cadre (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  academic_year text NOT NULL,
  department text NOT NULL DEFAULT 'all',
  professors integer NOT NULL DEFAULT 0,
  associate_professors integer NOT NULL DEFAULT 0,
  assistant_professors integer NOT NULL DEFAULT 0,
  total_sanctioned integer NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  UNIQUE(academic_year, department)
);

-- 5.3 Faculty Qualification
CREATE TABLE IF NOT EXISTS c5_faculty_qualification (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  academic_year text NOT NULL,
  department text NOT NULL DEFAULT 'all',
  phd_count integer NOT NULL DEFAULT 0,
  pg_count integer NOT NULL DEFAULT 0,
  ug_count integer NOT NULL DEFAULT 0,
  total_faculty integer NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  UNIQUE(academic_year, department)
);

-- 5.4 Faculty Retention
CREATE TABLE IF NOT EXISTS c5_faculty_retention (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_year integer NOT NULL,
  department text NOT NULL DEFAULT 'all',
  joined_count integer NOT NULL DEFAULT 0,
  left_count integer NOT NULL DEFAULT 0,
  retained_count integer NOT NULL DEFAULT 0,
  total_at_start integer NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  UNIQUE(batch_year, department)
);

-- 5.5 Innovations by Faculty
CREATE TABLE IF NOT EXISTS c5_innovations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  faculty_name text NOT NULL,
  department text NOT NULL DEFAULT 'all',
  academic_year text NOT NULL,
  innovation_type text NOT NULL DEFAULT 'teaching_method',
  title text NOT NULL,
  description text,
  impact text,
  evidence_url text,
  created_at timestamptz DEFAULT now()
);

-- 5.6 Faculty Development Programs
CREATE TABLE IF NOT EXISTS c5_fdp_activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  faculty_name text NOT NULL,
  department text NOT NULL DEFAULT 'all',
  academic_year text NOT NULL,
  program_type text NOT NULL DEFAULT 'fdp',
  title text NOT NULL,
  organizer text,
  duration_days integer NOT NULL DEFAULT 1,
  mode text NOT NULL DEFAULT 'offline',
  start_date date,
  end_date date,
  evidence_url text,
  created_at timestamptz DEFAULT now()
);

-- 5.7 Research & Development - Publications
CREATE TABLE IF NOT EXISTS c5_research_publications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  faculty_name text NOT NULL,
  department text NOT NULL DEFAULT 'all',
  academic_year text NOT NULL,
  publication_type text NOT NULL DEFAULT 'journal',
  title text NOT NULL,
  journal_name text,
  indexed_in text,
  co_authors integer NOT NULL DEFAULT 0,
  doi text,
  publication_date date,
  evidence_url text,
  created_at timestamptz DEFAULT now()
);

-- 5.7.1 Sponsored Research Projects
CREATE TABLE IF NOT EXISTS c5_research_projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  faculty_name text NOT NULL,
  department text NOT NULL DEFAULT 'all',
  academic_year text NOT NULL,
  project_title text NOT NULL,
  funding_agency text,
  amount_sanctioned numeric(14,2) NOT NULL DEFAULT 0,
  duration_months integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'ongoing',
  evidence_url text,
  created_at timestamptz DEFAULT now()
);

-- Calculation History (reuses pattern from c4)
CREATE TABLE IF NOT EXISTS c5_calculation_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  criterion_key text NOT NULL DEFAULT '5',
  total_earned numeric(6,1) NOT NULL DEFAULT 0,
  total_max integer NOT NULL DEFAULT 100,
  sub_scores jsonb,
  calculated_by text,
  notes text,
  created_at timestamptz DEFAULT now()
);

-- Enable RLS and add policies for all tables
DO $$
DECLARE
  tbl text;
  tables text[] := ARRAY[
    'c5_faculty_metrics', 'c5_faculty_cadre', 'c5_faculty_qualification',
    'c5_faculty_retention', 'c5_innovations', 'c5_fdp_activities',
    'c5_research_publications', 'c5_research_projects', 'c5_calculation_history'
  ];
BEGIN
  FOREACH tbl IN ARRAY tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY;', tbl);

    EXECUTE format('DROP POLICY IF EXISTS "anon_select_%s" ON %I;', tbl, tbl);
    EXECUTE format('CREATE POLICY "anon_select_%s" ON %I FOR SELECT TO anon, authenticated USING (true);', tbl, tbl);

    EXECUTE format('DROP POLICY IF EXISTS "anon_insert_%s" ON %I;', tbl, tbl);
    EXECUTE format('CREATE POLICY "anon_insert_%s" ON %I FOR INSERT TO anon, authenticated WITH CHECK (true);', tbl, tbl);

    EXECUTE format('DROP POLICY IF EXISTS "anon_update_%s" ON %I;', tbl, tbl);
    EXECUTE format('CREATE POLICY "anon_update_%s" ON %I FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);', tbl, tbl);

    EXECUTE format('DROP POLICY IF EXISTS "anon_delete_%s" ON %I;', tbl, tbl);
    EXECUTE format('CREATE POLICY "anon_delete_%s" ON %I FOR DELETE TO anon, authenticated USING (true);', tbl, tbl);
  END LOOP;
END $$;

-- Indexes for frequently queried columns
CREATE INDEX IF NOT EXISTS idx_c5_metrics_year ON c5_faculty_metrics(academic_year);
CREATE INDEX IF NOT EXISTS idx_c5_cadre_year ON c5_faculty_cadre(academic_year);
CREATE INDEX IF NOT EXISTS idx_c5_qual_year ON c5_faculty_qualification(academic_year);
CREATE INDEX IF NOT EXISTS idx_c5_retention_year ON c5_faculty_retention(batch_year);
CREATE INDEX IF NOT EXISTS idx_c5_innovations_year ON c5_innovations(academic_year);
CREATE INDEX IF NOT EXISTS idx_c5_fdp_year ON c5_fdp_activities(academic_year);
CREATE INDEX IF NOT EXISTS idx_c5_publications_year ON c5_research_publications(academic_year);
CREATE INDEX IF NOT EXISTS idx_c5_projects_year ON c5_research_projects(academic_year);
CREATE INDEX IF NOT EXISTS idx_c5_calc_history_created ON c5_calculation_history(created_at DESC);
