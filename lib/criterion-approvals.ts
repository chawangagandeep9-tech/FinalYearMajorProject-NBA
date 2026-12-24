'use client';

import { supabase } from './supabase';
import {
  getActiveInstitutionId,
  getSupabaseCollegeId,
  isSupabaseConfigured,
  fetchScopedRecords,
  insertScopedRecord,
} from './storage';
import {
  callInstitutionRpc,
  insertInstitutionRecord,
  upsertInstitutionRecord,
} from './data/institution-data-service';
import { normalizeRole, UserRole } from './roles';
import { NBA_CRITERIA_METADATA } from './faculty-types';

export type CriterionNo = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export type ApprovalStatus =
  | 'incomplete'
  | 'draft'
  | 'needs_verification'
  | 'approved'
  | 'rejected';

export type ApprovalAction =
  | 'save_draft'
  | 'submit_for_verification'
  | 'approve'
  | 'reject'
  | 'return_to_draft'
  | 'audit_note';

export interface CriterionApprovalRecord {
  id: string;
  college_id?: string;
  criterion_no: CriterionNo;
  academic_year: string;
  status: ApprovalStatus;
  score_snapshot: number;
  max_marks: number;
  row_version?: number;
  submitted_by?: string | null;
  submitted_role?: string | null;
  submitted_at?: string | null;
  reviewed_by?: string | null;
  reviewed_role?: string | null;
  reviewed_at?: string | null;
  remarks?: string | null;
  updated_at: string;
}

export interface CriterionApprovalHistoryEntry {
  id: string;
  college_id?: string;
  criterion_no: CriterionNo;
  academic_year: string;
  action: ApprovalAction;
  from_status: ApprovalStatus;
  to_status: ApprovalStatus;
  actor_name: string;
  actor_role: UserRole | string;
  actor_id?: string;
  remarks?: string;
  score_snapshot: number;
  max_marks: number;
  created_at: string;
}

export interface PerformApprovalParams {
  criterionNo: CriterionNo;
  academicYear?: string;
  action: ApprovalAction;
  actorName: string;
  actorRole: string;
  actorId?: string;
  remarks?: string;
  scoreSnapshot: number;
  maxMarks?: number;
  collegeId?: string;
  expectedRowVersion?: number;
}

export interface ApprovalActionResult {
  success: boolean;
  error?: string;
  record?: CriterionApprovalRecord;
  historyEntry?: CriterionApprovalHistoryEntry;
}

const APPROVALS_KEY = 'nba_criterion_approvals';
const HISTORY_KEY = 'nba_criterion_approval_history';
const DEFAULT_ACADEMIC_YEAR = '2025-26';

const APPROVAL_RANK_MAX: Record<CriterionNo, number> = {
  1: NBA_CRITERIA_METADATA.C1.maxMarks,
  2: NBA_CRITERIA_METADATA.C2.maxMarks,
  3: NBA_CRITERIA_METADATA.C3.maxMarks,
  4: NBA_CRITERIA_METADATA.C4.maxMarks,
  5: NBA_CRITERIA_METADATA.C5.maxMarks,
  6: NBA_CRITERIA_METADATA.C6.maxMarks,
  7: NBA_CRITERIA_METADATA.C7.maxMarks,
  8: NBA_CRITERIA_METADATA.C8.maxMarks,
  9: NBA_CRITERIA_METADATA.C9.maxMarks,
};

export const APPROVAL_STATUS_META: Record<
  ApprovalStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  incomplete: {
    label: 'Incomplete',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-300',
    dotClass: 'bg-slate-400',
  },
  draft: {
    label: 'Draft Saved',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    dotClass: 'bg-blue-500',
  },
  needs_verification: {
    label: 'Pending Verification',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-300',
    dotClass: 'bg-amber-500',
  },
  approved: {
    label: 'Approved',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-300',
    dotClass: 'bg-emerald-500',
  },
  rejected: {
    label: 'Returned / Rejected',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-300',
    dotClass: 'bg-rose-500',
  },
};

export function canSubmitCriterion(role: string | undefined | null): boolean {
  const normalized = normalizeRole(role);
  return (
    normalized === 'super_admin' ||
    normalized === 'college_admin' ||
    normalized === 'nba_coordinator' ||
    normalized === 'iqac_coordinator' ||
    normalized === 'department_hod' ||
    normalized === 'faculty'
  );
}

export function canApproveCriterion(role: string | undefined | null): boolean {
  const normalized = normalizeRole(role);
  return (
    normalized === 'super_admin' ||
    normalized === 'college_admin' ||
    normalized === 'nba_coordinator' ||
    normalized === 'iqac_coordinator'
  );
}

export function canAuditCriterion(role: string | undefined | null): boolean {
  const normalized = normalizeRole(role);
  return canApproveCriterion(normalized) || normalized === 'auditor';
}

