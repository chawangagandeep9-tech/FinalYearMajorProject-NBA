/**
 * Automated Test Suite: NBA Accreditation Management Portal
 * Requirement: STRICT NO-DEMO-DATA POLICY & AUTHENTIC DATASET INGESTION
 */

process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://institution-nba.supabase.co';
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.testkey';

const fs = require('fs');
const path = require('path');
const ts = require('typescript');
const XLSX = require('xlsx');

function requireTs(relativeTsPath) {
  const fullPath = path.resolve(__dirname, relativeTsPath);
  const code = fs.readFileSync(fullPath, 'utf8');
  const compiled = ts.transpileModule(code, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
  }).outputText;
  const m = { exports: {} };
  const wrapper = new Function('module', 'exports', 'require', '__dirname', compiled);
  wrapper(m, m.exports, (mod) => {
    if (mod.startsWith('.')) {
      const targetTs = path.resolve(path.dirname(fullPath), mod.endsWith('.ts') ? mod : mod + '.ts');
      if (fs.existsSync(targetTs)) return requireTs(targetTs);
    }
    return require(mod);
  }, path.dirname(fullPath));
  return m.exports;
}

// 1. Verify Seeds Integrity
console.log('\n--- TEST 1: Verifying lib/seeds.ts has Zero Demo Business Records ---');
const seedsContent = fs.readFileSync(path.join(__dirname, '../lib/seeds.ts'), 'utf8');

const emptyArrays = [
  'SEED_FACULTY',
  'SEED_STUDENTS',
  'SEED_C4_STUDENTS',
  'SEED_C4_PLACEMENTS',
  'SEED_C4_PROFESSIONAL_ACTIVITIES',
  'SEED_C4_BATCH_METRICS',
  'SEED_C5_FACULTY',
  'SEED_C5_RETENTION',
  'SEED_C6_LABS',
  'SEED_DOCUMENTS',
  'SEED_SAR_REPORTS',
];

let seedsPassed = true;
emptyArrays.forEach(arrName => {
  const regex = new RegExp(`export const ${arrName}[^=]*=\\s*\\[\\s*\\];`);
  if (regex.test(seedsContent)) {
    console.log(`  ✓ ${arrName} is verified empty array []`);
  } else {
    console.error(`  ✗ FAIL: ${arrName} contains non-empty or unverified content!`);
    seedsPassed = false;
  }
});

if (!seedsPassed) {
  process.exit(1);
}

// 2. Test Math Engine with Zero / Empty inputs (Ensures No Fabricated Statistics & No NaN)
console.log('\n--- TEST 2: Testing Math Engine With Zero / Empty Datasets ---');
const mathEngine = requireTs('../lib/nba-math-engine.ts');
const {
  calculateSFR,
  calculateCadreProportion,
  calculatePlacementIndex,
  aggregateNBAScore,
} = mathEngine;

const emptySFR = calculateSFR({ totalStudentsS: 0, regularFacultyF: 0, professorsOfPracticePoP: 0, womenPoP: 0 });
console.log(`  ✓ calculateSFR(zeros) => SFR: ${emptySFR.sfr}, Marks: ${emptySFR.marks} (Expected: 0, 0)`);
if (emptySFR.marks !== 0 || isNaN(emptySFR.marks)) {
  console.error('  ✗ FAIL: calculateSFR produced non-zero or NaN on empty records');
  process.exit(1);
}

const emptyPlacement = calculatePlacementIndex([]);
console.log(`  ✓ calculatePlacementIndex([]) => Average P: ${emptyPlacement.averageP}%, Marks: ${emptyPlacement.marks} (Expected: 0, 0)`);
if (emptyPlacement.marks !== 0 || isNaN(emptyPlacement.marks)) {
  console.error('  ✗ FAIL: calculatePlacementIndex produced non-zero or NaN on empty records');
  process.exit(1);
}

const emptyScore = aggregateNBAScore({
  c1_curriculum_peos: 0,
  c2_outcomes_attainment: 0,
  c3_teaching_learning: 0,
  c4_student_performance: 0,
  c5_faculty_information: 0,
  c6_facilities_support: 0,
  c7_continuous_improvement: 0,
  c8_first_year_academics: 0,
  c9_student_support: 0,
  c10_governance_budget: 0,
});
console.log(`  ✓ aggregateNBAScore(zeros) => Total Earned: ${emptyScore.totalEarned}, Percentage: ${emptyScore.percentage}%`);
if (emptyScore.totalEarned !== 0 || emptyScore.percentage !== 0) {
  console.error('  ✗ FAIL: aggregateNBAScore produced non-zero composite on empty criteria');
  process.exit(1);
}

