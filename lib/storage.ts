// @ts-nocheck
/**
 * Master Data Storage & Synchronization Engine for NBA Accreditation Management Portal
 * STRICT NO-DEMO-DATA POLICY ENFORCED:
 * Exclusively handles authentic institutional records entered by authorized users or imported from real files.
 * Never auto-seeds demo students, faculty, courses, marks, or dashboard statistics.
 */

// Helper to check if Supabase is actually configured with non-placeholder credentials
export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
  if (!url || !key || !url.startsWith('http')) return false;
  if (
    url.includes('your-project') ||
    url.includes('placeholder') ||
    url.includes('institution-nba') ||
    key.includes('your-anon-key') ||
    key.includes('placeholder') ||
    key.endsWith('.testkey')
  ) {
    return false;
  }
  return true;
}

// Shared in-memory store for Node headless test runtime (never used as browser DB fallback)
const globalStorageRef = globalThis as unknown as {
  __nbaMemoryStore?: Record<string, any>;
};
const memoryStore: Record<string, any> =
  globalStorageRef.__nbaMemoryStore || (globalStorageRef.__nbaMemoryStore = {});

const GLOBAL_KEYS = new Set([
  'active_institution_id',
  'college_profile',
  'college_settings',
  'import_audit_logs',
  'demo_purged_v2',
]);

let activeInstitutionId: string = 'default-inst';

/**
 * Sets the active institution ID to isolate client-side cached data across tenants.
 */
export function setActiveInstitutionId(collegeId?: string | null): void {
  const normalized = collegeId && collegeId.trim().length > 0 ? collegeId.trim() : 'default-inst';
  activeInstitutionId = normalized;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem('nba_active_institution_id', normalized);
    } catch {}
  }
}

/**
 * Returns the active institution ID for multi-tenant isolation.
 */
