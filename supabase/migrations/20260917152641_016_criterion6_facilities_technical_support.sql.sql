/*
# Criterion 6: Facilities and Technical Support (80 marks)

## Overview
Creates the complete database schema for NBA Criterion 6 evaluation, covering
laboratories, equipment, technical staff, maintenance records, project labs,
safety checklists, and evidence documents.

## New Tables
1. `c6_laboratories` - Laboratory master list with capacity, area, utilization
2. `c6_equipment` - Equipment in each lab with cost, condition, status
3. `c6_technical_staff` - Technical manpower assigned to labs
4. `c6_maintenance_records` - Lab/equipment maintenance log
5. `c6_project_labs` - Project laboratory entries
6. `c6_safety_checklists` - Safety compliance checklist per lab
7. `c6_evidence` - Evidence/document references per sub-criterion
8. `c6_marks` - Sub-criterion marks entry with verification status
9. `c6_calculation_history` - Audit trail of saved score calculations

## Security
- RLS enabled on all tables with anon+authenticated CRUD (single-tenant shared data model)
- No user_id columns (no auth required for this module)
*/

-- 1. Laboratories
CREATE TABLE IF NOT EXISTS c6_laboratories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lab_name text NOT NULL,
  lab_code text,
  department text NOT NULL DEFAULT 'Computer Science',
  academic_year text NOT NULL,
  floor_area_sqm numeric DEFAULT 0,
  capacity numeric DEFAULT 0,
  utilization_pct numeric DEFAULT 0,
  lab_in_charge text,
  established_year int,
  purpose text,
  created_at timestamptz DEFAULT now(),
  UNIQUE (lab_name, academic_year)
);

ALTER TABLE c6_laboratories ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_select_c6_laboratories" ON c6_laboratories;
CREATE POLICY "anon_select_c6_laboratories" ON c6_laboratories FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_c6_laboratories" ON c6_laboratories;
CREATE POLICY "anon_insert_c6_laboratories" ON c6_laboratories FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_c6_laboratories" ON c6_laboratories;
CREATE POLICY "anon_update_c6_laboratories" ON c6_laboratories FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_c6_laboratories" ON c6_laboratories;
CREATE POLICY "anon_delete_c6_laboratories" ON c6_laboratories FOR DELETE TO anon, authenticated USING (true);