function buildDefaultApproval(
  criterionNo: CriterionNo,
  academicYear = DEFAULT_ACADEMIC_YEAR,
  collegeId?: string
): CriterionApprovalRecord {
  return {
    id: `crit-${criterionNo}-${academicYear}`,
    college_id: collegeId || getActiveInstitutionId(),
    criterion_no: criterionNo,
    academic_year: academicYear,
    status: 'incomplete',
    score_snapshot: 0,
    max_marks: APPROVAL_RANK_MAX[criterionNo],
    updated_at: new Date(0).toISOString(),
  };
}

export async function getAllCriterionApprovals(
  academicYear = DEFAULT_ACADEMIC_YEAR,
  collegeId?: string
): Promise<Record<CriterionNo, CriterionApprovalRecord>> {
  const scopeId = collegeId || getActiveInstitutionId();
  const rows = await fetchScopedRecords<CriterionApprovalRecord>(
    supabase,
    'criterion_approvals',
    APPROVALS_KEY,
    { collegeId: scopeId, limit: 50 }
  );

  const map = {} as Record<CriterionNo, CriterionApprovalRecord>;
  for (let c = 1 as CriterionNo; c <= 9; c = (c + 1) as CriterionNo) {
    const match = rows.find(
      (r) => Number(r.criterion_no) === c && (r.academic_year || DEFAULT_ACADEMIC_YEAR) === academicYear
    );
    map[c] = match
      ? {
          ...match,
          criterion_no: c,
          score_snapshot: Number(match.score_snapshot || 0),
          max_marks: Number(match.max_marks || APPROVAL_RANK_MAX[c]),
        }
      : buildDefaultApproval(c, academicYear, scopeId);
  }
  return map;
}

export async function getCriterionApproval(
  criterionNo: CriterionNo,
  academicYear = DEFAULT_ACADEMIC_YEAR,
  collegeId?: string
): Promise<CriterionApprovalRecord> {
  const all = await getAllCriterionApprovals(academicYear, collegeId);
  return all[criterionNo];
}

export async function getCriterionApprovalHistory(
  criterionNo?: CriterionNo,
  collegeId?: string
): Promise<CriterionApprovalHistoryEntry[]> {
  const scopeId = collegeId || getActiveInstitutionId();
  const rows = await fetchScopedRecords<CriterionApprovalHistoryEntry>(
    supabase,
    'criterion_approval_history',
    HISTORY_KEY,
    { collegeId: scopeId, limit: 100 }
  );

  const filtered =
    typeof criterionNo === 'number'
      ? rows.filter((entry) => Number(entry.criterion_no) === criterionNo)
      : rows;

  return filtered.sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
}

