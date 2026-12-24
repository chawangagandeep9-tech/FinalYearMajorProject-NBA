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
  const {
    upsertAcademicYear,
    setActiveAcademicYear,
    getActiveAcademicYear,
    getAcademicYears,
    resolveNBAWindowFromYears,
  } = await import('../lib/academic-year-master');
  const {
    registerCentralEvidence,
    getUnifiedEvidenceRepository,
    verifyCentralEvidenceItem,
  } = await import('../lib/evidence-repository');
  const { syncCoursesToCentralMaster, getCourseMasterRecords } = await import('../lib/course-master');
  const { createFacultyMasterRecord } = await import('../lib/faculty-service');
  const {
    fetchFacultyCadre,
    fetchFacultyQualification,
    fetchFacultyMetrics,
    fetchFacultyRetention,
  } = await import('../lib/criterion5-data');
  const { fetchStudents, fetchBatchMetrics, fetchPlacements } = await import('../lib/criterion4-data');
  const { getC1Records, getC3Records } = await import('../lib/c1-c2-c3-data');
  const { getC8Records, getC9Records } = await import('../lib/c8-c9-data');
  const {
    runAutomaticDataMapping,
    getCentralMasterOverview,
    getCentralSyncLogs,
  } = await import('../lib/central-integration-engine');

  console.log('--- Phase 3 Central Data Integration & Automatic Mapping Verification ---');

  setActiveInstitutionId('inst-alpha');

  // 1. Academic Year Master
  await upsertAcademicYear({ academic_year: '2024-25', nba_label: 'CAYm1', is_active: false, is_locked: false }, 'inst-alpha');
  await upsertAcademicYear({ academic_year: '2025-26', nba_label: 'CAY', is_active: true, is_locked: false }, 'inst-alpha');
  await setActiveAcademicYear('2025-26', 'inst-alpha');
  assert.strictEqual(await getActiveAcademicYear('inst-alpha'), '2025-26');
  const win = resolveNBAWindowFromYears(await getAcademicYears('inst-alpha'));
  assert.strictEqual(win.cay, '2025-26');
  assert.strictEqual(win.caym1, '2024-25');
  assert.strictEqual((await getAcademicYears('inst-beta')).length, 0, 'Academic year leaked across institutions');
  console.log('1. Academic Year Master (CAY/CAYm1 window & isolation) verified');

  // 2. Evidence Repository unification & RBAC verification
  const ev1 = await registerCentralEvidence(
    {
      title: 'NBA BoS Curriculum Minutes',
      file_name: 'bos_minutes_2025.pdf',
      source_module: 'course',
      academic_year: '2025-26',
      criteria_tags: ['C1', 'C3'],
      uploaded_by: 'HOD CSE',
    },
    'inst-alpha'
  );
  // Seed a proof attachment from ProofModal store to confirm repository unification
  saveStorageData(
    'proof_documents',
    [
      {
        id: 'proof_test_1',
        referenceId: 'lab-1',
        criterionNo: 7,
        title: 'Lab Safety Audit',
        fileName: 'lab_safety.pdf',
        fileSizeKb: 120,
        uploadedBy: 'Lab Head',
        uploadedAt: new Date().toISOString(),
        verified: false,
      },
    ],
    'inst-alpha'
  );

  const deniedVerify = await verifyCentralEvidenceItem(ev1.id, 'Prof Faculty', 'faculty', 'verified', 'inst-alpha');
  assert.strictEqual(deniedVerify.success, false, 'Faculty should not verify central evidence');

  const okVerify = await verifyCentralEvidenceItem(ev1.id, 'NBA Coord', 'nba_coordinator', 'verified', 'inst-alpha');
  assert.strictEqual(okVerify.success, true);

  const unifiedAll = await getUnifiedEvidenceRepository({}, 'inst-alpha');
  assert.strictEqual(unifiedAll.length, 2, 'Unified evidence should merge native + proof attachment without duplicates');
  assert.strictEqual((await getUnifiedEvidenceRepository({ criterion: 'C7' }, 'inst-alpha')).length, 1);
  assert.strictEqual((await getUnifiedEvidenceRepository({}, 'inst-beta')).length, 0, 'Evidence leaked across institutions');
  console.log('2. Unified Evidence Repository & RBAC verification verified');

  // 3. Course Master & VTU sync
  await syncCoursesToCentralMaster(
    [
      {
        code: 'BCS401',
        name: 'Analysis & Design of Algorithms',
        branch: 'cse',
        semester: 4,
        credits: 4,
        hours: 60,
        type: 'core',
        category: 'PC',
        outcomes: ['CO1', 'CO2', 'CO3', 'CO4', 'CO5'],
        coDefined: true,
        mapped: true,
      },
    ],
    '2025-26',
    'inst-alpha'
  );
  assert.strictEqual((await getCourseMasterRecords('inst-alpha')).length, 1);
  assert.strictEqual(getStorageData<any>('subjects', [], 'inst-alpha').length, 1);
  console.log('3. Course Master dual-sync to subjects verified');

  // 4. Central Faculty Master + Student Master
  await createFacultyMasterRecord(
    {
      faculty_id: 'FAC-101',
      name: 'Dr. Ananya Rao',
      email: 'ananya@alpha.edu',
      department: 'CSE',
      highest_degree: 'Ph.D.',
      university: 'VTU Belagavi',
      specialization: 'Distributed Systems',
      designation_joining: 'Assistant Professor',
      present_designation: 'Professor',
      joining_date_institute: '2018-06-01',
      nature_of_association: 'Regular',
      pan_no: 'ABCDE1234F',
      status: 'active',
      currently_associated: true,
    },
    'Admin'
  );
  await createFacultyMasterRecord(
    {
      faculty_id: 'FAC-102',
      name: 'Prof. Kiran Bhat',
      email: 'kiran@alpha.edu',
      department: 'CSE',
      highest_degree: 'M.Tech',
      university: 'VTU Belagavi',
      specialization: 'Cloud Computing',
      designation_joining: 'Assistant Professor',
      present_designation: 'Assistant Professor',
      joining_date_institute: '2024-01-10',
      nature_of_association: 'Regular',
      pan_no: 'FGHIJ5678K',
      status: 'active',
      currently_associated: true,
    },
    'Admin'
  );

  saveStorageData(
    'students_portal',
    [
      {
        id: 'stu-1',
        name: 'Aarav Sharma',
        email: 'aarav@alpha.edu',
        department: 'CSE',
        semester: 7,
        admissionNumber: '1AB22CS001',
        cgpa: 8.8,
        backlogs: 0,
        status: 'active',
        placement: { company: 'Infosys', package: 9.5 },
      },
      {
        id: 'stu-2',
        name: 'Diya Nair',
        email: 'diya@alpha.edu',
        department: 'CSE',
        semester: 7,
        admissionNumber: '1AB22CS002',
        cgpa: 8.2,
        backlogs: 0,
        status: 'active',
      },
    ],
    'inst-alpha'
  );

  // 5. Run Automatic Data Mapping (twice to assert idempotency)
  const sync1 = await runAutomaticDataMapping('test_suite', '2025-26', 'inst-alpha');
  const sync2 = await runAutomaticDataMapping('test_suite_repeat', '2025-26', 'inst-alpha');

  assert.strictEqual(sync1.faculty_synced, 2);
  assert.strictEqual(sync1.students_synced, 2);
  assert.strictEqual(sync1.courses_synced, 1);
  assert.ok(sync1.criteria_updated.includes('C1'));
  assert.ok(sync1.criteria_updated.includes('C3'));
  assert.ok(sync1.criteria_updated.includes('C4'));
  assert.ok(sync1.criteria_updated.includes('C5'));
  assert.ok(sync1.criteria_updated.includes('C8'));
  assert.ok(sync1.criteria_updated.includes('C9'));

  // Verify C5 Cadre/Qual/Retention/SFR populated automatically
  const cadre = await fetchFacultyCadre('inst-alpha');
  const qual = await fetchFacultyQualification('inst-alpha');
  const metrics = await fetchFacultyMetrics('inst-alpha');
  const retention = await fetchFacultyRetention('inst-alpha');
  assert.strictEqual(cadre.length, 1);
  assert.strictEqual(cadre[0].professor_count, 1);
  assert.strictEqual(cadre[0].asst_prof_count, 1);
  assert.strictEqual(qual[0].phd_count, 1);
  assert.strictEqual(qual[0].masters_count, 1);
  assert.strictEqual(metrics[0].sfr_ratio, 1); // 2 students / 2 faculty
  assert.strictEqual(retention[0].retained_count, 1); // Dr. Ananya >= 3 yrs

  // Verify C4 Students, Batch Metrics, Placements & C1/C3/C8/C9 idempotent sync
  assert.strictEqual((await fetchStudents('inst-alpha')).length, 2);
  assert.strictEqual((await fetchBatchMetrics('inst-alpha')).length, 1);
  assert.strictEqual((await fetchPlacements('inst-alpha')).length, 1);
  assert.strictEqual((await getC1Records('inst-alpha')).length, 1, 'Repeated sync must not duplicate C1 NcRF row');
  assert.strictEqual((await getC3Records('inst-alpha')).length, 1, 'Repeated sync must not duplicate C3 CO row');
  assert.strictEqual((await getC8Records('inst-alpha')).length, 1, 'Repeated sync must not duplicate C8 trend row');
  assert.strictEqual((await getC9Records('inst-alpha')).length, 1, 'Repeated sync must not duplicate C9 mentoring row');
  assert.strictEqual((await getCentralSyncLogs('inst-alpha')).length >= 2, true);
  console.log('4. Automatic C1–C9 mapping & idempotency verified:', sync2.summary);

  // 6. Empty isolated institution remains clean (zero data = zero sync rows)
  const betaOverview = await getCentralMasterOverview('inst-beta');
  assert.strictEqual(betaOverview.facultyCount, 0);
  assert.strictEqual(betaOverview.studentCount, 0);
  assert.strictEqual(betaOverview.courseCount, 0);
  assert.strictEqual(betaOverview.evidenceCount, 0);
  const betaSync = await runAutomaticDataMapping('empty_check', '2025-26', 'inst-beta');
  assert.strictEqual(betaSync.criteria_updated.length, 0);
  console.log('5. Empty institution zero-leak & zero-demo-data verified');

  console.log('ALL PHASE 3 CENTRAL DATA INTEGRATION TESTS PASSED!');
}

runTests().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
