'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import * as XLSX from 'xlsx';
import {
  CheckCircle2,
  Clock,
  Download,
  FileSpreadsheet,
  FileText,
  History,
  ShieldCheck,
  Trash2,
  Upload,
  XCircle,
  AlertCircle,
  ExternalLink,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { useToast } from '@/hooks/use-toast';
import { canApproveCriterion, getCriterionApproval, getCriterionApprovalHistory, type CriterionNo, type CriterionApprovalHistoryEntry, type CriterionApprovalRecord } from '@/lib/criterion-approvals';
import { normalizeRole } from '@/lib/roles';
import { getUnifiedEvidenceRepository, type CentralEvidenceItem } from '@/lib/evidence-repository';
import {
  deleteEvidenceDocument,
  getDocumentAccessAuditLogs,
  getSignedEvidenceDownloadUrl,
  uploadEvidenceDocument,
  verifyEvidenceDocument,
  type DocumentAccessAuditEntry,
} from '@/lib/storage/evidence-service';
import { validateEvidenceFile } from '@/lib/storage/document-storage';
import type { NBACriterionCode } from '@/lib/faculty-types';

export interface SubCriterionSummaryItem {
  code: string;
  title: string;
  earned: number;
  max: number;
}

export interface CriterionImportFieldSpec {
  key: string;
  label: string;
  required?: boolean;
  example: string;
}

export interface CriterionWorkflowHubProps {
  criterionNo: CriterionNo;
  criterionTitle: string;
  totalScore: number;
  maxMarks: number;
  academicYear?: string;
  subCriteriaSummary: SubCriterionSummaryItem[];
  records: Array<Record<string, any>>;
  recordColumns: Array<{ key: string; label: string }>;
  importFields: CriterionImportFieldSpec[];
  onImportRows?: (
    rows: Record<string, any>[]
  ) => Promise<{ imported: number; failed: number; errors?: string[] }>;
  onRefresh?: () => Promise<void> | void;
}

type HubTab = 'workflow' | 'import' | 'evidence' | 'reports' | 'audit';

export function CriterionWorkflowHub({
  criterionNo,
  criterionTitle,
  totalScore,
  maxMarks,
  academicYear = '2025-26',
  subCriteriaSummary,
  records,
  recordColumns,
  importFields,
  onImportRows,
  onRefresh,
}: CriterionWorkflowHubProps) {
  const { profile, user } = useAuth();
  const { toast } = useToast();
  const importInputRef = useRef<HTMLInputElement>(null);

  const criterionCode = `C${criterionNo}` as NBACriterionCode;
  const role = normalizeRole(profile?.role);
  const canContribute = profile ? role !== 'auditor' && role !== 'student' : false;
  const canVerify = canApproveCriterion(role);

  const [activeTab, setActiveTab] = useState<HubTab>('workflow');
  const [evidenceItems, setEvidenceItems] = useState<CentralEvidenceItem[]>([]);
  const [approvalRecord, setApprovalRecord] = useState<CriterionApprovalRecord | null>(null);
  const [approvalHistory, setApprovalHistory] = useState<CriterionApprovalHistoryEntry[]>([]);
  const [docAuditLogs, setDocAuditLogs] = useState<DocumentAccessAuditEntry[]>([]);

  // Import state
  const [parsedImportRows, setParsedImportRows] = useState<Record<string, any>[]>([]);
  const [importFileName, setImportFileName] = useState('');
  const [importing, setImporting] = useState(false);

  // Private upload state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [docTitle, setDocTitle] = useState('');
  const [subRef, setSubRef] = useState(`${criterionNo}.1`);
  const [uploading, setUploading] = useState(false);

  const loadHubData = useCallback(async () => {
    const collegeId = profile?.college_id || undefined;
    try {
      const [ev, appRec, appHist, accessLogs] = await Promise.all([
        getUnifiedEvidenceRepository({ criterion: criterionCode }, collegeId),
        getCriterionApproval(criterionNo, academicYear, collegeId),
        getCriterionApprovalHistory(criterionNo, collegeId),
        getDocumentAccessAuditLogs(undefined, collegeId, 60).catch(() => []),
      ]);
      setEvidenceItems(ev);
      setApprovalRecord(appRec);
      setApprovalHistory(appHist);
      const evIds = new Set(ev.map((i) => i.id));
      setDocAuditLogs(
        accessLogs.filter(
          (entry) =>
            evIds.has(entry.document_id) ||
            Array.isArray((entry.metadata as any)?.criteria_tags) &&
              ((entry.metadata as any).criteria_tags as string[]).includes(criterionCode)
        )
      );
    } catch {
      // keep silent in UI on transient lookup error
    }
  }, [profile?.college_id, criterionCode, criterionNo, academicYear]);

  useEffect(() => {
    loadHubData();
  }, [loadHubData]);

  const verifiedEvidenceCount = useMemo(
    () => evidenceItems.filter((e) => e.verification_status === 'verified').length,
    [evidenceItems]
  );

  const workflowSteps = useMemo(() => {
    const hasData = records.length > 0;
    const hasScore = totalScore > 0;
    const hasEvidence = evidenceItems.length > 0;
    const hasVerified = verifiedEvidenceCount > 0;
    const isApproved = approvalRecord?.status === 'approved';
    const hasAudit = approvalHistory.length > 0 || docAuditLogs.length > 0;

    return [
      { id: 1, label: 'Data Entry', done: hasData, tab: 'workflow' as HubTab },
      { id: 2, label: 'Excel / CSV Import', done: hasData, tab: 'import' as HubTab },
      { id: 3, label: 'Formula Calculation', done: hasScore, tab: 'workflow' as HubTab },
      { id: 4, label: 'Evidence Upload', done: hasEvidence, tab: 'evidence' as HubTab },
      { id: 5, label: 'Verification', done: hasVerified, tab: 'evidence' as HubTab },
      {
        id: 6,
        label: 'HOD / Coord Approval',
        done: isApproved || approvalRecord?.status === 'needs_verification',
        tab: 'workflow' as HubTab,
      },
      { id: 7, label: 'Criterion Report', done: hasData || hasScore, tab: 'reports' as HubTab },
      { id: 8, label: 'Audit History', done: hasAudit, tab: 'audit' as HubTab },
    ];
  }, [records.length, totalScore, evidenceItems.length, verifiedEvidenceCount, approvalRecord?.status, approvalHistory.length, docAuditLogs.length]);

  const handleDownloadTemplate = (format: 'xlsx' | 'csv') => {
    const sample: Record<string, string> = {};
    for (const f of importFields) {
      sample[f.key] = f.example;
    }
    const ws = XLSX.utils.json_to_sheet([sample], { header: importFields.map((f) => f.key) });
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, `C${criterionNo}_Template`);
    if (format === 'csv') {
      const csv = XLSX.utils.sheet_to_csv(ws);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `criterion${criterionNo}_template.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } else {
      XLSX.writeFile(wb, `criterion${criterionNo}_template.xlsx`);
    }
    toast({
      title: 'Template Downloaded',
      description: `Prepared ${format.toUpperCase()} import template for Criterion ${criterionNo}.`,
    });
  };

  const handleParseImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, any>>(ws, { defval: '' });
      setParsedImportRows(rows);
      setImportFileName(file.name);
      toast({
        title: 'File Parsed',
        description: `Loaded ${rows.length} row(s) from ${file.name}. Review and commit below.`,
      });
    } catch (err: any) {
      toast({
        title: 'Parse Failed',
        description: err?.message || 'Unable to parse Excel/CSV file.',
        variant: 'destructive',
      });
    }
  };

  const handleCommitCriterionImport = async () => {
    if (!onImportRows || parsedImportRows.length === 0) return;
    setImporting(true);
    try {
      const res = await onImportRows(parsedImportRows);
      await loadHubData();
      await onRefresh?.();
      if (res.failed > 0 && res.imported === 0) {
        toast({
          title: 'Import Failed',
          description: res.errors?.[0] || `Failed to import ${res.failed} row(s).`,
          variant: 'destructive',
        });
      } else {
        setParsedImportRows([]);
        setImportFileName('');
        if (importInputRef.current) importInputRef.current.value = '';
        toast({
          title: `Imported ${res.imported} Criterion ${criterionNo} Record(s)`,
          description: res.failed > 0 ? `${res.failed} row(s) skipped due to validation errors.` : 'Formula scores recalculated.',
        });
      }
    } catch (err: any) {
      toast({
        title: 'Import Error',
        description: err?.message || 'Unable to save imported criterion records.',
        variant: 'destructive',
      });
    } finally {
      setImporting(false);
    }
  };

  const handleUploadEvidence = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      toast({ title: 'Select File', description: 'Choose an authentic proof document to upload.', variant: 'destructive' });
      return;
    }
    const check = validateEvidenceFile({ name: selectedFile.name, size: selectedFile.size, type: selectedFile.type });
    if (!check.valid) {
      toast({ title: 'Validation Failed', description: check.error, variant: 'destructive' });
      return;
    }
    setUploading(true);
    try {
      await uploadEvidenceDocument({
        file: selectedFile,
        title: docTitle.trim() || selectedFile.name,
        category: criterionTitle,
        academicYear,
        criteriaTags: [criterionCode],
        tableReference: subRef,
        sourceModule: 'repository',
        uploadedBy: profile?.full_name || user?.email || 'Institutional User',
        actorUserId: user?.id,
        actorRole: profile?.role,
        collegeId: profile?.college_id || undefined,
      });
      setSelectedFile(null);
      setDocTitle('');
      await loadHubData();
      toast({
        title: 'Uploaded to Private Vault',
        description: `Evidence mapped to Criterion ${criterionNo} (${subRef}) and logged.`,
      });
    } catch (err: any) {
      toast({
        title: 'Private Upload Failed',
        description: err?.message || 'Unable to upload file.',
        variant: 'destructive',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleDownloadSigned = async (item: CentralEvidenceItem) => {
    try {
      const signed = await getSignedEvidenceDownloadUrl({
        documentId: item.id,
        storagePath: item.storage_path,
        documentTitle: item.title,
        downloadFileName: item.file_name,
        action: 'download',
        actorUserId: user?.id,
        actorName: profile?.full_name || user?.email || 'User',
        actorRole: profile?.role,
        collegeId: profile?.college_id || undefined,
      });
      window.open(signed.signedUrl, '_blank', 'noopener,noreferrer');
      await loadHubData();
    } catch (err: any) {
      toast({
        title: 'Signed Download Unavailable',
        description: err?.message || 'Upload a real file to generate a private signed download URL.',
        variant: 'destructive',
      });
    }
  };

  const handleVerifyDecision = async (id: string, decision: 'verified' | 'rejected') => {
    try {
      await verifyEvidenceDocument({
        documentId: id,
        decision,
        verifierName: profile?.full_name || user?.email || 'Coordinator',
        verifierRole: profile?.role || 'faculty',
        verifierUserId: user?.id,
        collegeId: profile?.college_id || undefined,
      });
      await loadHubData();
      toast({
        title: decision === 'verified' ? 'Evidence Verified' : 'Evidence Rejected',
        description: 'Verification decision recorded in institutional audit log.',
      });
    } catch (err: any) {
      toast({
        title: 'Verification Denied',
        description: err?.message || 'Only HOD, Coordinator, or Admin may verify evidence.',
        variant: 'destructive',
      });
    }
  };

  const handleDeleteEvidence = async (id: string) => {
    try {
      await deleteEvidenceDocument({
        documentId: id,
        actorUserId: user?.id,
        actorName: profile?.full_name || user?.email || 'User',
        actorRole: profile?.role,
        collegeId: profile?.college_id || undefined,
      });
      await loadHubData();
      toast({ title: 'Evidence Deleted', description: 'Removed from repository and private storage.' });
    } catch (err: any) {
      toast({
        title: 'Delete Failed',
        description: err?.message || 'Unable to delete evidence item.',
        variant: 'destructive',
      });
    }
  };

  const handleExportExcelReport = () => {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet([
        {
          Criterion: `Criterion ${criterionNo}`,
          Title: criterionTitle,
          'Academic Year': academicYear,
          'Earned Marks': Number(totalScore.toFixed(2)),
          'Max Marks': maxMarks,
          Percentage: `${((totalScore / Math.max(maxMarks, 1)) * 100).toFixed(1)}%`,
          'Approval Status': approvalRecord?.status || 'incomplete',
          'Verified Evidence': verifiedEvidenceCount,
          'Total Evidence': evidenceItems.length,
        },
      ]),
      'Summary'
    );
    if (subCriteriaSummary.length > 0) {
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(
          subCriteriaSummary.map((s) => ({
            Code: s.code,
            'Sub-Criterion': s.title,
            Earned: s.earned,
            Max: s.max,
          }))
        ),
        'SubCriteria'
      );
    }
    if (records.length > 0) {
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(
          records.map((r) => {
            const out: Record<string, any> = {};
            for (const c of recordColumns) out[c.label] = r[c.key] ?? '';
            return out;
          })
        ),
        'Institutional_Records'
      );
    }
    if (evidenceItems.length > 0) {
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(
          evidenceItems.map((e) => ({
            Title: e.title,
            File: e.file_name,
            Status: e.verification_status,
            Reference: e.table_reference || '-',
            UploadedBy: e.uploaded_by || '-',
            VerifiedBy: e.verified_by || '-',
          }))
        ),
        'Evidence_Inventory'
      );
    }
    XLSX.writeFile(wb, `NBA_Criterion_${criterionNo}_Report_${academicYear}.xlsx`);
    toast({ title: 'Excel Report Exported', description: `NBA_Criterion_${criterionNo}_Report_${academicYear}.xlsx downloaded.` });
  };

  const handleExportWordReport = () => {
    const subRows = subCriteriaSummary
      .map(
        (s) =>
          `<tr><td>${s.code}</td><td>${s.title}</td><td>${s.earned}</td><td>${s.max}</td></tr>`
      )
      .join('');
    const evRows = evidenceItems
      .map(
        (e) =>
          `<tr><td>${e.title}</td><td>${e.table_reference || '-'}</td><td>${e.verification_status.toUpperCase()}</td><td>${e.verified_by || '-'}</td></tr>`
      )
      .join('');
    const html = `<html><head><meta charset="utf-8"><title>NBA Criterion ${criterionNo} Report</title>
<style>body{font-family:Calibri,sans-serif;margin:32px;color:#1e293b}h1{color:#312e81}table{width:100%;border-collapse:collapse;margin:12px 0}th,td{border:1px solid #cbd5e1;padding:6px 10px;text-align:left;font-size:12px}th{background:#f1f5f9}</style>
</head><body>
<h1>NBA GAPC V4.0 (Tier-II) — Criterion ${criterionNo}: ${criterionTitle}</h1>
<p><strong>Academic Year:</strong> ${academicYear} | <strong>Calculated Readiness Score:</strong> ${totalScore.toFixed(1)} / ${maxMarks} (${((totalScore / Math.max(maxMarks, 1)) * 100).toFixed(1)}%)</p>
<p><strong>Sign-Off Status:</strong> ${(approvalRecord?.status || 'incomplete').toUpperCase()} | <strong>Verified Evidence:</strong> ${verifiedEvidenceCount} / ${evidenceItems.length}</p>
<h2>1. Sub-Criteria Breakdown</h2>
<table><thead><tr><th>Code</th><th>Sub-Criterion</th><th>Earned</th><th>Max</th></tr></thead><tbody>${subRows}</tbody></table>
<h2>2. Mapped Evidence & Verification Status</h2>
<table><thead><tr><th>Title</th><th>Reference</th><th>Status</th><th>Verified By</th></tr></thead><tbody>${evRows || '<tr><td colspan="4">No evidence uploaded yet.</td></tr>'}</tbody></table>
<p style="margin-top:24px;font-size:11px;color:#64748b">Self-assessment readiness report generated on ${new Date().toLocaleString()}. Official NBA accreditation status is subject to external peer-team evaluation.</p>
</body></html>`;
    const blob = new Blob([html], { type: 'application/msword' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `NBA_Criterion_${criterionNo}_SAR_Dossier_${academicYear}.doc`;
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: 'Word Report Exported', description: `NBA_Criterion_${criterionNo}_SAR_Dossier_${academicYear}.doc downloaded.` });
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
      {/* Header + 8-step Checklist */}
      <div className="p-5 border-b border-slate-200 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Criterion {criterionNo} Lifecycle Workspace (Import, Evidence, Verification, Reports &amp; Audit)
            </h2>
            <p className="text-xs text-slate-500">
              Unified accreditation workflow backed by institutional PostgreSQL tables and private document storage.
            </p>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { id: 'workflow', label: '8-Step Checklist' },
                { id: 'import', label: 'Excel / CSV Import' },
                { id: 'evidence', label: `Evidence & Verify (${evidenceItems.length})` },
                { id: 'reports', label: 'Criterion Report' },
                { id: 'audit', label: `Audit History (${approvalHistory.length + docAuditLogs.length})` },
              ] as Array<{ id: HubTab; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  activeTab === tab.id
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* 8-Step Status Pills */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
          {workflowSteps.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setActiveTab(st.tab)}
              className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg border text-left text-[11px] font-medium transition-colors ${
                st.done
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
              }`}
            >
              {st.done ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              ) : (
                <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              )}
              <span className="truncate">
                {st.id}. {st.label}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Tab Body */}
      <div className="p-5">
        {activeTab === 'workflow' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-lg border border-slate-200 bg-slate-50">
              <div className="text-slate-500">Institutional Records</div>
              <div className="text-lg font-bold text-slate-900 mt-0.5">{records.length}</div>
              <div className="text-[11px] text-slate-500">Saved for {criterionCode}</div>
            </div>
            <div className="p-3 rounded-lg border border-slate-200 bg-slate-50">
              <div className="text-slate-500">Formula Score</div>
              <div className="text-lg font-bold text-indigo-700 mt-0.5">
                {totalScore.toFixed(1)} / {maxMarks}
              </div>
              <div className="text-[11px] text-slate-500">
                {((totalScore / Math.max(maxMarks, 1)) * 100).toFixed(1)}% Readiness
              </div>
            </div>
            <div className="p-3 rounded-lg border border-slate-200 bg-slate-50">
              <div className="text-slate-500">Verified Evidence</div>
              <div className="text-lg font-bold text-emerald-700 mt-0.5">
                {verifiedEvidenceCount} / {evidenceItems.length}
              </div>
              <div className="text-[11px] text-slate-500">Private vault + signed URLs</div>
            </div>
            <div className="p-3 rounded-lg border border-slate-200 bg-slate-50">
              <div className="text-slate-500">HOD / Coordinator Sign-Off</div>
              <div className="text-lg font-bold text-slate-900 mt-0.5 capitalize">
                {(approvalRecord?.status || 'incomplete').replace('_', ' ')}
              </div>
              <div className="text-[11px] text-slate-500">{approvalHistory.length} audit events</div>
            </div>
          </div>
        )}

        {activeTab === 'import' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-600">
                Download the Criterion {criterionNo} template, populate authentic institutional rows, and upload Excel/CSV.
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDownloadTemplate('csv')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 hover:bg-slate-50"
                >
                  <Download className="w-3.5 h-3.5" /> CSV Template
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadTemplate('xlsx')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 hover:bg-slate-50"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" /> Excel Template
                </button>
                <Link
                  href="/import"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-indigo-600 border border-indigo-200 bg-indigo-50 hover:bg-indigo-100"
                >
                  Bulk Importer <ExternalLink className="w-3 h-3" />
                </Link>
              </div>
            </div>

            {onImportRows ? (
              <div className="flex flex-wrap items-center gap-3 p-4 rounded-lg border border-dashed border-slate-300 bg-slate-50/70">
                <input
                  ref={importInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleParseImportFile}
                  disabled={!canContribute}
                  className="text-xs"
                />
                {parsedImportRows.length > 0 && (
                  <button
                    type="button"
                    disabled={importing || !canContribute}
                    onClick={handleCommitCriterionImport}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {importing ? 'Importing...' : `Commit ${parsedImportRows.length} Row(s) from ${importFileName}`}
                  </button>
                )}
              </div>
            ) : (
              <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-3">
                Use the multi-entity Bulk Importer (<Link href="/import" className="underline font-semibold">/import</Link>) for laboratory and master equipment spreadsheets.
              </div>
            )}
          </div>
        )}

        {activeTab === 'evidence' && (
          <div className="space-y-4">
            <form onSubmit={handleUploadEvidence} className="grid grid-cols-1 sm:grid-cols-4 gap-3 p-4 rounded-lg border border-slate-200 bg-slate-50 text-xs">
              <label className="space-y-1">
                <span className="font-medium text-slate-600">Document Title</span>
                <input
                  type="text"
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  placeholder={`e.g. ${criterionCode} Official Proof PDF`}
                  className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
                />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-600">Sub-Criterion Ref</span>
                <input
                  type="text"
                  value={subRef}
                  onChange={(e) => setSubRef(e.target.value)}
                  placeholder={`${criterionNo}.1`}
                  className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
                />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-600">Private Evidence File (Max 20MB) *</span>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,.xlsx,.csv,.png,.jpg,.jpeg,.zip"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                  className="w-full text-xs"
                />
              </label>
              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={!canContribute || uploading || !selectedFile}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {uploading ? 'Uploading...' : `Upload ${criterionCode} Proof`}
                </button>
              </div>
            </form>

            {evidenceItems.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 border border-dashed rounded-lg">
                No private evidence documents mapped to Criterion {criterionNo} yet.
              </div>
            ) : (
              <div className="overflow-x-auto border rounded-lg">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b text-slate-600">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Title &amp; File</th>
                      <th className="px-3 py-2 font-semibold">Ref</th>
                      <th className="px-3 py-2 font-semibold">Status</th>
                      <th className="px-3 py-2 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {evidenceItems.map((item) => (
                      <tr key={item.id}>
                        <td className="px-3 py-2">
                          <div className="font-medium text-slate-900">{item.title}</div>
                          <div className="text-[11px] text-slate-500">
                            {item.file_name} • v{item.version_number || 1}
                          </div>
                        </td>
                        <td className="px-3 py-2 font-mono">{item.table_reference || criterionCode}</td>
                        <td className="px-3 py-2">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                              item.verification_status === 'verified'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : item.verification_status === 'rejected'
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : 'bg-amber-50 text-amber-700 border-amber-200'
                            }`}
                          >
                            {item.verification_status}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right space-x-1">
                          <button
                            type="button"
                            onClick={() => handleDownloadSigned(item)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 text-[11px] hover:bg-slate-50"
                          >
                            <Download className="w-3 h-3" /> Signed URL
                          </button>
                          {canVerify && item.verification_status !== 'verified' && (
                            <button
                              type="button"
                              onClick={() => handleVerifyDecision(item.id, 'verified')}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-600 text-white text-[11px] hover:bg-emerald-700"
                            >
                              <ShieldCheck className="w-3 h-3" /> Verify
                            </button>
                          )}
                          {canVerify && item.verification_status !== 'rejected' && (
                            <button
                              type="button"
                              onClick={() => handleVerifyDecision(item.id, 'rejected')}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-rose-200 text-rose-700 text-[11px] hover:bg-rose-50"
                            >
                              <XCircle className="w-3 h-3" /> Reject
                            </button>
                          )}
                          {canVerify && (
                            <button
                              type="button"
                              onClick={() => handleDeleteEvidence(item.id)}
                              className="inline-flex items-center p-1 text-slate-400 hover:text-rose-600"
                              title="Delete evidence"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'reports' && (
          <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-lg border border-slate-200 bg-slate-50">
            <div className="space-y-1">
              <div className="text-sm font-semibold text-slate-900">
                Export Criterion {criterionNo} Accreditation Dossier &amp; Scorecard
              </div>
              <p className="text-xs text-slate-500">
                Includes {subCriteriaSummary.length} sub-criteria calculations, {records.length} institutional records, {verifiedEvidenceCount} verified evidence files, and current sign-off status.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportExcelReport}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700"
              >
                <FileSpreadsheet className="w-4 h-4" /> Export Excel Report (.xlsx)
              </button>
              <button
                type="button"
                onClick={handleExportWordReport}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700"
              >
                <FileText className="w-4 h-4" /> Export Word Dossier (.doc)
              </button>
            </div>
          </div>
        )}

        {activeTab === 'audit' && (
          <div className="space-y-3 text-xs">
            <div className="flex items-center gap-2 font-semibold text-slate-800">
              <History className="w-4 h-4 text-indigo-600" />
              Criterion {criterionNo} Approval &amp; Document Access Audit Log
            </div>
            {approvalHistory.length === 0 && docAuditLogs.length === 0 ? (
              <div className="p-5 text-center text-slate-500 border border-dashed rounded-lg">
                No approval actions or document access events recorded for Criterion {criterionNo} yet.
              </div>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {approvalHistory.map((h) => (
                  <div key={h.id} className="flex items-center justify-between p-2.5 rounded-lg border border-slate-200 bg-slate-50">
                    <div>
                      <span className="font-semibold text-indigo-700 uppercase">{h.action.replace('_', ' ')}</span>{' '}
                      by <span className="font-medium text-slate-900">{h.actor_name}</span> ({h.actor_role})
                      {h.remarks ? ` — "${h.remarks}"` : ''}
                    </div>
                    <div className="text-[11px] text-slate-500">{new Date(h.created_at).toLocaleString()}</div>
                  </div>
                ))}
                {docAuditLogs.map((d) => (
                  <div key={d.id} className="flex items-center justify-between p-2.5 rounded-lg border border-slate-200 bg-white">
                    <div className="flex items-center gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 text-slate-400" />
                      <span className="font-semibold text-slate-800 uppercase">{d.action.replace('_', ' ')}</span>{' '}
                      <span>{d.document_title || d.document_id}</span> by{' '}
                      <span className="font-medium">{d.actor_name || 'User'}</span>
                    </div>
                    <div className="text-[11px] text-slate-500">{new Date(d.created_at).toLocaleString()}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
