-- NBA Accreditation Management System - NBA Criteria & Documents Schema
-- Part 4: NBA Criteria, Evidence, Documents, Reports

-- NBA Criteria Table
CREATE TABLE nba_criteria (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  criterion_number INTEGER NOT NULL UNIQUE,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  weightage DECIMAL(5,2),
  max_marks DECIMAL(6,2),
  parent_criterion_id UUID REFERENCES nba_criteria(id) ON DELETE SET NULL,
  is_sub_criterion BOOLEAN DEFAULT false,
  order_index INTEGER,
  status status_type DEFAULT 'active',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- NBA Criteria Configuration per College
CREATE TABLE nba_criteria_config (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  college_id UUID REFERENCES colleges(id) ON DELETE CASCADE,
  criterion_id UUID REFERENCES nba_criteria(id) ON DELETE CASCADE,
  department_id UUID REFERENCES departments(id) ON DELETE CASCADE,
  is_enabled BOOLEAN DEFAULT true,
  weightage DECIMAL(5,2),
  max_marks DECIMAL(6,2),
  target_completion_date DATE,
  assigned_to UUID REFERENCES users(id) ON DELETE SET NULL,
  status status_type DEFAULT 'pending',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(college_id, criterion_id, department_id)
);

-- Documents Table
CREATE TABLE documents (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  college_id UUID REFERENCES colleges(id) ON DELETE CASCADE,
  department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
  uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL,
  file_name VARCHAR(255) NOT NULL,
  original_name VARCHAR(255) NOT NULL,
  file_path TEXT NOT NULL,
  file_size BIGINT,
  file_type VARCHAR(100),
  mime_type VARCHAR(100),
  s3_bucket VARCHAR(100),
  s3_key VARCHAR(255),
  s3_url TEXT,
  document_type VARCHAR(50), -- Evidence, Policy, Report, Certificate, Form
  category VARCHAR(100), -- Faculty, Student, Infrastructure, Placement, etc.
  sub_category VARCHAR(100),
  criterion_id UUID REFERENCES nba_criteria(id) ON DELETE SET NULL,
  tags TEXT[],
  metadata JSONB DEFAULT '{}',
  ocr_text TEXT,
  is_verified BOOLEAN DEFAULT false,
  verified_by UUID REFERENCES users(id),
  verified_at TIMESTAMP WITH TIME ZONE,
  status status_type DEFAULT 'active',
  version INTEGER DEFAULT 1,
  parent_document_id UUID REFERENCES documents(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Document Folders Table
CREATE TABLE document_folders (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  college_id UUID REFERENCES colleges(id) ON DELETE CASCADE,
  department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  parent_folder_id UUID REFERENCES document_folders(id) ON DELETE CASCADE,
  criterion_id UUID REFERENCES nba_criteria(id) ON DELETE SET NULL,
  path VARCHAR(500),
  level INTEGER DEFAULT 0,
  is_system_folder BOOLEAN DEFAULT false,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Evidence Collection Table
CREATE TABLE evidence_collection (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  college_id UUID REFERENCES colleges(id) ON DELETE CASCADE,
  department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
  criterion_id UUID REFERENCES nba_criteria(id) ON DELETE CASCADE,
  academic_year_id UUID REFERENCES academic_years(id) ON DELETE CASCADE,
  evidence_code VARCHAR(50) NOT NULL,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  expected_files TEXT[],
  collected_files TEXT[],
  document_ids UUID[],
  evidence_type VARCHAR(50), -- Document, Image, Video, Link
  source VARCHAR(100), -- Internal, External
  collection_date DATE,
  collected_by UUID REFERENCES users(id),
  is_complete BOOLEAN DEFAULT false,
  completion_percentage DECIMAL(5,2) DEFAULT 0,
  quality_score DECIMAL(5,2),
  remarks TEXT,
  status status_type DEFAULT 'pending',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(college_id, criterion_id, academic_year_id, evidence_code)
);

-- Evidence Approval Workflow Table
CREATE TABLE evidence_approval_workflow (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  evidence_id UUID REFERENCES evidence_collection(id) ON DELETE CASCADE,
  submitted_by UUID REFERENCES users(id) ON DELETE SET NULL,
  submitted_at TIMESTAMP WITH TIME ZONE,
  current_level INTEGER DEFAULT 1,
  total_levels INTEGER DEFAULT 3,
  status VARCHAR(50) DEFAULT 'pending', -- Pending, In Review, Approved, Rejected
  remarks TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Evidence Approval History Table
CREATE TABLE evidence_approval_history (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  workflow_id UUID REFERENCES evidence_approval_workflow(id) ON DELETE CASCADE,
  reviewer_id UUID REFERENCES users(id) ON DELETE SET NULL,
  action VARCHAR(50) NOT NULL, -- Approved, Rejected, Returned, Commented
  level INTEGER,
  comments TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- NBA SAR Reports Table
CREATE TABLE nba_sar_reports (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  college_id UUID REFERENCES colleges(id) ON DELETE CASCADE,
  department_id UUID REFERENCES departments(id) ON DELETE CASCADE,
  academic_year_id UUID REFERENCES academic_years(id) ON DELETE CASCADE,
  report_type VARCHAR(50) NOT NULL, -- SAR, SSR, IIQA, AQAR
  title VARCHAR(255) NOT NULL,
  report_data JSONB DEFAULT '{}',
  generated_by UUID REFERENCES users(id),
  generated_at TIMESTAMP WITH TIME ZONE,
  pdf_url TEXT,
  word_url TEXT,
  excel_url TEXT,
  status status_type DEFAULT 'draft',
  version INTEGER DEFAULT 1,
  ai_generated BOOLEAN DEFAULT false,
  is_final BOOLEAN DEFAULT false,
  submitted BOOLEAN DEFAULT false,
  submission_date DATE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- SAR Section Content Table
CREATE TABLE sar_section_content (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  report_id UUID REFERENCES nba_sar_reports(id) ON DELETE CASCADE,
  criterion_id UUID REFERENCES nba_criteria(id) ON DELETE SET NULL,
  section_title VARCHAR(255) NOT NULL,
  section_content TEXT,
  evidence_ids UUID[],
  word_count INTEGER,
  is_ai_generated BOOLEAN DEFAULT false,
  ai_prompt TEXT,
  last_modified_by UUID REFERENCES users(id),
  last_modified_at TIMESTAMP WITH TIME ZONE,
  review_status VARCHAR(50) DEFAULT 'pending',
  reviewer_comments TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Gap Analysis Table
CREATE TABLE gap_analysis (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  college_id UUID REFERENCES colleges(id) ON DELETE CASCADE,
  department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
  academic_year_id UUID REFERENCES academic_years(id) ON DELETE CASCADE,
  criterion_id UUID REFERENCES nba_criteria(id) ON DELETE CASCADE,
  current_status TEXT,
  expected_status TEXT,
  gap_description TEXT NOT NULL,
  root_cause TEXT,
  impact VARCHAR(50), -- Critical, Major, Minor
  remedial_actions TEXT[],
  priority INTEGER, -- 1-5
  estimated_completion_date DATE,
  responsible_person UUID REFERENCES users(id),
  ai_recommendation TEXT,
  status VARCHAR(50) DEFAULT 'open', -- Open, In Progress, Closed
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Accreditation Readiness Score Table
CREATE TABLE accreditation_readiness (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  college_id UUID REFERENCES colleges(id) ON DELETE CASCADE,
  department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
  academic_year_id UUID REFERENCES academic_years(id) ON DELETE CASCADE,
  overall_score DECIMAL(5,2),
  max_score DECIMAL(6,2) DEFAULT 100,
  readiness_percentage DECIMAL(5,2),
  criterion_scores JSONB DEFAULT '{}',
  ai_prediction DECIMAL(5,2),
  ai_confidence DECIMAL(5,2),
  recommendations TEXT[],
  last_calculated TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes
CREATE INDEX idx_nba_criteria_parent ON nba_criteria(parent_criterion_id);
CREATE INDEX idx_nba_criteria_config_college ON nba_criteria_config(college_id);
CREATE INDEX idx_nba_criteria_config_department ON nba_criteria_config(department_id);
CREATE INDEX idx_documents_college ON documents(college_id);
CREATE INDEX idx_documents_department ON documents(department_id);
CREATE INDEX idx_documents_criterion ON documents(criterion_id);
CREATE INDEX idx_documents_uploader ON documents(uploaded_by);
CREATE INDEX idx_document_folders_college ON document_folders(college_id);
CREATE INDEX idx_document_folders_parent ON document_folders(parent_folder_id);
CREATE INDEX idx_evidence_collection_college ON evidence_collection(college_id);
CREATE INDEX idx_evidence_collection_criterion ON evidence_collection(criterion_id);
CREATE INDEX idx_evidence_approval_evidence ON evidence_approval_workflow(evidence_id);
CREATE INDEX idx_nba_sar_reports_college ON nba_sar_reports(college_id);
CREATE INDEX idx_nba_sar_reports_department ON nba_sar_reports(department_id);
CREATE INDEX idx_gap_analysis_college ON gap_analysis(college_id);
CREATE INDEX idx_accreditation_readiness_college ON accreditation_readiness(college_id);