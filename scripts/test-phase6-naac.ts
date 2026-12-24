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

  const { setActiveInstitutionId, saveStorageData } = await import('../lib/storage');
  const { addC1Record } = await import('../lib/c1-c2-c3-data');
  const {
    NAAC_CATEGORY_PROFILES,
    getNAACFrameworkConfig,
    saveNAACFrameworkConfig,
    saveCustomNAACMetric,
    toggleNAACMetricEnabled,
    upsertNAACMetricResponse,
    computeNAACScorecard,
    resolveNAACLetterGrade,
    populateNAACMetricsFromCentralMasters,
    createNAACReportSnapshot,
    getNAACReports,
    buildNAACWordHtml,
    buildNAACExcelWorkbook,
  } = await import('../lib/naac-framework-engine');

  console.log('--- Phase 6 Independent Configurable NAAC Framework Verification ---');

  setActiveInstitutionId('inst-naac-alpha');

  // 1. Confirm NAAC scoring is decoupled from NBA scores
  await addC1Record({ category: 'peo_statement', title: 'NBA PEO', status: 'verified' }, 'inst-naac-alpha');
  const emptyNaac = computeNAACScorecard('2025-26', 'inst-naac-alpha');
  assert.strictEqual(emptyNaac.institutionalCGPA, 0, 'NBA records must NOT inflate NAAC CGPA');
  assert.strictEqual(emptyNaac.letterGrade, 'D');
  assert.strictEqual(emptyNaac.accreditationStatus, 'Not Accredited');
  console.log('1. Confirmed strict decoupling from NBA scoring logic (0.00 CGPA, Grade D)');

  // 2. Configurable Institution Category + Custom Metric + RBAC
  const deniedCfg = saveNAACFrameworkConfig({ institution_category: 'university' }, 'faculty', 'inst-naac-alpha');
  assert.strictEqual(deniedCfg.success, false, 'Faculty cannot reconfigure NAAC profile');

  const okUniv = saveNAACFrameworkConfig({ institution_category: 'university' }, 'iqac_coordinator', 'inst-naac-alpha');
  assert.strictEqual(okUniv.success, true);
  assert.strictEqual(getNAACFrameworkConfig('inst-naac-alpha').criterion_weights[3], 250);
  assert.strictEqual(NAAC_CATEGORY_PROFILES.university.weights[3], 250);

  // Add custom metric & toggle
  const customAdd = saveCustomNAACMetric(
    {
      criterion_no: 7,
      key_indicator_code: '7.4',
      key_indicator_name: 'Sustainability Audit',
      metric_code: '7.4.1',
      metric_title: 'Solar power generation percentage on campus',
      metric_type: 'QnM',
      weightage_marks: 20,
      benchmark_value: 50,
      unit: '%',
      is_enabled: true,
    },
    'nba_coordinator',
    'inst-naac-alpha'
  );
  assert.strictEqual(customAdd.success, true);
  const toggleRes = toggleNAACMetricEnabled('7.4.1', false, 'iqac_coordinator', 'inst-naac-alpha');
  assert.strictEqual(toggleRes.success, true);
  assert.strictEqual(
    computeNAACScorecard('2025-26', 'inst-naac-alpha').criteriaSummaries[6].totalEnabledMetrics,
    3
  );
  toggleNAACMetricEnabled('7.4.1', true, 'iqac_coordinator', 'inst-naac-alpha');
  console.log('2. Configurable University/Autonomous/UG profiles & custom metrics verified');

  // 3. Populate all 7 criteria with benchmark-achieving QnM + QlM responses
  const scorecardBefore = computeNAACScorecard('2025-26', 'inst-naac-alpha');
  assert.strictEqual(scorecardBefore.criteriaSummaries.length, 7);

  // Switch back to Affiliated UG and score all enabled metrics at 3.5+ GP
  saveNAACFrameworkConfig({ institution_category: 'affiliated_ug' }, 'college_admin', 'inst-naac-alpha');
  const allDefs = (await import('../lib/naac-framework-engine')).getNAACMetricDefinitions('inst-naac-alpha');
  for (const def of allDefs) {
    if (def.metric_type === 'QnM') {
      upsertNAACMetricResponse(
        {
          metric_code: def.metric_code,
          academic_year: '2025-26',
          numeric_value: def.benchmark_value * 0.9, // 3.60 GP
          status: 'verified',
        },
        'inst-naac-alpha'
      );
    } else {
      upsertNAACMetricResponse(
        {
          metric_code: def.metric_code,
          academic_year: '2025-26',
          grade_level: 4, // 4.00 GP
          qualitative_narrative: 'Verified institutional IQAC process documented with evidence.',
          status: 'verified',
        },
        'inst-naac-alpha'
      );
    }
  }

  const scored = computeNAACScorecard('2025-26', 'inst-naac-alpha');
  assert.ok(scored.institutionalCGPA >= 3.51, `Expected CGPA >= 3.51, got ${scored.institutionalCGPA}`);
  assert.strictEqual(scored.letterGrade, 'A++');
  assert.strictEqual(scored.accreditationStatus, 'Accredited');
  assert.strictEqual(
    Number((scored.qnmScoreSharePercent + scored.qlmScoreSharePercent).toFixed(1)),
    100
  );
  assert.deepStrictEqual(resolveNAACLetterGrade(3.26), { letterGrade: 'A+', accreditationStatus: 'Accredited' });
  assert.deepStrictEqual(resolveNAACLetterGrade(1.4), { letterGrade: 'D', accreditationStatus: 'Not Accredited' });
  console.log(`3. NAAC CGPA (${scored.institutionalCGPA}/4.00) & Grade (${scored.letterGrade}) calculation verified`);

  // 4. Optional Central Master Bridge & Tenant Isolation
  saveStorageData('faculty_master', [{ id: 'f1', highest_degree: 'Ph.D.' }, { id: 'f2', highest_degree: 'M.Tech' }], 'inst-naac-beta');
  saveStorageData('c5_research_publications', [{ id: 'p1' }, { id: 'p2' }], 'inst-naac-beta');
  const populated = populateNAACMetricsFromCentralMasters('2025-26', 'inst-naac-beta');
  assert.strictEqual(populated, 2);

  const betaScore = computeNAACScorecard('2025-26', 'inst-naac-beta');
  assert.ok(betaScore.institutionalCGPA > 0 && betaScore.institutionalCGPA < 3.5);
  assert.strictEqual(computeNAACScorecard('2025-26', 'inst-naac-empty').institutionalCGPA, 0);
  console.log('4. Optional Central Master sync bridge & tenant isolation verified');

  // 5. IIQA/SSR/AQAR Snapshot + Word & Excel Exporters
  const rep = createNAACReportSnapshot('SSR', 'NAAC SSR Cycle 2', '2025-26', 'IQAC Coordinator', 'inst-naac-alpha');
  assert.strictEqual(rep.letter_grade_snapshot, 'A++');
  assert.strictEqual(getNAACReports('inst-naac-alpha').length, 1);

  const wordHtml = buildNAACWordHtml('2025-26', 'inst-naac-alpha');
  assert.ok(wordHtml.includes('NATIONAL ASSESSMENT AND ACCREDITATION COUNCIL'));
  assert.ok(wordHtml.includes('Grade: A++'));

  const wb = buildNAACExcelWorkbook('2025-26', 'inst-naac-alpha');
  assert.deepStrictEqual(wb.SheetNames, ['NAAC Summary', '7-Criteria GPA', 'QnM & QlM Metrics']);
  console.log('5. NAAC IIQA/SSR/AQAR snapshot, Word (.doc) & Excel (.xlsx) exporters verified');

  console.log('ALL PHASE 6 NAAC EXTENSION TESTS PASSED!');
}

runTests().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