export function getActiveInstitutionId(): string {
  if (typeof window !== 'undefined') {
    try {
      const stored = window.localStorage.getItem('nba_active_institution_id');
      if (stored && stored.trim().length > 0) {
        activeInstitutionId = stored.trim();
        return activeInstitutionId;
      }
      const rawSettings = window.localStorage.getItem('college_settings') || window.localStorage.getItem('nba_college_profile');
      if (rawSettings) {
        const parsed = JSON.parse(rawSettings);
        const derived = parsed?.college_id || parsed?.institutionCode || parsed?.collegeCode;
        if (derived && String(derived).trim().length > 0) {
          activeInstitutionId = String(derived).trim();
          return activeInstitutionId;
        }
      }
    } catch {}
  }
  return activeInstitutionId || 'default-inst';
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Returns a UUID college_id for Supabase queries if one is active, or null in local mode.
 */
export function getSupabaseCollegeId(collegeId?: string): string | null {
  const id = collegeId || getActiveInstitutionId();
  return UUID_REGEX.test(id) ? id : null;
}

/**
 * Attaches college_id to a Supabase insert/upsert payload when an institutional UUID is active.
 */
export function withCollegeId<T extends Record<string, any>>(payload: T, collegeId?: string): T {
  const id = getSupabaseCollegeId(collegeId);
  return id && !payload.college_id ? { ...payload, college_id: id } : payload;
}

const PREFERENCE_OR_DRAFT_PREFIXES = ['settings_', 'ui_', 'import_draft_'];

/**
 * Returns true if the storage key represents non-sensitive user preferences,
 * UI settings, or temporary import drafts rather than institutional persistence.
 */
export function isPreferenceOrDraftKey(table: string): boolean {
  if (GLOBAL_KEYS.has(table)) return true;
  return PREFERENCE_OR_DRAFT_PREFIXES.some((prefix) => table.startsWith(prefix));
}

/**
 * Queries institutional records strictly scoped by `college_id` via the central repository.
 * Does not silently switch to fake records or browser localStorage on DB failure.
 */
export async function fetchScopedRecords<T>(
  _supabaseClient: any,
  tableName: string,
  storageKey: string,
  options?: { collegeId?: string; programId?: string; departmentId?: string; limit?: number; select?: string }
): Promise<T[]> {
  const { fetchInstitutionRecords } = await import('./data/institution-data-service');
  const res = await fetchInstitutionRecords<T>(tableName, {
    collegeId: options?.collegeId,
    programId: options?.programId,
    departmentId: options?.departmentId,
    limit: options?.limit,
    select: options?.select,
    fallbackStorageKey: storageKey,
  });
  return res.data;
}

/**
 * Inserts an institutional record via the central repository (`college_id` scoped).
 */
export async function insertScopedRecord<T extends Record<string, any>>(
  _supabaseClient: any,
  tableName: string,
  storageKey: string,
  payload: Partial<T>,
  collegeId?: string
): Promise<T> {
  const { insertInstitutionRecord } = await import('./data/institution-data-service');
  return insertInstitutionRecord<T>(tableName, payload, {
    collegeId,
    storageKey,
  });
}

/**
 * Deletes an institutional record via the central repository (`college_id` scoped).
 */
export async function deleteScopedRecord(
  _supabaseClient: any,
  tableName: string,
  storageKey: string,
  id: string,
  collegeId?: string
): Promise<void> {
  const { deleteInstitutionRecord } = await import('./data/institution-data-service');
  await deleteInstitutionRecord(tableName, id, {
    collegeId,
    storageKey,
  });
}

function getScopedStorageKey(table: string, collegeId?: string): string {
  if (GLOBAL_KEYS.has(table)) {
    return `nba_${table}`;
  }
  const inst = collegeId && collegeId.trim().length > 0 ? collegeId.trim() : getActiveInstitutionId();
  return `nba_inst_${inst}_${table}`;
}

/**
 * Known markers indicating synthetic demo data that must be purged from institutional storage.
 */
export const DEMO_SIGNATURES = [
  'Apex Institute',
  'AITE-084',
  '1AY21CS',
  '1RV22CS',
  'Rahul Sharma',
  'Dr. Anand V. Kulkarni',
  'Dr. Meenakshi Sundaram',
  'anand.kulkarni@apextech.edu.in',
  'ramesh.kumar@apextech.edu.in',
  '22MATH11',
  'Survey No. 45/2, Outer Ring Road',
  'demo-college',
];

/**
 * Purges any demo or mock records that may have been stored in previous sessions.
 * Enforces the strict real-data only policy.
 */
export function purgeDemoData(force = false): { purgedKeys: string[]; count: number } {
  if (typeof window === 'undefined') {
    return { purgedKeys: [], count: 0 };
  }

  const purgedKeys: string[] = [];
  try {
    const alreadyPurged = window.localStorage.getItem('nba_demo_purged_v2');
    if (alreadyPurged && !force) {
      return { purgedKeys: [], count: 0 };
    }

    const allKeys: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith('nba_')) {
        allKeys.push(key);
      }
    }

    for (const key of allKeys) {
      if (key === 'nba_demo_purged_v2' || key === 'nba_import_audit_logs') continue;

      const raw = window.localStorage.getItem(key);
      if (!raw) continue;

      const hasDemoMarker = DEMO_SIGNATURES.some((sig) => raw.includes(sig));
      if (hasDemoMarker) {
        window.localStorage.removeItem(key);
        purgedKeys.push(key);
      }
    }

    window.localStorage.setItem('nba_demo_purged_v2', new Date().toISOString());
  } catch (err) {
    console.warn('Error purging demo data from storage:', err);
  }

  return { purgedKeys, count: purgedKeys.length };
}

// Auto-run purge on initial browser execution to ensure clean workspace
if (typeof window !== 'undefined') {
  try {
    purgeDemoData();
  } catch {}
}

/**
 * Retrieves table records from localStorage or Supabase fallback.
 * CRITICAL RULE: NEVER writes default data into storage if missing.
 * Missing records must resolve to an authentic empty array [].
 */
