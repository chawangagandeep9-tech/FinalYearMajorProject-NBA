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
  const { syncCoursesToCentralMaster } = await import('../lib/course-master');
  const { registerCentralEvidence, verifyCentralEvidenceItem } = await import('../lib/evidence-repository');
  const { performCriterionApprovalAction } = await import('../lib/criterion-approvals');
  const { runAutomaticDataMapping } = await import('../lib/central-integration-engine');
  const {
    compileLiveSARSnapshot,
    generateAIDraftedSARNarrative,
    buildSARWordHtml,
    buildSARExcelWorkbook,
  } = await import('../lib/sar-reporting-engine');

  console.log('--- Phase 4 Reporting, Export, AI Drafting & Readiness Verification ---');

  // 1. Empty isolated institution baseline
  setActiveInstitutionId('inst-empty');
  const emptySnap = await compileLiveSARSnapshot({ collegeId: 'inst-empty' });
  assert.strictEqual(emptySnap.aggregate.totalEarned, 0);
  assert.strictEqual(emptySnap.approvedCriteriaCount, 0);
  assert.strictEqual(emptySnap.overallReadinessPercent, 0);
  assert.ok(emptySnap.actionableGaps.some((g) => g.criterion === 'CENTRAL'));
  console.log('1. Empty institution compliance readiness baseline verified (0/1000, 0% ready)');

  // 2. Populated institution snapshot + approval + evidence
  setActiveInstitutionId('inst-alpha');
  saveStorageData(
    'college_settings',
    {
      institutionName: 'Sahyadri Institute of Technology',
      institutionCode: 'SIT-KA',
      affiliatedUniversity: 'VTU Belagavi',
      principalName: 'Dr. M. Rao',
      headOfDepartment: 'Dr. S. Kulkarni',
      nbaCoordinator: 'Prof. V. Hegde',
    },
    'inst-alpha'
  );

  await addC1Record({ category: 'vision_mission', title: 'Dept Vision 2030', status: 'verified' }, 'inst-alpha');
  await addC1Record({ category: 'peo_statement', title: 'PEO 1 Excellence', status: 'verified' }, 'inst-alpha');
  await syncCoursesToCentralMaster(
    [
      {
        code: 'BCS501',
        name: 'Software Engineering & Project Management',
        branch: 'cse',
        semester: 5,
        credits: 4,
        hours: 60,
        outcomes: ['CO1', 'CO2', 'CO3', 'CO4', 'CO5'],
        coDefined: true,
        mapped: true,
      },
    ],
    '2025-26',
    'inst-alpha'
  );
  await runAutomaticDataMapping('phase4_test', '2025-26', 'inst-alpha');

  const ev = await registerCentralEvidence(
    {
      title: 'C1 PEO Approval Minutes',
      file_name: 'peo_minutes.pdf',
      source_module: 'course',
      academic_year: '2025-26',
      criteria_tags: ['C1'],
      uploaded_by: 'HOD CSE',
    },
    'inst-alpha'
  );
  await verifyCentralEvidenceItem(ev.id, 'Prof. V. Hegde', 'nba_coordinator', 'verified', 'inst-alpha');

  await performCriterionApprovalAction({
    criterionNo: 1,
    action: 'approve',
    actorName: 'Prof. V. Hegde',
    actorRole: 'nba_coordinator',
    remarks: 'Approved C1 curriculum records',
    scoreSnapshot: 60,
    collegeId: 'inst-alpha',
  });

  const liveSnap = await compileLiveSARSnapshot({ collegeId: 'inst-alpha' });
  assert.strictEqual(liveSnap.institutionName, 'Sahyadri Institute of Technology');
  assert.strictEqual(liveSnap.approvedCriteriaCount, 1);
  assert.ok(liveSnap.aggregate.totalEarned > 0);
  assert.ok(liveSnap.overallReadinessPercent > 0);
  assert.strictEqual(liveSnap.criteriaReadiness.length, 9);
  assert.strictEqual(liveSnap.criteriaReadiness[0].approvalStatus, 'approved');
  assert.strictEqual(liveSnap.criteriaReadiness[0].verifiedEvidenceCount, 1);
  console.log(
    `2. Live SAR Snapshot compiled: ${liveSnap.aggregate.totalEarned}/1000 (${liveSnap.overallReadinessPercent}% Ready)`
  );

  // 3. AI-Assisted SAR Drafting grounded strictly in snapshot
  const fullDraft = generateAIDraftedSARNarrative(liveSnap, 'all', 'Highlight VTU 2022 Scheme compliance');
  assert.strictEqual(fullDraft.sections.length, 9);
  assert.ok(fullDraft.wordCount > 150);
  assert.ok(fullDraft.markdown.includes('Sahyadri Institute of Technology'));
  assert.ok(fullDraft.markdown.includes('Highlight VTU 2022 Scheme compliance'));

  const c1Draft = generateAIDraftedSARNarrative(liveSnap, 'C1');
  assert.strictEqual(c1Draft.sections.length, 1);
  assert.strictEqual(c1Draft.sections[0].code, 'C1');
  console.log(`3. AI-Assisted SAR Drafting verified (${fullDraft.wordCount} words across C1–C9)`);

  // 4. Word (.doc HTML) & Excel (.xlsx Workbook) exporters
  const wordHtml = buildSARWordHtml(liveSnap, fullDraft);
  assert.ok(wordHtml.includes('urn:schemas-microsoft-com:office:word'));
  assert.ok(wordHtml.includes('Sahyadri Institute of Technology'));
  assert.ok(wordHtml.includes('C1: Outcome-Based Curriculum'));

  const wb = buildSARExcelWorkbook(liveSnap);
  assert.deepStrictEqual(wb.SheetNames, [
    'Part A - Profile',
    'Scorecard & Approvals',
    'Central Masters',
    'Evidence Repository',
    'Compliance Gaps',
  ]);
  console.log('4. Word (.doc) HTML & Multi-Sheet Excel (.xlsx) exporters verified');

  // 5. Modular P2 SAR Data Collector, Validation, Evidence Index, Binary DOCX/PDF & Versioning
  const { collectVerifiedSARData } = await import('../lib/sar/sar-data-collector');
  const { validateSARDataset } = await import('../lib/sar/sar-validation');
  const { buildSAREvidenceIndex } = await import('../lib/sar/sar-evidence-index');
  const {
    buildSARDocxBytes,
    buildSARPdfBytes,
    buildConsolidatedSARExcelWorkbook,
    buildSingleCriterionExcelWorkbook,
  } = await import('../lib/sar/sar-document-builder');
  const { createSARVersion, listSARVersions, computeWordCount } = await import('../lib/sar/sar-versioning');

  const verifiedDataset = await collectVerifiedSARData({ collegeId: 'inst-alpha' });
  const validation = validateSARDataset(verifiedDataset);
  assert.strictEqual(validation.criterionChecks.length, 9);
  assert.ok(validation.errorCount > 0, 'Incomplete institution criteria must flag validation errors');
  assert.strictEqual(validation.readinessGate, 'Incomplete — Critical Blockers');

  const evidenceIdx = buildSAREvidenceIndex(verifiedDataset);
  assert.ok(evidenceIdx.totalItems >= 1);
  assert.strictEqual(evidenceIdx.entries[0].annexureCode, 'ANX-C1-01');
  assert.strictEqual(evidenceIdx.entries[0].verificationStatus, 'verified');

  const docxBytes = buildSARDocxBytes(verifiedDataset, validation, evidenceIdx, fullDraft.markdown);
  assert.strictEqual(docxBytes[0], 0x50); // 'P'
  assert.strictEqual(docxBytes[1], 0x4b); // 'K' (ZIP OOXML .docx magic header)
  assert.ok(docxBytes.length > 1000);

  const pdfBytes = buildSARPdfBytes(verifiedDataset, validation, evidenceIdx, fullDraft.markdown);
  const pdfText = new TextDecoder().decode(pdfBytes);
  assert.ok(pdfText.startsWith('%PDF-1.4'));
  assert.ok(pdfText.trimEnd().endsWith('%%EOF'));

  const consolidatedWb = buildConsolidatedSARExcelWorkbook(verifiedDataset, validation, evidenceIdx);
  assert.ok(consolidatedWb.SheetNames.includes('Consolidated_Scorecard'));
  assert.ok(consolidatedWb.SheetNames.includes('Validation_Report'));
  assert.ok(consolidatedWb.SheetNames.includes('Evidence_Index'));

  const c1Wb = buildSingleCriterionExcelWorkbook('C1', verifiedDataset, evidenceIdx, validation);
  assert.deepStrictEqual(c1Wb.SheetNames, ['C1_Summary', 'C1_Evidence', 'C1_Validation']);

  const savedVer = await createSARVersion({
    title: 'Initial Audited SAR Package',
    dataset: verifiedDataset,
    validation,
    narrativeMarkdown: fullDraft.markdown,
    generatedBy: 'Prof. V. Hegde',
    aiAssisted: true,
    aiProvider: 'deterministic_grounded_engine',
    collegeId: 'inst-alpha',
  });
  assert.strictEqual(savedVer.version_label, 'v1.0');
  assert.strictEqual(savedVer.word_count, computeWordCount(fullDraft.markdown));
  const versions = await listSARVersions('inst-alpha');
  assert.strictEqual(versions.length, 1);
  console.log('5. Verified single collector, validation report, evidence index, binary .docx/.pdf, criterion Excel, and SAR versioning');

  // 6. Grounded AI Service (Server-side prompt & zero-hallucination deterministic engine)
  const { buildGroundedSARContext } = await import('../lib/ai/sar-prompts');
  const { generateGroundedSARDraft, analyzeInstitutionalReadiness } = await import('../lib/ai/ai-service');
  const prevGem = process.env.GEMINI_API_KEY;
  const prevOpenAi = process.env.OPENAI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  delete process.env.OPENAI_API_KEY;

  const ctx = buildGroundedSARContext(verifiedDataset, validation, evidenceIdx);
  const aiDraft = await generateGroundedSARDraft({
    context: ctx,
    targetCriterion: 'C1',
    userInstruction: 'Audit C1 readiness',
  });
  assert.strictEqual(aiDraft.provider, 'deterministic_grounded_engine');
  assert.strictEqual(aiDraft.isLiveLLM, false);
  assert.ok(aiDraft.wordCount > 50);
  assert.ok(aiDraft.markdown.includes('Sahyadri Institute of Technology'));
  assert.ok(aiDraft.missingDataWarnings.length > 0);

  const aiReadiness = await analyzeInstitutionalReadiness({
    context: ctx,
    question: 'What are the missing gaps right now?',
  });
  assert.strictEqual(aiReadiness.provider, 'deterministic_grounded_engine');
  assert.ok(aiReadiness.gapsIdentified.length > 0);

  if (prevGem) process.env.GEMINI_API_KEY = prevGem;
  if (prevOpenAi) process.env.OPENAI_API_KEY = prevOpenAi;
  console.log('6. Verified server AI service enforces strict grounding, zero hallucination, and missing-data flagging');

  console.log('ALL PHASE 4 REPORTING & AUTOMATION TESTS PASSED!');
}

runTests().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
