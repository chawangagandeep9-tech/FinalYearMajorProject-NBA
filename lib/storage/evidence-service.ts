/**
 * Private Institutional Evidence Lifecycle Service
 * Handles real document uploads to private Supabase Storage, document versioning,
 * HOD/Coordinator verification workflow, reusable criterion evidence mapping (C1-C9),
 * signed download URL issuance, and PostgreSQL document access audit logging.
 */

import { supabase } from '../supabase';
import {
  getActiveInstitutionId,
  getSupabaseCollegeId,
  isSupabaseConfigured,
} from '../storage';
import {
  EVIDENCE_STORAGE_BUCKET,
  createSignedEvidenceUrl,
  deletePrivateEvidenceFile,
  uploadPrivateEvidenceFile,
  validateEvidenceFile,
} from './document-storage';
import { isValidNBACriterionCode } from '../framework/gapc-v4-tier2';
import type { NBACriterionCode } from '../faculty-types';
import { normalizeRole } from '../roles';
import { canApproveCriterion } from '../criterion-approvals';

export type DocumentAccessAction =
  | 'upload'
  | 'new_version'
  | 'signed_url_generated'
  | 'download'
  | 'preview'
  | 'verify'
  | 'reject'
  | 'delete'
  | 'map_criterion';

export interface EvidenceDocumentRecord {
  id: string;
  college_id: string;
  title: string;
  file_name: string;
  storage_bucket: string;
  storage_path?: string | null;
  mime_type?: string | null;
  file_size_bytes: number;
  checksum_sha256?: string | null;
  version_number: number;
  parent_document_id?: string | null;
  is_latest_version: boolean;
  source_module: 'repository' | 'faculty' | 'student' | 'course' | 'facility' | 'audit' | 'governance';
  source_record_id?: string | null;
  academic_year: string;
  criteria_tags: NBACriterionCode[];
  document_category?: string | null;
  table_reference?: string | null;
  verification_status: 'verified' | 'pending' | 'rejected';
  verification_remarks?: string | null;
  uploaded_by?: string | null;
  verified_by?: string | null;
  verified_at?: string | null;
  created_at: string;
}

export interface DocumentAccessAuditEntry {
  id: string;
  college_id: string;
  document_id: string;
  document_title?: string | null;
  storage_path?: string | null;
  action: DocumentAccessAction;
  actor_user_id?: string | null;
  actor_name?: string | null;
  actor_role?: string | null;
  metadata?: Record<string, unknown>;
  created_at: string;
}

function normalizeCriteriaTags(raw: unknown): NBACriterionCode[] {
  if (!Array.isArray(raw)) return [];
  const deduped = new Set<NBACriterionCode>();
  for (const tag of raw) {
    const code = String(tag || '').trim().toUpperCase();
    if (isValidNBACriterionCode(code)) {
      deduped.add(code as NBACriterionCode);
    }
  }
  return Array.from(deduped);
}

function requireCollegeUuid(collegeId?: string): string {
  const scopeId = collegeId || getActiveInstitutionId();
  const uuid = getSupabaseCollegeId(scopeId);
  if (!uuid) {
    throw new Error('An authenticated institution scope (college_id UUID) is required for document operations.');
  }
  return uuid;
}

/**
 * Records an immutable audit trail entry for document upload, version change, download, or verification.
 */
