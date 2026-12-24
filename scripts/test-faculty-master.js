/**
 * Automated Test Suite: AccrediSaaS Central Faculty Master Database (GAPC V4.0 Tier-II)
 * Validates:
 * 1. NBA Table No. 5A schema conformity, Unique Faculty ID, experience calculation & PAN masking
 * 2. All 9 NBA Criteria (C1 to C9) GAPC V4.0 Tier-II metadata mapping
 * 3. Automatic Criterion Mapping Engine (Enter once, sync across C1–C9)
 * 4. Multi-Table architecture: 9 core tables
 * 5. Supporting Document Vault & Cross-Criteria Document Reusability
 * 6. Missing Information & Evidence Compliance Alerts Engine
 * 7. Excel Table 5A generation and ingestion
 * 8. Dataset importer schema validation
 */

process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://institution-nba.supabase.co';
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.testkey';

const fs = require('fs');
const path = require('path');
const ts = require('typescript');
const XLSX = require('xlsx');

const tsCache = new Map();
function requireTs(relativeTsPath) {
  const fullPath = path.resolve(__dirname, relativeTsPath);
  if (tsCache.has(fullPath)) return tsCache.get(fullPath).exports;
  const code = fs.readFileSync(fullPath, 'utf8');
  const compiled = ts.transpileModule(code, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
  }).outputText;
  const m = { exports: {} };
  tsCache.set(fullPath, m);
  const wrapper = new Function('module', 'exports', 'require', '__dirname', compiled);
  wrapper(m, m.exports, (mod) => {
    if (mod.startsWith('@/')) {
      const targetTs = path.resolve(__dirname, '..', mod.slice(2) + (mod.endsWith('.ts') ? '' : '.ts'));
      if (fs.existsSync(targetTs)) return requireTs(targetTs);
    }
    if (mod.startsWith('.')) {
      const targetTs = path.resolve(path.dirname(fullPath), mod.endsWith('.ts') ? mod : mod + '.ts');
      if (fs.existsSync(targetTs)) return requireTs(targetTs);
    }
    return require(mod);
  }, path.dirname(fullPath));
  return m.exports;
}

console.log('\n================================================================');
console.log('  TEST SUITE: ACCREDISAAS CENTRAL FACULTY MASTER (GAPC V4.0 TIER-II)');
console.log('================================================================\n');

// ─── TEST 1: Table 5A Helper Functions (Experience & PAN Masking) ──
console.log('--- TEST 1: Table 5A Experience & PAN Security Helper Functions ---');
const facultyTypes = requireTs('../lib/faculty-types.ts');
const {
  calculateInstituteExperience,
  maskPan,
  generateUniqueFacultyId,
  validateFacultyMasterRecord,
  computeFacultyComplianceAlerts,
  isVerifiedFacultyEvidenceRecord,
  NBA_CRITERIA_METADATA,
} = facultyTypes;

// Test Experience Calculation
const exp1 = calculateInstituteExperience('2020-01-15', '2024-07-15');
console.log(`  calculateInstituteExperience('2020-01-15', '2024-07-15') => ${exp1.display} (${exp1.totalYearsDecimal} years)`);
if (exp1.years !== 4 || exp1.months !== 6 || exp1.totalYearsDecimal !== 4.5) {
  console.error('  ✗ FAIL: Experience calculation mismatch');
  process.exit(1);
}
console.log('  ✓ Experience in Current Institute calculated accurately (years and months)');

// Test PAN Masking
const rawPan = 'ABCDE1234F';
const masked = maskPan(rawPan);
console.log(`  maskPan('${rawPan}') => '${masked}'`);
if (masked !== 'ABCDE••••F') {
  console.error(`  ✗ FAIL: PAN masking failed! Expected 'ABCDE••••F', got '${masked}'`);
  process.exit(1);
}
console.log('  ✓ Sensitive PAN number masked securely for non-privileged views');

// ─── TEST 2: Verify NBA Criteria 1 to 9 Metadata Mapping (GAPC V4.0) ──
console.log('\n--- TEST 2: Verifying Cross-Criteria Relationships (C1 to C9) ---');
const expectedCriteria = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8', 'C9'];
let allCriteriaValid = true;