-- 2. Equipment
CREATE TABLE IF NOT EXISTS c6_equipment (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lab_id uuid REFERENCES c6_laboratories(id) ON DELETE CASCADE,
  equipment_name text NOT NULL,
  make_model text,
  department text NOT NULL DEFAULT 'Computer Science',
  academic_year text NOT NULL,
  quantity int DEFAULT 1,
  unit_cost numeric DEFAULT 0,
  purchase_date date,
  condition_status text DEFAULT 'good',
  status text DEFAULT 'operational',
  last_service_date date,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE c6_equipment ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_select_c6_equipment" ON c6_equipment;
CREATE POLICY "anon_select_c6_equipment" ON c6_equipment FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_c6_equipment" ON c6_equipment;
CREATE POLICY "anon_insert_c6_equipment" ON c6_equipment FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_c6_equipment" ON c6_equipment;
CREATE POLICY "anon_update_c6_equipment" ON c6_equipment FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_c6_equipment" ON c6_equipment;
CREATE POLICY "anon_delete_c6_equipment" ON c6_equipment FOR DELETE TO anon, authenticated USING (true);

-- 3. Technical Staff
CREATE TABLE IF NOT EXISTS c6_technical_staff (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  designation text NOT NULL,
  department text NOT NULL DEFAULT 'Computer Science',
  academic_year text NOT NULL,
  qualification text,
  lab_assigned text,
  experience_years numeric DEFAULT 0,
  employment_type text DEFAULT 'regular',
  status text DEFAULT 'active',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE c6_technical_staff ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_select_c6_technical_staff" ON c6_technical_staff;
CREATE POLICY "anon_select_c6_technical_staff" ON c6_technical_staff FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_c6_technical_staff" ON c6_technical_staff;
CREATE POLICY "anon_insert_c6_technical_staff" ON c6_technical_staff FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_c6_technical_staff" ON c6_technical_staff;
CREATE POLICY "anon_update_c6_technical_staff" ON c6_technical_staff FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_c6_technical_staff" ON c6_technical_staff;
CREATE POLICY "anon_delete_c6_technical_staff" ON c6_technical_staff FOR DELETE TO anon, authenticated USING (true);

-- 4. Maintenance Records
CREATE TABLE IF NOT EXISTS c6_maintenance_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lab_id uuid REFERENCES c6_laboratories(id) ON DELETE CASCADE,
  equipment_name text,
  department text NOT NULL DEFAULT 'Computer Science',
  academic_year text NOT NULL,
  maintenance_type text DEFAULT 'preventive',
  description text,
  cost numeric DEFAULT 0,
  service_date date,
  next_service_date date,
  performed_by text,
  status text DEFAULT 'completed',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE c6_maintenance_records ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_select_c6_maintenance" ON c6_maintenance_records;
CREATE POLICY "anon_select_c6_maintenance" ON c6_maintenance_records FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_c6_maintenance" ON c6_maintenance_records;
CREATE POLICY "anon_insert_c6_maintenance" ON c6_maintenance_records FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_c6_maintenance" ON c6_maintenance_records;
CREATE POLICY "anon_update_c6_maintenance" ON c6_maintenance_records FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_c6_maintenance" ON c6_maintenance_records;
CREATE POLICY "anon_delete_c6_maintenance" ON c6_maintenance_records FOR DELETE TO anon, authenticated USING (true);

-- 5. Project Labs
CREATE TABLE IF NOT EXISTS c6_project_labs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_title text NOT NULL,
  department text NOT NULL DEFAULT 'Computer Science',
  academic_year text NOT NULL,
  lab_name text,
  student_count int DEFAULT 0,
  faculty_mentor text,
  funding_source text,
  amount numeric DEFAULT 0,
  outcome text,
  start_date date,
  end_date date,
  status text DEFAULT 'ongoing',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE c6_project_labs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_select_c6_project_labs" ON c6_project_labs;
CREATE POLICY "anon_select_c6_project_labs" ON c6_project_labs FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_c6_project_labs" ON c6_project_labs;
CREATE POLICY "anon_insert_c6_project_labs" ON c6_project_labs FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_c6_project_labs" ON c6_project_labs;
CREATE POLICY "anon_update_c6_project_labs" ON c6_project_labs FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_c6_project_labs" ON c6_project_labs;
CREATE POLICY "anon_delete_c6_project_labs" ON c6_project_labs FOR DELETE TO anon, authenticated USING (true);

-- 6. Safety Checklists
CREATE TABLE IF NOT EXISTS c6_safety_checklists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lab_name text NOT NULL,
  department text NOT NULL DEFAULT 'Computer Science',
  academic_year text NOT NULL,
  fire_safety boolean DEFAULT false,
  first_aid boolean DEFAULT false,
  emergency_exit boolean DEFAULT false,
  electrical_safety boolean DEFAULT false,
  chemical_safety boolean DEFAULT false,
  safety_training boolean DEFAULT false,
  signage boolean DEFAULT false,
  ppe boolean DEFAULT false,
  inspection_date date,
  inspected_by text,
  remarks text,
  compliance_pct numeric DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  UNIQUE (lab_name, academic_year)
);

ALTER TABLE c6_safety_checklists ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_select_c6_safety" ON c6_safety_checklists;
CREATE POLICY "anon_select_c6_safety" ON c6_safety_checklists FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_c6_safety" ON c6_safety_checklists;
CREATE POLICY "anon_insert_c6_safety" ON c6_safety_checklists FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_c6_safety" ON c6_safety_checklists;
CREATE POLICY "anon_update_c6_safety" ON c6_safety_checklists FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_c6_safety" ON c6_safety_checklists;
CREATE POLICY "anon_delete_c6_safety" ON c6_safety_checklists FOR DELETE TO anon, authenticated USING (true);

-- 7. Evidence Documents
CREATE TABLE IF NOT EXISTS c6_evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sub_criterion text NOT NULL,
  department text NOT NULL DEFAULT 'Computer Science',
  academic_year text NOT NULL,
  title text NOT NULL,
  description text,
  file_url text,
  file_type text,
  uploaded_by text,
  verification_status text DEFAULT 'pending',
  verified_by text,
  verified_at timestamptz,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE c6_evidence ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_select_c6_evidence" ON c6_evidence;
CREATE POLICY "anon_select_c6_evidence" ON c6_evidence FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_c6_evidence" ON c6_evidence;
CREATE POLICY "anon_insert_c6_evidence" ON c6_evidence FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_c6_evidence" ON c6_evidence;
CREATE POLICY "anon_update_c6_evidence" ON c6_evidence FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_c6_evidence" ON c6_evidence;
CREATE POLICY "anon_delete_c6_evidence" ON c6_evidence FOR DELETE TO anon, authenticated USING (true);

-- 8. Marks Entry
CREATE TABLE IF NOT EXISTS c6_marks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sub_criterion text NOT NULL,
  department text NOT NULL DEFAULT 'all',
  academic_year text NOT NULL,
  max_marks numeric NOT NULL DEFAULT 0,
  earned_marks numeric NOT NULL DEFAULT 0,
  verification_status text DEFAULT 'pending',
  remarks text,
  created_at timestamptz DEFAULT now(),
  UNIQUE (sub_criterion, department, academic_year)
);

ALTER TABLE c6_marks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_select_c6_marks" ON c6_marks;
CREATE POLICY "anon_select_c6_marks" ON c6_marks FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_c6_marks" ON c6_marks;
CREATE POLICY "anon_insert_c6_marks" ON c6_marks FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_c6_marks" ON c6_marks;
CREATE POLICY "anon_update_c6_marks" ON c6_marks FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_c6_marks" ON c6_marks;
CREATE POLICY "anon_delete_c6_marks" ON c6_marks FOR DELETE TO anon, authenticated USING (true);

-- 9. Calculation History (reuses c5_calculation_history pattern)
CREATE TABLE IF NOT EXISTS c6_calculation_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  criterion_key text NOT NULL DEFAULT '6',
  total_earned numeric NOT NULL DEFAULT 0,
  total_max numeric NOT NULL DEFAULT 80,
  sub_scores jsonb,
  calculated_by text,
  notes text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE c6_calculation_history ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_select_c6_history" ON c6_calculation_history;
CREATE POLICY "anon_select_c6_history" ON c6_calculation_history FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_c6_history" ON c6_calculation_history;
CREATE POLICY "anon_insert_c6_history" ON c6_calculation_history FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_c6_history" ON c6_calculation_history;
CREATE POLICY "anon_delete_c6_history" ON c6_calculation_history FOR DELETE TO anon, authenticated USING (true);

-- Indexes for frequently queried columns
CREATE INDEX IF NOT EXISTS idx_c6_labs_dept_year ON c6_laboratories(department, academic_year);
CREATE INDEX IF NOT EXISTS idx_c6_equip_lab ON c6_equipment(lab_id);
CREATE INDEX IF NOT EXISTS idx_c6_evidence_sub ON c6_evidence(sub_criterion, academic_year);
CREATE INDEX IF NOT EXISTS idx_c6_marks_sub ON c6_marks(sub_criterion, academic_year);
