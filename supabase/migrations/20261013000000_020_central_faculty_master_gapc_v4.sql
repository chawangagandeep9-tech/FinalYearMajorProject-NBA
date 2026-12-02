/*
# Migration: Central Faculty Master Database (GAPC V4.0 Tier-II) & 9-Criteria Architecture
# Description:
# Creates the 9 core database tables for AccrediSaaS Central Faculty Master:
# 1. faculty_master
# 2. faculty_qualifications
# 3. faculty_experience
# 4. faculty_appointments
# 5. faculty_documents
# 6. faculty_contributions
# 7. faculty_criterion_mapping
# 8. criterion_evidence_mapping
# 9. faculty_activity_records
*/

-- 1. faculty_master: Central Table 5A Master
CREATE TABLE IF NOT EXISTS faculty_master (
  id text PRIMARY KEY,
  faculty_id text UNIQUE NOT NULL, -- Unique Institutional Employee/Faculty Code (e.g. FAC-2024-001)
  name text NOT NULL,
  email text UNIQUE NOT NULL,
  phone text,
  pan_no text, -- Masked in non-privileged views
  apaar_id text,
  highest_degree text NOT NULL,
  university text NOT NULL,
  specialization text NOT NULL,
  joining_date_institute date NOT NULL,
  joining_date_department date,
  experience_institute_years numeric(5,2) DEFAULT 0,
  total_teaching_experience numeric(5,2) DEFAULT 0,
  total_industry_experience numeric(5,2) DEFAULT 0,
  designation_joining text NOT NULL,
  present_designation text NOT NULL,
  date_designated_prof date,
  nature_of_association text NOT NULL DEFAULT 'Regular', -- Regular, Contract, Ad Hoc
  contract_type text DEFAULT 'Full-time', -- Full-time, Part-time, Hourly, N/A
  currently_associated boolean NOT NULL DEFAULT true,
  date_of_leaving date,
  department text NOT NULL DEFAULT 'Computer Science',
  department_id text,
  institution_id text,
  status text NOT NULL DEFAULT 'active', -- active, on_leave, inactive, left, archived
  publications_count integer DEFAULT 0,
  patents_count integer DEFAULT 0,
  projects_count integer DEFAULT 0,
  api_score numeric(6,2) DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by text,
  updated_by text
);

CREATE INDEX IF NOT EXISTS idx_faculty_master_fac_id ON faculty_master(faculty_id);
CREATE INDEX IF NOT EXISTS idx_faculty_master_dept ON faculty_master(department);
CREATE INDEX IF NOT EXISTS idx_faculty_master_status ON faculty_master(status);