expectedCriteria.forEach((code) => {
  const meta = NBA_CRITERIA_METADATA[code];
  if (meta && meta.title && meta.route && meta.facultyRoleTypes.length > 0) {
    console.log(`  ✓ ${code}: ${meta.title} (Max Marks: ${meta.maxMarks}, Key Role: "${meta.facultyRoleTypes[0]}")`);
  } else {
    console.error(`  ✗ FAIL: Missing metadata for criterion ${code}`);
    allCriteriaValid = false;
  }
});

if (!allCriteriaValid) {
  process.exit(1);
}

// ─── TEST 3: Faculty Service Ingestion & Table 5A Formatting ───────
console.log('\n--- TEST 3: Testing Table 5A Record Formatting & Unique Faculty ID ---');
const facultyService = requireTs('../lib/faculty-service.ts');
const {
  formatRecordsForTable5A,
  createFacultyMasterRecord,
  autoSyncFacultyCriterionMappings,
  getFacultyCriterionMappings,
  uploadFacultyDocument,
  verifyFacultyDocument,
  getFacultyDocuments,
  addFacultyQualification,
  verifyQualificationCertificate,
  addFacultyAppointment,
  getFacultyAppointments,
  verifyFacultyByHOD,
  approveFacultyProfile,
  getFacultyChangeHistory,
  getMissingInformationAndEvidenceAlerts,
  TABLES,
} = facultyService;

const sampleFacultyList = [
  {
    id: 'fac-test-01',
    faculty_id: 'FAC-2024-001',
    name: 'Dr. Ramesh Kumar',
    email: 'ramesh.kumar@institution.edu.in',
    pan_no: 'ABCDE1234F',
    apaar_id: 'APAAR-123456',
    highest_degree: 'Ph.D in Computer Science',
    university: 'Visvesvaraya Technological University',
    specialization: 'Artificial Intelligence',
    joining_date_institute: '2016-08-01',
    joining_date_department: '2016-08-01',
    designation_joining: 'Assistant Professor',
    present_designation: 'Professor',
    date_designated_prof: '2021-07-01',
    nature_of_association: 'Regular',
    contract_type: 'Full-time',
    currently_associated: true,
    department: 'Computer Science',
    status: 'active',
  },
  {
    id: 'fac-test-02',
    faculty_id: 'FAC-2024-002',
    name: 'Prof. Ananya Sen',
    email: 'ananya.sen@institution.edu.in',
    pan_no: 'FGHIJ5678K',
    apaar_id: 'APAAR-789012',
    highest_degree: 'M.Tech in CSE',
    university: 'NIT Trichy',
    specialization: 'Data Systems',
    joining_date_institute: '2020-09-15',
    joining_date_department: '2020-09-15',
    designation_joining: 'Assistant Professor',
    present_designation: 'Assistant Professor',
    date_designated_prof: '',
    nature_of_association: 'Regular',
    contract_type: 'Full-time',
    currently_associated: true,
    department: 'Computer Science',
    status: 'active',
  },
];

const formattedTable5A = formatRecordsForTable5A(sampleFacultyList, true);
console.log(`  Formatted ${formattedTable5A.length} records conforming to Table No. 5A schema:`);
console.log(`  Row 1: S.N. ${formattedTable5A[0]['S.N.']} | Faculty ID: ${formattedTable5A[0]['Faculty ID']} | Name: ${formattedTable5A[0]['Name of the Faculty']} | PAN: ${formattedTable5A[0]['PAN No.']}`);

if (
  formattedTable5A[0]['S.N.'] !== 1 ||
  formattedTable5A[0]['Faculty ID'] !== 'FAC-2024-001' ||
  formattedTable5A[0]['Name of the Faculty'] !== 'Dr. Ramesh Kumar' ||
  formattedTable5A[0]['PAN No.'] !== 'ABCDE••••F' ||
  formattedTable5A[0]['Highest Degree'] !== 'Ph.D in Computer Science' ||
  formattedTable5A[0]['Nature of Association'] !== 'Regular' ||
  formattedTable5A[0]['Currently Associated'] !== 'Yes'
) {
  console.error('  ✗ FAIL: Table 5A schema keys or values mismatch');
  process.exit(1);
}
console.log('  ✓ Table 5A formatted data strictly complies with official NBA UG-EG Tier-II structure');

