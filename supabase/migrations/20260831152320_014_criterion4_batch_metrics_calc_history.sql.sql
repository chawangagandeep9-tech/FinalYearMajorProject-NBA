-- NBA Criterion 4 - Batch metrics & calculation history
-- Stores per-batch/per-year inputs for NBA scoring formulas (4.1-4.6)

-- c4_batch_metrics: one row per (academic_year, batch_year) with enrolment/success data
CREATE TABLE IF NOT EXISTS c4_batch_metrics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  academic_year varchar(20) NOT NULL,
  batch_year integer NOT NULL,
  sanctioned_seats integer DEFAULT 0,
  admitted_students integer DEFAULT 0,
  lateral_entry integer DEFAULT 0,
  graduated_without_backlog integer DEFAULT 0,
  graduated_within_duration integer DEFAULT 0,
  third_year_gpa_sum numeric(8,2) DEFAULT 0,
  third_year_students_appeared integer DEFAULT 0,
  third_year_students_successful integer DEFAULT 0,
  second_year_gpa_sum numeric(8,2) DEFAULT 0,
  second_year_students_appeared integer DEFAULT 0,
  second_year_students_successful integer DEFAULT 0,
  final_year_total integer DEFAULT 0,
  students_placed integer DEFAULT 0,
  students_higher_studies integer DEFAULT 0,
  students_entrepreneur integer DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(academic_year, batch_year)
);

ALTER TABLE c4_batch_metrics ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "c4_batch_metrics_select" ON c4_batch_metrics;
CREATE POLICY "c4_batch_metrics_select" ON c4_batch_metrics FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "c4_batch_metrics_insert" ON c4_batch_metrics;
CREATE POLICY "c4_batch_metrics_insert" ON c4_batch_metrics FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "c4_batch_metrics_update" ON c4_batch_metrics;
CREATE POLICY "c4_batch_metrics_update" ON c4_batch_metrics FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "c4_batch_metrics_delete" ON c4_batch_metrics;
CREATE POLICY "c4_batch_metrics_delete" ON c4_batch_metrics FOR DELETE TO anon, authenticated USING (true);

-- c4_calculation_history: audit trail of NBA score calculations
CREATE TABLE IF NOT EXISTS c4_calculation_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  criterion_key varchar(20) NOT NULL,
  total_earned numeric(6,2) NOT NULL,
  total_max numeric(6,2) NOT NULL DEFAULT 150,
  sub_scores jsonb NOT NULL,
  calculated_by varchar(255) DEFAULT 'System',
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE c4_calculation_history ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "c4_calc_history_select" ON c4_calculation_history;
CREATE POLICY "c4_calc_history_select" ON c4_calculation_history FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "c4_calc_history_insert" ON c4_calculation_history;
CREATE POLICY "c4_calc_history_insert" ON c4_calculation_history FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "c4_calc_history_delete" ON c4_calculation_history;
CREATE POLICY "c4_calc_history_delete" ON c4_calculation_history FOR DELETE TO anon, authenticated USING (true);

CREATE INDEX IF NOT EXISTS idx_c4_calc_history_key ON c4_calculation_history(criterion_key);
CREATE INDEX IF NOT EXISTS idx_c4_calc_history_created ON c4_calculation_history(created_at);

-- c4_prof_activities: add sub-category columns for 4.6 scoring
ALTER TABLE c4_professional_activities
  ADD COLUMN IF NOT EXISTS sub_category varchar(50),
  ADD COLUMN IF NOT EXISTS scope varchar(50);


-- ============ STRICT NO-DEMO-DATA POLICY ============
-- Real batch metrics must be entered or imported from authentic records.
