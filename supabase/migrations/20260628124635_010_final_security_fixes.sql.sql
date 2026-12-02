-- NBA Accreditation System - Final Security Fixes
-- Fix remaining permissive policies for audit/activity logs

-- DROP old permissive policies
DROP POLICY IF EXISTS activity_logs_select ON activity_logs;
DROP POLICY IF EXISTS audit_logs_select ON audit_logs;

-- ACTIVITY LOGS - College-scoped
CREATE POLICY "activity_logs_select_policy" ON activity_logs FOR SELECT TO authenticated 
  USING (college_id = get_user_college_id() OR is_super_admin());

-- AUDIT LOGS - College-scoped (admins only)
CREATE POLICY "audit_logs_select_policy" ON audit_logs FOR SELECT TO authenticated 
  USING (college_id = get_user_college_id() OR is_super_admin());

-- Note: colleges_select_policy with `true` is INTENTIONAL
-- Colleges list needs to be visible for signup/selection before user has a college_id
-- Same for nba_criteria - it's global reference data needed by all colleges