// ─── TEST 4: Excel Ingestion of Table 5A Workbook ──────────────────
console.log('\n--- TEST 4: Generating & Ingesting Table 5A Excel Workbook ---');
const wb = XLSX.utils.book_new();
const ws = XLSX.utils.json_to_sheet(formattedTable5A);
XLSX.utils.book_append_sheet(wb, ws, 'Table_5A_Faculty_Details');
const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

const parsedWb = XLSX.read(buffer, { type: 'buffer' });
const sheetRows = XLSX.utils.sheet_to_json(parsedWb.Sheets['Table_5A_Faculty_Details']);

if (sheetRows.length !== 2) {
  console.error('  ✗ FAIL: Excel workbook ingestion count mismatch');
  process.exit(1);
}
console.log(`  ✓ Excel workbook successfully parsed with ${sheetRows.length} authentic records`);

// ─── TEST 5: Automatic Criterion Mapping Engine (C1–C9) ─────────────
console.log('\n--- TEST 5: Automatic Criterion Mapping Engine ---');
(async () => {
  try {
    const createdFac = await createFacultyMasterRecord({
      faculty_id: 'FAC-2024-101',
      name: 'Dr. Ramesh Kumar',
      email: 'ramesh.kumar@institution.edu.in',
      pan_no: 'ABCDE1234F',
      apaar_id: 'APAAR-123456',
      highest_degree: 'Ph.D in Computer Science',
      university: 'Visvesvaraya Technological University',
      specialization: 'Artificial Intelligence',
      joining_date_institute: '2016-08-01',
      joining_date_department: '2016-08-01',
      designation_joining: 'Assistant Professor',
      present_designation: 'Professor',
      nature_of_association: 'Regular',
      contract_type: 'Full-time',
      currently_associated: true,
      department: 'Computer Science',
      publications: 12,
      status: 'active',
    });

    const mappings = await autoSyncFacultyCriterionMappings(createdFac.id);
    console.log(`  Auto-mapped faculty ${createdFac.id} into ${mappings.length} criteria roles:`);
    mappings.forEach((m) => {
      console.log(`    -> [${m.criterion_code}] ${m.role_title} (${m.responsibility_scope}, ${m.mapping_type})`);
    });

    const mappedCodes = mappings.map((m) => m.criterion_code);
    if (!mappedCodes.includes('C1') || !mappedCodes.includes('C2') || !mappedCodes.includes('C5')) {
      console.error('  ✗ FAIL: Automatic criterion mapping failed to link core criteria');
      process.exit(1);
    }
    console.log('  ✓ Automatic synchronization across C1–C9 validated');

    // ─── TEST 6: Document Vault & Cross-Criteria Reusability ───────────
    console.log('\n--- TEST 6: Supporting Documents Vault & Reusability Across Criteria ---');
    const initialDocs = await getFacultyDocuments();
    if (initialDocs.length !== 0) {
      console.error(`  ✗ FAIL: Expected 0 fake fallback documents, got ${initialDocs.length}`);
      process.exit(1);
    }
    console.log('  ✓ Verified zero fake fallback faculty documents exist initially');

    const doc = await uploadFacultyDocument({
      faculty_id: createdFac.id,
      document_title: 'Patent Grant Certificate: Real-time Edge AI',
      document_type: 'Patent Grant',
      file_url: 'https://ipindia.gov.in/patents/2023_11092.pdf',
      academic_year: '2023-24',
      is_verified: true,
      tags: ['Patent', 'AI', 'Innovation'],
      reusable_criteria: ['C5', 'C6'],
    });

    const c6Docs = await getFacultyDocuments(undefined, 'C6');
    const hasReusedDoc = c6Docs.some((d) => d.id === doc.id);
    if (!hasReusedDoc) {
      console.error('  ✗ FAIL: Document not found under reused criterion C6');
      process.exit(1);
    }
    console.log(`  ✓ Document "${doc.document_title}" successfully reused across criteria [${doc.reusable_criteria.join(', ')}]`);

    // ─── TEST 7: Verification Rule, Governance & Missing Evidence Alerts ─
    console.log('\n--- TEST 7: Governance, Verified Evidence Rule & Compliance Alerts ---');
    // Unverified record must NOT be counted as verified evidence just because it exists in DB
    if (isVerifiedFacultyEvidenceRecord(createdFac, [], [doc]) !== false) {
      console.error('  ✗ FAIL: Unapproved/unverified faculty record must not count as verified evidence');
      process.exit(1);
    }

    const alerts = await getMissingInformationAndEvidenceAlerts();
    if (!alerts.some((a) => a.action_type === 'pending_hod_verification')) {
      console.error('  ✗ FAIL: Expected pending_hod_verification alert for unverified faculty record');
      process.exit(1);
    }

    // Complete HOD verification + Qualification Certificate verification + Profile Approval
    const qual = await addFacultyQualification({
      faculty_id: createdFac.id,
      degree_level: 'Ph.D',
      degree_name: 'Ph.D in Computer Science',
      university_board: 'VTU',
      year_of_passing: 2019,
      is_highest_degree: true,
    });
    const verifiedQual = await verifyQualificationCertificate(qual.id, 'verified', 'HOD CSE');
    await addFacultyAppointment({
      faculty_id: createdFac.id,
      designation: 'Professor',
      cadre: 'Professor',
      order_no: 'ORD-2021-01',
      effective_date: '2021-07-01',
      nature_of_association: 'Regular',
      is_current: true,
    });
    const hodVerifiedFac = await verifyFacultyByHOD(createdFac.id, 'Dr. HOD CSE');
    const approvedFac = await approveFacultyProfile(createdFac.id, 'approved', 'Principal');

    if (
      !verifiedQual ||
      verifiedQual.verification_status !== 'verified' ||
      !hodVerifiedFac?.hod_verified ||
      approvedFac?.profile_approval_status !== 'approved' ||
      !isVerifiedFacultyEvidenceRecord(approvedFac, [verifiedQual], [doc])
    ) {
      console.error('  ✗ FAIL: Full faculty verification & approval pipeline failed');
      process.exit(1);
    }

    const appointments = await getFacultyAppointments(createdFac.id);
    const historyEntries = await getFacultyChangeHistory(createdFac.id);
    if (appointments.length < 1 || historyEntries.length < 4) {
      console.error('  ✗ FAIL: Appointment tracking or faculty change history missing entries');
      process.exit(1);
    }
    console.log(`  ✓ Verified evidence guard, HOD verification, approval, qualification cert verification, and ${historyEntries.length} audit history entries validated`);

    // ─── TEST 8: Check 9 Database Tables Identifiers ───────────────────
    console.log('\n--- TEST 8: Validating 9 Core Database Tables ---');
    const expectedTables = [
      'faculty_master',
      'faculty_qualifications',
      'faculty_experience',
      'faculty_appointments',
      'faculty_documents',
      'faculty_contributions',
      'faculty_criterion_mapping',
      'criterion_evidence_mapping',
      'faculty_activity_records',
    ];

    expectedTables.forEach((tbl) => {
      const match = Object.values(TABLES).includes(tbl);
      if (match) {
        console.log(`  ✓ Database Table: ${tbl} registered and active`);
      } else {
        console.error(`  ✗ FAIL: Missing table identifier: ${tbl}`);
        process.exit(1);
      }
    });

    // ─── TEST 9: Importer Schema ───────────────────────────────────────
    console.log('\n--- TEST 9: Checking Dataset Importer Schema for Table 5A ---');
    const importer = requireTs('../lib/dataset-importer.ts');
    const { IMPORT_SCHEMAS } = importer;

    const facultySchema = IMPORT_SCHEMAS.faculty;
    const requiredFields = [
      'name',
      'email',
      'pan_no',
      'highest_degree',
      'joining_date_institute',
      'present_designation',
      'nature_of_association',
    ];

    requiredFields.forEach((fieldKey) => {
      const found = facultySchema.fields.find((f) => f.key === fieldKey);
      if (found) {
        console.log(`  ✓ Field "${found.label}" (${found.key}) mapped with aliases`);
      } else {
        console.error(`  ✗ FAIL: Field ${fieldKey} missing from faculty import schema!`);
        process.exit(1);
      }
    });

    console.log('\n================================================================');
    console.log('  ALL CENTRAL FACULTY MASTER (GAPC V4.0) TESTS PASSED (100%)');
    console.log('================================================================\n');
  } catch (err) {
    console.error('Test execution failed:', err);
    process.exit(1);
  }
})();
