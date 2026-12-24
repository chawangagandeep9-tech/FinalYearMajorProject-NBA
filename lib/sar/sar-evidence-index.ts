/**
 * SAR Evidence Annexure Index Generator
 * Assigns deterministic annexure references (ANX-C1-01 .. ANX-C9-NN), tracks private storage
 * vs reference provenance, version number, SHA-256 digests, and verification status.
 */

import * as XLSX from 'xlsx';
import type { NBACriterionCode } from '../faculty-types';
import type { VerifiedSARDataset } from './sar-data-collector';

export interface SAREvidenceIndexEntry {
  annexureCode: string;
  documentId: string;
  criterionCode: NBACriterionCode | 'GENERAL';
  tableReference: string;
  title: string;
  fileName: string;
  versionNumber: number;
  storageMode: 'Private Vault' | 'External Reference';
  storagePath: string | null;
  checksumSha256: string | null;
  verificationStatus: 'verified' | 'pending' | 'rejected';
  verifiedBy: string;
  uploadedBy: string;
  academicYear: string;
  createdAt: string;
}

export interface SAREvidenceIndex {
  generatedAt: string;
  institutionName: string;
  academicYear: string;
  totalItems: number;
  verifiedCount: number;
  pendingCount: number;
  privateVaultCount: number;
  entries: SAREvidenceIndexEntry[];
}

export function buildSAREvidenceIndex(dataset: VerifiedSARDataset): SAREvidenceIndex {
  const perCriterionCounters = new Map<string, number>();
  const entries: SAREvidenceIndexEntry[] = [];

  const sortedItems = [...dataset.evidenceItems].sort((a, b) =>
    a.created_at.localeCompare(b.created_at)
  );

  for (const item of sortedItems) {
    const tags: Array<NBACriterionCode | 'GENERAL'> =
      item.criteria_tags && item.criteria_tags.length > 0 ? item.criteria_tags : ['GENERAL'];

    for (const tag of tags) {
      const nextNum = (perCriterionCounters.get(tag) || 0) + 1;
      perCriterionCounters.set(tag, nextNum);
      const annexureCode = `ANX-${tag}-${String(nextNum).padStart(2, '0')}`;

      entries.push({
        annexureCode,
        documentId: item.id,
        criterionCode: tag,
        tableReference: item.table_reference || tag,
        title: item.title,
        fileName: item.file_name,
        versionNumber: item.version_number || 1,
        storageMode: item.storage_path ? 'Private Vault' : 'External Reference',
        storagePath: item.storage_path || null,
        checksumSha256: item.checksum_sha256 || null,
        verificationStatus: item.verification_status,
        verifiedBy: item.verified_by || '-',
        uploadedBy: item.uploaded_by || 'Institutional Contributor',
        academicYear: item.academic_year || dataset.academicYear,
        createdAt: item.created_at,
      });
    }
  }

  return {
    generatedAt: new Date().toISOString(),
    institutionName: dataset.institutionName,
    academicYear: dataset.academicYear,
    totalItems: entries.length,
    verifiedCount: entries.filter((e) => e.verificationStatus === 'verified').length,
    pendingCount: entries.filter((e) => e.verificationStatus === 'pending').length,
    privateVaultCount: entries.filter((e) => e.storageMode === 'Private Vault').length,
    entries,
  };
}

export function buildEvidenceIndexExcelWorkbook(index: SAREvidenceIndex): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet([
      {
        Institution: index.institutionName,
        'Academic Year': index.academicYear,
        'Total Indexed Annexures': index.totalItems,
        Verified: index.verifiedCount,
        Pending: index.pendingCount,
        'Private Storage Files': index.privateVaultCount,
        'Generated At': index.generatedAt,
      },
    ]),
    'Index_Summary'
  );

  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      index.entries.length > 0
        ? index.entries.map((e) => ({
            Annexure: e.annexureCode,
            Criterion: e.criterionCode,
            Reference: e.tableReference,
            Title: e.title,
            'File Name': e.fileName,
            Version: `v${e.versionNumber}`,
            Storage: e.storageMode,
            'SHA-256 Digest': e.checksumSha256 || '-',
            Status: e.verificationStatus.toUpperCase(),
            'Verified By': e.verifiedBy,
            'Uploaded By': e.uploadedBy,
            Year: e.academicYear,
          }))
        : [{ Note: 'No evidence documents cataloged yet for this institution.' }]
    ),
    'Annexure_Directory'
  );
  return wb;
}