export function getStorageData<T>(table: string, defaultData: T[] = [], collegeId?: string): T[] {
  const memKey = getScopedStorageKey(table, collegeId);
  const isRealBrowserDom =
    typeof window !== 'undefined' && typeof (window as any).document !== 'undefined';

  if (typeof window === 'undefined') {
    return memoryStore[memKey] || defaultData || [];
  }

  // In live browser runtime, do not serve institutional tables silently from localStorage
  if (isRealBrowserDom && !isPreferenceOrDraftKey(table)) {
    return [];
  }

  try {
    const key = getScopedStorageKey(table, collegeId);
    let item = window.localStorage.getItem(key);
    // Backward-compatible one-time read for default institution legacy keys
    if (!item && getActiveInstitutionId() === 'default-inst') {
      item = window.localStorage.getItem(`nba_${table}`);
    }
    if (!item) {
      // Do not write defaultData into localStorage. Return authentic empty array.
      return [];
    }

    const parsed = JSON.parse(item);
    if (!Array.isArray(parsed)) return [];

    // Filter out any lingering demo signatures
    const cleaned = parsed.filter((entry) => {
      if (!entry || typeof entry !== 'object') return true;
      const str = JSON.stringify(entry);
      return !DEMO_SIGNATURES.some((sig) => str.includes(sig));
    });

    if (cleaned.length !== parsed.length) {
      window.localStorage.setItem(key, JSON.stringify(cleaned));
    }

    return cleaned as T[];
  } catch (e) {
    console.warn(`Error reading ${table} from localStorage`, e);
    return [];
  }
}

/**
 * Retrieves an object from localStorage.
 * CRITICAL RULE: Does not write fictional objects into storage.
 */
export function getStorageObject<T>(table: string, defaultData: T, collegeId?: string): T {
  const memKey = getScopedStorageKey(table, collegeId);
  const isRealBrowserDom =
    typeof window !== 'undefined' && typeof (window as any).document !== 'undefined';

  if (typeof window === 'undefined') {
    return memoryStore[memKey] ?? defaultData;
  }

  if (isRealBrowserDom && !isPreferenceOrDraftKey(table)) {
    return defaultData;
  }

  try {
    const key = getScopedStorageKey(table, collegeId);
    let item = window.localStorage.getItem(key);
    if (!item && getActiveInstitutionId() === 'default-inst') {
      item = window.localStorage.getItem(`nba_${table}`);
    }
    if (!item) {
      return defaultData;
    }

    const parsed = JSON.parse(item);
    const str = JSON.stringify(parsed);
    if (DEMO_SIGNATURES.some((sig) => str.includes(sig))) {
      window.localStorage.removeItem(key);
      return defaultData;
    }

    return parsed as T;
  } catch (e) {
    console.warn(`Error reading object ${table} from localStorage`, e);
    return defaultData;
  }
}

export function saveStorageData<T>(table: string, data: T[] | any, collegeId?: string): void {
  const key = getScopedStorageKey(table, collegeId);
  if (typeof window === 'undefined') {
    memoryStore[key] = data;
    return;
  }

  // Keep real browser localStorage strictly for non-sensitive preferences, temporary import drafts, and UI settings
  const isRealBrowserDom = typeof (window as any).document !== 'undefined';
  if (isRealBrowserDom && !isPreferenceOrDraftKey(table)) {
    memoryStore[key] = data;
    return;
  }

  try {
    window.localStorage.setItem(key, JSON.stringify(data));
  } catch (e) {
    console.error(`Error saving ${table} to localStorage`, e);
  }
}

export function saveStorageObject<T>(table: string, data: T, collegeId?: string): void {
  saveStorageData(table, data as any, collegeId);
}

