import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

async function runTests() {
  // Set placeholder Supabase env & mock browser globals BEFORE loading app modules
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

  const { setActiveInstitutionId } = await import('../lib/storage');
  const { NBA_CRITERIA_METADATA } = await import('../lib/faculty-types');
  const {
    aggregateNBAScore,
    calculateFirstYearSFRMarks,
    calculateResearchConsultancyPoints,
  } = await import('../lib/nba-math-engine');
  const {
    computeC1Score,
    computeC2Score,
    computeC3Score,
    addC1Record,
    getC1Records,
    addC2Record,
    getC2Records,
    addC3Record,
    getC3Records,
  } = await import('../lib/c1-c2-c3-data');
  const { computeNBAScore } = await import('../lib/criterion4-data');
  const { computeC5NBAScore } = await import('../lib/criterion5-data');
  const { computeC6ContributionScore } = await import('../lib/c6-contributions-data');
  const { computeC6NBAScore } = await import('../lib/criterion6-data');
  const {
    computeC8Score,
    computeC9Score,
    addC8Record,
    getC8Records,
    addC9Record,
    getC9Records,
  } = await import('../lib/c8-c9-data');
  const {
    getCriterionApproval,
    getCriterionApprovalHistory,
    performCriterionApprovalAction,
  } = await import('../lib/criterion-approvals');
  console.log('--- Phase 2 NBA Criteria C1-C9 & Approvals Verification ---');

  // 1. Validate GAPC V4.0 total marks = 1000 & routes C1..C9
  const metaList = Object.values(NBA_CRITERIA_METADATA);
  const metaSum = metaList.reduce((acc, m) => acc + m.maxMarks, 0);
  assert.strictEqual(metaSum, 1000, `Expected 1000 marks total, got ${metaSum}`);
  for (let i = 1; i <= 9; i++) {
    const key = `C${i}` as keyof typeof NBA_CRITERIA_METADATA;
    assert.strictEqual(NBA_CRITERIA_METADATA[key].route, `/criterion${i}`, `${key} route mismatch`);
  }
  console.log('1. Metadata & /criterion1../criterion9 routes verified (1000 Marks)');

  // 2. Zero-data returns 0 across ALL C1-C9
  assert.strictEqual(computeC1Score([], 0).totalScore, 0);
  assert.strictEqual(computeC2Score([]).totalScore, 0);
  assert.strictEqual(computeC3Score([]).totalScore, 0);
  assert.strictEqual(computeNBAScore([], [], [], [], [], [], []).totalEarned, 0);
  assert.strictEqual(computeC5NBAScore([], [], [], [], [], [], [], []).totalEarned, 0);
  assert.strictEqual(computeC6ContributionScore([], [], [], []).totalEarned, 0);
  assert.strictEqual(computeC6NBAScore([], [], [], [], [], [], [], []).totalEarned, 0);
  assert.strictEqual(computeC8Score([]).totalScore, 0);
  assert.strictEqual(computeC9Score([]).totalScore, 0);
  console.log('2. Strict zero-data policy verified across all C1-C9 scoring engines');

  // 3. Validate C4 calculations (incl. 10% lateral entry cap & 120 max)
  const c4Score = computeNBAScore(
    [],
    Array.from({ length: 45 }, (_, i) => ({ id: `p${i}`, student_name: `S${i}` } as any)),
    Array.from({ length: 5 }, (_, i) => ({ id: `h${i}` } as any)),
    [{ id: 'e1' } as any],
    Array.from({ length: 10 }, (_, i) => ({ id: `a${i}` } as any)),
    [],
    [
      {
        id: 'bm1',
        academic_year: '2025-26',
        batch_year: '2022',
        sanctioned_seats: 100,
        admitted_students: 95, // >=90% -> 20 marks
        lateral_entry: 30, // capped at 10% of 100 = 10 -> effective denom = 105
        graduated_without_backlog: 84,
        graduated_within_duration: 0, // 84/105 = 80% -> 16 marks
        third_year_students_appeared: 100,
        third_year_students_successful: 90,
        third_year_gpa_sum: 850, // meanGpa = 8.5, API = 8.5 * 0.9 = 7.65 -> (7.65/10)*25 = 19.13
        final_year_total: 100,
        total_students: 300,
      } as any,
    ]
  );
  assert.strictEqual(c4Score.totalMax, 120);
  assert.strictEqual(c4Score.subScores[0].earnedMarks, 20);
  assert.strictEqual(c4Score.subScores[1].earnedMarks, 16);
  assert.ok(c4Score.subScores[2].earnedMarks > 19 && c4Score.subScores[2].earnedMarks <= 19.2);
  console.log('3. C4 calculations & 10% lateral entry cap validated:', c4Score.totalEarned, '/ 120');

  // 4. Validate C5 calculations (GAPC V4.0 linear SFR 30 - 1.5*(SFR-15))
  const c5Score = computeC5NBAScore(
    [{ id: 'm1', academic_year: '2025-26', department: 'CSE', total_students: 360, total_faculty: 20, sfr_ratio: 18 } as any],
    [{ id: 'c1', academic_year: '2025-26', department: 'CSE', professor_count: 3, assoc_prof_count: 5, asst_prof_count: 12, total_faculty: 20 } as any],
    [{ id: 'q1', academic_year: '2025-26', department: 'CSE', phd_count: 10, mtech_count: 10, btech_count: 0, total_faculty: 20 } as any],
    [{ id: 'r1', batch_year: '2025', department: 'CSE', faculty_at_start: 20, faculty_retained: 18, retention_rate: 90 } as any],
    [{ id: 'i1' } as any],
    [{ id: 'f1' } as any],
    [{ id: 'p1' } as any],
    [{ id: 'pr1' } as any]
  );
  // SFR = 18 -> 30 - 1.5 * (18 - 15) = 25.5
  assert.strictEqual(c5Score.subScores[0].earnedMarks, 25.5);
  assert.strictEqual(c5Score.totalMax, 100);
  console.log('4. C5 calculations & linear SFR validated:', c5Score.totalEarned, '/ 100');

  // 5. Validate C6 Contributions (120 Marks) + calculateResearchConsultancyPoints
  assert.strictEqual(calculateResearchConsultancyPoints(15), 15);
  assert.strictEqual(calculateResearchConsultancyPoints(10), 9);
  const c6Score = computeC6ContributionScore(
    Array.from({ length: 5 }, (_, i) => ({ id: `f${i}` } as any)), // 10 marks
    Array.from({ length: 4 }, (_, i) => ({ id: `i${i}` } as any)), // 8 marks
    [
      { id: 'pub1', publication_type: 'journal', indexed_in: 'sci' } as any,
      { id: 'pub2', publication_type: 'journal', indexed_in: 'scopus' } as any,
      { id: 'pat1', publication_type: 'patent', indexed_in: 'sci' } as any,
    ], // pubs=7, patents=3
    [
      { id: 'rp1', title: 'AI Lab R&D', funding_agency: 'DST', amount: 1200000 } as any, // 12 Lakhs -> 12 marks
      { id: 'rp2', title: 'Cloud Consultancy', funding_agency: 'Industry Partner', amount: 600000 } as any, // 6 Lakhs -> 6 marks
    ]
  );
  assert.strictEqual(c6Score.totalMax, 120);
  assert.strictEqual(c6Score.totalEarned, 46); // 10 + 8 + 7 + 18 + 3 = 46
  console.log('5. C6 Faculty Contributions calculations validated:', c6Score.totalEarned, '/ 120');

  // 6. Validate C1, C2, C3, C8, C9 & First-Year SFR + Institution Isolation
  setActiveInstitutionId('inst-alpha');
  await addC1Record({ category: 'peo_statement', title: 'PEO 1 Quality', status: 'verified' }, 'inst-alpha');
  await addC2Record({ category: 'pedagogical_initiative', title: 'Flipped Labs', ict_tool: 'Moodle' }, 'inst-alpha');
  await addC3Record(
    {
      category: 'cie_moderation',
      course_code: 'BCS401',
      course_name: 'Algorithms',
      semester: 4,
      bloom_coverage_percent: 80,
      direct_attainment: 2.5,
      indirect_attainment: 2.5,
    },
    'inst-alpha'
  );
  await addC8Record({ category: 'po_pso_action', title: 'Closed PO3 Gap', closure_status: 'closed' }, 'inst-alpha');
  await addC9Record(
    { category: 'first_year_sfr', title: 'First Year Cohort', ns1_students: 9, ns2_students: 5, rf4_faculty: 10 },
    'inst-alpha'
  );
  const fySfr = calculateFirstYearSFRMarks(9, 5, 10); // (7.2+1)/10 = 82% -> 5 marks
  assert.strictEqual(fySfr.marks, 5);

  assert.strictEqual((await getC1Records('inst-alpha')).length, 1);
  assert.strictEqual((await getC1Records('inst-beta')).length, 0, 'C1 leaked across institutions!');
  assert.strictEqual((await getC2Records('inst-beta')).length, 0, 'C2 leaked across institutions!');
  assert.strictEqual((await getC3Records('inst-beta')).length, 0, 'C3 leaked across institutions!');
  assert.strictEqual((await getC8Records('inst-beta')).length, 0, 'C8 leaked across institutions!');
  assert.strictEqual((await getC9Records('inst-beta')).length, 0, 'C9 leaked across institutions!');
  console.log('6. C1, C2, C3, C8, C9 persistence & institution isolation verified');

  // 7. Criterion-Level Approvals RBAC + Audit Trail
  const deniedStudent = await performCriterionApprovalAction({
    criterionNo: 4,
    action: 'submit_for_verification',
    actorName: 'Student User',
    actorRole: 'student',
    scoreSnapshot: 70,
    collegeId: 'inst-alpha',
  });
  assert.strictEqual(deniedStudent.success, false);

  const submitted = await performCriterionApprovalAction({
    criterionNo: 4,
    action: 'submit_for_verification',
    actorName: 'Dr. HOD',
    actorRole: 'department_hod',
    scoreSnapshot: 70,
    collegeId: 'inst-alpha',
  });
  assert.strictEqual(submitted.success, true);
  assert.strictEqual(submitted.record?.status, 'needs_verification');

  const deniedFacultyApprove = await performCriterionApprovalAction({
    criterionNo: 4,
    action: 'approve',
    actorName: 'Prof. Faculty',
    actorRole: 'faculty',
    scoreSnapshot: 70,
    collegeId: 'inst-alpha',
  });
  assert.strictEqual(deniedFacultyApprove.success, false);

  const missingRemarksReject = await performCriterionApprovalAction({
    criterionNo: 4,
    action: 'reject',
    actorName: 'NBA Coord',
    actorRole: 'nba_coordinator',
    scoreSnapshot: 70,
    remarks: '',
    collegeId: 'inst-alpha',
  });
  assert.strictEqual(missingRemarksReject.success, false);

  const approved = await performCriterionApprovalAction({
    criterionNo: 4,
    action: 'approve',
    actorName: 'NBA Coord',
    actorRole: 'nba_coordinator',
    remarks: 'Verified batch metrics and placement sheets.',
    scoreSnapshot: 70,
    collegeId: 'inst-alpha',
  });
  assert.strictEqual(approved.success, true);
  assert.strictEqual(approved.record?.status, 'approved');

  const alphaApproval = await getCriterionApproval(4, '2025-26', 'inst-alpha');
  const betaApproval = await getCriterionApproval(4, '2025-26', 'inst-beta');
  assert.strictEqual(alphaApproval.status, 'approved');
  assert.strictEqual(betaApproval.status, 'incomplete', 'Approval leaked across institutions!');

  const hist = await getCriterionApprovalHistory(4, 'inst-alpha');
  assert.strictEqual(hist.length, 2);

  // Aggregate check
  const agg = aggregateNBAScore({ c4_student_performance: c4Score.totalEarned });
  assert.strictEqual(agg.totalEarned, c4Score.totalEarned);
  assert.strictEqual(agg.readinessEstimate, 'Developing Readiness (Below Target)');
  console.log('7. Criterion-level approvals, RBAC enforcement, audit history & isolation verified');

  // 8. Verify all 9 dedicated criterion modules, 8-step workflow hub & preserved component reuse
  for (let n = 1; n <= 9; n++) {
    assert.ok(
      fs.existsSync(path.join(process.cwd(), 'app', `criterion${n}`, 'page.tsx')),
      `Missing app/criterion${n}/page.tsx`
    );
    assert.ok(
      fs.existsSync(path.join(process.cwd(), 'app', `criterion${n}`, `criterion${n}-content.tsx`)),
      `Missing app/criterion${n}/criterion${n}-content.tsx`
    );
  }
  const hubSrc = fs.readFileSync(path.join(process.cwd(), 'components', 'criterion-workflow-hub.tsx'), 'utf8');
  assert.ok(
    hubSrc.includes('uploadEvidenceDocument') &&
      hubSrc.includes('verifyEvidenceDocument') &&
      hubSrc.includes('getSignedEvidenceDownloadUrl') &&
      hubSrc.includes('getDocumentAccessAuditLogs'),
    'CriterionWorkflowHub must integrate private evidence upload, verification, signed downloads, and audit logs'
  );
  for (const n of [1, 2, 3, 7, 8, 9]) {
    const src = fs.readFileSync(path.join(process.cwd(), 'app', `criterion${n}`, `criterion${n}-content.tsx`), 'utf8');
    assert.ok(src.includes('CriterionWorkflowHub'), `criterion${n}-content.tsx must render CriterionWorkflowHub`);
    assert.ok(src.includes('CriterionApprovalPanel'), `criterion${n}-content.tsx must render CriterionApprovalPanel`);
  }
  const c1Src = fs.readFileSync(path.join(process.cwd(), 'app', 'criterion1', 'criterion1-content.tsx'), 'utf8');
  const c3Src = fs.readFileSync(path.join(process.cwd(), 'app', 'criterion3', 'criterion3-content.tsx'), 'utf8');
  const c7Src = fs.readFileSync(path.join(process.cwd(), 'app', 'criterion7', 'criterion7-content.tsx'), 'utf8');
  assert.ok(c1Src.includes('CourseArticulationMatrix'), 'Criterion 1 must reuse CourseArticulationMatrix');
  assert.ok(c3Src.includes('Criterion3VTUCurriculum') && c3Src.includes('OBEContent'), 'Criterion 3 must reuse Criterion3VTUCurriculum and OBEContent');
  assert.ok(!c7Src.includes("criterion_key: '6'"), 'Criterion 7 must persist calculation history under criterion_key 7');
  console.log('8. All 9 criterion modules, 8-step workflow hub, and component reuse verified');

  console.log('ALL PHASE 2 TESTS PASSED SUCCESSFULLY!');
}

runTests().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
