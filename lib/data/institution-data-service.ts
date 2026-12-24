/**
 * Central Institutional Repository Service (`lib/data/institution-data-service.ts`)
 * Single Gateway for Multi-Tenant Institutional Persistence:
 *   1. Fetches authentic institutional records from Supabase PostgreSQL.
 *   2. Applies strict institution (`college_id`), program (`program_id`), and department scoping.
 *   3. Returns authentic empty states when no records exist (never injects fake/demo seeds).
 *   4. Surfaces database errors visibly and logs successful DB operations.
 *   5. Preserves existing browser-entered records via explicit Export & Migration tools.
 */

import { supabase } from '../supabase';
import {
  DEMO_SIGNATURES,
  getActiveInstitutionId,
  getStorageData,
  getSupabaseCollegeId,
  isSupabaseConfigured,
  saveStorageData,
  upsertStorageRecord,
  insertStorageRecord,
  updateStorageRecord,
  deleteStorageRecord,
} from '../storage';

export interface InstitutionScope {
  collegeId?: string;
  programId?: string;
  departmentId?: string;
  department?: string;
}

export interface DatabaseOperationResult<T> {
  data: T[];
  source: 'database' | 'test-memory' | 'empty';
  error: string | null;
  table: string;
  timestamp: string;
}

export interface DatabaseOperationLogEntry {
  id: string;
  operation: 'select' | 'insert' | 'upsert' | 'update' | 'delete' | 'migrate' | 'rpc';
  table: string;
  collegeId: string;
  programId?: string;
  recordCount: number;
  status: 'success' | 'error';
  error?: string;
  timestamp: string;
}

type DatabaseStatusListener = (entry: DatabaseOperationLogEntry) => void;

const DB_OP_LOGS: DatabaseOperationLogEntry[] = [];
const DB_STATUS_LISTENERS = new Set<DatabaseStatusListener>();
let lastDatabaseError: string | null = null;

export function subscribeDatabaseStatus(listener: DatabaseStatusListener): { unsubscribe: () => void } {
  DB_STATUS_LISTENERS.add(listener);
  return {
    unsubscribe: () => {
      DB_STATUS_LISTENERS.delete(listener);
    },
  };
}

