-- Migration 017: Phase 1 Auth Integration
-- Connects Supabase Auth (auth.users) to our custom users table
-- Adds secure RLS policies for the users table

-- ─── Step 1: Add auth_id column to users table ─────────────────────────────
ALTER TABLE users ADD COLUMN IF NOT EXISTS auth_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE;

-- Update existing index
CREATE INDEX IF NOT EXISTS idx_users_auth_id ON users(auth_id);

-- ─── Step 2: Enable RLS on users table ─────────────────────────────────────
ALTER TABLE users ENABLE ROW LEVEL SECURITY;

-- ─── Step 3: Secure function to get current user's college_id ─────────────
-- This avoids circular dependency in RLS policies
CREATE OR REPLACE FUNCTION auth.get_my_college_id()
RETURNS UUID
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT college_id FROM public.users WHERE auth_id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION auth.get_my_role()
RETURNS TEXT
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT role::TEXT FROM public.users WHERE auth_id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION auth.get_my_department_id()
RETURNS UUID
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT department_id FROM public.users WHERE auth_id = auth.uid() LIMIT 1;
$$;

-- ─── Step 4: RLS Policies on users table ───────────────────────────────────
DROP POLICY IF EXISTS "Users can view users in same college" ON users;
DROP POLICY IF EXISTS "Users can update own profile" ON users;
DROP POLICY IF EXISTS "Super admin can manage all users" ON users;
DROP POLICY IF EXISTS "College admin can manage college users" ON users;

-- Everyone can read users in their own college
CREATE POLICY "Users can view users in same college"
  ON users FOR SELECT
  USING (
    auth.uid() IS NOT NULL AND (
      auth.get_my_role() = 'super_admin'
      OR college_id = auth.get_my_college_id()
      OR auth_id = auth.uid()  -- Can always see own profile
    )
  );

-- Users can update their own profile
CREATE POLICY "Users can update own profile"
  ON users FOR UPDATE
  USING (auth_id = auth.uid())
  WITH CHECK (auth_id = auth.uid());

-- Super admin can do everything
CREATE POLICY "Super admin full access to users"
  ON users FOR ALL
  USING (auth.get_my_role() = 'super_admin');

-- College admin can insert/update users in their college
CREATE POLICY "College admin can manage college users"
  ON users FOR ALL
  USING (
    auth.get_my_role() IN ('college_admin', 'nba_coordinator')
    AND college_id = auth.get_my_college_id()
  );

-- Allow insert during signup (before profile exists)
CREATE POLICY "Allow signup profile creation"
  ON users FOR INSERT
  WITH CHECK (auth_id = auth.uid());

-- ─── Step 5: Secure RLS on colleges table ──────────────────────────────────
ALTER TABLE colleges ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own college" ON colleges;
CREATE POLICY "Users can view own college"
  ON colleges FOR SELECT
  USING (
    auth.get_my_role() = 'super_admin'
    OR id = auth.get_my_college_id()
  );

CREATE POLICY "Super admin manages all colleges"
  ON colleges FOR ALL
  USING (auth.get_my_role() = 'super_admin');

CREATE POLICY "College admin manages own college"
  ON colleges FOR UPDATE
  USING (
    auth.get_my_role() = 'college_admin'
    AND id = auth.get_my_college_id()
  );

-- ─── Step 6: Secure departments table ──────────────────────────────────────
ALTER TABLE departments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view departments in own college" ON departments;
CREATE POLICY "Users can view departments in own college"
  ON departments FOR SELECT
  USING (
    auth.get_my_role() = 'super_admin'
    OR college_id = auth.get_my_college_id()
  );

CREATE POLICY "Admins can manage departments"
  ON departments FOR ALL
  USING (
    auth.get_my_role() IN ('super_admin', 'college_admin', 'nba_coordinator')
    AND (auth.get_my_role() = 'super_admin' OR college_id = auth.get_my_college_id())
  );

-- HOD manages own department
CREATE POLICY "HOD manages own department"
  ON departments FOR UPDATE
  USING (
    auth.get_my_role() = 'department_hod'
    AND id = auth.get_my_department_id()
  );

-- ─── Step 7: Secure programs table ─────────────────────────────────────────
ALTER TABLE programs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view programs in own college" ON programs;
CREATE POLICY "Users can view programs in own college"
  ON programs FOR SELECT
  USING (
    auth.get_my_role() = 'super_admin'
    OR college_id = auth.get_my_college_id()
  );

CREATE POLICY "Admins and HOD can manage programs"
  ON programs FOR ALL
  USING (
    auth.get_my_role() IN ('super_admin', 'college_admin', 'nba_coordinator', 'department_hod')
    AND (auth.get_my_role() = 'super_admin' OR college_id = auth.get_my_college_id())
  );

-- ─── Step 8: Secure academic_years table ───────────────────────────────────
ALTER TABLE academic_years ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view academic years in own college"
  ON academic_years FOR SELECT
  USING (
    auth.get_my_role() = 'super_admin'
    OR college_id = auth.get_my_college_id()
  );

CREATE POLICY "Admins can manage academic years"
  ON academic_years FOR ALL
  USING (
    auth.get_my_role() IN ('super_admin', 'college_admin', 'nba_coordinator')
    AND (auth.get_my_role() = 'super_admin' OR college_id = auth.get_my_college_id())
  );

-- ─── Step 9: Auto-create user profile on signup ────────────────────────────
-- Trigger function to handle new auth.users
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Only auto-create if the user didn't already create their profile
  -- (during signUp, we create it manually with role info)
  -- This is a fallback
  IF NOT EXISTS (SELECT 1 FROM public.users WHERE auth_id = NEW.id) THEN
    INSERT INTO public.users (
      auth_id,
      email,
      role,
      first_name,
      last_name,
      password_hash
    ) VALUES (
      NEW.id,
      NEW.email,
      'faculty',  -- Default role, admin should update
      COALESCE(NEW.raw_user_meta_data->>'first_name', split_part(NEW.email, '@', 1)),
      COALESCE(NEW.raw_user_meta_data->>'last_name', ''),
      'managed_by_supabase_auth'
    );
  ELSE
    -- Update auth_id if user was pre-created
    UPDATE public.users SET auth_id = NEW.id WHERE email = NEW.email AND auth_id IS NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_auth_user();

-- ─── Step 10: Updated_at trigger ──────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- Apply to all major tables
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['users','colleges','departments','programs','academic_years','semesters']
  LOOP
    EXECUTE format(
      'DROP TRIGGER IF EXISTS set_updated_at ON %I;
       CREATE TRIGGER set_updated_at BEFORE UPDATE ON %I
       FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();',
      t, t
    );
  END LOOP;
END $$;
