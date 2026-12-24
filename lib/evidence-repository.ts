'use client';

import { supabase } from './supabase';
import {
  fetchScopedRecords,
  insertScopedRecord,
  deleteScopedRecord,
  getStorageData,
  saveStorageData,
  getActiveInstitutionId,
  getSupabaseCollegeId,
  isSupabaseConfigured,
} from './storage';
import { NBACriterionCode } from './faculty-types';
import { normalizeRole } from './roles';
import { canApproveCriterion } from './criterion-approvals';
import {
  deleteEvidenceDocument,
  verifyEvidenceDocument,
} from './storage/evidence-service';

export type EvidenceSourceModule =
  | 'repository'
  | 'faculty'
  | 'student'
  | 'course'
  | 'facility'
  | 'audit'
  | 'governance';

export interface CentralEvidenceItem {
  id: string;
  college_id?: string;
  title: string;
  file_name: string;
  file_url?: string;
  storage_bucket?: string;
  storage_path?: string | null;
  version_number?: number;
  parent_document_id?: string | null;
  is_latest_version?: boolean;
  checksum_sha256?: string | null;
  document_category?: string | null;
  mime_type?: string;
  file_size_bytes?: number;
  source_module: EvidenceSourceModule;
  source_record_id?: string;
  academic_year: string;
  criteria_tags: NBACriterionCode[];
  table_reference?: string;
  verification_status: 'verified' | 'pending' | 'rejected';
  uploaded_by?: string;
  verified_by?: string;
  verified_at?: string;
  created_at: string;
}

const EVIDENCE_TABLE = 'evidence_repository';
const EVIDENCE_KEY = 'evidence_repository';
const MAPPING_KEY = 'criterion_evidence_mapping';

function normalizeCriteriaTags(raw: unknown): NBACriterionCode[] {
  if (!Array.isArray(raw)) return [];
  const valid = new Set(['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8', 'C9']);
  return Array.from(
    new Set(
      raw
        .map((t) => String(t).toUpperCase().trim())
        .filter((t) => valid.has(t))
    )
  ) as NBACriterionCode[];
}

function criterionFromNumber(num: number | string | undefined): NBACriterionCode[] {
  const n = Number(String(num || '').replace(/[^0-9]/g, ''));
  if (n >= 1 && n <= 9) return [`C${n}` as NBACriterionCode];
  return [];
}

/**
 * Unifies Central Evidence Repository items alongside Faculty Vault documents,
 * Criterion Proof Attachments, and Document Vault uploads into a single deduplicated,
 * institution-isolated index.
 */
