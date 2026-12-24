/*
# Migration 024: Phase 5 — SaaS Readiness (Tenants, Subscription Plans, Backups)
# 1. Subscription Plans catalog & tenant subscriptions
# 2. Tenant usage & status metadata on colleges
# 3. Institution-scoped Backup & Recovery snapshots / audit log
# 4. Strict multi-tenant RLS policies for SaaS isolation
*/

-- ─── 1. SUBSCRIPTION PLANS & TENANT SUBSCRIPTIONS ───────────────────────────

CREATE TABLE IF NOT EXISTS saas_subscription_plans (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  tier TEXT NOT NULL UNIQUE CHECK (tier IN ('starter', 'professional', 'enterprise')),
  monthly_price_inr INTEGER NOT NULL DEFAULT 0,
  annual_price_inr INTEGER NOT NULL DEFAULT 0,
  max_departments INTEGER NOT NULL DEFAULT 2,
  max_faculty INTEGER NOT NULL DEFAULT 60,
  max_students INTEGER NOT NULL DEFAULT 600,
  storage_quota_mb INTEGER NOT NULL DEFAULT 2048,
  ai_drafting_enabled BOOLEAN NOT NULL DEFAULT true,
  multi_campus_enabled BOOLEAN NOT NULL DEFAULT false,
  priority_support BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO saas_subscription_plans
  (id, name, tier, monthly_price_inr, annual_price_inr, max_departments, max_faculty, max_students, storage_quota_mb, ai_drafting_enabled, multi_campus_enabled, priority_support)
VALUES
  ('plan-starter', 'Department Starter', 'starter', 4999, 49990, 2, 60, 600, 2048, true, false, false),
  ('plan-professional', 'Accreditation Pro', 'professional', 12999, 129990, 8, 250, 3000, 10240, true, false, true),
  ('plan-enterprise', 'University Enterprise', 'enterprise', 29999, 299990, 50, 2000, 25000, 102400, true, true, true)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS tenant_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id UUID REFERENCES colleges(id) ON DELETE CASCADE UNIQUE,
  plan_id TEXT NOT NULL REFERENCES saas_subscription_plans(id) DEFAULT 'plan-professional',
  billing_cycle TEXT NOT NULL DEFAULT 'annual' CHECK (billing_cycle IN ('monthly', 'annual')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('trialing', 'active', 'past_due', 'suspended', 'cancelled')),
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  renews_at TIMESTAMPTZ NOT NULL DEFAULT (now() + INTERVAL '365 days'),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Ensure colleges has SaaS tenant management metadata columns
ALTER TABLE colleges ADD COLUMN IF NOT EXISTS tenant_status TEXT NOT NULL DEFAULT 'active';
ALTER TABLE colleges ADD COLUMN IF NOT EXISTS aicte_id TEXT;
ALTER TABLE colleges ADD COLUMN IF NOT EXISTS affiliated_university TEXT;
ALTER TABLE colleges ADD COLUMN IF NOT EXISTS primary_contact_email TEXT;

-- ─── 2. BACKUP & RECOVERY SNAPSHOTS LOG ─────────────────────────────────────

CREATE TABLE IF NOT EXISTS tenant_backup_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id UUID REFERENCES colleges(id) ON DELETE CASCADE,
  snapshot_name TEXT NOT NULL,
  checksum TEXT NOT NULL,
  table_count INTEGER NOT NULL DEFAULT 0,
  record_count INTEGER NOT NULL DEFAULT 0,
  size_bytes BIGINT NOT NULL DEFAULT 0,
  created_by TEXT NOT NULL,
  backup_type TEXT NOT NULL DEFAULT 'manual' CHECK (backup_type IN ('manual', 'scheduled', 'pre_restore')),
  restored_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ─── 3. RLS POLICIES ────────────────────────────────────────────────────────

ALTER TABLE saas_subscription_plans ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "plans_select_authenticated" ON saas_subscription_plans;
CREATE POLICY "plans_select_authenticated" ON saas_subscription_plans
  FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "plans_super_admin_write" ON saas_subscription_plans;
CREATE POLICY "plans_super_admin_write" ON saas_subscription_plans
  FOR ALL TO authenticated USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DO $$
DECLARE
  tbl TEXT;
  pol RECORD;
  phase5_tables TEXT[] := ARRAY['tenant_subscriptions', 'tenant_backup_snapshots'];
BEGIN
  FOREACH tbl IN ARRAY phase5_tables
  LOOP
    EXECUTE format('CREATE INDEX IF NOT EXISTS idx_%s_college_id ON %I(college_id);', tbl, tbl);
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY;', tbl);

    FOR pol IN
      SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = tbl
    LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON %I;', pol.policyname, tbl);
    END LOOP;

    EXECUTE format(
      'CREATE POLICY "%s_select_isolated" ON %I FOR SELECT TO authenticated USING (public.is_super_admin() OR college_id = public.get_user_college_id());',
      tbl, tbl
    );
    EXECUTE format(
      'CREATE POLICY "%s_admin_write" ON %I FOR ALL TO authenticated USING (public.is_super_admin() OR (public.is_admin() AND college_id = public.get_user_college_id())) WITH CHECK (public.is_super_admin() OR (public.is_admin() AND college_id = public.get_user_college_id()));',
      tbl, tbl
    );
  END LOOP;
END $$;
