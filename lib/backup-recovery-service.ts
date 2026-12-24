'use client';

import {
  getActiveInstitutionId,
  getSupabaseCollegeId,
  isSupabaseConfigured,
  insertScopedRecord,
  fetchScopedRecords,
} from './storage';
import { supabase } from './supabase';
import { isInstitutionAdminRole, normalizeRole } from './roles';

export const TENANT_BACKUP_TABLES = [
  'college_settings',
  'college_profile',
  'tenant_subscription',
  'academic_year_master',
  'active_academic_year',
  'faculty_master',
  'faculty_criterion_mapping',
  'faculty_documents',
  'criterion_evidence_mapping',
  'c5_faculty_metrics',
  'c5_faculty_cadre',
  'c5_faculty_qualification',
  'c5_faculty_retention',
  'c5_innovations',
  'c5_fdp_activities',
  'c5_research_publications',
  'c5_research_projects',
  'students_portal',
  'students_marks',
  'c4_students',
  'c4_placements',
  'c4_higher_studies',
  'c4_entrepreneurship',
  'c4_achievements',
  'c4_batch_metrics',
  'c6_laboratories',
  'c6_equipment',
  'c6_technical_staff',
  'c6_maintenance_records',
  'c6_project_labs',
  'c6_safety_checklists',
  'c1_curriculum_records',
  'c1_articulation_matrix',
  'c2_pedagogy_records',
  'c3_assessment_records',
  'c8_improvement_records',
  'c9_student_support_records',
  'course_master',
  'curriculum_courses',
  'subjects',
  'evidence_repository',
  'proof_documents',
  'document_files',
  'criterion_approvals',
  'criterion_approval_history',
  'sar_reports',
  'central_sync_logs',
  'accreditation_framework_configs',
  'naac_metric_definitions',
  'naac_metric_responses',
  'naac_iiqa_aqar_reports',
] as const;

export interface TenantBackupBundle {
  schemaVersion: '1.0';
  institutionId: string;
  createdAt: string;
  createdBy: string;
  checksum: string;
  tableCount: number;
  recordCount: number;
  tables: Record<string, unknown>;
}

export interface BackupSnapshotMetadata {
  id: string;
  college_id?: string;
  snapshot_name: string;
  checksum: string;
  table_count: number;
  record_count: number;
  size_bytes: number;
  created_by: string;
  backup_type: 'manual' | 'scheduled' | 'pre_restore';
  restored_at?: string | null;
  created_at: string;
}

const BACKUP_LOG_TABLE = 'tenant_backup_snapshots';

/**
 * Deterministic FNV-1a 32-bit hex digest over canonical payload string.
 */