export async function getUnifiedEvidenceRepository(
  filters?: {
    criterion?: NBACriterionCode | 'all';
    academicYear?: string;
    sourceModule?: EvidenceSourceModule | 'all';
    status?: 'verified' | 'pending' | 'rejected' | 'all';
  },
  collegeId?: string
): Promise<CentralEvidenceItem[]> {
  const scopeId = collegeId || getActiveInstitutionId();

  const [nativeRows, facultyDocs, proofDocs, legacyDocFiles] = await Promise.all([
    fetchScopedRecords<CentralEvidenceItem>(supabase, EVIDENCE_TABLE, EVIDENCE_KEY, {
      collegeId: scopeId,
    }),
    fetchScopedRecords<any>(supabase, 'faculty_documents', 'faculty_documents', {
      collegeId: scopeId,
    }),
    isSupabaseConfigured()
      ? Promise.resolve([] as any[])
      : Promise.resolve(getStorageData<any>('proof_documents', [], scopeId)),
    isSupabaseConfigured()
      ? Promise.resolve([] as any[])
      : Promise.resolve(getStorageData<any>('document_files', [], scopeId)),
  ]);

  const byKey = new Map<string, CentralEvidenceItem>();

  for (const item of nativeRows) {
    if (item.is_latest_version === false) continue;
    const key = item.id || `${item.file_name}::${item.title}`;
    byKey.set(key, {
      ...item,
      version_number: item.version_number || 1,
      is_latest_version: item.is_latest_version ?? true,
      criteria_tags: normalizeCriteriaTags(item.criteria_tags),
      academic_year: item.academic_year || '2025-26',
      verification_status: item.verification_status || 'pending',
    });
  }

  for (const fd of facultyDocs) {
    const key = fd.id || `${fd.file_name}::${fd.document_title}`;
    if (!byKey.has(key)) {
      const status: CentralEvidenceItem['verification_status'] =
        fd.verification_status === 'verified' || fd.status === 'verified'
          ? 'verified'
          : fd.verification_status === 'rejected'
          ? 'rejected'
          : 'pending';
      byKey.set(key, {
        id: fd.id,
        college_id: fd.college_id || scopeId,
        title: fd.document_title || fd.title || fd.file_name || 'Faculty Document',
        file_name: fd.file_name || 'faculty_evidence.pdf',
        file_url: fd.file_url,
        storage_bucket: fd.storage_bucket,
        storage_path: fd.storage_path || null,
        version_number: fd.version_number || 1,
        checksum_sha256: fd.checksum_sha256 || null,
        document_category: fd.document_type || 'Faculty',
        mime_type: fd.mime_type || 'application/pdf',
        file_size_bytes: Number(fd.file_size || 0),
        source_module: 'faculty',
        source_record_id: fd.faculty_id,
        academic_year: fd.academic_year || '2025-26',
        criteria_tags: normalizeCriteriaTags(fd.reusable_criteria),
        verification_status: status,
        uploaded_by: fd.uploaded_by || fd.faculty_name || 'Faculty',
        verified_by: fd.verified_by,
        verified_at: fd.verified_at,
        created_at: fd.created_at || new Date().toISOString(),
      });
    }
  }

  for (const pd of proofDocs) {
    const key = pd.id || `${pd.fileName}::${pd.title}`;
    if (!byKey.has(key)) {
      byKey.set(key, {
        id: pd.id,
        college_id: scopeId,
        title: pd.title || pd.fileName || 'Criterion Proof',
        file_name: pd.fileName || 'proof.pdf',
        file_url: pd.fileUrl,
        mime_type: 'application/pdf',
        file_size_bytes: Math.round(Number(pd.fileSizeKb || 0) * 1024),
        source_module: 'repository',
        source_record_id: pd.referenceId,
        academic_year: pd.academicYear || '2025-26',
        criteria_tags: criterionFromNumber(pd.criterionNo),
        table_reference: pd.tableReference,
        verification_status: pd.verified ? 'verified' : 'pending',
        uploaded_by: pd.uploadedBy || 'Faculty',
        verified_by: pd.verifiedBy,
        verified_at: pd.verifiedAt,
        created_at: pd.uploadedAt || new Date().toISOString(),
      });
    }
  }

  for (const df of legacyDocFiles) {
    const key = df.id || `${df.name}::${df.criterion || ''}`;
    if (!byKey.has(key)) {
      const tags = normalizeCriteriaTags(df.tags?.length ? df.tags : criterionFromNumber(df.criterion));
      byKey.set(key, {
        id: df.id,
        college_id: scopeId,
        title: df.name || 'Document',
        file_name: df.name || 'document.pdf',
        mime_type: df.mimeType,
        file_size_bytes: Number(df.size || 0),
        source_module: 'repository',
        academic_year: '2025-26',
        criteria_tags: tags,
        verification_status: df.status === 'verified' ? 'verified' : df.status === 'rejected' ? 'rejected' : 'pending',
        uploaded_by: df.uploadedBy || 'User',
        created_at: df.modified || new Date().toISOString(),
      });
    }
  }

  let items = Array.from(byKey.values()).sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );

  if (filters?.criterion && filters.criterion !== 'all') {
    items = items.filter((item) => item.criteria_tags.includes(filters.criterion as NBACriterionCode));
  }
  if (filters?.academicYear && filters.academicYear !== 'all') {
    items = items.filter((item) => item.academic_year === filters.academicYear);
  }
  if (filters?.sourceModule && filters.sourceModule !== 'all') {
    items = items.filter((item) => item.source_module === filters.sourceModule);
  }
  if (filters?.status && filters.status !== 'all') {
    items = items.filter((item) => item.verification_status === filters.status);
  }

  return items;
}

