/*
# Create faculty table (single-tenant, no auth)

1. Purpose
- The existing `faculty_details` table requires a `user_id` FK into `users` and is
  protected by `authenticated`-only RLS that checks `college_id = get_user_college_id()`.
  The dashboard app is a no-auth demo (mock user, no sign-in screen), so the anon-key
  client cannot read or write `faculty_details`. This new `faculty` table is a
  single-tenant, self-contained faculty directory that the anon-key client can use
  directly for the Dashboard > Faculty flow (list + add).

2. New Table: faculty
- id (uuid, primary key)
- name (text, not null) - full name e.g. "Dr. Rajesh Kumar"
- email (text, not null)
- phone (text)
- department (text, not null) - e.g. "Computer Science"
- designation (text, not null) - e.g. "Professor & HOD"
- qualification (text) - e.g. "Ph.D (Computer Science)"
- specialization (text)
- experience (integer) - total years of experience
- api_score (integer) - API score
- publications (integer) - count of research papers
- patents (integer) - count of patents
- projects (integer) - count of projects
- status (text, not null, default 'active') - 'active' | 'on_leave' | 'inactive'
- joining_date (date, not null)
- created_at (timestamptz, default now())

3. Security
- Enable RLS on `faculty`.
- Allow anon + authenticated full CRUD because the data is intentionally shared/public
  in this single-tenant demo app (no sign-in screen).

4. Indexes
- Index on department for filter queries.
*/

CREATE TABLE IF NOT EXISTS faculty (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text NOT NULL,
  phone text,
  department text NOT NULL,
  designation text NOT NULL,
  qualification text,
  specialization text,
  experience integer NOT NULL DEFAULT 0,
  api_score integer NOT NULL DEFAULT 0,
  publications integer NOT NULL DEFAULT 0,
  patents integer NOT NULL DEFAULT 0,
  projects integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'active',
  joining_date date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE faculty ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_faculty" ON faculty;
CREATE POLICY "anon_select_faculty" ON faculty FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_faculty" ON faculty;
CREATE POLICY "anon_insert_faculty" ON faculty FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_faculty" ON faculty;
CREATE POLICY "anon_update_faculty" ON faculty FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_faculty" ON faculty;
CREATE POLICY "anon_delete_faculty" ON faculty FOR DELETE
  TO anon, authenticated USING (true);

CREATE INDEX IF NOT EXISTS idx_faculty_department ON faculty(department);