export function computeBackupChecksum(tables: Record<string, unknown>): string {
  const sorted: Record<string, unknown> = {};
  for (const key of Object.keys(tables).sort()) {
    sorted[key] = tables[key];
  }
  const canonical = JSON.stringify(sorted);
  let hash = 0x811c9dc5;
  for (let i = 0; i < canonical.length; i++) {
    hash ^= canonical.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function getScopedStorageKey(instId: string, table: string): string {
  return `nba_inst_${instId}_${table}`;
}

export async function createInstitutionBackupBundle(
  createdBy: string,
  collegeId?: string,
  backupType: 'manual' | 'scheduled' | 'pre_restore' = 'manual'
): Promise<{ bundle: TenantBackupBundle; metadata: BackupSnapshotMetadata }> {
  const scopeId = collegeId || getActiveInstitutionId();
  const tables: Record<string, unknown> = {};
  let recordCount = 0;

  if (typeof window !== 'undefined' && window.localStorage) {
    for (const tbl of TENANT_BACKUP_TABLES) {
      const raw = window.localStorage.getItem(getScopedStorageKey(scopeId, tbl));
      if (raw !== null) {
        try {
          const parsed = JSON.parse(raw);
          tables[tbl] = parsed;
          if (Array.isArray(parsed)) recordCount += parsed.length;
          else if (parsed && typeof parsed === 'object') recordCount += 1;
        } catch {}
      }
    }
  }

  const checksum = computeBackupChecksum(tables);
  const createdAt = new Date().toISOString();
  const bundle: TenantBackupBundle = {
    schemaVersion: '1.0',
    institutionId: scopeId,
    createdAt,
    createdBy,
    checksum,
    tableCount: Object.keys(tables).length,
    recordCount,
    tables,
  };

  const payloadBytes = new TextEncoder().encode(JSON.stringify(bundle)).length;
  const metadata = await insertScopedRecord<BackupSnapshotMetadata>(
    supabase,
    BACKUP_LOG_TABLE,
    BACKUP_LOG_TABLE,
    {
      snapshot_name: `NBA_Backup_${scopeId}_${createdAt.slice(0, 10)}.json`,
      checksum,
      table_count: bundle.tableCount,
      record_count: recordCount,
      size_bytes: payloadBytes,
      created_by: createdBy,
      backup_type: backupType,
      created_at: createdAt,
    },
    scopeId
  );

  return { bundle, metadata };
}

export function validateBackupBundle(bundle: TenantBackupBundle): {
  valid: boolean;
  error?: string;
} {
  if (!bundle || bundle.schemaVersion !== '1.0' || !bundle.tables || typeof bundle.tables !== 'object') {
    return { valid: false, error: 'Unsupported or malformed backup schema.' };
  }
  const expected = computeBackupChecksum(bundle.tables);
  if (expected !== bundle.checksum) {
    return {
      valid: false,
      error: `Checksum mismatch (expected ${expected}, found ${bundle.checksum}). File may be tampered or corrupted.`,
    };
  }
  return { valid: true };
}

/**
 * Restores an institution-scoped backup bundle into the target tenant workspace
 * while creating a safety pre-restore snapshot and preserving strict tenant isolation.
 */
export async function restoreInstitutionBackup(
  bundle: TenantBackupBundle,
  actorName: string,
  actorRole: string,
  targetCollegeId?: string
): Promise<{
  success: boolean;
  restoredTables: number;
  restoredRecords: number;
  error?: string;
}> {
  const role = normalizeRole(actorRole);
  if (!isInstitutionAdminRole(role)) {
    return {
      success: false,
      restoredTables: 0,
      restoredRecords: 0,
      error: `Role "${role}" is not authorized to restore tenant backups.`,
    };
  }

  const check = validateBackupBundle(bundle);
  if (!check.valid) {
    return { success: false, restoredTables: 0, restoredRecords: 0, error: check.error };
  }

  const scopeId = targetCollegeId || getActiveInstitutionId();
  if (role !== 'super_admin' && bundle.institutionId !== scopeId) {
    return {
      success: false,
      restoredTables: 0,
      restoredRecords: 0,
      error: `Cross-tenant restore blocked: backup belongs to "${bundle.institutionId}", active tenant is "${scopeId}".`,
    };
  }

  // Create safety pre-restore snapshot
  await createInstitutionBackupBundle(actorName, scopeId, 'pre_restore');

  let restoredTables = 0;
  let restoredRecords = 0;
  const allowedSet = new Set<string>(TENANT_BACKUP_TABLES);

  if (typeof window !== 'undefined' && window.localStorage) {
    for (const [tbl, value] of Object.entries(bundle.tables)) {
      if (!allowedSet.has(tbl)) continue;
      window.localStorage.setItem(getScopedStorageKey(scopeId, tbl), JSON.stringify(value));
      restoredTables++;
      if (Array.isArray(value)) restoredRecords += value.length;
      else if (value && typeof value === 'object') restoredRecords += 1;
    }
  }

  const cid = getSupabaseCollegeId(scopeId);
  if (cid && isSupabaseConfigured()) {
    try {
      await supabase
        .from(BACKUP_LOG_TABLE)
        .update({ restored_at: new Date().toISOString() })
        .eq('college_id', cid)
        .eq('checksum', bundle.checksum);
    } catch {}
  }

  return { success: true, restoredTables, restoredRecords };
}

export async function getBackupHistory(
  collegeId?: string
): Promise<BackupSnapshotMetadata[]> {
  const scopeId = collegeId || getActiveInstitutionId();
  const rows = await fetchScopedRecords<BackupSnapshotMetadata>(
    supabase,
    BACKUP_LOG_TABLE,
    BACKUP_LOG_TABLE,
    { collegeId: scopeId, limit: 25 }
  );
  return rows.sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
}

export function downloadBackupBundleJson(bundle: TenantBackupBundle): void {
  const json = JSON.stringify(bundle, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `NBA_Backup_${bundle.institutionId}_${bundle.createdAt.slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
