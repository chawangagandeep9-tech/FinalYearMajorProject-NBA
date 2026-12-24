import assert from 'node:assert';

async function runTests() {
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://placeholder.supabase.co';
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'placeholder-anon-key';

  const storageBacking = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => storageBacking.get(k) ?? null,
    setItem: (k: string, v: string) => storageBacking.set(k, v),
    removeItem: (k: string) => storageBacking.delete(k),
    clear: () => storageBacking.clear(),
    key: (idx: number) => Array.from(storageBacking.keys())[idx] ?? null,
    get length() {
      return storageBacking.size;
    },
  };
  (globalThis as any).localStorage = mockStorage;
  (globalThis as any).window = { localStorage: mockStorage };

  const { setActiveInstitutionId, saveStorageData, getStorageData } = await import('../lib/storage');
  const { addC1Record, getC1Records } = await import('../lib/c1-c2-c3-data');
  const {
    onboardInstitutionTenant,
    listSaaSTenants,
    updateTenantSubscription,
    updateTenantStatus,
    getTenantQuotaUsage,
  } = await import('../lib/saas-tenant-service');
  const {
    createInstitutionBackupBundle,
    validateBackupBundle,
    restoreInstitutionBackup,
    getBackupHistory,
  } = await import('../lib/backup-recovery-service');

  console.log('--- Phase 5 SaaS Readiness Verification ---');

  // 1. Institution Onboarding & RBAC
  const deniedOnboard = await onboardInstitutionTenant(
    { name: 'Unauthorized College', code: 'UNAUTH' },
    'student'
  );
  assert.strictEqual(deniedOnboard.success, false, 'Student should not onboard tenant');

  const t1Res = await onboardInstitutionTenant(
    {
      id: 'tenant-rvce',
      name: 'RV College of Engineering',
      code: 'RVCE',
      affiliated_university: 'VTU Belagavi',
      plan_tier: 'professional',
    },
    'college_admin'
  );
  assert.strictEqual(t1Res.success, true);

  const t2Res = await onboardInstitutionTenant(
    {
      id: 'tenant-bmsce',
      name: 'BMS College of Engineering',
      code: 'BMSCE',
      affiliated_university: 'VTU Belagavi',
      plan_tier: 'enterprise',
    },
    'super_admin'
  );
  assert.strictEqual(t2Res.success, true);

  const adminList = await listSaaSTenants('college_admin', 'tenant-rvce');
  assert.strictEqual(adminList.length, 1);
  assert.strictEqual(adminList[0].id, 'tenant-rvce');

  const superList = await listSaaSTenants('super_admin');
  assert.strictEqual(superList.length, 2);
  console.log('1. Institution Onboarding & multi-tenant RBAC directory verified');

  // 2. Subscription Plans & Quota Usage
  const deniedPlan = await updateTenantSubscription('tenant-rvce', 'starter', 'monthly', 'faculty');
  assert.strictEqual(deniedPlan.success, false, 'Faculty cannot change subscription plan');

  const okPlan = await updateTenantSubscription('tenant-rvce', 'starter', 'annual', 'college_admin');
  assert.strictEqual(okPlan.success, true);

  setActiveInstitutionId('tenant-rvce');
  saveStorageData('faculty_master', Array.from({ length: 65 }, (_, i) => ({ id: `f-${i}` })), 'tenant-rvce');
  const quota = await getTenantQuotaUsage('tenant-rvce');
  assert.strictEqual(quota.plan.tier, 'starter');
  assert.strictEqual(quota.facultyUsed, 65);
  assert.strictEqual(quota.withinQuota, false);
  assert.ok(quota.warnings.length > 0);
  console.log('2. Subscription plan switching & quota threshold enforcement verified');

  // 3. Tenant Administration (Suspend / Activate)
  const deniedSuspend = await updateTenantStatus('tenant-bmsce', 'suspended', 'college_admin');
  assert.strictEqual(deniedSuspend.success, false, 'Only super_admin can suspend tenants');

  const okSuspend = await updateTenantStatus('tenant-bmsce', 'suspended', 'super_admin');
  assert.strictEqual(okSuspend.success, true);
  const refreshedList = await listSaaSTenants('super_admin');
  assert.strictEqual(refreshedList.find((t) => t.id === 'tenant-bmsce')?.status, 'suspended');
  console.log('3. Tenant suspension & activation RBAC verified');

  // 4. Backup & Point-in-Time Recovery (Checksum, Tamper Detection, Isolation)
  await addC1Record({ category: 'vision_mission', title: 'RVCE Vision Statement', status: 'verified' }, 'tenant-rvce');
  const { bundle, metadata } = await createInstitutionBackupBundle('Dr. Admin', 'tenant-rvce', 'manual');
  assert.ok(bundle.tableCount >= 3);
  assert.ok(bundle.recordCount >= 66);
  assert.strictEqual(validateBackupBundle(bundle).valid, true);
  assert.strictEqual(metadata.checksum, bundle.checksum);

  // Tamper check
  const tampered = JSON.parse(JSON.stringify(bundle));
  tampered.tables.c1_curriculum_records[0].title = 'TAMPERED';
  assert.strictEqual(validateBackupBundle(tampered).valid, false, 'Tampered backup must fail checksum');

  // Cross-tenant restore protection for non-super-admin
  const crossRestore = await restoreInstitutionBackup(bundle, 'BMS Admin', 'college_admin', 'tenant-bmsce');
  assert.strictEqual(crossRestore.success, false, 'Cross-tenant restore must be blocked for college_admin');

  // Simulate data loss on tenant-rvce and recover
  mockStorage.removeItem('nba_inst_tenant-rvce_faculty_master');
  mockStorage.removeItem('nba_inst_tenant-rvce_c1_curriculum_records');
  assert.strictEqual((await getC1Records('tenant-rvce')).length, 0);

  const restored = await restoreInstitutionBackup(bundle, 'Dr. Admin', 'college_admin', 'tenant-rvce');
  assert.strictEqual(restored.success, true);
  assert.strictEqual(getStorageData<any>('faculty_master', [], 'tenant-rvce').length, 65);
  assert.strictEqual((await getC1Records('tenant-rvce')).length, 1);

  const backupHistory = await getBackupHistory('tenant-rvce');
  assert.ok(backupHistory.some((b) => b.backup_type === 'manual'));
  assert.ok(backupHistory.some((b) => b.backup_type === 'pre_restore'));
  console.log('4. Backup checksum verification, tamper guard & full point-in-time recovery verified');

  console.log('ALL PHASE 5 SAAS READINESS TESTS PASSED!');
}

runTests().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
