'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Printer,
  RefreshCw,
  ArrowRight,
  Database,
  Award,
  FolderCheck,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { APPROVAL_STATUS_META } from '@/lib/criterion-approvals';
import {
  LiveSARSnapshot,
  compileLiveSARSnapshot,
  exportSARToExcel,
  exportSARToPDF,
  exportSARToWord,
} from '@/lib/sar-reporting-engine';

export function AuditContent() {
  const { profile } = useAuth();
  const [snapshot, setSnapshot] = useState<LiveSARSnapshot | null>(null);
  const [loading, setLoading] = useState(true);

  const loadReadiness = useCallback(async () => {
    setLoading(true);
    try {
      const snap = await compileLiveSARSnapshot({
        collegeId: profile?.college_id || undefined,
      });
      setSnapshot(snap);
    } finally {
      setLoading(false);
    }
  }, [profile?.college_id]);

  useEffect(() => {
    loadReadiness();
  }, [loadReadiness]);

  if (loading || !snapshot) {
    return (
      <div className="p-8 text-sm text-slate-500">
        Computing NBA GAPC V4.0 Compliance Readiness Dashboard...
      </div>
    );
  }

  const evidenceVerifyPct =
    snapshot.centralOverview.evidenceCount > 0
      ? Math.round(
          (snapshot.centralOverview.verifiedEvidenceCount /
            snapshot.centralOverview.evidenceCount) *
            100
        )
      : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-600">
            <ShieldCheck className="w-4 h-4" />
            Phase 4 • Compliance Readiness &amp; Audit Dashboard
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">
            NBA Accreditation Readiness &amp; Audit Dossier
          </h1>
          <p className="text-sm text-slate-500">
            {snapshot.institutionName} ({snapshot.institutionCode}) • Cycle {snapshot.academicYear}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadReadiness}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => exportSARToWord(snapshot)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            <FileText className="w-3.5 h-3.5 text-blue-600" />
            Word (.doc)
          </button>
          <button
            type="button"
            onClick={() => exportSARToExcel(snapshot)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
            Excel (.xlsx)
          </button>
          <button
            type="button"
            onClick={() => exportSARToPDF(snapshot)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700"
          >
            <Printer className="w-3.5 h-3.5" />
            PDF / Print
          </button>
        </div>
      </div>

      {/* Top 4 Readiness KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Overall SAR Readiness</span>
            <ShieldCheck className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {snapshot.overallReadinessPercent}%
          </p>
          <div className="w-full h-1.5 bg-slate-100 rounded-full mt-2 overflow-hidden">
            <div
              className="h-full bg-indigo-600 rounded-full"
              style={{ width: `${Math.min(100, snapshot.overallReadinessPercent)}%` }}
            />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Composite Score ({snapshot.aggregate.totalMax})</span>
            <Award className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {snapshot.aggregate.totalEarned} <span className="text-xs font-normal text-slate-400">/ {snapshot.aggregate.totalMax}</span>
          </p>
          <p className="text-xs font-medium text-indigo-700 mt-1">
            {snapshot.aggregate.readinessEstimate}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Criterion Sign-Offs</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {snapshot.approvedCriteriaCount} <span className="text-xs font-normal text-slate-400">/ 9 Approved</span>
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {snapshot.actionableGaps.length} active compliance gaps
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Verified Evidence Vault</span>
            <FolderCheck className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {snapshot.centralOverview.verifiedEvidenceCount}{' '}
            <span className="text-xs font-normal text-slate-400">
              / {snapshot.centralOverview.evidenceCount} ({evidenceVerifyPct}%)
            </span>
          </p>
          <Link href="/documents" className="text-xs text-indigo-600 hover:underline mt-1 inline-block">
            Open Evidence Repository →
          </Link>
        </div>
      </div>

      {/* C1–C9 Readiness & Approval Audit Matrix */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">
            C1–C9 Accreditation Compliance &amp; Approval Audit Matrix
          </h2>
          <Link href="/sar" className="text-xs font-medium text-indigo-600 hover:underline">
            Open Full SAR Generator →
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Criterion</th>
                <th className="px-4 py-2.5 font-semibold">Score Claimed</th>
                <th className="px-4 py-2.5 font-semibold">Approval Sign-Off</th>
                <th className="px-4 py-2.5 font-semibold">Verified Proofs</th>
                <th className="px-4 py-2.5 font-semibold">Audit Blockers</th>
                <th className="px-4 py-2.5 font-semibold text-right">Module</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {snapshot.criteriaReadiness.map((item) => {
                const statusMeta = APPROVAL_STATUS_META[item.approvalStatus];
                return (
                  <tr key={item.code} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <span className="font-bold text-indigo-700 mr-1.5">{item.code}</span>
                      <span className="font-medium text-slate-900">{item.title}</span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">
                        {item.earnedMarks} / {item.maxMarks} ({item.scorePercent}%)
                      </div>
                      <div className="w-24 h-1.5 bg-slate-100 rounded-full mt-1 overflow-hidden">
                        <div
                          className="h-full bg-indigo-600 rounded-full"
                          style={{ width: `${Math.min(100, item.scorePercent)}%` }}
                        />
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${statusMeta.badgeClass}`}
                      >
                        {statusMeta.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {item.verifiedEvidenceCount} / {item.evidenceCount}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {item.blockers.length === 0 ? (
                        <span className="text-emerald-700 font-medium">Audit Ready</span>
                      ) : (
                        <span>{item.blockers.join(' • ')}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={item.route}
                        className="inline-flex items-center gap-1 text-indigo-600 hover:underline font-medium"
                      >
                        Inspect <ArrowRight className="w-3 h-3" />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Central Masters & Priority Action Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Database className="w-4 h-4 text-indigo-600" />
              Central Master Health
            </h2>
            <Link href="/central-data" className="text-xs text-indigo-600 hover:underline">
              Sync Hub
            </Link>
          </div>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-slate-600">Faculty Master (Active)</span>
              <span className="font-semibold text-slate-900">
                {snapshot.centralOverview.activeFacultyCount} ({snapshot.centralOverview.phdFacultyCount} Ph.D.)
              </span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-slate-600">Student Master</span>
              <span className="font-semibold text-slate-900">
                {snapshot.centralOverview.studentCount} ({snapshot.centralOverview.placedStudentsCount} placed)
              </span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-slate-600">Course Master</span>
              <span className="font-semibold text-slate-900">
                {snapshot.centralOverview.courseCount} ({snapshot.centralOverview.coDefinedCoursesCount} COs)
              </span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-600">Last Auto-Sync</span>
              <span className="font-medium text-slate-700">
                {snapshot.centralOverview.lastSyncLog
                  ? new Date(snapshot.centralOverview.lastSyncLog.synced_at).toLocaleDateString()
                  : 'Not run yet'}
              </span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
          <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            Priority Compliance Action Queue ({snapshot.actionableGaps.length})
          </h2>
          {snapshot.actionableGaps.length === 0 ? (
            <p className="text-xs text-emerald-700">
              All C1–C9 criteria, evidence items, and central masters satisfy audit readiness thresholds.
            </p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {snapshot.actionableGaps.map((gap) => (
                <div
                  key={gap.id}
                  className="flex items-start justify-between gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                >
                  <div>
                    <div className="font-semibold text-slate-900">
                      <span className="uppercase text-[10px] px-1.5 py-0.5 rounded bg-slate-200 text-slate-800 mr-2">
                        {gap.severity}
                      </span>
                      {gap.title}
                    </div>
                    <p className="text-slate-600 mt-0.5">{gap.description}</p>
                  </div>
                  <Link
                    href={gap.routeHref}
                    className="shrink-0 text-indigo-600 font-semibold hover:underline"
                  >
                    Fix →
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
