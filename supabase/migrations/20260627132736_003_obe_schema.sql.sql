-- NBA Accreditation Management System - OBE Schema
-- Part 3: Program Outcomes, Course Outcomes, Attainments

-- Program Outcomes (PO) Table
CREATE TABLE program_outcomes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  program_id UUID REFERENCES programs(id) ON DELETE CASCADE,
  college_id UUID REFERENCES colleges(id) ON DELETE CASCADE,
  po_number VARCHAR(10) NOT NULL, -- PO1, PO2, etc.
  code VARCHAR(20) NOT NULL,
  title VARCHAR(255) NOT NULL,
  description TEXT NOT NULL,
  blooms_level VARCHAR(50), -- Remember, Understand, Apply, Analyze, Evaluate, Create
  graduate_attribute VARCHAR(255),
  nba_criterion VARCHAR(10), -- Which NBA criterion this PO relates to
  target_attainment DECIMAL(5,2) DEFAULT 70.00,
  current_attainment DECIMAL(5,2),
  status status_type DEFAULT 'active',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(program_id, po_number)
);

-- Program Specific Outcomes (PSO) Table
CREATE TABLE program_specific_outcomes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  program_id UUID REFERENCES programs(id) ON DELETE CASCADE,
  college_id UUID REFERENCES colleges(id) ON DELETE CASCADE,
  pso_number VARCHAR(10) NOT NULL, -- PSO1, PSO2, etc.
  code VARCHAR(20) NOT NULL,
  title VARCHAR(255) NOT NULL,
  description TEXT NOT NULL,
  blooms_level VARCHAR(50),
  target_attainment DECIMAL(5,2) DEFAULT 70.00,
  current_attainment DECIMAL(5,2),
  status status_type DEFAULT 'active',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(program_id, pso_number)
);

-- Subjects Table
CREATE TABLE subjects (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  college_id UUID REFERENCES colleges(id) ON DELETE CASCADE,
  department_id UUID REFERENCES departments(id) ON DELETE CASCADE,
  program_id UUID REFERENCES programs(id) ON DELETE CASCADE,
  subject_code VARCHAR(20) NOT NULL,
  subject_name VARCHAR(255) NOT NULL,
  short_name VARCHAR(50),
  semester INTEGER NOT NULL,
  credits INTEGER NOT NULL,
  theory_hours INTEGER,
  lab_hours INTEGER,
  tutorial_hours INTEGER,
  total_hours INTEGER,
  subject_type VARCHAR(50), -- Core, Elective, Lab, Theory
  elective_type VARCHAR(50), -- Department, Open, Professional
  prerequisite VARCHAR(100),
  is_nba_assessed BOOLEAN DEFAULT true,
  status status_type DEFAULT 'active',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(college_id, subject_code)
);

-- Courses Table (Subject instances per semester)
CREATE TABLE courses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  subject_id UUID REFERENCES subjects(id) ON DELETE CASCADE,
  semester_id UUID REFERENCES semesters(id) ON DELETE CASCADE,
  faculty_id UUID REFERENCES faculty_details(id) ON DELETE SET NULL,
  section VARCHAR(10),
  batch VARCHAR(20),
  max_students INTEGER,
  enrolled_students INTEGER DEFAULT 0,
  status status_type DEFAULT 'active',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Course Outcomes (CO) Table
CREATE TABLE course_outcomes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  subject_id UUID REFERENCES subjects(id) ON DELETE CASCADE,
  college_id UUID REFERENCES colleges(id) ON DELETE CASCADE,
  co_number VARCHAR(10) NOT NULL, -- CO1, CO2, etc.
  code VARCHAR(20) NOT NULL,
  description TEXT NOT NULL,
  blooms_level VARCHAR(50) NOT NULL, -- Remember, Understand, Apply, Analyze, Evaluate, Create
  blooms_verb VARCHAR(50), -- Define, Explain, Analyze, etc.
  assessment_method TEXT,
  weightage DECIMAL(5,2) DEFAULT 100.00,
  target_attainment DECIMAL(5,2) DEFAULT 70.00,
  direct_attainment DECIMAL(5,2),
  indirect_attainment DECIMAL(5,2),
  total_attainment DECIMAL(5,2),
  attainment_status VARCHAR(50), -- Attained, Not Attained, Partial
  status status_type DEFAULT 'active',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(subject_id, co_number)
);

-- CO-PO Mapping Table
CREATE TABLE co_po_mapping (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  co_id UUID REFERENCES course_outcomes(id) ON DELETE CASCADE,
  po_id UUID REFERENCES program_outcomes(id) ON DELETE CASCADE,
  correlation_strength INTEGER NOT NULL, -- 1 (Low), 2 (Medium), 3 (High)
  justification TEXT,
  attainment_calculated DECIMAL(5,2),
  status status_type DEFAULT 'active',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(co_id, po_id)
);

-- CO-PSO Mapping Table
CREATE TABLE co_pso_mapping (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  co_id UUID REFERENCES course_outcomes(id) ON DELETE CASCADE,
  pso_id UUID REFERENCES program_specific_outcomes(id) ON DELETE CASCADE,
  correlation_strength INTEGER NOT NULL,
  justification TEXT,
  attainment_calculated DECIMAL(5,2),
  status status_type DEFAULT 'active',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(co_id, pso_id)
);

