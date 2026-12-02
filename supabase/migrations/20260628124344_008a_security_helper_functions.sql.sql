-- NBA Accreditation System - Security Fix: Proper Multi-tenant RLS Policies
-- Part 1: Helper Functions

-- CREATE HELPER FUNCTION TO GET USER'S COLLEGE
CREATE OR REPLACE FUNCTION get_user_college_id()
RETURNS UUID LANGUAGE sql SECURITY DEFINER STABLE AS $$
  SELECT college_id FROM users WHERE id = auth.uid();
$$;

-- CREATE HELPER FUNCTION TO CHECK IF USER IS ADMIN
CREATE OR REPLACE FUNCTION is_admin()
RETURNS BOOLEAN LANGUAGE sql SECURITY DEFINER STABLE AS $$
  SELECT role IN ('super_admin', 'college_admin') FROM users WHERE id = auth.uid();
$$;

-- CREATE HELPER FUNCTION TO CHECK SUPER ADMIN
CREATE OR REPLACE FUNCTION is_super_admin()
RETURNS BOOLEAN LANGUAGE sql SECURITY DEFINER STABLE AS $$
  SELECT role = 'super_admin' FROM users WHERE id = auth.uid();
$$;