export async function logDocumentAccess(params: {
  collegeId?: string;
  documentId: string;
  documentTitle?: string;
  storagePath?: string | null;
  action: DocumentAccessAction;
  actorUserId?: string | null;
  actorName?: string;
  actorRole?: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  if (!isSupabaseConfigured()) return;
  const uuid = getSupabaseCollegeId(params.collegeId || getActiveInstitutionId());
  if (!uuid) return;

  const { error } = await supabase.from('document_access_audit_logs').insert({
    college_id: uuid,
    document_id: params.documentId,
    document_title: params.documentTitle || null,
    storage_path: params.storagePath || null,
    action: params.action,
    actor_user_id: params.actorUserId || null,
    actor_name: params.actorName || 'Authenticated User',
    actor_role: params.actorRole || null,
    metadata: params.metadata || {},
  });

  if (error) {
    console.warn('Failed to write document_access_audit_logs:', error.message);
  }
}

/**
 * Uploads an authentic File to private storage, persists DB metadata, links criteria, and records upload audit log.
 */
export async function uploadEvidenceDocument(params: {
  file: File;
  title?: string;
  category?: string;
  academicYear?: string;
  criteriaTags?: NBACriterionCode[];
  tableReference?: string;
  sourceModule?: EvidenceDocumentRecord['source_module'];
  sourceRecordId?: string;
  uploadedBy?: string;
  actorUserId?: string;
  actorRole?: string;
  collegeId?: string;
}): Promise<EvidenceDocumentRecord> {
  const validation = validateEvidenceFile({
    name: params.file.name,
    size: params.file.size,
    type: params.file.type,
  });
  if (!validation.valid) {
    throw new Error(validation.error || 'Invalid evidence file.');
  }

  const collegeUuid = requireCollegeUuid(params.collegeId);
  const criteriaTags = normalizeCriteriaTags(params.criteriaTags);
  const academicYear = params.academicYear || '2025-26';

  const uploaded = await uploadPrivateEvidenceFile({
    file: params.file,
    collegeId: collegeUuid,
    scope: params.sourceModule === 'faculty' ? 'faculty' : 'repository',
    academicYear,
    versionNumber: 1,
  });

  const payload = {
    college_id: collegeUuid,
    title: (params.title || '').trim() || uploaded.fileName,
    file_name: uploaded.fileName,
    file_url: null,
    storage_bucket: uploaded.bucket,
    storage_path: uploaded.storagePath,
    mime_type: uploaded.mimeType,
    file_size_bytes: uploaded.fileSizeBytes,
    checksum_sha256: uploaded.checksumSha256,
    version_number: 1,
    is_latest_version: true,
    source_module: params.sourceModule || 'repository',
    source_record_id: params.sourceRecordId || null,
    academic_year: academicYear,
    criteria_tags: criteriaTags,
    document_category: params.category || 'General',
    table_reference: params.tableReference || null,
    verification_status: 'pending' as const,
    uploaded_by: params.uploadedBy || 'Institutional Contributor',
  };

  const { data, error } = await supabase
    .from('evidence_repository')
    .insert(payload)
    .select('*')
    .single();

  if (error || !data) {
    // Clean up orphaned object if metadata insert fails
    await deletePrivateEvidenceFile(uploaded.storagePath, collegeUuid).catch(() => {});
    throw new Error(`Failed to persist evidence document metadata: ${error?.message || 'Unknown database error'}`);
  }

  const record = data as EvidenceDocumentRecord;

  if (criteriaTags.length > 0) {
    await mapEvidenceToCriteria({
      documentId: record.id,
      criteriaTags,
      subcriterionCode: params.tableReference,
      mappedBy: params.uploadedBy || 'Evidence Service',
      collegeId: collegeUuid,
      facultyId: params.sourceModule === 'faculty' ? params.sourceRecordId : undefined,
    });
  }

  await logDocumentAccess({
    collegeId: collegeUuid,
    documentId: record.id,
    documentTitle: record.title,
    storagePath: uploaded.storagePath,
    action: 'upload',
    actorUserId: params.actorUserId,
    actorName: params.uploadedBy,
    actorRole: params.actorRole,
    metadata: {
      version_number: 1,
      mime_type: uploaded.mimeType,
      file_size_bytes: uploaded.fileSizeBytes,
      checksum_sha256: uploaded.checksumSha256,
      criteria_tags: criteriaTags,
    },
  });

  return record;
}

/**
 * Uploads a new immutable version of an existing evidence document, superseding prior latest flag.
 */
export async function uploadEvidenceNewVersion(params: {
  parentDocumentId: string;
  file: File;
  uploadedBy?: string;
  actorUserId?: string;
  actorRole?: string;
  collegeId?: string;
}): Promise<EvidenceDocumentRecord> {
  const collegeUuid = requireCollegeUuid(params.collegeId);
  if (!isSupabaseConfigured()) {
    throw new Error('Document versioning requires a configured Supabase database.');
  }

  const { data: currentDoc, error: fetchError } = await supabase
    .from('evidence_repository')
    .select('*')
    .eq('id', params.parentDocumentId)
    .eq('college_id', collegeUuid)
    .single();

  if (fetchError || !currentDoc) {
    throw new Error(`Cannot locate existing evidence document for versioning: ${fetchError?.message || 'Not found'}`);
  }

  const rootDocId = currentDoc.parent_document_id || currentDoc.id;

  const { data: latestVersions } = await supabase
    .from('evidence_repository')
    .select('id, version_number')
    .eq('college_id', collegeUuid)
    .or(`id.eq.${rootDocId},parent_document_id.eq.${rootDocId}`)
    .order('version_number', { ascending: false })
    .limit(1);

  const nextVersion = Math.max(1, Number(latestVersions?.[0]?.version_number || currentDoc.version_number || 1)) + 1;

  const uploaded = await uploadPrivateEvidenceFile({
    file: params.file,
    collegeId: collegeUuid,
    scope: currentDoc.source_module === 'faculty' ? 'faculty' : 'repository',
    academicYear: currentDoc.academic_year || '2025-26',
    versionNumber: nextVersion,
  });

  // Prefer atomic PostgreSQL transaction RPC `create_evidence_document_version` (migration 026)
  const { data: rpcRow, error: rpcErr } = await supabase.rpc(
    'create_evidence_document_version',
    {
      p_college_id: collegeUuid,
      p_parent_document_id: params.parentDocumentId,
      p_file_name: uploaded.fileName,
      p_storage_bucket: uploaded.bucket,
      p_storage_path: uploaded.storagePath,
      p_mime_type: uploaded.mimeType,
      p_file_size_bytes: uploaded.fileSizeBytes,
      p_checksum_sha256: uploaded.checksumSha256,
      p_uploaded_by: params.uploadedBy || currentDoc.uploaded_by || 'Institutional Contributor',
    }
  );

  let record: EvidenceDocumentRecord;

  if (!rpcErr && rpcRow) {
    record = rpcRow as unknown as EvidenceDocumentRecord;
  } else if (
    rpcErr &&
    !/could not find the function|does not exist|schema cache/i.test(rpcErr.message || '')
  ) {
    await deletePrivateEvidenceFile(uploaded.storagePath, collegeUuid).catch(() => {});
    throw new Error(`Atomic document versioning failed: ${rpcErr.message}`);
  } else {
    // Fallback for pre-026 schemas: demote previous latest version, and restore flag if insert fails
    const { data: prevLatestRows } = await supabase
      .from('evidence_repository')
      .select('id')
      .eq('college_id', collegeUuid)
      .or(`id.eq.${rootDocId},parent_document_id.eq.${rootDocId}`)
      .eq('is_latest_version', true);

    const prevLatestIds = (prevLatestRows || []).map((r: any) => r.id);

    const { error: demoteError } = await supabase
      .from('evidence_repository')
      .update({ is_latest_version: false })
      .eq('college_id', collegeUuid)
      .or(`id.eq.${rootDocId},parent_document_id.eq.${rootDocId}`);

    if (demoteError) {
      await deletePrivateEvidenceFile(uploaded.storagePath, collegeUuid).catch(() => {});
      throw new Error(`Failed updating prior document version state: ${demoteError.message}`);
    }

    const nextRow = {
      college_id: collegeUuid,
      title: currentDoc.title,
      file_name: uploaded.fileName,
      file_url: null,
      storage_bucket: uploaded.bucket,
      storage_path: uploaded.storagePath,
      mime_type: uploaded.mimeType,
      file_size_bytes: uploaded.fileSizeBytes,
      checksum_sha256: uploaded.checksumSha256,
      version_number: nextVersion,
      parent_document_id: rootDocId,
      is_latest_version: true,
      source_module: currentDoc.source_module || 'repository',
      source_record_id: currentDoc.source_record_id || null,
      academic_year: currentDoc.academic_year || '2025-26',
      criteria_tags: normalizeCriteriaTags(currentDoc.criteria_tags),
      document_category: currentDoc.document_category || 'General',
      table_reference: currentDoc.table_reference || null,
      verification_status: 'pending' as const,
      uploaded_by: params.uploadedBy || currentDoc.uploaded_by || 'Institutional Contributor',
    };

    const { data: inserted, error: insertErr } = await supabase
      .from('evidence_repository')
      .insert(nextRow)
      .select('*')
      .single();

    if (insertErr || !inserted) {
      // Roll back demotion so the document never ends up with zero latest versions
      if (prevLatestIds.length > 0) {
        await supabase
          .from('evidence_repository')
          .update({ is_latest_version: true })
          .eq('college_id', collegeUuid)
          .in('id', prevLatestIds);
      }
      await deletePrivateEvidenceFile(uploaded.storagePath, collegeUuid).catch(() => {});
      throw new Error(`Failed to persist new document version: ${insertErr?.message || 'Insert error'}`);
    }

    record = inserted as EvidenceDocumentRecord;
  }

  await logDocumentAccess({
    collegeId: collegeUuid,
    documentId: record.id,
    documentTitle: record.title,
    storagePath: uploaded.storagePath,
    action: 'new_version',
    actorUserId: params.actorUserId,
    actorName: params.uploadedBy,
    actorRole: params.actorRole,
    metadata: {
      root_document_id: rootDocId,
      previous_version: Math.max(1, (record.version_number || nextVersion) - 1),
      new_version: record.version_number || nextVersion,
      checksum_sha256: uploaded.checksumSha256,
    },
  });

  return record;
}

/**
 * Lists all versions of a logical document ordered newest first.
 */
export async function getDocumentVersions(
  documentId: string,
  collegeId?: string
): Promise<EvidenceDocumentRecord[]> {
  const collegeUuid = getSupabaseCollegeId(collegeId || getActiveInstitutionId());
  if (!collegeUuid || !isSupabaseConfigured()) return [];

  const { data: anchor } = await supabase
    .from('evidence_repository')
    .select('id, parent_document_id')
    .eq('id', documentId)
    .eq('college_id', collegeUuid)
    .maybeSingle();

  const rootId = anchor?.parent_document_id || documentId;

  const { data, error } = await supabase
    .from('evidence_repository')
    .select('*')
    .eq('college_id', collegeUuid)
    .or(`id.eq.${rootId},parent_document_id.eq.${rootId}`)
    .order('version_number', { ascending: false });

  if (error) {
    throw new Error(`Failed to load document version history: ${error.message}`);
  }

  return (data || []) as EvidenceDocumentRecord[];
}

/**
 * Generates a short-lived signed download/preview URL and records an audit event in PostgreSQL.
 */
export async function getSignedEvidenceDownloadUrl(params: {
  documentId: string;
  storagePath?: string | null;
  documentTitle?: string;
  downloadFileName?: string;
  action?: 'download' | 'preview';
  expiresInSeconds?: number;
  actorUserId?: string | null;
  actorName?: string;
  actorRole?: string;
  collegeId?: string;
}): Promise<{ signedUrl: string; expiresAt: string; expiresInSeconds: number }> {
  const collegeUuid = requireCollegeUuid(params.collegeId);
  let resolvedPath = params.storagePath || '';
  let resolvedName = params.downloadFileName || params.documentTitle;

  if (!resolvedPath && isSupabaseConfigured()) {
    const { data: repoDoc } = await supabase
      .from('evidence_repository')
      .select('storage_path, file_name, title')
      .eq('id', params.documentId)
      .eq('college_id', collegeUuid)
      .maybeSingle();
    if (repoDoc?.storage_path) {
      resolvedPath = repoDoc.storage_path;
      resolvedName = resolvedName || repoDoc.file_name || repoDoc.title;
    } else {
      const { data: facDoc } = await supabase
        .from('faculty_documents')
        .select('storage_path, file_url, document_title')
        .eq('id', params.documentId)
        .eq('college_id', collegeUuid)
        .maybeSingle();
      if (facDoc?.storage_path) {
        resolvedPath = facDoc.storage_path;
        resolvedName = resolvedName || facDoc.document_title;
      }
    }
  }

  if (!resolvedPath) {
    throw new Error('This record does not have a private uploaded file stored in Supabase Storage yet.');
  }

  const signed = await createSignedEvidenceUrl({
    storagePath: resolvedPath,
    collegeId: collegeUuid,
    expiresInSeconds: params.expiresInSeconds,
    downloadFileName: params.action === 'download' ? resolvedName : undefined,
  });

  await logDocumentAccess({
    collegeId: collegeUuid,
    documentId: params.documentId,
    documentTitle: resolvedName,
    storagePath: resolvedPath,
    action: params.action || 'download',
    actorUserId: params.actorUserId,
    actorName: params.actorName,
    actorRole: params.actorRole,
    metadata: {
      bucket: EVIDENCE_STORAGE_BUCKET,
      expires_in_seconds: signed.expiresInSeconds,
      expires_at: signed.expiresAt,
    },
  });

  return signed;
}

/**
 * Verifies or rejects an uploaded evidence document (HOD/Coordinator/Admin only) and logs the decision.
 */
export async function verifyEvidenceDocument(params: {
  documentId: string;
  decision: 'verified' | 'rejected' | 'pending';
  verifierName: string;
  verifierRole: string;
  verifierUserId?: string;
  remarks?: string;
  collegeId?: string;
}): Promise<EvidenceDocumentRecord | null> {
  if (!canApproveCriterion(normalizeRole(params.verifierRole))) {
    throw new Error('Only HOD, NBA/IQAC Coordinator, or College Admin users may verify or reject evidence.');
  }

  const collegeUuid = requireCollegeUuid(params.collegeId);
  if (!isSupabaseConfigured()) {
    throw new Error('Evidence verification requires a configured Supabase database.');
  }

  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from('evidence_repository')
    .update({
      verification_status: params.decision,
      verified_by: params.verifierName,
      verified_at: params.decision === 'pending' ? null : now,
      verification_remarks: params.remarks || null,
    })
    .eq('id', params.documentId)
    .eq('college_id', collegeUuid)
    .select('*')
    .maybeSingle();

  if (error) {
    throw new Error(`Failed updating evidence verification state: ${error.message}`);
  }

  await supabase
    .from('criterion_evidence_mapping')
    .update({
      verification_status: params.decision,
      verified_by: params.verifierName,
      verified_at: params.decision === 'pending' ? null : now,
    })
    .eq('document_id', params.documentId)
    .eq('college_id', collegeUuid);

  await logDocumentAccess({
    collegeId: collegeUuid,
    documentId: params.documentId,
    documentTitle: data?.title,
    storagePath: data?.storage_path,
    action: params.decision === 'rejected' ? 'reject' : 'verify',
    actorUserId: params.verifierUserId,
    actorName: params.verifierName,
    actorRole: params.verifierRole,
    metadata: { decision: params.decision, remarks: params.remarks || null },
  });

  return (data as EvidenceDocumentRecord) || null;
}

/**
 * Maps an evidence document across one or more NBA C1-C9 criteria in `criterion_evidence_mapping`.
 */
export async function mapEvidenceToCriteria(params: {
  documentId: string;
  criteriaTags: NBACriterionCode[];
  subcriterionCode?: string;
  mappedBy?: string;
  facultyId?: string;
  collegeId?: string;
}): Promise<void> {
  const collegeUuid = requireCollegeUuid(params.collegeId);
  if (!isSupabaseConfigured()) return;

  const validTags = normalizeCriteriaTags(params.criteriaTags);
  if (validTags.length === 0) return;

  const { data: existingRows } = await supabase
    .from('criterion_evidence_mapping')
    .select('criterion_code')
    .eq('document_id', params.documentId)
    .eq('college_id', collegeUuid);

  const existingSet = new Set((existingRows || []).map((r: any) => String(r.criterion_code)));
  const missingTags = validTags.filter((tag) => !existingSet.has(tag));

  if (missingTags.length > 0) {
    const rowsToInsert = missingTags.map((tag) => ({
      id: `cem-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      college_id: collegeUuid,
      faculty_id: params.facultyId || null,
      document_id: params.documentId,
      criterion_code: tag,
      subcriterion_code: params.subcriterionCode || null,
      mapped_by: params.mappedBy || 'Evidence Service',
      is_auto_mapped: false,
      verification_status: 'pending',
    }));

    const { error } = await supabase.from('criterion_evidence_mapping').insert(rowsToInsert);
    if (error) {
      console.warn('criterion_evidence_mapping insert warning:', error.message);
    }
  }

  await supabase
    .from('evidence_repository')
    .update({ criteria_tags: validTags })
    .eq('id', params.documentId)
    .eq('college_id', collegeUuid);

  await logDocumentAccess({
    collegeId: collegeUuid,
    documentId: params.documentId,
    action: 'map_criterion',
    actorName: params.mappedBy,
    metadata: { criteria_tags: validTags },
  });
}

/**
 * Retrieves institution-scoped evidence mapped to a specific criterion (C1-C9), latest versions by default.
 */
export async function getEvidenceByCriterion(
  criterionCode: NBACriterionCode,
  collegeId?: string,
  includeOldVersions = false
): Promise<EvidenceDocumentRecord[]> {
  if (!isValidNBACriterionCode(criterionCode)) {
    throw new Error(`Invalid NBA criterion code "${criterionCode}". Expected C1 through C9.`);
  }
  const collegeUuid = getSupabaseCollegeId(collegeId || getActiveInstitutionId());
  if (!collegeUuid || !isSupabaseConfigured()) return [];

  let query = supabase
    .from('evidence_repository')
    .select('*')
    .eq('college_id', collegeUuid)
    .contains('criteria_tags', [criterionCode])
    .order('created_at', { ascending: false });

  if (!includeOldVersions) {
    query = query.eq('is_latest_version', true);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(`Failed loading evidence for ${criterionCode}: ${error.message}`);
  }
  return (data || []) as EvidenceDocumentRecord[];
}

/**
 * Permanently deletes an evidence document and its private storage object(s), logging the deletion.
 */
export async function deleteEvidenceDocument(params: {
  documentId: string;
  actorUserId?: string;
  actorName?: string;
  actorRole?: string;
  collegeId?: string;
}): Promise<void> {
  const collegeUuid = requireCollegeUuid(params.collegeId);
  if (!isSupabaseConfigured()) {
    throw new Error('Deleting private evidence requires a configured Supabase backend.');
  }

  const { data: doc } = await supabase
    .from('evidence_repository')
    .select('id, title, storage_path')
    .eq('id', params.documentId)
    .eq('college_id', collegeUuid)
    .maybeSingle();

  if (doc?.storage_path) {
    await deletePrivateEvidenceFile(doc.storage_path, collegeUuid);
  }

  const { error } = await supabase
    .from('evidence_repository')
    .delete()
    .eq('id', params.documentId)
    .eq('college_id', collegeUuid);

  if (error) {
    throw new Error(`Failed deleting evidence metadata: ${error.message}`);
  }

  await logDocumentAccess({
    collegeId: collegeUuid,
    documentId: params.documentId,
    documentTitle: doc?.title,
    storagePath: doc?.storage_path,
    action: 'delete',
    actorUserId: params.actorUserId,
    actorName: params.actorName,
    actorRole: params.actorRole,
  });
}

/**
 * Fetches document access audit logs for the active institution (optionally filtered to one document).
 */
export async function getDocumentAccessAuditLogs(
  documentId?: string,
  collegeId?: string,
  limit = 100
): Promise<DocumentAccessAuditEntry[]> {
  const collegeUuid = getSupabaseCollegeId(collegeId || getActiveInstitutionId());
  if (!collegeUuid || !isSupabaseConfigured()) return [];

  let query = supabase
    .from('document_access_audit_logs')
    .select('*')
    .eq('college_id', collegeUuid)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (documentId) {
    query = query.eq('document_id', documentId);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(`Failed loading document access audit logs: ${error.message}`);
  }

  return (data || []) as DocumentAccessAuditEntry[];
}
