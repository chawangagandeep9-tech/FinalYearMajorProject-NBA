-- NBA Criterion 4 - Professional Activities table for sub-criterion 4.6
-- Tracks professional societies, chapters, technical events, magazines,
-- inter-institution competitions, and prizes/awards.

CREATE TABLE IF NOT EXISTS c4_professional_activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_type varchar(50) NOT NULL,
  title text NOT NULL,
  description text,
  organization varchar(255),
  level varchar(50),
  event_date date,
  outcome varchar(50),
  student_count integer DEFAULT 0,
  prize_count integer DEFAULT 0,
  academic_year varchar(20),
  evidence_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE c4_professional_activities ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "c4_prof_activities_select" ON c4_professional_activities;
CREATE POLICY "c4_prof_activities_select" ON c4_professional_activities FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "c4_prof_activities_insert" ON c4_professional_activities;
CREATE POLICY "c4_prof_activities_insert" ON c4_professional_activities FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "c4_prof_activities_update" ON c4_professional_activities;
CREATE POLICY "c4_prof_activities_update" ON c4_professional_activities FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "c4_prof_activities_delete" ON c4_professional_activities;
CREATE POLICY "c4_prof_activities_delete" ON c4_professional_activities FOR DELETE TO anon, authenticated USING (true);

CREATE INDEX IF NOT EXISTS idx_c4_prof_activities_type ON c4_professional_activities(activity_type);
CREATE INDEX IF NOT EXISTS idx_c4_prof_activities_year ON c4_professional_activities(academic_year);


-- ============ STRICT NO-DEMO-DATA POLICY ============
-- Real activities must be entered or imported from authentic records.