export function insertStorageRecord<T extends Record<string, any>>(
  table: string,
  record: T,
  defaultData: T[] = [],
  collegeId?: string
): T {
  const current = getStorageData<T>(table, defaultData, collegeId);
  const newRecord = {
    id: record.id || `rec_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    created_at: record.created_at || new Date().toISOString(),
    ...record,
  };
  const updated = [newRecord, ...current];
  saveStorageData(table, updated, collegeId);
  return newRecord as T;
}

export function updateStorageRecord<T extends Record<string, any>>(
  table: string,
  id: string | number,
  updates: Partial<T>,
  defaultData: T[] = [],
  collegeId?: string
): T | null {
  const current = getStorageData<T>(table, defaultData, collegeId);
  let found: T | null = null;
  const updated = current.map((item) => {
    if (String(item.id) === String(id)) {
      found = { ...item, ...updates, updated_at: new Date().toISOString() };
      return found;
    }
    return item;
  });
  saveStorageData(table, updated, collegeId);
  return found;
}

export function deleteStorageRecord<T extends Record<string, any>>(
  table: string,
  id: string | number,
  defaultData: T[] = [],
  collegeId?: string
): void {
  const current = getStorageData<T>(table, defaultData, collegeId);
  const updated = current.filter((item) => String(item.id) !== String(id));
  saveStorageData(table, updated, collegeId);
}

export function upsertStorageRecord<T extends Record<string, any>>(
  table: string,
  record: T,
  conflictKey: string | string[],
  defaultData: T[] = [],
  collegeId?: string
): T {
  const current = getStorageData<T>(table, defaultData, collegeId);
  const keys = Array.isArray(conflictKey) ? conflictKey : conflictKey.split(',').map((k) => k.trim());

  const existingIndex = current.findIndex((item) => {
    return keys.every((k) => String(item[k] ?? '').toLowerCase() === String(record[k] ?? '').toLowerCase());
  });

  let savedRecord: T;
  if (existingIndex >= 0) {
    savedRecord = {
      ...current[existingIndex],
      ...record,
      updated_at: new Date().toISOString(),
    };
    current[existingIndex] = savedRecord;
  } else {
    savedRecord = {
      id: record.id || `rec_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      created_at: record.created_at || new Date().toISOString(),
      ...record,
    };
    current.unshift(savedRecord);
  }

  saveStorageData(table, current, collegeId);
  return savedRecord;
}

// ─── IMPORT AUDIT TRAIL ──────────────────────────────────────────
export interface ImportAuditLog {
  id: string;
  entityType: string;
  fileName: string;
  fileFormat: string;
  totalRows: number;
  importedRows: number;
  skippedRows: number;
  errorCount: number;
  errorDetails?: Array<{ row: number; field: string; message: string; rawData?: any }>;
  importedBy: string;
  timestamp: string;
  institutionName?: string;
  status: 'success' | 'partial' | 'failed';
}

export function getImportAuditLogs(): ImportAuditLog[] {
  return getStorageData<ImportAuditLog>('import_audit_logs', []);
}