-- Assessment Methods Table
CREATE TABLE assessment_methods (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  subject_id UUID REFERENCES subjects(id) ON DELETE CASCADE,
  assessment_type VARCHAR(100) NOT NULL, -- Internal, External, Assignment, Quiz, Lab, Project
  assessment_name VARCHAR(255) NOT NULL,
  max_marks DECIMAL(6,2) NOT NULL,
  passing_marks DECIMAL(6,2),
  weightage DECIMAL(5,2),
  co_ids UUID[], -- COs being assessed
  status status_type DEFAULT 'active',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Student Assessments Table
CREATE TABLE student_assessments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_id UUID REFERENCES student_details(id) ON DELETE CASCADE,
  course_id UUID REFERENCES courses(id) ON DELETE CASCADE,
  assessment_id UUID REFERENCES assessment_methods(id) ON DELETE CASCADE,
  co_id UUID REFERENCES course_outcomes(id) ON DELETE CASCADE,
  semester_id UUID REFERENCES semesters(id) ON DELETE CASCADE,
  max_marks DECIMAL(6,2) NOT NULL,
  obtained_marks DECIMAL(6,2),
  percentage DECIMAL(5,2),
  is_pass BOOLEAN,
  exam_date DATE,
  uploaded_by UUID REFERENCES users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- CO Attainments Table (Aggregated)
CREATE TABLE co_attainments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  co_id UUID REFERENCES course_outcomes(id) ON DELETE CASCADE,
  semester_id UUID REFERENCES semesters(id) ON DELETE CASCADE,
  course_id UUID REFERENCES courses(id) ON DELETE CASCADE,
  total_students INTEGER,
  students_attained INTEGER,
  students_not_attained INTEGER,
  direct_average DECIMAL(5,2),
  direct_attainment_percentage DECIMAL(5,2),
  indirect_average DECIMAL(5,2),
  indirect_attainment_percentage DECIMAL(5,2),
  final_attainment DECIMAL(5,2),
  target_met BOOLEAN DEFAULT false,
  gap_analysis TEXT,
  improvement_actions TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(co_id, semester_id, course_id)
);

-- PO Attainments Table
CREATE TABLE po_attainments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  po_id UUID REFERENCES program_outcomes(id) ON DELETE CASCADE,
  program_id UUID REFERENCES programs(id) ON DELETE CASCADE,
  academic_year_id UUID REFERENCES academic_years(id) ON DELETE CASCADE,
  total_courses INTEGER,
  courses_attained INTEGER,
  direct_average DECIMAL(5,2),
  indirect_average DECIMAL(5,2),
  final_attainment DECIMAL(5,2),
  target_met BOOLEAN DEFAULT false,
  gap_analysis TEXT,
  improvement_actions TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(po_id, academic_year_id)
);

-- PSO Attainments Table
CREATE TABLE pso_attainments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  pso_id UUID REFERENCES program_specific_outcomes(id) ON DELETE CASCADE,
  program_id UUID REFERENCES programs(id) ON DELETE CASCADE,
  academic_year_id UUID REFERENCES academic_years(id) ON DELETE CASCADE,
  total_courses INTEGER,
  courses_attained INTEGER,
  final_attainment DECIMAL(5,2),
  target_met BOOLEAN DEFAULT false,
  gap_analysis TEXT,
  improvement_actions TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(pso_id, academic_year_id)
);

-- Exit Survey Questions Table
CREATE TABLE exit_survey_questions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  college_id UUID REFERENCES colleges(id) ON DELETE CASCADE,
  question_text TEXT NOT NULL,
  question_type VARCHAR(50) NOT NULL, -- Likert, Multiple Choice, Open
  options TEXT[],
  related_co_id UUID REFERENCES course_outcomes(id) ON DELETE SET NULL,
  related_po_id UUID REFERENCES program_outcomes(id) ON DELETE SET NULL,
  related_pso_id UUID REFERENCES program_specific_outcomes(id) ON DELETE SET NULL,
  weightage DECIMAL(5,2) DEFAULT 1.00,
  order_index INTEGER,
  active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- CO Exit Survey Responses Table
CREATE TABLE co_exit_survey_responses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_id UUID REFERENCES student_details(id) ON DELETE CASCADE,
  subject_id UUID REFERENCES subjects(id) ON DELETE CASCADE,
  semester_id UUID REFERENCES semesters(id) ON DELETE CASCADE,
  co_id UUID REFERENCES course_outcomes(id) ON DELETE CASCADE,
  rating INTEGER, -- 1-5 Likert scale
  feedback TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(student_id, co_id, semester_id)
);

-- Create indexes
CREATE INDEX idx_program_outcomes_program ON program_outcomes(program_id);
CREATE INDEX idx_pso_program ON program_specific_outcomes(program_id);
CREATE INDEX idx_subjects_college ON subjects(college_id);
CREATE INDEX idx_subjects_department ON subjects(department_id);
CREATE INDEX idx_courses_subject ON courses(subject_id);
CREATE INDEX idx_courses_faculty ON courses(faculty_id);
CREATE INDEX idx_course_outcomes_subject ON course_outcomes(subject_id);
CREATE INDEX idx_co_po_mapping_co ON co_po_mapping(co_id);
CREATE INDEX idx_co_po_mapping_po ON co_po_mapping(po_id);
CREATE INDEX idx_co_pso_mapping_co ON co_pso_mapping(co_id);
CREATE INDEX idx_co_pso_mapping_pso ON co_pso_mapping(pso_id);
CREATE INDEX idx_assessment_methods_subject ON assessment_methods(subject_id);
CREATE INDEX idx_student_assessments_student ON student_assessments(student_id);
CREATE INDEX idx_student_assessments_course ON student_assessments(course_id);
CREATE INDEX idx_student_assessments_co ON student_assessments(co_id);
CREATE INDEX idx_co_attainments_co ON co_attainments(co_id);
CREATE INDEX idx_co_attainments_semester ON co_attainments(semester_id);
CREATE INDEX idx_po_attainments_po ON po_attainments(po_id);
CREATE INDEX idx_pso_attainments_pso ON pso_attainments(pso_id);