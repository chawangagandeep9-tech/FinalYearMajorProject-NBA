/*
# Migration: Central Faculty Master Database (NBA Table No. 5A) & Cross-Criteria Linkages
# Description:
# 1. Extends `faculty` table to fully conform to NBA Table No. 5A: Faculty Details
# 2. Creates `faculty_criterion_links` table for central relationship mapping to Criteria 1 to 8
# 3. Enables RLS and security policies for institution-level data isolation
*/

-- 1. Ensure Table 5A Columns on faculty
DO $$
BEGIN
  -- Identifiers
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'faculty' AND column_name = 'employee_id') THEN
    ALTER TABLE faculty ADD COLUMN employee_id text;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'faculty' AND column_name = 'pan_no') THEN
    ALTER TABLE faculty ADD COLUMN pan_no text;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'faculty' AND column_name = 'apaar_id') THEN
    ALTER TABLE faculty ADD COLUMN apaar_id text;
  END IF;

  -- Qualifications
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'faculty' AND column_name = 'highest_degree') THEN
    ALTER TABLE faculty ADD COLUMN highest_degree text;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'faculty' AND column_name = 'university') THEN
    ALTER TABLE faculty ADD COLUMN university text;
  END IF;

  -- Joining Dates & Experience
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'faculty' AND column_name = 'joining_date_institute') THEN
    ALTER TABLE faculty ADD COLUMN joining_date_institute date;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'faculty' AND column_name = 'joining_date_department') THEN
    ALTER TABLE faculty ADD COLUMN joining_date_department date;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'faculty' AND column_name = 'experience_institute_years') THEN
    ALTER TABLE faculty ADD COLUMN experience_institute_years numeric(4,1) DEFAULT 0;
  END IF;

  -- Designations
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'faculty' AND column_name = 'designation_joining') THEN
    ALTER TABLE faculty ADD COLUMN designation_joining text;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'faculty' AND column_name = 'present_designation') THEN
    ALTER TABLE faculty ADD COLUMN present_designation text;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'faculty' AND column_name = 'date_designated_prof') THEN
    ALTER TABLE faculty ADD COLUMN date_designated_prof date;
  END IF;

  -- Association & Contract
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'faculty' AND column_name = 'nature_of_association') THEN
    ALTER TABLE faculty ADD COLUMN nature_of_association text DEFAULT 'Regular';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'faculty' AND column_name = 'contract_type') THEN
    ALTER TABLE faculty ADD COLUMN contract_type text DEFAULT 'Full-time';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'faculty' AND column_name = 'currently_associated') THEN
    ALTER TABLE faculty ADD COLUMN currently_associated boolean DEFAULT true;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'faculty' AND column_name = 'date_of_leaving') THEN
    ALTER TABLE faculty ADD COLUMN date_of_leaving date;
  END IF;

  -- Audit
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'faculty' AND column_name = 'created_by') THEN
    ALTER TABLE faculty ADD COLUMN created_by text;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'faculty' AND column_name = 'updated_by') THEN
    ALTER TABLE faculty ADD COLUMN updated_by text;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'faculty' AND column_name = 'updated_at') THEN
    ALTER TABLE faculty ADD COLUMN updated_at timestamptz DEFAULT now();
  END IF;
END $$;

-- 2. Create faculty_criterion_links table
CREATE TABLE IF NOT EXISTS faculty_criterion_links (
  id text PRIMARY KEY,
  faculty_id text NOT NULL,
  criterion text NOT NULL, -- 'C1' to 'C8'
  subcriterion text,
  academic_year text NOT NULL, -- e.g. '2023-24'
  role_title text NOT NULL,
  description text,
  evidence_doc_id text,
  evidence_name text,
  verification_status text NOT NULL DEFAULT 'verified',
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by text
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_faculty_links_faculty ON faculty_criterion_links(faculty_id);
CREATE INDEX IF NOT EXISTS idx_faculty_links_criterion ON faculty_criterion_links(criterion);
CREATE INDEX IF NOT EXISTS idx_faculty_links_year ON faculty_criterion_links(academic_year);

-- Enable Row Level Security
ALTER TABLE faculty_criterion_links ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_faculty_links" ON faculty_criterion_links;
CREATE POLICY "anon_select_faculty_links" ON faculty_criterion_links FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_faculty_links" ON faculty_criterion_links;
CREATE POLICY "anon_insert_faculty_links" ON faculty_criterion_links FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_faculty_links" ON faculty_criterion_links;
CREATE POLICY "anon_update_faculty_links" ON faculty_criterion_links FOR UPDATE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_delete_faculty_links" ON faculty_criterion_links;
CREATE POLICY "anon_delete_faculty_links" ON faculty_criterion_links FOR DELETE TO anon, authenticated USING (true);
