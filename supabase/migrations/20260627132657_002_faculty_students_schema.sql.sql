-- NBA Accreditation Management System - Faculty & Student Schema
-- Part 2: Faculty Details, Student Details, Qualifications

-- Faculty Details Table
CREATE TABLE faculty_details (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE UNIQUE,
  college_id UUID REFERENCES colleges(id) ON DELETE CASCADE,
  department_id UUID REFERENCES departments(id) ON DELETE CASCADE,
  employee_code VARCHAR(50) UNIQUE NOT NULL,
  joining_date DATE NOT NULL,
  designation VARCHAR(100) NOT NULL,
  employment_type VARCHAR(50), -- Regular, Contract, Adjunct, Guest
  pay_scale VARCHAR(100),
  basic_pay DECIMAL(12,2),
  gross_pay DECIMAL(12,2),
  pan_number VARCHAR(20),
  aadhaar_number VARCHAR(20),
  pf_number VARCHAR(50),
  teaching_experience_years DECIMAL(4,1),
  industry_experience_years DECIMAL(4,1),
  research_experience_years DECIMAL(4,1),
  total_experience_years DECIMAL(4,1),
  specialization VARCHAR(255),
  research_interests TEXT,
  orcid_id VARCHAR(50),
  google_scholar_id VARCHAR(100),
  scopus_id VARCHAR(100),
  researchgate_profile VARCHAR(100),
  api_score DECIMAL(6,2),
  api_last_calculated DATE,
  api_approved BOOLEAN DEFAULT false,
  achievements TEXT[],
  awards TEXT[],
  responsibilities TEXT[],
  status status_type DEFAULT 'active',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Faculty Qualifications Table
CREATE TABLE faculty_qualifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  faculty_id UUID REFERENCES faculty_details(id) ON DELETE CASCADE,
  degree VARCHAR(100) NOT NULL, -- B.E, M.Tech, PhD, etc.
  branch VARCHAR(100),
  institution VARCHAR(255) NOT NULL,
  university VARCHAR(255),
  passing_year INTEGER NOT NULL,
  percentage DECIMAL(5,2),
  cgpa DECIMAL(4,2),
  grade VARCHAR(10),
  is_highest BOOLEAN DEFAULT false,
  document_url TEXT,
  verified BOOLEAN DEFAULT false,
  verified_by UUID REFERENCES users(id),
  verified_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Publications Table
CREATE TABLE publications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  faculty_id UUID REFERENCES faculty_details(id) ON DELETE CASCADE,
  title VARCHAR(500) NOT NULL,
  authors TEXT[] NOT NULL,
  journal_name VARCHAR(255),
  conference_name VARCHAR(255),
  publisher VARCHAR(255),
  publication_type VARCHAR(50), -- Journal, Conference, Book, Book Chapter
  indexing VARCHAR(50), -- SCI, SCIE, Scopus, Web of Science, UGC
  impact_factor DECIMAL(6,3),
  citation_count INTEGER DEFAULT 0,
  h_index INTEGER,
  volume VARCHAR(50),
  issue VARCHAR(50),
  pages VARCHAR(50),
  publication_date DATE,
  doi VARCHAR(100),
  isbn VARCHAR(50),
  issn VARCHAR(50),
  abstract TEXT,
  keywords TEXT[],
  document_url TEXT,
  is_collaborative BOOLEAN DEFAULT false,
  peer_reviewed BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Patents Table
CREATE TABLE patents (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  faculty_id UUID REFERENCES faculty_details(id) ON DELETE CASCADE,
  title VARCHAR(500) NOT NULL,
  patent_number VARCHAR(100),
  application_number VARCHAR(100),
  patent_office VARCHAR(100),
  patent_type VARCHAR(50), -- Design, Utility, Plant
  status VARCHAR(50), -- Filed, Published, Granted, Expired
  filing_date DATE,
  publication_date DATE,
  grant_date DATE,
  expiry_date DATE,
  inventors TEXT[],
  assignee VARCHAR(255),
  abstract TEXT,
  document_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Consultancy Projects Table
CREATE TABLE consultancy_projects (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  faculty_id UUID REFERENCES faculty_details(id) ON DELETE CASCADE,
  college_id UUID REFERENCES colleges(id) ON DELETE CASCADE,
  title VARCHAR(500) NOT NULL,
  client_organization VARCHAR(255) NOT NULL,
  client_type VARCHAR(50), -- Industry, Government, NGO
  project_value DECIMAL(15,2),
  revenue_to_institute DECIMAL(15,2),
  start_date DATE,
  end_date DATE,
  status VARCHAR(50), -- Ongoing, Completed, Cancelled
  description TEXT,
  deliverables TEXT,
  document_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Grants Table
CREATE TABLE grants (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  faculty_id UUID REFERENCES faculty_details(id) ON DELETE CASCADE,
  college_id UUID REFERENCES colleges(id) ON DELETE CASCADE,
  project_title VARCHAR(500) NOT NULL,
  funding_agency VARCHAR(255) NOT NULL,
  scheme VARCHAR(100),
  grant_type VARCHAR(50), -- Research, Development, Infrastructure
  sanctioned_amount DECIMAL(15,2),
  received_amount DECIMAL(15,2),
  utilized_amount DECIMAL(15,2),
  start_date DATE,
  end_date DATE,
  duration_months INTEGER,
  status VARCHAR(50), -- Applied, Sanctioned, Ongoing, Completed, Rejected
  project_code VARCHAR(100),
  pi_id UUID REFERENCES faculty_details(id), -- Principal Investigator
  co_pi_ids UUID[],
  document_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- FDP/STTP Records Table
CREATE TABLE fdp_sttp_records (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  faculty_id UUID REFERENCES faculty_details(id) ON DELETE CASCADE,
  program_type VARCHAR(50) NOT NULL, -- FDP, STTP, Workshop, Seminar
  title VARCHAR(500) NOT NULL,
  organizer VARCHAR(255) NOT NULL,
  venue VARCHAR(255),
  mode VARCHAR(50), -- Online, Offline, Hybrid
  duration_days INTEGER,
  start_date DATE,
  end_date DATE,
  funding_source VARCHAR(100),
  funding_amount DECIMAL(10,2),
  certificate_url TEXT,
  credit_points DECIMAL(4,1),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Faculty Certifications Table
CREATE TABLE faculty_certifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  faculty_id UUID REFERENCES faculty_details(id) ON DELETE CASCADE,
  certification_name VARCHAR(255) NOT NULL,
  issuing_organization VARCHAR(255) NOT NULL,
  certificate_id VARCHAR(100),
  issue_date DATE,
  expiry_date DATE,
  credential_url TEXT,
  document_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Student Details Table
CREATE TABLE student_details (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE UNIQUE,
  college_id UUID REFERENCES colleges(id) ON DELETE CASCADE,
  department_id UUID REFERENCES departments(id) ON DELETE CASCADE,
  program_id UUID REFERENCES programs(id) ON DELETE CASCADE,
  admission_number VARCHAR(50) UNIQUE NOT NULL,
  registration_number VARCHAR(50),
  admission_date DATE,
  admission_quota VARCHAR(50), -- Merit, Management, NRI, Lateral
  admission_type VARCHAR(50), -- Regular, Lateral
  batch_year INTEGER NOT NULL,
  current_semester INTEGER NOT NULL,
  section VARCHAR(10),
  academic_status VARCHAR(50) DEFAULT 'active', -- Active, Detained, Discontinued, Completed
  cgpa DECIMAL(4,2),
  sgpa DECIMAL(4,2),
  total_credits INTEGER,
  earned_credits INTEGER,
  backlogs INTEGER DEFAULT 0,
  father_name VARCHAR(100),
  father_occupation VARCHAR(100),
  father_phone VARCHAR(20),
  father_email VARCHAR(100),
  mother_name VARCHAR(100),
  mother_occupation VARCHAR(100),
  mother_phone VARCHAR(20),
  mother_email VARCHAR(100),
  guardian_name VARCHAR(100),
  guardian_phone VARCHAR(20),
  guardian_email VARCHAR(100),
  annual_family_income DECIMAL(12,2),
  category VARCHAR(50), -- General, OBC, SC, ST, EWS
  sub_category VARCHAR(50),
  physically_challenged BOOLEAN DEFAULT false,
  scholarship_type VARCHAR(100),
  hostel BOOLEAN DEFAULT false,
  bus_route VARCHAR(50),
  achievements TEXT[],
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Student Academic Records Table
CREATE TABLE student_academic_records (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_id UUID REFERENCES student_details(id) ON DELETE CASCADE,
  semester_id UUID REFERENCES semesters(id) ON DELETE CASCADE,
  semester_number INTEGER NOT NULL,
  sgpa DECIMAL(4,2),
  cgpa DECIMAL(4,2),
  total_credits INTEGER,
  earned_credits INTEGER,
  backlogs INTEGER DEFAULT 0,
  cleared_backlogs INTEGER DEFAULT 0,
  rank_in_class INTEGER,
  rank_in_department INTEGER,
  attendance_percentage DECIMAL(5,2),
  result_date DATE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Student Internships Table
CREATE TABLE student_internships (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_id UUID REFERENCES student_details(id) ON DELETE CASCADE,
  company_name VARCHAR(255) NOT NULL,
  company_type VARCHAR(50), -- Startup, MNC, SME, Government
  position VARCHAR(100),
  stipend DECIMAL(10,2),
  location VARCHAR(100),
  mode VARCHAR(50), -- Online, Offline
  start_date DATE,
  end_date DATE,
  duration_weeks INTEGER,
  project_title VARCHAR(255),
  mentor_name VARCHAR(100),
  mentor_email VARCHAR(100),
  certificate_url TEXT,
  report_url TEXT,
  feedback TEXT,
  status VARCHAR(50) DEFAULT 'completed',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Student Placements Table
CREATE TABLE student_placements (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_id UUID REFERENCES student_details(id) ON DELETE CASCADE,
  company_name VARCHAR(255) NOT NULL,
  company_type VARCHAR(50),
  designation VARCHAR(100),
  job_location VARCHAR(100),
  package_lpa DECIMAL(8,2),
  placement_type VARCHAR(50), -- On-Campus, Off-Campus, PPO
  offer_date DATE,
  joining_date DATE,
  offer_letter_url TEXT,
  status VARCHAR(50) DEFAULT 'placed', -- Placed, Accepted, Joined, Declined
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Student Higher Studies Table
CREATE TABLE student_higher_studies (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_id UUID REFERENCES student_details(id) ON DELETE CASCADE,
  institution_name VARCHAR(255) NOT NULL,
  country VARCHAR(100),
  program_name VARCHAR(255),
  degree VARCHAR(100),
  entrance_exam VARCHAR(100), -- GATE, GRE, GMAT, CAT
  exam_score DECIMAL(8,2),
  admission_date DATE,
  scholarship_amount DECIMAL(12,2),
  document_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Student Exit Surveys Table
CREATE TABLE student_exit_surveys (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_id UUID REFERENCES student_details(id) ON DELETE CASCADE,
  survey_date DATE NOT NULL,
  overall_satisfaction INTEGER, -- 1-5
  teaching_quality INTEGER,
  infrastructure INTEGER,
  laboratory_facilities INTEGER,
  library_facilities INTEGER,
  placement_assistance INTEGER,
  industry_exposure INTEGER,
  soft_skills_training INTEGER,
  career_guidance INTEGER,
  extra_curricular INTEGER,
  feedback TEXT,
  suggestions TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes
CREATE INDEX idx_faculty_details_user ON faculty_details(user_id);
CREATE INDEX idx_faculty_details_college ON faculty_details(college_id);
CREATE INDEX idx_faculty_details_department ON faculty_details(department_id);
CREATE INDEX idx_faculty_qualifications_faculty ON faculty_qualifications(faculty_id);
CREATE INDEX idx_publications_faculty ON publications(faculty_id);
CREATE INDEX idx_patents_faculty ON patents(faculty_id);
CREATE INDEX idx_consultancy_faculty ON consultancy_projects(faculty_id);
CREATE INDEX idx_grants_faculty ON grants(faculty_id);
CREATE INDEX idx_fdp_faculty ON fdp_sttp_records(faculty_id);
CREATE INDEX idx_certifications_faculty ON faculty_certifications(faculty_id);
CREATE INDEX idx_student_details_user ON student_details(user_id);
CREATE INDEX idx_student_details_college ON student_details(college_id);
CREATE INDEX idx_student_details_department ON student_details(department_id);
CREATE INDEX idx_student_details_program ON student_details(program_id);
CREATE INDEX idx_student_academic_student ON student_academic_records(student_id);
CREATE INDEX idx_student_internships_student ON student_internships(student_id);
CREATE INDEX idx_student_placements_student ON student_placements(student_id);
CREATE INDEX idx_student_higher_studies_student ON student_higher_studies(student_id);