export async function performCriterionApprovalAction(
  params: PerformApprovalParams
): Promise<ApprovalActionResult> {
  const {
    criterionNo,
    academicYear = DEFAULT_ACADEMIC_YEAR,
    action,
    actorName,
    actorRole,
    actorId,
    remarks,
    scoreSnapshot,
    maxMarks = APPROVAL_RANK_MAX[criterionNo],
    collegeId,
  } = params;

  const normalizedRole = normalizeRole(actorRole);
  const trimmedRemarks = (remarks || '').trim();

  // Strict RBAC guard
  if (action === 'save_draft' || action === 'submit_for_verification') {
    if (!canSubmitCriterion(normalizedRole)) {
      return {
        success: false,
        error: `Role "${normalizedRole}" does not have permission to save or submit C${criterionNo}.`,
      };
    }
  } else if (action === 'approve' || action === 'reject' || action === 'return_to_draft') {
    if (!canApproveCriterion(normalizedRole)) {
      return {
        success: false,
        error: `Role "${normalizedRole}" cannot approve or reject C${criterionNo}. Requires NBA/IQAC Coordinator or Admin.`,
      };
    }
  } else if (action === 'audit_note') {
    if (!canAuditCriterion(normalizedRole)) {
      return {
        success: false,
        error: `Role "${normalizedRole}" is not authorized to log audit verification notes.`,
      };
    }
  }

  if ((action === 'reject' || action === 'return_to_draft' || action === 'audit_note') && !trimmedRemarks) {
    return {
      success: false,
      error: 'Remarks are required when rejecting, returning, or logging an audit observation.',
    };
  }

  const scopeId = collegeId || getActiveInstitutionId();
  const supaCollegeId = getSupabaseCollegeId(scopeId);
  const clampedScore = Number(Math.max(0, Math.min(maxMarks, scoreSnapshot)).toFixed(2));

  // Prefer atomic server-side PostgreSQL RPC when connected to live Supabase with a valid tenant UUID
  if (isSupabaseConfigured() && supaCollegeId) {
    const rpcRes = await callInstitutionRpc<{
      approval?: CriterionApprovalRecord;
      history?: CriterionApprovalHistoryEntry;
    }>(
      'perform_criterion_approval',
      {
        p_college_id: supaCollegeId,
        p_criterion_no: criterionNo,
        p_academic_year: academicYear,
        p_action: action,
        p_score_snapshot: clampedScore,
        p_max_marks: maxMarks,
        p_remarks: trimmedRemarks || null,
        p_expected_row_version: params.expectedRowVersion ?? null,
      },
      supaCollegeId
    );

    if (!rpcRes.error && rpcRes.data?.approval && rpcRes.data?.history) {
      return {
        success: true,
        record: rpcRes.data.approval,
        historyEntry: rpcRes.data.history,
      };
    }

    // Surface RBAC, conflict, or validation errors immediately (do not mask them)
    if (
      rpcRes.error &&
      !/could not find the function|does not exist|schema cache/i.test(rpcRes.error)
    ) {
      return {
        success: false,
        error: rpcRes.error,
      };
    }
  }

  const current = await getCriterionApproval(criterionNo, academicYear, scopeId);
  const now = new Date().toISOString();

  let nextStatus: ApprovalStatus = current.status;
  if (action === 'save_draft' || action === 'return_to_draft') {
    nextStatus = 'draft';
  } else if (action === 'submit_for_verification') {
    nextStatus = 'needs_verification';
  } else if (action === 'approve') {
    nextStatus = 'approved';
  } else if (action === 'reject') {
    nextStatus = 'rejected';
  }

  const dbPayload: Partial<CriterionApprovalRecord> = {
    college_id: supaCollegeId || scopeId,
    criterion_no: criterionNo,
    academic_year: academicYear,
    status: nextStatus,
    score_snapshot: clampedScore,
    max_marks: maxMarks,
    submitted_by:
      action === 'submit_for_verification' || action === 'save_draft'
        ? actorName
        : current.submitted_by ?? null,
    submitted_role:
      action === 'submit_for_verification' || action === 'save_draft'
        ? normalizedRole
        : current.submitted_role ?? null,
    submitted_at:
      action === 'submit_for_verification' || action === 'save_draft'
        ? now
        : current.submitted_at ?? null,
    reviewed_by:
      action === 'approve' || action === 'reject' || action === 'return_to_draft' || action === 'audit_note'
        ? actorName
        : current.reviewed_by ?? null,
    reviewed_role:
      action === 'approve' || action === 'reject' || action === 'return_to_draft' || action === 'audit_note'
        ? normalizedRole
        : current.reviewed_role ?? null,
    reviewed_at:
      action === 'approve' || action === 'reject' || action === 'return_to_draft' || action === 'audit_note'
        ? now
        : current.reviewed_at ?? null,
    remarks: trimmedRemarks || current.remarks || '',
    updated_at: now,
  };

  let updatedRecord: CriterionApprovalRecord;
  try {
    updatedRecord = await upsertInstitutionRecord<CriterionApprovalRecord>(
      'criterion_approvals',
      dbPayload,
      ['college_id', 'academic_year', 'criterion_no'],
      { collegeId: scopeId, storageKey: APPROVALS_KEY }
    );
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to persist criterion approval.',
    };
  }

  let historyEntry: CriterionApprovalHistoryEntry;
  try {
    historyEntry = await insertInstitutionRecord<CriterionApprovalHistoryEntry>(
      'criterion_approval_history',
      {
        college_id: supaCollegeId || scopeId,
        criterion_no: criterionNo,
        academic_year: academicYear,
        action,
        from_status: current.status,
        to_status: nextStatus,
        actor_name: actorName,
        actor_role: normalizedRole,
        actor_id: actorId,
        remarks: trimmedRemarks || undefined,
        score_snapshot: clampedScore,
        max_marks: maxMarks,
        created_at: now,
      },
      { collegeId: scopeId, storageKey: HISTORY_KEY }
    );
  } catch (err) {
    return {
      success: false,
      error:
        err instanceof Error
          ? `Approval updated, but audit history write failed: ${err.message}`
          : 'Failed to record approval audit history.',
    };
  }

  return { success: true, record: updatedRecord, historyEntry };
}

export function getApprovalStatusCounts(
  approvals: Record<CriterionNo, CriterionApprovalRecord>
): Record<ApprovalStatus, number> {
  const counts: Record<ApprovalStatus, number> = {
    incomplete: 0,
    draft: 0,
    needs_verification: 0,
    approved: 0,
    rejected: 0,
  };
  for (let c = 1 as CriterionNo; c <= 9; c = (c + 1) as CriterionNo) {
    const st = approvals[c]?.status || 'incomplete';
    counts[st] = (counts[st] || 0) + 1;
  }
  return counts;
}
