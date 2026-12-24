'use client';

import { supabase } from './supabase';
import {
  getStorageData,
  getStorageObject,
  saveStorageData,
  saveStorageObject,
  getActiveInstitutionId,
  setActiveInstitutionId,
  getSupabaseCollegeId,
  isSupabaseConfigured,
} from './storage';
import { normalizeRole, isInstitutionAdminRole } from './roles';

export type SubscriptionTier = 'starter' | 'professional' | 'enterprise';
export type TenantStatus = 'active' | 'trialing' | 'suspended';

export interface SubscriptionPlan {
  id: string;
  name: string;
  tier: SubscriptionTier;
  monthlyPriceInr: number;
  annualPriceInr: number;
  maxDepartments: number;
  maxFaculty: number;
  maxStudents: number;
  storageQuotaMb: number;
  aiDraftingEnabled: boolean;
  multiCampusEnabled: boolean;
  prioritySupport: boolean;
  features: string[];
}

export interface TenantSubscription {
  id: string;
  college_id: string;
  plan_id: string;
  tier: SubscriptionTier;
  billing_cycle: 'monthly' | 'annual';
  status: 'trialing' | 'active' | 'past_due' | 'suspended' | 'cancelled';
  started_at: string;
  renews_at: string;
  updated_at: string;
}

export interface SaaSTenantRecord {
  id: string;
  name: string;
  code: string;
  aicte_id?: string;
  affiliated_university?: string;
  primary_contact_email?: string;
  department_name?: string;
  program_name?: string;
  principal_name?: string;
  nba_coordinator?: string;
  status: TenantStatus;
  plan_tier: SubscriptionTier;
  onboarded: boolean;
  created_at: string;
}

export interface QuotaUsageReport {
  plan: SubscriptionPlan;
  subscription: TenantSubscription;
  facultyUsed: number;
  facultyPct: number;
  studentsUsed: number;
  studentsPct: number;
  withinQuota: boolean;
  warnings: string[];
}

export const SAAS_SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    id: 'plan-starter',
    name: 'Department Starter',
    tier: 'starter',
    monthlyPriceInr: 4999,
    annualPriceInr: 49990,
    maxDepartments: 2,
    maxFaculty: 60,
    maxStudents: 600,
    storageQuotaMb: 2048,
    aiDraftingEnabled: true,
    multiCampusEnabled: false,
    prioritySupport: false,
    features: [
      'Up to 2 NBA Accreditation Programs',
      '60 Faculty Master Records (Table 5A)',
      '600 Student Master Records',
      'GAPC V4.0 C1–C9 Scoring & Approvals',
      'Word / PDF / Excel SAR Exports',
    ],
  },
  {
    id: 'plan-professional',
    name: 'Accreditation Pro',
    tier: 'professional',
    monthlyPriceInr: 12999,
    annualPriceInr: 129990,
    maxDepartments: 8,
    maxFaculty: 250,
    maxStudents: 3000,
    storageQuotaMb: 10240,
    aiDraftingEnabled: true,
    multiCampusEnabled: false,
    prioritySupport: true,
    features: [
      'Up to 8 NBA Programs & IQAC Audit',
      '250 Faculty & 3,000 Student Records',
      'AI-Assisted SAR Drafting & Gap Copilot',
      'Automated VTU Syllabus & CO-PO Sync',
      'Automated Encrypted Tenant Backups',
    ],
  },
  {
    id: 'plan-enterprise',
    name: 'University Enterprise',
    tier: 'enterprise',
    monthlyPriceInr: 29999,
    annualPriceInr: 299990,
    maxDepartments: 50,
    maxFaculty: 2000,
    maxStudents: 25000,
    storageQuotaMb: 102400,
    aiDraftingEnabled: true,
    multiCampusEnabled: true,
    prioritySupport: true,
    features: [
      'Unlimited Multi-Campus / Autonomous Institutions',
      '2,000 Faculty & 25,000 Student Capacity',
      'Cross-Campus Super-Admin Governance',
      'Dedicated SLA & Compliance Review Portal',
      'Full Snapshot Backup & Point-in-Time Recovery',
    ],
  },
];

const TENANTS_GLOBAL_KEY = 'nba_saas_tenants_registry';