export function recordDatabaseOperation(
  entry: Omit<DatabaseOperationLogEntry, 'id' | 'timestamp'>
): void {
  const full: DatabaseOperationLogEntry = {
    ...entry,
    id: `dbop-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    timestamp: new Date().toISOString(),
  };
  DB_OP_LOGS.unshift(full);
  if (DB_OP_LOGS.length > 100) {
    DB_OP_LOGS.length = 100;
  }
  if (entry.status === 'error' && entry.error) {
    lastDatabaseError = `[${entry.table}] ${entry.error}`;
  } else if (entry.status === 'success') {
    lastDatabaseError = null;
  }
  DB_STATUS_LISTENERS.forEach((listener) => {
    try {
      listener(full);
    } catch {
      // Ignore UI listener errors
    }
  });
}

export function getDatabaseOperationLogs(): DatabaseOperationLogEntry[] {
  return [...DB_OP_LOGS];
}

export function getLastDatabaseError(): string | null {
  return lastDatabaseError;
}

export function clearDatabaseOperationLogs(): void {
  DB_OP_LOGS.length = 0;
  lastDatabaseError = null;
}

function isHeadlessTestRuntime(): boolean {
  const isNode = typeof process !== 'undefined' && !!process.versions?.node;
  const isRealBrowserDom = typeof window !== 'undefined' && typeof (window as any).document !== 'undefined';
  return isNode && !isRealBrowserDom && !isSupabaseConfigured();
}

function formatDbError(err: unknown): string {
  if (!err) return 'Unknown database error';
  if (typeof err === 'string') return err;
  if (typeof err === 'object' && 'message' in err && typeof (err as any).message === 'string') {
    return (err as any).message;
  }
  return String(err);
}

/**
 * Tables that do not have a `created_at` column and need a different default sort column.
 */
const TABLE_DEFAULT_ORDER_COLUMN: Record<string, string> = {
  criterion_approvals: 'updated_at',
  central_sync_logs: 'synced_at',
  tenant_subscriptions: 'updated_at',
  naac_metric_responses: 'updated_at',
  accreditation_framework_configs: 'updated_at',
  institutional_onboarding_status: 'last_updated_at',
};

/**
 * Fetches institutional records strictly scoped by `college_id` (and optional `program_id` / `department_id`).
 * Never falls back to synthetic data or browser localStorage when Supabase is configured.
 * Skips doomed anonymous SELECT queries in unauthenticated browser preview sessions to avoid RLS error spam.
 */
export async function fetchInstitutionRecords<T>(
  tableName: string,
  options?: InstitutionScope & {
    select?: string;
    limit?: number;
    orderBy?: { column: string; ascending?: boolean };
    fallbackStorageKey?: string;
    throwOnError?: boolean;
  }
): Promise<DatabaseOperationResult<T>> {
  const scopeId = options?.collegeId || getActiveInstitutionId();
  const cid = getSupabaseCollegeId(scopeId);
  const now = new Date().toISOString();
  const isBrowserDom =
    typeof window !== 'undefined' && typeof (window as any).document !== 'undefined';

  if (isSupabaseConfigured()) {
    try {
      // In browser preview mode with no signed-in session, avoid firing anon queries that RLS intentionally rejects
      if (isBrowserDom && !options?.throwOnError) {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!session) {
          return { data: [], source: 'empty', error: null, table: tableName, timestamp: now };
        }
      }

      let query = supabase.from(tableName).select(options?.select || '*');
      if (cid) {
        query = query.eq('college_id', cid);
      }
      if (options?.programId) {
        query = query.eq('program_id', options.programId);
      }
      if (options?.departmentId) {
        query = query.eq('department_id', options.departmentId);
      }
      if (options?.department && options.department !== 'all') {
        query = query.eq('department', options.department);
      }
      if (options?.orderBy) {
        query = query.order(options.orderBy.column, {
          ascending: options.orderBy.ascending ?? false,
        });
      } else {
        const defaultOrderCol = TABLE_DEFAULT_ORDER_COLUMN[tableName] || 'created_at';
        query = query.order(defaultOrderCol, { ascending: false });
      }
      if (options?.limit) {
        query = query.limit(options.limit);
      }

      const { data, error } = await query;
      if (error) {
        const msg = formatDbError(error);
        console.error(`[InstitutionDataService] SELECT ${tableName} failed:`, msg);
        recordDatabaseOperation({
          operation: 'select',
          table: tableName,
          collegeId: scopeId,
          programId: options?.programId,
          recordCount: 0,
          status: 'error',
          error: msg,
        });
        if (options?.throwOnError) throw new Error(msg);
        return { data: [], source: 'empty', error: msg, table: tableName, timestamp: now };
      }

      const rows = Array.isArray(data) ? (data as T[]) : [];
      recordDatabaseOperation({
        operation: 'select',
        table: tableName,
        collegeId: scopeId,
        programId: options?.programId,
        recordCount: rows.length,
        status: 'success',
      });
      return { data: rows, source: 'database', error: null, table: tableName, timestamp: now };
    } catch (err) {
      const msg = formatDbError(err);
      console.error(`[InstitutionDataService] SELECT ${tableName} exception:`, msg);
      recordDatabaseOperation({
        operation: 'select',
        table: tableName,
        collegeId: scopeId,
        programId: options?.programId,
        recordCount: 0,
        status: 'error',
        error: msg,
      });
      if (options?.throwOnError) throw new Error(msg);
      return { data: [], source: 'empty', error: msg, table: tableName, timestamp: now };
    }
  }

  // Headless unit test runtime without live DB: use isolated in-memory test store ONLY (never sample seeds)
  if (isHeadlessTestRuntime()) {
    const key = options?.fallbackStorageKey || tableName;
    const rows = getStorageData<T>(key, [], scopeId);
    return { data: rows, source: 'test-memory', error: null, table: tableName, timestamp: now };
  }

  // Browser with Supabase unconfigured: do NOT treat localStorage as the database; return authentic empty state
  return {
    data: [],
    source: 'empty',
    error: null,
    table: tableName,
    timestamp: now,
  };
}

/**
 * Inserts an institutional record into Supabase (with `college_id` and optional `program_id`).
 * Surfacing DB errors visibly instead of silently writing to browser localStorage.
 */
export async function insertInstitutionRecord<T extends Record<string, any>>(
  tableName: string,
  payload: Partial<T>,
  options?: InstitutionScope & { storageKey?: string }
): Promise<T> {
  const scopeId = options?.collegeId || getActiveInstitutionId();
  const cid = getSupabaseCollegeId(scopeId);
  const scopedPayload: Record<string, any> = {
    ...payload,
    ...(cid && !payload.college_id ? { college_id: cid } : {}),
    ...(options?.programId && !payload.program_id ? { program_id: options.programId } : {}),
    ...(options?.departmentId && !payload.department_id ? { department_id: options.departmentId } : {}),
  };

  if (isSupabaseConfigured()) {
    const { data, error } = await supabase
      .from(tableName)
      .insert(scopedPayload)
      .select()
      .single();

    if (error) {
      const msg = formatDbError(error);
      console.error(`[InstitutionDataService] INSERT ${tableName} failed:`, msg);
      recordDatabaseOperation({
        operation: 'insert',
        table: tableName,
        collegeId: scopeId,
        programId: options?.programId,
        recordCount: 0,
        status: 'error',
        error: msg,
      });
      throw new Error(`Failed to save record in ${tableName}: ${msg}`);
    }

    recordDatabaseOperation({
      operation: 'insert',
      table: tableName,
      collegeId: scopeId,
      programId: options?.programId,
      recordCount: 1,
      status: 'success',
    });
    return data as T;
  }

  if (isHeadlessTestRuntime()) {
    const saved = insertStorageRecord<T>(options?.storageKey || tableName, scopedPayload as T, [], scopeId);
    recordDatabaseOperation({
      operation: 'insert',
      table: tableName,
      collegeId: scopeId,
      recordCount: 1,
      status: 'success',
    });
    return saved;
  }

  throw new Error('Database not configured: configure Supabase credentials before saving institutional records.');
}

/**
 * Upserts an institutional record into Supabase scoped by tenant/conflict columns.
 */
export async function upsertInstitutionRecord<T extends Record<string, any>>(
  tableName: string,
  payload: Partial<T>,
  conflictColumns: string[],
  options?: InstitutionScope & { storageKey?: string }
): Promise<T> {
  const scopeId = options?.collegeId || getActiveInstitutionId();
  const cid = getSupabaseCollegeId(scopeId);
  const scopedPayload: Record<string, any> = {
    ...payload,
    ...(cid && !payload.college_id ? { college_id: cid } : {}),
    ...(options?.programId && !payload.program_id ? { program_id: options.programId } : {}),
  };

  if (isSupabaseConfigured()) {
    const onConflict = conflictColumns.join(',');
    const { data, error } = await supabase
      .from(tableName)
      .upsert(scopedPayload, { onConflict })
      .select()
      .single();

    if (error) {
      const msg = formatDbError(error);
      console.error(`[InstitutionDataService] UPSERT ${tableName} failed:`, msg);
      recordDatabaseOperation({
        operation: 'upsert',
        table: tableName,
        collegeId: scopeId,
        recordCount: 0,
        status: 'error',
        error: msg,
      });
      throw new Error(`Failed to upsert record in ${tableName}: ${msg}`);
    }

    recordDatabaseOperation({
      operation: 'upsert',
      table: tableName,
      collegeId: scopeId,
      recordCount: 1,
      status: 'success',
    });
    return data as T;
  }

  if (isHeadlessTestRuntime()) {
    const localKeys = conflictColumns.filter((k) => k !== 'college_id');
    return upsertStorageRecord<T>(
      options?.storageKey || tableName,
      scopedPayload as T,
      localKeys.length > 0 ? localKeys : conflictColumns,
      [],
      scopeId
    );
  }

  throw new Error('Database not configured: configure Supabase credentials before saving institutional records.');
}

/**
 * Updates an institutional record in Supabase strictly scoped by `college_id`.
 * Supports optimistic concurrency via `expectedRowVersion` or `expectedUpdatedAt`.
 */
export async function updateInstitutionRecord<T extends Record<string, any>>(
  tableName: string,
  id: string,
  updates: Partial<T>,
  options?: InstitutionScope & {
    storageKey?: string;
    expectedRowVersion?: number;
    expectedUpdatedAt?: string;
  }
): Promise<T | null> {
  const scopeId = options?.collegeId || getActiveInstitutionId();
  const cid = getSupabaseCollegeId(scopeId);

  if (isSupabaseConfigured()) {
    let query = supabase.from(tableName).update(updates as Record<string, unknown>).eq('id', id);
    if (cid) query = query.eq('college_id', cid);
    if (typeof options?.expectedRowVersion === 'number') {
      query = query.eq('row_version', options.expectedRowVersion);
    }
    if (options?.expectedUpdatedAt) {
      query = query.eq('updated_at', options.expectedUpdatedAt);
    }
    const { data, error } = await query.select().maybeSingle();

    if (error) {
      const msg = formatDbError(error);
      console.error(`[InstitutionDataService] UPDATE ${tableName} failed:`, msg);
      recordDatabaseOperation({
        operation: 'update',
        table: tableName,
        collegeId: scopeId,
        recordCount: 0,
        status: 'error',
        error: msg,
      });
      throw new Error(`Failed to update record in ${tableName}: ${msg}`);
    }

    if (
      !data &&
      (typeof options?.expectedRowVersion === 'number' || Boolean(options?.expectedUpdatedAt))
    ) {
      const conflictMsg = `Concurrent edit conflict in ${tableName}: record ${id} was modified by another user. Please refresh and retry.`;
      recordDatabaseOperation({
        operation: 'update',
        table: tableName,
        collegeId: scopeId,
        recordCount: 0,
        status: 'error',
        error: conflictMsg,
      });
      throw new Error(conflictMsg);
    }

    recordDatabaseOperation({
      operation: 'update',
      table: tableName,
      collegeId: scopeId,
      recordCount: data ? 1 : 0,
      status: 'success',
    });
    return (data as T) || null;
  }

  if (isHeadlessTestRuntime()) {
    return updateStorageRecord<T>(options?.storageKey || tableName, id, updates, [], scopeId);
  }

  throw new Error('Database not configured: configure Supabase credentials before updating institutional records.');
}

/**
 * Invokes an atomic PostgreSQL RPC function with structured audit logging and visible error surfacing.
 */
export async function callInstitutionRpc<T = unknown>(
  fnName: string,
  args: Record<string, unknown>,
  collegeId?: string
): Promise<{ data: T | null; error: string | null }> {
  const scopeId = collegeId || getActiveInstitutionId();
  if (!isSupabaseConfigured()) {
    return { data: null, error: 'Database not configured.' };
  }

  const { data, error } = await supabase.rpc(fnName as any, args as any);
  if (error) {
    const msg = formatDbError(error);
    recordDatabaseOperation({
      operation: 'rpc',
      table: fnName,
      collegeId: scopeId,
      recordCount: 0,
      status: 'error',
      error: msg,
    });
    return { data: null, error: msg };
  }

  recordDatabaseOperation({
    operation: 'rpc',
    table: fnName,
    collegeId: scopeId,
    recordCount: 1,
    status: 'success',
  });
  return { data: data as T, error: null };
}

/**
 * Deletes an institutional record from Supabase strictly scoped by `college_id`.
 */
export async function deleteInstitutionRecord(
  tableName: string,
  id: string,
  options?: InstitutionScope & { storageKey?: string }
): Promise<void> {
  const scopeId = options?.collegeId || getActiveInstitutionId();
  const cid = getSupabaseCollegeId(scopeId);

  if (isSupabaseConfigured()) {
    let query = supabase.from(tableName).delete().eq('id', id);
    if (cid) query = query.eq('college_id', cid);
    const { error } = await query;
    if (error) {
      const msg = formatDbError(error);
      console.error(`[InstitutionDataService] DELETE ${tableName} failed:`, msg);
      recordDatabaseOperation({
        operation: 'delete',
        table: tableName,
        collegeId: scopeId,
        recordCount: 0,
        status: 'error',
        error: msg,
      });
      throw new Error(`Failed to delete record from ${tableName}: ${msg}`);
    }
    recordDatabaseOperation({
      operation: 'delete',
      table: tableName,
      collegeId: scopeId,
      recordCount: 1,
      status: 'success',
    });
    return;
  }

  if (isHeadlessTestRuntime()) {
    deleteStorageRecord(options?.storageKey || tableName, id, [], scopeId);
    return;
  }

  throw new Error('Database not configured: configure Supabase credentials before deleting institutional records.');
}

// ─── LEGACY BROWSER DATA PRESERVATION, EXPORT & MIGRATION ───────────────────────

/** Maps legacy browser storage table names to canonical PostgreSQL tables */
export const LEGACY_BROWSER_TABLE_MAP: Record<string, string> = {
  faculty_master: 'faculty_master',
  faculty_qualifications: 'faculty_qualifications',
  faculty_experience: 'faculty_experience',
  faculty_appointments: 'faculty_appointments',
  faculty_documents: 'faculty_documents',
  faculty_contributions: 'faculty_contributions',
  faculty_criterion_mapping: 'faculty_criterion_mapping',
  criterion_evidence_mapping: 'criterion_evidence_mapping',
  faculty_activity_records: 'faculty_activity_records',
  c1_curriculum_records: 'c1_curriculum_metrics',
  c2_pedagogy_records: 'c2_pedagogy_records',
  c3_assessment_records: 'c3_assessment_records',
  c4_students: 'c4_students',
  c4_placements: 'c4_placements',
  c4_batch_metrics: 'c4_batch_metrics',
  c5_faculty_metrics: 'c5_faculty_metrics',
  c5_faculty_cadre: 'c5_faculty_cadre',
  c5_faculty_qualification: 'c5_faculty_qualification',
  c5_faculty_retention: 'c5_faculty_retention',
  c5_innovations: 'c5_innovations',
  c5_fdp_activities: 'c5_fdp_activities',
  c5_research_publications: 'c5_research_publications',
  c5_research_projects: 'c5_research_projects',
  c6_laboratories: 'c6_laboratories',
  c6_equipment: 'c6_equipment',
  c6_technical_staff: 'c6_technical_staff',
  c6_maintenance_records: 'c6_maintenance_records',
  c6_project_labs: 'c6_project_labs',
  c6_safety_checklists: 'c6_safety_checklists',
  c6_evidence: 'c6_evidence',
  c8_improvement_actions: 'c8_improvement_actions',
  c9_student_support_records: 'c9_student_support_records',
  academic_year_master: 'academic_year_master',
  course_master: 'course_master',
  evidence_repository: 'evidence_repository',
  nba_obe_pos: 'program_outcomes',
  nba_obe_psos: 'program_specific_outcomes',
  nba_obe_cos: 'course_outcomes',
};

export interface LegacyBrowserTableItem {
  storageKey: string;
  logicalTable: string;
  targetSupabaseTable: string;
  recordCount: number;
  records: Record<string, any>[];
}

export interface LegacyBrowserDataBundle {
  version: string;
  exportedAt: string;
  collegeId: string;
  totalTables: number;
  totalRecords: number;
  tables: LegacyBrowserTableItem[];
}

function isAuthenticRecord(item: unknown): boolean {
  if (!item || typeof item !== 'object') return false;
  const serialized = JSON.stringify(item);
  return !DEMO_SIGNATURES.some((sig) => serialized.includes(sig));
}

/**
 * Inspects browser localStorage for any genuine previously entered institutional records
 * WITHOUT deleting or altering them.
 */
export function collectLegacyBrowserData(collegeId?: string): LegacyBrowserDataBundle {
  const scopeId = collegeId || getActiveInstitutionId();
  const tables: LegacyBrowserTableItem[] = [];

  if (typeof window !== 'undefined') {
    for (const [logicalTable, targetSupabaseTable] of Object.entries(LEGACY_BROWSER_TABLE_MAP)) {
      const scopedKey = `nba_inst_${scopeId}_${logicalTable}`;
      const legacyKey = `nba_${logicalTable}`;
      const raw = window.localStorage.getItem(scopedKey) || window.localStorage.getItem(legacyKey);
      if (!raw) continue;
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const authentic = parsed.filter(isAuthenticRecord);
          if (authentic.length > 0) {
            tables.push({
              storageKey: window.localStorage.getItem(scopedKey) ? scopedKey : legacyKey,
              logicalTable,
              targetSupabaseTable,
              recordCount: authentic.length,
              records: authentic,
            });
          }
        }
      } catch {
        // Ignore unparseable legacy keys cleanly
      }
    }
  }

  return {
    version: '1.0',
    exportedAt: new Date().toISOString(),
    collegeId: scopeId,
    totalTables: tables.length,
    totalRecords: tables.reduce((sum, t) => sum + t.recordCount, 0),
    tables,
  };
}

/**
 * Builds and optionally downloads a JSON backup of genuine user-entered browser records
 * so nothing is lost before switching exclusively to PostgreSQL.
 */
export function exportLegacyBrowserData(collegeId?: string, downloadFile = true): LegacyBrowserDataBundle {
  const bundle = collectLegacyBrowserData(collegeId);
  if (downloadFile && typeof window !== 'undefined' && typeof document !== 'undefined') {
    const json = JSON.stringify(bundle, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `accredisaas-browser-data-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }
  return bundle;
}