export async function registerCentralEvidence(
  input: Omit<CentralEvidenceItem, 'id' | 'created_at' | 'verification_status'> & {
    verification_status?: 'verified' | 'pending' | 'rejected';
  },
  collegeId?: string
): Promise<CentralEvidenceItem> {
  const scopeId = collegeId || getActiveInstitutionId();
  const tags = normalizeCriteriaTags(input.criteria_tags);
  const now = new Date().toISOString();

  const created = await insertScopedRecord<CentralEvidenceItem>(
    supabase,
    EVIDENCE_TABLE,
    EVIDENCE_KEY,
    {
      ...input,
      criteria_tags: tags,
      verification_status: input.verification_status || 'pending',
      created_at: now,
    },
    scopeId
  );

  // Automatic Cross-Criteria Evidence Mapping (routed through DB repository)
  const existingMappings = await fetchScopedRecords<any>(
    supabase,
    'criterion_evidence_mapping',
    MAPPING_KEY,
    { collegeId: scopeId }
  );
  for (const tag of tags) {
    const already = existingMappings.some(
      (m) => m.document_id === created.id && m.criterion_code === tag
    );
    if (!already) {
      await insertScopedRecord(
        supabase,
        'criterion_evidence_mapping',
        MAPPING_KEY,
        {
          document_id: created.id,
          criterion_code: tag,
          subcriterion_code: input.table_reference || undefined,
          mapped_by: input.uploaded_by || 'Evidence Repository',
          is_auto_mapped: true,
        },
        scopeId
      );
    }
  }

  return created;
}

export async function verifyCentralEvidenceItem(
  id: string,
  verifierName: string,
  verifierRole: string,
  status: 'verified' | 'rejected',
  collegeId?: string
): Promise<{ success: boolean; error?: string }> {
  if (!canApproveCriterion(normalizeRole(verifierRole))) {
    return {
      success: false,
      error: 'Only NBA/IQAC Coordinators or Admins may verify or reject evidence.',
    };
  }

  const scopeId = collegeId || getActiveInstitutionId();
  const cid = getSupabaseCollegeId(scopeId);
  if (cid && isSupabaseConfigured()) {
    try {
      await verifyEvidenceDocument({
        documentId: id,
        decision: status,
        verifierName,
        verifierRole,
        collegeId: cid,
      });
      return { success: true };
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Failed to verify evidence document.',
      };
    }
  }

  const now = new Date().toISOString();
  const native = getStorageData<CentralEvidenceItem>(EVIDENCE_KEY, [], scopeId);
  const idx = native.findIndex((i) => i.id === id);
  if (idx >= 0) {
    native[idx] = {
      ...native[idx],
      verification_status: status,
      verified_by: verifierName,
      verified_at: now,
    };
    saveStorageData(EVIDENCE_KEY, native, scopeId);
  }

  const proofs = getStorageData<any>('proof_documents', [], scopeId);
  const pIdx = proofs.findIndex((p) => p.id === id);
  if (pIdx >= 0) {
    proofs[pIdx] = {
      ...proofs[pIdx],
      verified: status === 'verified',
      verifiedBy: verifierName,
      verifiedAt: now,
    };
    saveStorageData('proof_documents', proofs, scopeId);
  }

  return { success: true };
}

export async function deleteCentralEvidenceItem(
  id: string,
  collegeId?: string
): Promise<void> {
  const scopeId = collegeId || getActiveInstitutionId();
  const cid = getSupabaseCollegeId(scopeId);
  if (cid && isSupabaseConfigured()) {
    await deleteEvidenceDocument({ documentId: id, collegeId: cid });
  }
  await deleteScopedRecord(supabase, EVIDENCE_TABLE, EVIDENCE_KEY, id, scopeId);

  const proofs = getStorageData<any>('proof_documents', [], scopeId);
  if (proofs.some((p) => p.id === id)) {
    saveStorageData('proof_documents', proofs.filter((p) => p.id !== id), scopeId);
  }
  const files = getStorageData<any>('document_files', [], scopeId);
  if (files.some((f) => f.id === id)) {
    saveStorageData('document_files', files.filter((f) => f.id !== id), scopeId);
  }
}
