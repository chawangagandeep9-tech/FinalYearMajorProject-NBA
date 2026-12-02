-- NBA Accreditation Management System - Core Schema
-- Part 1: Colleges, Users, Roles, Departments

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- User Roles Enum
CREATE TYPE user_role AS ENUM (
  'super_admin',
  'college_admin',
  'iqac_coordinator',
  'nba_coordinator',
  'department_hod',
  'faculty',
  'student',
  'auditor'
);

-- Gender Enum
CREATE TYPE gender_type AS ENUM ('male', 'female', 'other');

-- Status Enum
CREATE TYPE status_type AS ENUM ('active', 'inactive', 'pending', 'suspended');

-- Colleges Table
CREATE TABLE colleges (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(255) NOT NULL,
  code VARCHAR(50) UNIQUE NOT NULL,
  address TEXT,
  city VARCHAR(100),
  state VARCHAR(100),
  pincode VARCHAR(20),
  country VARCHAR(100) DEFAULT 'India',
  website VARCHAR(255),
  email VARCHAR(255),
  phone VARCHAR(50),
  fax VARCHAR(50),
  established_year INTEGER,
  affiliation VARCHAR(255),
  university VARCHAR(255),
  aicte_id VARCHAR(100),
  naac_grade VARCHAR(10),
  naac_score DECIMAL(3,2),
  nba_accredited BOOLEAN DEFAULT false,
  nba_accreditation_date DATE,
  nba_validity_date DATE,
  logo_url TEXT,
  brochure_url TEXT,
  status status_type DEFAULT 'active',
  settings JSONB DEFAULT '{}',
  subscription_plan VARCHAR(50) DEFAULT 'basic',
  subscription_start DATE,
  subscription_end DATE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Users Table
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  college_id UUID REFERENCES colleges(id) ON DELETE CASCADE,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role user_role NOT NULL,
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  phone VARCHAR(20),
  alternate_phone VARCHAR(20),
  gender gender_type,
  date_of_birth DATE,
  profile_image_url TEXT,
  address TEXT,
  city VARCHAR(100),
  state VARCHAR(100),
  pincode VARCHAR(20),
  department_id UUID, -- Will add FK after departments table
  designation VARCHAR(100),
  employee_id VARCHAR(50),
  student_id VARCHAR(50),
  enrollment_number VARCHAR(50),
  roll_number VARCHAR(50),
  batch_year INTEGER,
  semester INTEGER,
  section VARCHAR(10),
  status status_type DEFAULT 'active',
  email_verified BOOLEAN DEFAULT false,
  phone_verified BOOLEAN DEFAULT false,
  mfa_enabled BOOLEAN DEFAULT false,
  mfa_secret VARCHAR(255),
  last_login TIMESTAMP WITH TIME ZONE,
  login_count INTEGER DEFAULT 0,
  preferences JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Departments Table
CREATE TABLE departments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  college_id UUID REFERENCES colleges(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  code VARCHAR(50) NOT NULL,
  short_name VARCHAR(50),
  hod_id UUID, -- Will add FK after users table
  establishment_year INTEGER,
  intake INTEGER,
  accredited BOOLEAN DEFAULT false,
  accreditation_body VARCHAR(100),
  accreditation_date DATE,
  validity_date DATE,
  vision TEXT,
  mission TEXT,
  peo TEXT,
  pso TEXT,
  status status_type DEFAULT 'active',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(college_id, code)
);

-- Add foreign keys for circular references
ALTER TABLE users ADD CONSTRAINT fk_users_department 
  FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE SET NULL;

ALTER TABLE departments ADD CONSTRAINT fk_departments_hod 
  FOREIGN KEY (hod_id) REFERENCES users(id) ON DELETE SET NULL;

-- Programs Table
CREATE TABLE programs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  college_id UUID REFERENCES colleges(id) ON DELETE CASCADE,
  department_id UUID REFERENCES departments(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  code VARCHAR(50) NOT NULL,
  degree VARCHAR(50) NOT NULL, -- B.Tech, M.Tech, PhD, etc.
  duration INTEGER NOT NULL, -- in years
  credits INTEGER,
  intake INTEGER,
  approval_date DATE,
  approval_body VARCHAR(100),
  accreditation_status VARCHAR(50),
  start_year INTEGER,
  status status_type DEFAULT 'active',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Academic Years Table
CREATE TABLE academic_years (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  college_id UUID REFERENCES colleges(id) ON DELETE CASCADE,
  year VARCHAR(20) NOT NULL, -- e.g., "2023-2024"
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  is_current BOOLEAN DEFAULT false,
  status status_type DEFAULT 'active',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(college_id, year)
);

-- Semesters Table
CREATE TABLE semesters (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  college_id UUID REFERENCES colleges(id) ON DELETE CASCADE,
  academic_year_id UUID REFERENCES academic_years(id) ON DELETE CASCADE,
  semester_number INTEGER NOT NULL, -- 1 to 8
  name VARCHAR(50) NOT NULL, -- Odd/Even
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  registration_start DATE,
  registration_end DATE,
  exam_start_date DATE,
  exam_end_date DATE,
  result_date DATE,
  status status_type DEFAULT 'active',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes
CREATE INDEX idx_users_college ON users(college_id);
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_departments_college ON departments(college_id);
CREATE INDEX idx_programs_college ON programs(college_id);
CREATE INDEX idx_programs_department ON programs(department_id);
CREATE INDEX idx_academic_years_college ON academic_years(college_id);
CREATE INDEX idx_semesters_college ON semesters(college_id);
CREATE INDEX idx_semesters_academic_year ON semesters(academic_year_id);