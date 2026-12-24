'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  FileText,
  Send,
  ShieldCheck,
  XCircle,
  RotateCcw,
  MessageSquarePlus,
  History,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { ROLE_LABELS, normalizeRole } from '@/lib/roles';
import { useRealtimeTable, useCriterionPresence } from '@/hooks/use-realtime-table';
import {
  CriterionNo,
  CriterionApprovalRecord,
  CriterionApprovalHistoryEntry,
  ApprovalAction,
  APPROVAL_STATUS_META,
  canSubmitCriterion,
  canApproveCriterion,
  canAuditCriterion,
  getCriterionApproval,
  getCriterionApprovalHistory,
  performCriterionApprovalAction,
} from '@/lib/criterion-approvals';

interface CriterionApprovalPanelProps {
  criterionNo: CriterionNo;
  criterionTitle: string;
  currentScore: number;
  maxMarks: number;
  academicYear?: string;
  onStatusChange?: (record: CriterionApprovalRecord) => void;
}

export function CriterionApprovalPanel({
  criterionNo,
  criterionTitle,
  currentScore,
  maxMarks,
  academicYear = '2025-26',
  onStatusChange,
}: CriterionApprovalPanelProps) {
  const { profile } = useAuth();
  const [record, setRecord] = useState<CriterionApprovalRecord | null>(null);
  const [history, setHistory] = useState<CriterionApprovalHistoryEntry[]>([]);
  const [remarks, setRemarks] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const loadApproval = useCallback(async () => {
    const [rec, hist] = await Promise.all([
      getCriterionApproval(criterionNo, academicYear, profile?.college_id || undefined),
      getCriterionApprovalHistory(criterionNo, profile?.college_id || undefined),
    ]);
    setRecord(rec);
    setHistory(hist);
  }, [criterionNo, academicYear, profile?.college_id]);

  useEffect(() => {
    loadApproval();
  }, [loadApproval]);

  // Live sync whenever another coordinator/HOD updates this criterion approval or history
  useRealtimeTable({
    tables: ['criterion_approvals', 'criterion_approval_history'],
    collegeId: profile?.college_id || undefined,
    enabled: Boolean(profile?.college_id),
    onChange: () => {
      loadApproval();
    },
  });

  // Live presence showing collaborators currently viewing this criterion
  const activeCollaborators = useCriterionPresence({
    roomKey: `criterion:C${criterionNo}`,
    userId: profile?.id,
    name: profile?.full_name || profile?.email,
    role: profile?.role,
    collegeId: profile?.college_id || undefined,
    enabled: Boolean(profile?.id && profile?.college_id),
  });

  const role = normalizeRole(profile?.role);
  const actorName = profile?.full_name || profile?.email || 'Institutional User';
  const allowSubmit = canSubmitCriterion(role);
  const allowApprove = canApproveCriterion(role);
  const allowAudit = canAuditCriterion(role);

  const handleAction = async (action: ApprovalAction) => {
    setError(null);
    setFeedback(null);
    setSubmitting(true);
    try {
      const result = await performCriterionApprovalAction({
        criterionNo,
        academicYear,
        action,
        actorName,
        actorRole: role,
        actorId: profile?.id,
        remarks,
        scoreSnapshot: currentScore,
        maxMarks,
        collegeId: profile?.college_id || undefined,
        expectedRowVersion: record?.row_version,
      });

      if (!result.success) {
        setError(result.error || 'Action not permitted.');
        return;
      }

      if (result.record) {
        setRecord(result.record);
        onStatusChange?.(result.record);
      }
      setRemarks('');
      setFeedback(
        action === 'approve'
          ? `Criterion C${criterionNo} officially approved.`
          : action === 'submit_for_verification'
          ? `Criterion C${criterionNo} submitted for NBA/IQAC verification.`
          : action === 'reject'
          ? `Criterion C${criterionNo} returned with remarks.`
          : action === 'audit_note'
          ? `Audit observation recorded for C${criterionNo}.`
          : `Draft status saved for C${criterionNo}.`
      );
      const updatedHistory = await getCriterionApprovalHistory(
        criterionNo,
        profile?.college_id || undefined
      );
      setHistory(updatedHistory);
    } finally {
      setSubmitting(false);
    }
  };

  const status = record?.status || 'incomplete';
  const meta = APPROVAL_STATUS_META[status];

  const renderStatusIcon = () => {
    if (status === 'approved') return <CheckCircle2 className="w-4 h-4 text-emerald-600" />;
    if (status === 'needs_verification') return <Clock className="w-4 h-4 text-amber-600" />;
    if (status === 'rejected') return <AlertTriangle className="w-4 h-4 text-rose-600" />;
    return <FileText className="w-4 h-4 text-blue-600" />;
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
              C{criterionNo} Sign-Off
            </span>
            <h3 className="text-sm font-semibold text-slate-900">{criterionTitle}</h3>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${meta.badgeClass}`}
            >
              {renderStatusIcon()}
              {meta.label}
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Live Score: <span className="font-semibold text-slate-800">{currentScore.toFixed(1)}</span> /{' '}
            {maxMarks} Marks
            {record?.submitted_by && (
              <>
                {' '}
                • Submitted by <span className="font-medium text-slate-700">{record.submitted_by}</span>
              </>
            )}
            {record?.reviewed_by && (
              <>
                {' '}
                • Reviewed by <span className="font-medium text-slate-700">{record.reviewed_by}</span>
              </>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {activeCollaborators.length > 1 && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              {activeCollaborators.length} viewing live
            </span>
          )}
          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 text-slate-700 hover:bg-slate-50"
          >
            <History className="w-3.5 h-3.5" />
            Audit Trail ({history.length})
            {showHistory ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {record?.remarks && (
        <div className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-700">
          <span className="font-semibold text-slate-800">Latest Remarks:</span> {record.remarks}
        </div>
      )}

      {(allowSubmit || allowApprove || allowAudit) && (
        <div className="space-y-3 pt-1 border-t border-slate-100">
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Enter verification remarks, closure notes, or audit observations (required for Reject/Return/Audit)..."
              className="flex-1 px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {allowSubmit && (
              <>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleAction('save_draft')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Save Draft Snapshot
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleAction('submit_for_verification')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  Submit for Verification
                </button>
              </>
            )}

            {allowApprove && (
              <>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleAction('approve')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Approve Criterion
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleAction('reject')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  Reject
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleAction('return_to_draft')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Return to Draft
                </button>
              </>
            )}

            {allowAudit && !allowApprove && (
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleAction('audit_note')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-300 bg-slate-800 text-white hover:bg-slate-900 disabled:opacity-50"
              >
                <MessageSquarePlus className="w-3.5 h-3.5" />
                Log Audit Note
              </button>
            )}

            <span className="ml-auto text-[11px] text-slate-400">
              Active Role: {ROLE_LABELS[role] || role}
            </span>
          </div>
        </div>
      )}

      {error && (
        <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
          {error}
        </p>
      )}
      {feedback && (
        <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
          {feedback}
        </p>
      )}

      {showHistory && (
        <div className="border-t border-slate-200 pt-3 space-y-2">
          <p className="text-xs font-semibold text-slate-700">Criterion Sign-off History</p>
          {history.length === 0 ? (
            <p className="text-xs text-slate-500">No approval transitions recorded yet.</p>
          ) : (
            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
              {history.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-3 text-xs bg-slate-50 rounded-lg px-3 py-2 border border-slate-100"
                >
                  <div>
                    <span className="font-semibold text-slate-800">{item.actor_name}</span>{' '}
                    <span className="text-slate-500">({item.actor_role})</span>{' '}
                    <span className="font-medium text-indigo-700">
                      [{item.from_status} → {item.to_status}]
                    </span>
                    {item.remarks && <p className="text-slate-600 mt-0.5">{item.remarks}</p>}
                  </div>
                  <div className="text-right shrink-0 text-[11px] text-slate-500">
                    <div>
                      {item.score_snapshot}/{item.max_marks}
                    </div>
                    <div>{new Date(item.created_at).toLocaleString()}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
