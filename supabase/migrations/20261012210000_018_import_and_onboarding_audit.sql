-- NBA Accreditation Management System - Phase 2 Import & Audit Schema
-- Migration 018: Institutional Dataset Import Tracking & Audit Trail
-- Enforces Strict Real-Data Policy: Tracks origin, timestamp, user, and outcome of all imports.

CREATE TABLE IF NOT EXISTS dataset_import_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  college_id UUID REFERENCES colleges(id) ON DELETE CASCADE,
  entity_type VARCHAR(50) NOT NULL, -- faculty, students, marks, courses, cos, pos, mappings, labs, evidence
  file_name VARCHAR(255) NOT NULL,
  file_format VARCHAR(20) NOT NULL, -- csv, xlsx, xls, json
  total_rows INTEGER NOT NULL DEFAULT 0,
  imported_rows INTEGER NOT NULL DEFAULT 0,
  skipped_rows INTEGER NOT NULL DEFAULT 0,
  error_count INTEGER NOT NULL DEFAULT 0,
  error_details JSONB,
  conflict_resolution VARCHAR(50) DEFAULT 'skip', -- skip, update
  imported_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_import_logs_college ON dataset_import_logs(college_id);
CREATE INDEX IF NOT EXISTS idx_import_logs_entity ON dataset_import_logs(entity_type);
CREATE INDEX IF NOT EXISTS idx_import_logs_created ON dataset_import_logs(created_at DESC);

ALTER TABLE dataset_import_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "import_logs_select" ON dataset_import_logs;
CREATE POLICY "import_logs_select" ON dataset_import_logs FOR SELECT TO authenticated
USING (college_id = get_user_college_id() OR is_super_admin());

DROP POLICY IF EXISTS "import_logs_insert" ON dataset_import_logs;
CREATE POLICY "import_logs_insert" ON dataset_import_logs FOR INSERT TO authenticated
WITH CHECK (college_id = get_user_college_id() OR is_super_admin());

-- Institutional Onboarding State Tracking
CREATE TABLE IF NOT EXISTS institutional_onboarding_status (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  college_id UUID REFERENCES colleges(id) ON DELETE CASCADE UNIQUE,
  current_step INTEGER NOT NULL DEFAULT 1,
  completed_steps JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_onboarded BOOLEAN NOT NULL DEFAULT false,
  verified_by UUID REFERENCES users(id) ON DELETE SET NULL,
  last_updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE institutional_onboarding_status ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "onboarding_status_select" ON institutional_onboarding_status;
CREATE POLICY "onboarding_status_select" ON institutional_onboarding_status FOR SELECT TO authenticated
USING (college_id = get_user_college_id() OR is_super_admin());

DROP POLICY IF EXISTS "onboarding_status_update" ON institutional_onboarding_status;
CREATE POLICY "onboarding_status_update" ON institutional_onboarding_status FOR ALL TO authenticated
USING (college_id = get_user_college_id() OR is_super_admin());
