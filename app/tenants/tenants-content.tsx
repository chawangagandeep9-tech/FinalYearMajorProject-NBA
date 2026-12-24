'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  Building2,
  CreditCard,
  HardDriveDownload,
  Upload,
  CheckCircle2,
  ShieldCheck,
  Plus,
  RefreshCw,
  Ban,
  PlayCircle,
  ArrowRight,
  AlertTriangle,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { isInstitutionAdminRole, normalizeRole } from '@/lib/roles';
import { getActiveInstitutionId, setActiveInstitutionId } from '@/lib/storage';
import {
  SAAS_SUBSCRIPTION_PLANS,
  SaaSTenantRecord,
  QuotaUsageReport,
  SubscriptionTier,
  listSaaSTenants,
  onboardInstitutionTenant,
  updateTenantStatus,
  updateTenantSubscription,
  getTenantQuotaUsage,
} from '@/lib/saas-tenant-service';
import {
  BackupSnapshotMetadata,
  TenantBackupBundle,
  createInstitutionBackupBundle,
  downloadBackupBundleJson,
  getBackupHistory,
  restoreInstitutionBackup,
  validateBackupBundle,
} from '@/lib/backup-recovery-service';

export function TenantsContent() {
  const { profile } = useAuth();
  const role = normalizeRole(profile?.role);
  const isSuperAdmin = role === 'super_admin';
  const isAdmin = isInstitutionAdminRole(role);
  const activeId = profile?.college_id || getActiveInstitutionId();

  const [tenants, setTenants] = useState<SaaSTenantRecord[]>([]);
  const [quota, setQuota] = useState<QuotaUsageReport | null>(null);
  const [backups, setBackups] = useState<BackupSnapshotMetadata[]>([]);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('annual');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Provision new tenant state
  const [newName, setNewName] = useState('');
  const [newCode, setNewCode] = useState('');
  const [newUniv, setNewUniv] = useState('VTU Belagavi');
  const [newEmail, setNewEmail] = useState('');
  const [newTier, setNewTier] = useState<SubscriptionTier>('professional');
  const [creating, setCreating] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [tenantList, quotaRep, backupList] = await Promise.all([
        listSaaSTenants(role, activeId),
        getTenantQuotaUsage(activeId),
        getBackupHistory(activeId),
      ]);
      setTenants(tenantList);
      setQuota(quotaRep);
      setBackups(backupList);
    } finally {
      setLoading(false);
    }
  }, [role, activeId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleProvisionTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newCode.trim() || !isAdmin) return;
    setError(null);
    setFeedback(null);
    setCreating(true);
    try {
      const res = await onboardInstitutionTenant(
        {
          name: newName,
          code: newCode,
          affiliated_university: newUniv,
          primary_contact_email: newEmail,
          plan_tier: newTier,
          activateImmediately: isSuperAdmin,
        },
        role
      );
      if (!res.success) {
        setError(res.error || 'Could not provision institution.');
        return;
      }
      setNewName('');
      setNewCode('');
      setNewEmail('');
      setFeedback(`Institution tenant "${res.tenant?.name}" (${res.tenant?.code}) onboarded cleanly.`);
      await loadAll();
    } finally {
      setCreating(false);
    }
  };

  const handleUpgradePlan = async (tier: SubscriptionTier) => {
    if (!isAdmin) return;
    setError(null);
    setFeedback(null);
    const res = await updateTenantSubscription(activeId, tier, billingCycle, role);
    if (!res.success) {
      setError(res.error || 'Failed to update subscription plan.');
      return;
    }
    setFeedback(`Subscription updated to "${tier.toUpperCase()}" (${billingCycle}).`);
    await loadAll();
  };

  const handleToggleTenantStatus = async (tenant: SaaSTenantRecord) => {
    setError(null);
    const nextStatus = tenant.status === 'suspended' ? 'active' : 'suspended';
    const res = await updateTenantStatus(tenant.id, nextStatus, role);
    if (!res.success) {
      setError(res.error || 'Failed to change tenant status.');
      return;
    }
    setFeedback(`Tenant ${tenant.name} marked ${nextStatus}.`);
    await loadAll();
  };

  const handleCreateBackup = async () => {
    setError(null);
    setFeedback(null);
    const actor = profile?.full_name || profile?.email || 'Tenant Admin';
    const { bundle, metadata } = await createInstitutionBackupBundle(actor, activeId, 'manual');
    downloadBackupBundleJson(bundle);
    setFeedback(
      `Backup created & downloaded (${metadata.snapshot_name} • checksum ${metadata.checksum} • ${bundle.recordCount} records).`
    );
    await loadAll();
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setFeedback(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as TenantBackupBundle;
      const check = validateBackupBundle(parsed);
      if (!check.valid) {
        setError(check.error || 'Invalid backup bundle.');
        return;
      }
      const actor = profile?.full_name || profile?.email || 'Tenant Admin';
      const res = await restoreInstitutionBackup(parsed, actor, role, activeId);
      if (!res.success) {
        setError(res.error || 'Restore failed.');
        return;
      }
      setFeedback(
        `Restore complete: recovered ${res.restoredTables} tables (${res.restoredRecords} records). Pre-restore safety backup saved.`
      );
      await loadAll();
    } catch {
      setError('Could not parse JSON backup file.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-600">
            <Building2 className="w-4 h-4" />
            Phase 5 • SaaS Administration &amp; Resilience
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">
            Tenant Administration, Subscription Plans &amp; Backup Recovery
          </h1>
          <p className="text-sm text-slate-500">
            Active Tenant Workspace: <span className="font-mono font-semibold text-slate-800">{activeId}</span> • Role:{' '}
            <span className="font-semibold text-indigo-700">{role}</span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/onboarding"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            Institution Onboarding <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <button
            type="button"
            onClick={loadAll}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl px-4 py-3 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}
      {feedback && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl px-4 py-3 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {feedback}
        </div>
      )}

      {/* Active Tenant Quota & Subscription Usage */}
      {quota && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
              <span>Current Subscription Plan</span>
              <CreditCard className="w-4 h-4 text-indigo-600" />
            </div>
            <p className="text-xl font-bold text-slate-900 mt-1">{quota.plan.name}</p>
            <p className="text-xs text-slate-500 mt-1">
              Billing: {quota.subscription.billing_cycle} • Status:{' '}
              <span className="font-semibold text-emerald-700">{quota.subscription.status}</span>
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <div className="text-xs text-slate-500 font-medium">Faculty Master Quota</div>
            <p className="text-xl font-bold text-slate-900 mt-1">
              {quota.facultyUsed}{' '}
              <span className="text-xs font-normal text-slate-400">/ {quota.plan.maxFaculty}</span>
            </p>
            <div className="w-full h-1.5 bg-slate-100 rounded-full mt-2 overflow-hidden">
              <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${quota.facultyPct}%` }} />
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <div className="text-xs text-slate-500 font-medium">Student Master Quota</div>
            <p className="text-xl font-bold text-slate-900 mt-1">
              {quota.studentsUsed}{' '}
              <span className="text-xs font-normal text-slate-400">/ {quota.plan.maxStudents}</span>
            </p>
            <div className="w-full h-1.5 bg-slate-100 rounded-full mt-2 overflow-hidden">
              <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${quota.studentsPct}%` }} />
            </div>
          </div>
        </div>
      )}

      {/* Subscription Plans Catalog */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">SaaS Subscription Plans</h2>
            <p className="text-xs text-slate-500">
              Select tier capacities and governance controls for the active institution tenant.
            </p>
          </div>
          <div className="inline-flex rounded-lg border border-slate-200 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setBillingCycle('monthly')}
              className={`px-3 py-1 rounded-md font-medium ${
                billingCycle === 'monthly' ? 'bg-indigo-600 text-white' : 'text-slate-600'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle('annual')}
              className={`px-3 py-1 rounded-md font-medium ${
                billingCycle === 'annual' ? 'bg-indigo-600 text-white' : 'text-slate-600'
              }`}
            >
              Annual (Save 17%)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {SAAS_SUBSCRIPTION_PLANS.map((plan) => {
            const isCurrent = quota?.plan.tier === plan.tier;
            const price = billingCycle === 'annual' ? plan.annualPriceInr : plan.monthlyPriceInr;
            return (
              <div
                key={plan.id}
                className={`rounded-xl border p-4 flex flex-col justify-between space-y-4 ${
                  isCurrent ? 'border-indigo-500 bg-indigo-50/40' : 'border-slate-200 bg-white'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-900">{plan.name}</span>
                    {isCurrent && (
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-indigo-600 text-white">
                        Active
                      </span>
                    )}
                  </div>
                  <div className="text-2xl font-extrabold text-slate-900">
                    ₹{price.toLocaleString('en-IN')}{' '}
                    <span className="text-xs font-normal text-slate-500">
                      /{billingCycle === 'annual' ? 'year' : 'month'}
                    </span>
                  </div>
                  <ul className="space-y-1.5 text-xs text-slate-600 pt-2">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  disabled={!isAdmin || isCurrent}
                  onClick={() => handleUpgradePlan(plan.tier)}
                  className={`w-full py-2 rounded-lg text-xs font-semibold transition-colors ${
                    isCurrent
                      ? 'bg-slate-200 text-slate-500 cursor-default'
                      : 'bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50'
                  }`}
                >
                  {isCurrent ? 'Current Active Plan' : `Switch to ${plan.name}`}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Tenant Administration & Onboarding Registry */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form
          onSubmit={handleProvisionTenant}
          className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3"
        >
          <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <Plus className="w-4 h-4 text-indigo-600" />
            Onboard New Institution Tenant
          </h2>
          <div className="space-y-2.5 text-xs">
            <label className="block space-y-1">
              <span className="font-medium text-slate-600">Institution Name *</span>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g., RV College of Engineering"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-medium text-slate-600">Institution Code *</span>
              <input
                type="text"
                required
                value={newCode}
                onChange={(e) => setNewCode(e.target.value)}
                placeholder="e.g., RVCE-BLR"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-medium text-slate-600">Affiliating University</span>
              <input
                type="text"
                value={newUniv}
                onChange={(e) => setNewUniv(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-medium text-slate-600">Admin Contact Email</span>
              <input
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="nba@institution.edu.in"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-medium text-slate-600">Initial Plan</span>
              <select
                value={newTier}
                onChange={(e) => setNewTier(e.target.value as SubscriptionTier)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                <option value="starter">Department Starter</option>
                <option value="professional">Accreditation Pro</option>
                <option value="enterprise">University Enterprise</option>
              </select>
            </label>
          </div>
          <button
            type="submit"
            disabled={!isAdmin || creating}
            className="w-full py-2 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {creating ? 'Provisioning...' : 'Provision Tenant Workspace'}
          </button>
        </form>

        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Registered Tenants ({tenants.length})
            </h2>
            <span className="text-xs text-slate-500">
              {isSuperAdmin ? 'Global Super-Admin View' : 'Tenant-Isolated Admin View'}
            </span>
          </div>

          {loading ? (
            <div className="p-6 text-xs text-slate-500">Loading tenant directory...</div>
          ) : tenants.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No custom tenants onboarded yet. Provision an institution tenant on the left to initialize multi-tenant SaaS records.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Institution</th>
                    <th className="px-4 py-2.5 font-semibold">Code</th>
                    <th className="px-4 py-2.5 font-semibold">Plan</th>
                    <th className="px-4 py-2.5 font-semibold">Status</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {tenants.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5">
                        <div className="font-semibold text-slate-900">{t.name}</div>
                        <div className="text-[11px] text-slate-500">{t.affiliated_university || t.id}</div>
                      </td>
                      <td className="px-4 py-2.5 font-mono text-slate-700">{t.code}</td>
                      <td className="px-4 py-2.5 capitalize">{t.plan_tier}</td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                            t.status === 'active'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-rose-50 text-rose-700 border border-rose-200'
                          }`}
                        >
                          {t.status}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right space-x-2">
                        {isSuperAdmin && t.id !== activeId && (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveInstitutionId(t.id);
                              loadAll();
                            }}
                            className="text-indigo-600 hover:underline font-medium"
                          >
                            Switch Workspace
                          </button>
                        )}
                        {isSuperAdmin && (
                          <button
                            type="button"
                            onClick={() => handleToggleTenantStatus(t)}
                            className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900"
                          >
                            {t.status === 'suspended' ? (
                              <>
                                <PlayCircle className="w-3.5 h-3.5 text-emerald-600" /> Activate
                              </>
                            ) : (
                              <>
                                <Ban className="w-3.5 h-3.5 text-rose-600" /> Suspend
                              </>
                            )}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Backup & Recovery Section */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-indigo-600" />
              Tenant Backup &amp; Checksum-Verified Point-in-Time Recovery
            </h2>
            <p className="text-xs text-slate-500">
              Exports all institution-isolated C1–C9, Central Masters, Approvals, and Evidence metadata into an FNV-1a checksummed JSON snapshot.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!isAdmin}
              onClick={handleCreateBackup}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <HardDriveDownload className="w-4 h-4" />
              Create &amp; Download Backup (.json)
            </button>

            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer">
              <Upload className="w-4 h-4 text-indigo-600" />
              Restore From Backup JSON
              <input
                type="file"
                accept=".json,application/json"
                disabled={!isAdmin}
                onChange={handleRestoreFile}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {backups.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500 bg-slate-50 rounded-lg border border-slate-200">
            No backups created for this tenant yet. Click &quot;Create &amp; Download Backup (.json)&quot; to capture a recovery snapshot.
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2 font-semibold">Snapshot</th>
                  <th className="px-4 py-2 font-semibold">Type</th>
                  <th className="px-4 py-2 font-semibold">Checksum</th>
                  <th className="px-4 py-2 font-semibold">Tables / Records</th>
                  <th className="px-4 py-2 font-semibold">Created By</th>
                  <th className="px-4 py-2 font-semibold">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {backups.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2 font-mono text-slate-800">{b.snapshot_name}</td>
                    <td className="px-4 py-2 capitalize">{b.backup_type}</td>
                    <td className="px-4 py-2 font-mono text-emerald-700">{b.checksum}</td>
                    <td className="px-4 py-2">
                      {b.table_count} tables / {b.record_count} records
                    </td>
                    <td className="px-4 py-2">{b.created_by}</td>
                    <td className="px-4 py-2 text-slate-500">
                      {new Date(b.created_at).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