function getTenantsFromStorage(): SaaSTenantRecord[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(TENANTS_GLOBAL_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveTenantsToStorage(tenants: SaaSTenantRecord[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(TENANTS_GLOBAL_KEY, JSON.stringify(tenants));
  } catch {}
}

export function getPlanByTier(tier: SubscriptionTier): SubscriptionPlan {
  return (
    SAAS_SUBSCRIPTION_PLANS.find((p) => p.tier === tier) ||
    SAAS_SUBSCRIPTION_PLANS[1]
  );
}

export async function listSaaSTenants(
  actorRole?: string,
  actorCollegeId?: string
): Promise<SaaSTenantRecord[]> {
  const role = normalizeRole(actorRole);
  const localTenants = getTenantsFromStorage();
  let merged = [...localTenants];

  if (isSupabaseConfigured()) {
    try {
      const query =
        role === 'super_admin'
          ? supabase.from('colleges').select('*')
          : actorCollegeId
          ? supabase.from('colleges').select('*').eq('id', actorCollegeId)
          : null;
      if (query) {
        const { data } = await query;
        if (Array.isArray(data)) {
          for (const c of data) {
            if (!merged.some((t) => t.id === c.id)) {
              merged.push({
                id: c.id,
                name: c.name || 'Institution',
                code: c.code || 'INST',
                aicte_id: c.aicte_id || undefined,
                affiliated_university: c.affiliated_university || undefined,
                primary_contact_email: c.primary_contact_email || undefined,
                status: (c.tenant_status as TenantStatus) || 'active',
                plan_tier: 'professional',
                onboarded: true,
                created_at: c.created_at || new Date().toISOString(),
              });
            }
          }
        }
      }
    } catch {}
  }

  if (role !== 'super_admin') {
    const activeId = actorCollegeId || getActiveInstitutionId();
    merged = merged.filter((t) => t.id === activeId);
  }

  return merged.sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
}

export async function onboardInstitutionTenant(
  input: {
    id?: string;
    name: string;
    code: string;
    aicte_id?: string;
    affiliated_university?: string;
    primary_contact_email?: string;
    department_name?: string;
    program_name?: string;
    principal_name?: string;
    nba_coordinator?: string;
    plan_tier?: SubscriptionTier;
    activateImmediately?: boolean;
  },
  actorRole?: string
): Promise<{ success: boolean; tenant?: SaaSTenantRecord; error?: string }> {
  const role = normalizeRole(actorRole);
  if (actorRole && !isInstitutionAdminRole(role) && role !== 'nba_coordinator') {
    return {
      success: false,
      error: `Role "${role}" is not permitted to onboard an institution tenant.`,
    };
  }

  const tenantId =
    input.id ||
    `inst-${input.code.toLowerCase().replace(/[^a-z0-9]/g, '') || 'college'}-${Date.now().toString().slice(-4)}`;
  const now = new Date().toISOString();
  const tier: SubscriptionTier = input.plan_tier || 'professional';

  const record: SaaSTenantRecord = {
    id: tenantId,
    name: input.name.trim(),
    code: input.code.trim().toUpperCase(),
    aicte_id: input.aicte_id?.trim(),
    affiliated_university: input.affiliated_university?.trim(),
    primary_contact_email: input.primary_contact_email?.trim(),
    department_name: input.department_name?.trim() || 'Computer Science & Engineering',
    program_name: input.program_name?.trim() || 'B.E. Computer Science & Engineering',
    principal_name: input.principal_name?.trim(),
    nba_coordinator: input.nba_coordinator?.trim(),
    status: 'active',
    plan_tier: tier,
    onboarded: true,
    created_at: now,
  };

  const existing = getTenantsFromStorage();
  const idx = existing.findIndex((t) => t.id === tenantId || t.code === record.code);
  if (idx >= 0) {
    existing[idx] = { ...existing[idx], ...record, id: existing[idx].id };
    record.id = existing[idx].id;
  } else {
    existing.unshift(record);
  }
  saveTenantsToStorage(existing);

  // Persist scoped institutional Part A profile & settings under tenantId
  const profilePayload = {
    institutionName: record.name,
    collegeName: record.name,
    institutionCode: record.code,
    collegeCode: record.code,
    aicteId: record.aicte_id || '',
    affiliatedUniversity: record.affiliated_university || '',
    departmentName: record.department_name || '',
    programName: record.program_name || '',
    principalName: record.principal_name || '',
    nbaCoordinator: record.nba_coordinator || '',
    email: record.primary_contact_email || '',
  };
  saveStorageData('college_profile', profilePayload, record.id);
  saveStorageData('college_settings', profilePayload, record.id);

  await updateTenantSubscription(record.id, tier, 'annual', actorRole || 'college_admin');

  if (isSupabaseConfigured()) {
    try {
      await supabase.from('colleges').upsert(
        [
          {
            id: getSupabaseCollegeId(record.id) || undefined,
            name: record.name,
            code: record.code,
            aicte_id: record.aicte_id || null,
            affiliated_university: record.affiliated_university || null,
            primary_contact_email: record.primary_contact_email || null,
            tenant_status: 'active',
          },
        ],
        { onConflict: 'code' }
      );
    } catch {}
  }

  if (input.activateImmediately !== false) {
    setActiveInstitutionId(record.id);
  }

  return { success: true, tenant: record };
}

export async function updateTenantStatus(
  tenantId: string,
  status: TenantStatus,
  actorRole: string
): Promise<{ success: boolean; error?: string }> {
  const role = normalizeRole(actorRole);
  if (role !== 'super_admin') {
    return {
      success: false,
      error: 'Only Super Admin may suspend or activate institution tenants.',
    };
  }

  const list = getTenantsFromStorage();
  const idx = list.findIndex((t) => t.id === tenantId);
  if (idx >= 0) {
    list[idx] = { ...list[idx], status };
    saveTenantsToStorage(list);
  }

  const sub = await getTenantSubscription(tenantId);
  sub.status = status === 'suspended' ? 'suspended' : status === 'trialing' ? 'trialing' : 'active';
  sub.updated_at = new Date().toISOString();
  saveStorageObject('tenant_subscription', sub, tenantId);

  return { success: true };
}

export async function getTenantSubscription(collegeId?: string): Promise<TenantSubscription> {
  const scopeId = collegeId || getActiveInstitutionId();
  const stored = getStorageObject<TenantSubscription | null>('tenant_subscription', null, scopeId);
  if (stored && stored.plan_id) return stored;

  const now = new Date();
  const renew = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);
  return {
    id: `sub-${scopeId}`,
    college_id: scopeId,
    plan_id: 'plan-professional',
    tier: 'professional',
    billing_cycle: 'annual',
    status: 'active',
    started_at: now.toISOString(),
    renews_at: renew.toISOString(),
    updated_at: now.toISOString(),
  };
}

export async function updateTenantSubscription(
  collegeId: string,
  tier: SubscriptionTier,
  billingCycle: 'monthly' | 'annual',
  actorRole: string
): Promise<{ success: boolean; subscription?: TenantSubscription; error?: string }> {
  const role = normalizeRole(actorRole);
  if (!isInstitutionAdminRole(role)) {
    return {
      success: false,
      error: `Role "${role}" cannot modify subscription plans.`,
    };
  }

  const plan = getPlanByTier(tier);
  const now = new Date();
  const days = billingCycle === 'annual' ? 365 : 30;
  const sub: TenantSubscription = {
    id: `sub-${collegeId}`,
    college_id: collegeId,
    plan_id: plan.id,
    tier: plan.tier,
    billing_cycle: billingCycle,
    status: 'active',
    started_at: now.toISOString(),
    renews_at: new Date(now.getTime() + days * 24 * 60 * 60 * 1000).toISOString(),
    updated_at: now.toISOString(),
  };
  saveStorageObject('tenant_subscription', sub, collegeId);

  const list = getTenantsFromStorage();
  const idx = list.findIndex((t) => t.id === collegeId);
  if (idx >= 0) {
    list[idx] = { ...list[idx], plan_tier: tier };
    saveTenantsToStorage(list);
  }

  const cid = getSupabaseCollegeId(collegeId);
  if (cid && isSupabaseConfigured()) {
    try {
      await supabase
        .from('tenant_subscriptions')
        .upsert(
          [
            {
              college_id: cid,
              plan_id: plan.id,
              billing_cycle: billingCycle,
              status: 'active',
              started_at: sub.started_at,
              renews_at: sub.renews_at,
              updated_at: sub.updated_at,
            },
          ],
          { onConflict: 'college_id' }
        );
    } catch {}
  }

  return { success: true, subscription: sub };
}

export async function getTenantQuotaUsage(collegeId?: string): Promise<QuotaUsageReport> {
  const scopeId = collegeId || getActiveInstitutionId();
  const subscription = await getTenantSubscription(scopeId);
  const plan = getPlanByTier(subscription.tier);

  const facultyUsed = getStorageData<any>('faculty_master', [], scopeId).length;
  const studentsUsed = Math.max(
    getStorageData<any>('students_portal', [], scopeId).length,
    getStorageData<any>('c4_students', [], scopeId).length
  );

  const facultyPct = Math.min(100, Math.round((facultyUsed / plan.maxFaculty) * 100));
  const studentsPct = Math.min(100, Math.round((studentsUsed / plan.maxStudents) * 100));

  const warnings: string[] = [];
  if (facultyUsed > plan.maxFaculty) {
    warnings.push(`Faculty capacity exceeded (${facultyUsed}/${plan.maxFaculty}).`);
  }
  if (studentsUsed > plan.maxStudents) {
    warnings.push(`Student capacity exceeded (${studentsUsed}/${plan.maxStudents}).`);
  }

  return {
    plan,
    subscription,
    facultyUsed,
    facultyPct,
    studentsUsed,
    studentsPct,
    withinQuota: warnings.length === 0,
    warnings,
  };
}