/**
 * Migrates preserved browser-entered institutional records into Supabase PostgreSQL
 * under the authenticated institution's `college_id`. Only clears a browser key if its
 * DB migration succeeded AND `clearLocalOnSuccess` is explicitly requested.
 */
export async function migrateLegacyBrowserDataToDatabase(
  collegeId?: string,
  options?: { clearLocalOnSuccess?: boolean }
): Promise<{
  migratedTables: number;
  migratedRecords: number;
  errors: { table: string; message: string }[];
}> {
  if (!isSupabaseConfigured()) {
    throw new Error('Cannot migrate to database: Supabase credentials are not configured.');
  }

  const bundle = collectLegacyBrowserData(collegeId);
  const cid = getSupabaseCollegeId(collegeId || bundle.collegeId);
  if (!cid) {
    throw new Error('Cannot migrate to database: authenticated institution UUID (`college_id`) is required.');
  }

  let migratedTables = 0;
  let migratedRecords = 0;
  const errors: { table: string; message: string }[] = [];

  for (const item of bundle.tables) {
    try {
      const payloads = item.records.map((rec) => ({
        ...rec,
        college_id: cid,
      }));
      const { error } = await supabase
        .from(item.targetSupabaseTable)
        .upsert(payloads, { onConflict: 'id' });

      if (error) {
        errors.push({ table: item.targetSupabaseTable, message: formatDbError(error) });
        recordDatabaseOperation({
          operation: 'migrate',
          table: item.targetSupabaseTable,
          collegeId: cid,
          recordCount: 0,
          status: 'error',
          error: formatDbError(error),
        });
        continue;
      }

      migratedTables++;
      migratedRecords += payloads.length;
      recordDatabaseOperation({
        operation: 'migrate',
        table: item.targetSupabaseTable,
        collegeId: cid,
        recordCount: payloads.length,
        status: 'success',
      });

      if (options?.clearLocalOnSuccess && typeof window !== 'undefined') {
        window.localStorage.removeItem(item.storageKey);
      }
    } catch (err) {
      errors.push({ table: item.targetSupabaseTable, message: formatDbError(err) });
    }
  }

  return { migratedTables, migratedRecords, errors };
}

export { saveStorageData };