export function saveImportAuditLog(log: Omit<ImportAuditLog, 'id' | 'timestamp'>): ImportAuditLog {
  const fullLog: ImportAuditLog = {
    id: `imp_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    timestamp: new Date().toISOString(),
    ...log,
  };
  const logs = getImportAuditLogs();
  saveStorageData('import_audit_logs', [fullLog, ...logs]);
  return fullLog;
}

// ─── ONBOARDING TRACKING ─────────────────────────────────────────
export interface OnboardingStep {
  id: string;
  title: string;
  description: string;
  category: 'institution' | 'academics' | 'stakeholders' | 'curriculum' | 'evidence';
  route: string;
  importEntityType?: string;
  completed: boolean;
  requiredCount?: number;
  actualCount?: number;
  lastUpdated?: string;
}

export const ONBOARDING_STEP_DEFINITIONS = [
  { id: 'step-1-institution', title: 'Register Institution Profile', description: 'Institution name, code, AICTE approval ID, and affiliation', category: 'institution', route: '/settings' },
  { id: 'step-2-departments', title: 'Create Academic Departments', description: 'Department code, title, and Head of Department (HOD)', category: 'institution', route: '/settings' },
  { id: 'step-3-programs', title: 'Create Engineering Programs', description: 'Programs such as B.E./B.Tech Computer Science & Engineering', category: 'academics', route: '/settings' },
  { id: 'step-4-cycle', title: 'Configure NBA Accreditation Framework & Cycle', description: 'NBA Tier-I / Tier-II UG engineering framework, CAY, CAYm1, CAYm2', category: 'academics', route: '/settings' },
  { id: 'step-5-academic-years', title: 'Configure Academic Years & Semesters', description: 'Terms, semesters (1 through 8), and batch years', category: 'academics', route: '/settings' },
  { id: 'step-6-faculty', title: 'Import or Enter Faculty Records', description: 'Designation, qualification, experience, API score, and cadre details', category: 'stakeholders', route: '/faculty', importEntityType: 'faculty' },
  { id: 'step-7-students', title: 'Import or Enter Student Records', description: 'USN, name, batch year, semester, section, and enrolment details', category: 'stakeholders', route: '/students', importEntityType: 'students' },
  { id: 'step-8-courses', title: 'Import Course Catalogue (Curriculum)', description: 'Course codes, titles, credits, contact hours, and course types', category: 'curriculum', route: '/courses', importEntityType: 'courses' },
  { id: 'step-9-assessments-cos', title: 'Import Assessment Marks & Course Outcomes (COs)', description: 'CO definitions, PO/PSO mappings, CIE and SEE student marks', category: 'curriculum', route: '/obe', importEntityType: 'marks' },
  { id: 'step-10-evidence', title: 'Upload Institutional Evidence Documents', description: 'Genuine approval orders, syllabus copies, meeting minutes, and lab photos', category: 'evidence', route: '/documents', importEntityType: 'evidence' },
];

export function checkOnboardingProgress(): {
  steps: Array<typeof ONBOARDING_STEP_DEFINITIONS[0] & { completed: boolean; count: number; note: string }>;
  completedCount: number;
  totalSteps: number;
  percentage: number;
  isComplete: boolean;
} {
  const profile = getStorageObject('college_profile', null);
  const faculty = getStorageData('faculty', []);
  const students = getStorageData('students_portal', []);
  const c4Students = getStorageData('c4_students', []);
  const allStudents = students.length > 0 ? students : c4Students;
  const courses = getStorageData('curriculum_courses', []);
  const marks = getStorageData('students_marks', []);
  const cos = getStorageData('nba_obe_cos', []);
  const documents = getStorageData('document_files', []);
  const evidence = getStorageData('c4_evidence', []);
  const allDocs = [...documents, ...evidence];

  const stepsWithStatus = ONBOARDING_STEP_DEFINITIONS.map((def) => {
    let completed = false;
    let count = 0;
    let note = 'Pending';

    switch (def.id) {
      case 'step-1-institution':
        completed = !!(profile && profile.institutionName && profile.institutionName.trim().length > 0);
        count = completed ? 1 : 0;
        note = completed ? profile.institutionName : 'Not registered';
        break;
      case 'step-2-departments':
        completed = !!(profile && (profile.department || profile.departments?.length > 0));
        count = profile?.departments?.length || (completed ? 1 : 0);
        note = completed ? `${count} department(s)` : 'No departments';
        break;
      case 'step-3-programs':
        completed = !!(profile && (profile.program || profile.programs?.length > 0));
        count = profile?.programs?.length || (completed ? 1 : 0);
        note = completed ? `${count} program(s)` : 'No programs configured';
        break;
      case 'step-4-cycle':
        completed = !!(profile && (profile.status || profile.assessmentPeriod || profile.nbaCycle));
        count = completed ? 1 : 0;
        note = completed ? (profile.status || profile.assessmentPeriod || 'Configured') : 'Cycle unconfigured';
        break;
      case 'step-5-academic-years':
        completed = !!(profile && profile.academicYear);
        count = completed ? 1 : 0;
        note = completed ? profile.academicYear : 'Not set';
        break;
      case 'step-6-faculty':
        count = faculty.length;
        completed = count > 0;
        note = completed ? `${count} faculty saved` : '0 faculty records';
        break;
      case 'step-7-students':
        count = allStudents.length;
        completed = count > 0;
        note = completed ? `${count} student records` : '0 student records';
        break;
      case 'step-8-courses':
        count = courses.length;
        completed = count > 0;
        note = completed ? `${count} courses registered` : '0 courses in catalogue';
        break;
      case 'step-9-assessments-cos':
        count = marks.length + cos.length;
        completed = count > 0;
        note = completed ? `${marks.length} marks, ${cos.length} COs` : 'Missing marks and COs';
        break;
      case 'step-10-evidence':
        count = allDocs.length;
        completed = count > 0;
        note = completed ? `${count} evidence document(s)` : '0 documents uploaded';
        break;
    }

    return {
      ...def,
      completed,
      count,
      note,
    };
  });

  const completedCount = stepsWithStatus.filter((s) => s.completed).length;
  const totalSteps = ONBOARDING_STEP_DEFINITIONS.length;
  const percentage = Math.round((completedCount / totalSteps) * 100);

  return {
    steps: stepsWithStatus,
    completedCount,
    totalSteps,
    percentage,
    isComplete: completedCount === totalSteps,
  };
}