-- 2. faculty_qualifications: Additional Qualification Records
CREATE TABLE IF NOT EXISTS faculty_qualifications (
  id text PRIMARY KEY,
  faculty_id text NOT NULL REFERENCES faculty_master(id) ON DELETE CASCADE,
  degree_level text NOT NULL, -- Ph.D, Post-Doc, Master, Bachelor, Diploma, Certification
  degree_name text NOT NULL, -- e.g. Ph.D in Computer Science & Engineering
  university_board text NOT NULL,
  specialization text,
  year_of_passing integer,
  percentage_or_cgpa text,
  class_division text,
  certificate_doc_id text,
  is_highest_degree boolean DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_faculty_qual_faculty ON faculty_qualifications(faculty_id);

-- 3. faculty_experience: Academic, Research & Industry Experience
CREATE TABLE IF NOT EXISTS faculty_experience (
  id text PRIMARY KEY,
  faculty_id text NOT NULL REFERENCES faculty_master(id) ON DELETE CASCADE,
  organization text NOT NULL,
  designation text NOT NULL,
  experience_type text NOT NULL DEFAULT 'Teaching', -- Teaching, Industry, Research
  from_date date NOT NULL,
  to_date date,
  years numeric(4,1) NOT NULL DEFAULT 0,
  roles_responsibilities text,
  document_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_faculty_exp_faculty ON faculty_experience(faculty_id);

-- 4. faculty_appointments: Designation & Cadre Progression History
CREATE TABLE IF NOT EXISTS faculty_appointments (
  id text PRIMARY KEY,
  faculty_id text NOT NULL REFERENCES faculty_master(id) ON DELETE CASCADE,
  designation text NOT NULL,
  cadre text NOT NULL, -- Professor, Associate Professor, Assistant Professor, Lecturer
  order_no text,
  order_date date,
  effective_date date NOT NULL,
  nature_of_association text NOT NULL DEFAULT 'Regular',
  pay_scale_or_level text,
  document_id text,
  is_current boolean DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_faculty_app_faculty ON faculty_appointments(faculty_id);

-- 5. faculty_documents: Supporting Documents Vault (Reusable across C1–C9)
CREATE TABLE IF NOT EXISTS faculty_documents (
  id text PRIMARY KEY,
  faculty_id text NOT NULL REFERENCES faculty_master(id) ON DELETE CASCADE,
  document_title text NOT NULL,
  document_type text NOT NULL, -- Joining Order, Degree Certificate, Promotion Order, etc.
  file_url text NOT NULL,
  file_size integer,
  mime_type text,
  academic_year text NOT NULL DEFAULT '2023-24',
  is_verified boolean DEFAULT false,
  verified_by text,
  verified_at timestamptz,
  tags text[] DEFAULT '{}',
  reusable_criteria text[] DEFAULT '{}', -- e.g. {'C1', 'C5', 'C6'}
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_faculty_docs_faculty ON faculty_documents(faculty_id);
CREATE INDEX IF NOT EXISTS idx_faculty_docs_type ON faculty_documents(document_type);

-- 6. faculty_contributions: Research, Publications, Patents, FDPs & Consultancy
CREATE TABLE IF NOT EXISTS faculty_contributions (
  id text PRIMARY KEY,
  faculty_id text NOT NULL REFERENCES faculty_master(id) ON DELETE CASCADE,
  category text NOT NULL, -- Journal (SCI/Scopus), Conference, Patent, Sponsored Research, Consultancy, FDP Attended, FDP Organized
  title text NOT NULL,
  description text,
  role text, -- Principal Investigator, First Author, Coordinator, Co-PI
  academic_year text NOT NULL DEFAULT '2023-24',
  event_or_publication_date date,
  indexing_or_agency text, -- Scopus, Web of Science, DST-SERB, AICTE
  sanctioned_amount_inr numeric(12,2) DEFAULT 0,
  document_id text,
  status text NOT NULL DEFAULT 'Approved', -- Approved, Pending, Draft
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_faculty_contrib_faculty ON faculty_contributions(faculty_id);
CREATE INDEX IF NOT EXISTS idx_faculty_contrib_cat ON faculty_contributions(category);

-- 7. faculty_criterion_mapping: Many-to-Many Faculty <-> Criteria (C1 to C9)
CREATE TABLE IF NOT EXISTS faculty_criterion_mapping (
  id text PRIMARY KEY,
  faculty_id text NOT NULL REFERENCES faculty_master(id) ON DELETE CASCADE,
  criterion_code text NOT NULL, -- C1 through C9
  sub_criterion text, -- e.g. 1.1, 2.3, 3.2, 5.1, 6.2, 7.1, 8.2, 9.1
  academic_year text NOT NULL DEFAULT '2023-24',
  role_title text NOT NULL,
  responsibility_scope text DEFAULT 'Member', -- Lead, Coordinator, Member, Evaluator
  mapping_type text NOT NULL DEFAULT 'automatic', -- automatic, manual
  sync_trigger text, -- auto_course_allocation, auto_research_grant, manual_assignment
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_faculty_map_faculty ON faculty_criterion_mapping(faculty_id);
CREATE INDEX IF NOT EXISTS idx_faculty_map_crit ON faculty_criterion_mapping(criterion_code);
CREATE INDEX IF NOT EXISTS idx_faculty_map_year ON faculty_criterion_mapping(academic_year);

-- 8. criterion_evidence_mapping: Cross-Criteria Evidence Links
CREATE TABLE IF NOT EXISTS criterion_evidence_mapping (
  id text PRIMARY KEY,
  faculty_id text NOT NULL REFERENCES faculty_master(id) ON DELETE CASCADE,
  criterion_code text NOT NULL, -- C1 to C9
  sub_criterion text,
  academic_year text NOT NULL DEFAULT '2023-24',
  document_id text NOT NULL REFERENCES faculty_documents(id) ON DELETE CASCADE,
  evidence_tag text NOT NULL,
  verification_status text NOT NULL DEFAULT 'verified', -- verified, pending, flagged, rejected
  verified_by text,
  verified_at timestamptz,
  remarks text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_crit_evidence_crit ON criterion_evidence_mapping(criterion_code);
CREATE INDEX IF NOT EXISTS idx_crit_evidence_doc ON criterion_evidence_mapping(document_id);

-- 9. faculty_activity_records: Criterion-wise Activity Log
CREATE TABLE IF NOT EXISTS faculty_activity_records (
  id text PRIMARY KEY,
  faculty_id text NOT NULL REFERENCES faculty_master(id) ON DELETE CASCADE,
  criterion_code text NOT NULL, -- C1 to C9
  activity_type text NOT NULL,
  activity_title text NOT NULL,
  description text,
  date_conducted date NOT NULL,
  academic_year text NOT NULL DEFAULT '2023-24',
  impact_metrics text,
  outcome text,
  document_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_faculty_act_faculty ON faculty_activity_records(faculty_id);
CREATE INDEX IF NOT EXISTS idx_faculty_act_crit ON faculty_activity_records(criterion_code);

-- Enable RLS on all 9 tables
ALTER TABLE faculty_master ENABLE ROW LEVEL SECURITY;
ALTER TABLE faculty_qualifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE faculty_experience ENABLE ROW LEVEL SECURITY;
ALTER TABLE faculty_appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE faculty_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE faculty_contributions ENABLE ROW LEVEL SECURITY;
ALTER TABLE faculty_criterion_mapping ENABLE ROW LEVEL SECURITY;
ALTER TABLE criterion_evidence_mapping ENABLE ROW LEVEL SECURITY;
ALTER TABLE faculty_activity_records ENABLE ROW LEVEL SECURITY;

-- Permissive policies for authenticated and anon app access
DO $$
DECLARE
  tbl text;
  tbls text[] := ARRAY[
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
BEGIN
  FOREACH tbl IN ARRAY tbls LOOP
    EXECUTE format('DROP POLICY IF EXISTS "anon_select_%s" ON %I;', tbl, tbl);
    EXECUTE format('CREATE POLICY "anon_select_%s" ON %I FOR SELECT TO anon, authenticated USING (true);', tbl, tbl);

    EXECUTE format('DROP POLICY IF EXISTS "anon_insert_%s" ON %I;', tbl, tbl);
    EXECUTE format('CREATE POLICY "anon_insert_%s" ON %I FOR INSERT TO anon, authenticated WITH CHECK (true);', tbl, tbl);

    EXECUTE format('DROP POLICY IF EXISTS "anon_update_%s" ON %I;', tbl, tbl);
    EXECUTE format('CREATE POLICY "anon_update_%s" ON %I FOR UPDATE TO anon, authenticated USING (true);', tbl, tbl);

    EXECUTE format('DROP POLICY IF EXISTS "anon_delete_%s" ON %I;', tbl, tbl);
    EXECUTE format('CREATE POLICY "anon_delete_%s" ON %I FOR DELETE TO anon, authenticated USING (true);', tbl, tbl);
  END LOOP;
END $$;