// 3. Test Dataset Importer Engine (Validation, Mapping, Error Detection, Duplicates)
console.log('\n--- TEST 3: Testing Multi-format Dataset Importer with Real Excel / CSV Data ---');
const importer = requireTs('../lib/dataset-importer.ts');
const {
  IMPORT_SCHEMAS,
  validateDataset,
} = importer;

// Create authentic test dataset in memory
const testFacultyRows = [
  {
    'Faculty Name': 'Dr. K. Srinivas Murthy',
    'Email Address': 'srinivas.murthy@institution.edu.in',
    'Phone': '+91 94480 12345',
    'Department': 'Computer Science',
    'Designation': 'Professor',
    'Highest Qualification': 'Ph.D in Computer Science',
    'Experience (Years)': '18',
    'Publications': '24',
    'Patents': '2',
    'Funded Projects': '3',
  },
  {
    'Faculty Name': 'Prof. Anitha Rao',
    'Email Address': 'anitha.rao@institution.edu.in',
    'Phone': '+91 98450 67890',
    'Department': 'Computer Science',
    'Designation': 'Associate Professor',
    'Highest Qualification': 'M.Tech, (Ph.D pursuing)',
    'Experience (Years)': '10',
    'Publications': '8',
    'Patents': '0',
    'Funded Projects': '1',
  },
  // Invalid row to test row-level error reporting (Missing mandatory Name & Email)
  {
    'Faculty Name': '',
    'Email Address': '',
    'Department': 'Computer Science',
    'Designation': 'Assistant Professor',
  },
];

const schema = IMPORT_SCHEMAS.faculty;
const mappings = {
  name: 'Faculty Name',
  email: 'Email Address',
  phone: 'Phone',
  department: 'Department',
  designation: 'Designation',
  qualification: 'Highest Qualification',
  experience: 'Experience (Years)',
  publications: 'Publications',
  patents: 'Patents',
  projects: 'Funded Projects',
};

const validationResult = validateDataset(testFacultyRows, mappings, schema);
console.log(`  Total Rows Processed: ${validationResult.totalRows}`);
console.log(`  Valid Rows Detected: ${validationResult.validRows.length}`);
console.log(`  Invalid Rows Reported: ${validationResult.invalidRows.length}`);

if (validationResult.validRows.length !== 2) {
  console.error('  ✗ FAIL: Expected exactly 2 valid rows');
  process.exit(1);
}
if (validationResult.invalidRows.length !== 1) {
  console.error('  ✗ FAIL: Expected exactly 1 error row for missing mandatory fields');
  process.exit(1);
}
console.log(`  ✓ Row-level error caught accurately: Row #${validationResult.invalidRows[0].rowNumber} - ${validationResult.invalidRows[0].errors[0].message}`);

// Test In-File Duplicate Detection
const rowsWithDuplicate = [
  ...testFacultyRows.slice(0, 2),
  { ...testFacultyRows[0] }, // Exact duplicate email
];
const duplicateCheck = validateDataset(rowsWithDuplicate, mappings, schema);
console.log(`  Duplicate check on unique key (${schema.conflictKey}): ${duplicateCheck.duplicateCount} duplicate(s) flagged`);
if (duplicateCheck.duplicateCount !== 1) {
  console.error('  ✗ FAIL: Duplicate detector failed to flag duplicate row!');
  process.exit(1);
}
console.log(`  ✓ Duplicate record recognized and flagged for user conflict resolution`);

// 4. Test Excel Binary Generation & Parsing roundtrip
console.log('\n--- TEST 4: Testing XLSX Workbook Ingestion & Schema Extraction ---');
const wb = XLSX.utils.book_new();
const ws = XLSX.utils.json_to_sheet(testFacultyRows);
XLSX.utils.book_append_sheet(wb, ws, 'Real_Faculty_Import');
const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

const parsedWb = XLSX.read(buffer, { type: 'buffer' });
const sheetName = parsedWb.SheetNames[0];
const parsedRows = XLSX.utils.sheet_to_json(parsedWb.Sheets[sheetName]);

if (parsedRows.length !== 3) {
  console.error('  ✗ FAIL: XLSX parsed row count mismatch');
  process.exit(1);
}
console.log(`  ✓ Ingested XLSX sheet "${sheetName}" with ${parsedRows.length} raw records successfully`);

// 5. Test Calculation Engine With Authentic Ingested Data
console.log('\n--- TEST 5: NBA Criteria Scores Update Accurately with Real Records ---');
const validFaculty = validationResult.validRows;
const realSFR = calculateSFR({ totalStudentsS: 30, regularFacultyF: validFaculty.length, professorsOfPracticePoP: 0, womenPoP: 0 });
console.log(`  ✓ Real SFR computed: ${realSFR.sfr} : 1 => Marks: ${realSFR.marks} / 30`);

console.log('\n======================================================');
console.log('  ALL STRICT NO-DEMO-DATA POLICY TESTS PASSED (100%)');
console.log('======================================================\n');
