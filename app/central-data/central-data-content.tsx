'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import Link from 'next/link';
import {
  Database,
  CalendarDays,
  Users,
  GraduationCap,
  BookOpen,
  FolderOpen,
  RefreshCw,
  CheckCircle2,
  Plus,
  Trash2,
  ArrowRight,
  GitBranch,
  Lock,
  Unlock,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { isFacultyManagerRole, isInstitutionAdminRole } from '@/lib/roles';
import {
  AcademicYearRecord,
  NBAYearLabel,
  getAcademicYears,
  upsertAcademicYear,
  setActiveAcademicYear,
  deleteAcademicYear,
  resolveNBAWindowFromYears,
} from '@/lib/academic-year-master';
import {
  CentralMasterOverview,
  CentralSyncLog,
  getCentralMasterOverview,
  getCentralSyncLogs,
  runAutomaticDataMapping,
} from '@/lib/central-integration-engine';

const NBA_LABELS: NBAYearLabel[] = ['CAY', 'CAYm1', 'CAYm2', 'LYG', 'LYGm1', 'LYGm2', 'Other'];

export function CentralDataContent() {
  const { profile } = useAuth();
  const [overview, setOverview] = useState<CentralMasterOverview | null>(null);
  const [years, setYears] = useState<AcademicYearRecord[]>([]);
  const [syncLogs, setSyncLogs] = useState<CentralSyncLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  // Academic Year Form
  const [academicYear, setAcademicYear] = useState('2025-26');
  const [nbaLabel, setNbaLabel] = useState<NBAYearLabel>('CAY');
  const [isActive, setIsActive] = useState(true);
  const [isLocked, setIsLocked] = useState(false);
  const [savingYear, setSavingYear] = useState(false);

  const collegeId = profile?.college_id || undefined;
  const canWrite = profile ? profile.role !== 'student' && profile.role !== 'auditor' : false;
  const canManageYears = profile ? isInstitutionAdminRole(profile.role) || isFacultyManagerRole(profile.role) : false;

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [ov, yrList, logs] = await Promise.all([
        getCentralMasterOverview(collegeId),
        getAcademicYears(collegeId),
        getCentralSyncLogs(collegeId),
      ]);
      setOverview(ov);
      setYears(yrList);
      setSyncLogs(logs);
    } finally {
      setLoading(false);
    }
  }, [collegeId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const nbaWindow = useMemo(() => resolveNBAWindowFromYears(years), [years]);

  const handleSaveYear = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!academicYear.trim() || !canManageYears) return;
    setSavingYear(true);
    try {
      await upsertAcademicYear(
        {
          academic_year: academicYear.trim(),
          nba_label: nbaLabel,
          is_active: isActive,
          is_locked: isLocked,
        },
        collegeId
      );
      await loadAll();
    } finally {
      setSavingYear(false);
    }
  };

  const handleActivateYear = async (yearStr: string) => {
    if (!canManageYears) return;
    await setActiveAcademicYear(yearStr, collegeId);
    await loadAll();
  };

  const handleDeleteYear = async (id: string) => {
    if (!canManageYears) return;
    await deleteAcademicYear(id, collegeId);
    await loadAll();
  };

  const handleRunAutoMapping = async () => {
    if (!canWrite) return;
    setSyncing(true);
    try {
      await runAutomaticDataMapping('central_hub_manual_sync', overview?.activeAcademicYear, collegeId);
      await loadAll();
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-600">
            <Database className="w-4 h-4" />
            Phase 3 • Single Source of Truth
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">
            Central Data Integration &amp; Automatic Mapping Hub
          </h1>
          <p className="text-sm text-slate-500">
            Unified Faculty Master, Student Master, Course Master, Academic Year Master, and Central Evidence Repository driving C1–C9 automatically.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRunAutoMapping}
          disabled={!canWrite || syncing}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
          {syncing ? 'Syncing C1–C9...' : 'Run Automatic Data Mapping (C1–C9)'}
        </button>
      </div>

      {/* 5 Central Masters Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <Link
          href="/faculty"
          className="bg-white border border-slate-200 hover:border-indigo-300 rounded-xl p-4 shadow-sm transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Central Faculty Master</span>
            <Users className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {overview?.activeFacultyCount ?? 0}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {overview?.phdFacultyCount ?? 0} Ph.D. • Auto-syncs C5, C6 &amp; C1–C9
          </p>
        </Link>

        <Link
          href="/students"
          className="bg-white border border-slate-200 hover:border-indigo-300 rounded-xl p-4 shadow-sm transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Student Master</span>
            <GraduationCap className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {overview?.studentCount ?? 0}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {overview?.placedStudentsCount ?? 0} Placed • Auto-syncs C4, C8, C9
          </p>
        </Link>

        <Link
          href="/courses"
          className="bg-white border border-slate-200 hover:border-indigo-300 rounded-xl p-4 shadow-sm transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Course Master</span>
            <BookOpen className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {overview?.courseCount ?? 0}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {overview?.coDefinedCoursesCount ?? 0} CO-defined • Auto-syncs C1, C2, C3
          </p>
        </Link>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Academic Year Master</span>
            <CalendarDays className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-2xl font-bold text-indigo-900 mt-1">
            {overview?.activeAcademicYear ?? '2025-26'}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {overview?.academicYearsCount ?? 0} cycles configured (CAY: {nbaWindow.cay})
          </p>
        </div>

        <Link
          href="/documents"
          className="bg-white border border-slate-200 hover:border-indigo-300 rounded-xl p-4 shadow-sm transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Evidence Repository</span>
            <FolderOpen className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {overview?.evidenceCount ?? 0}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {overview?.verifiedEvidenceCount ?? 0} Verified • Reusable across C1–C9
          </p>
        </Link>
      </div>

      {/* Automatic Cross-Criteria Mapping Architecture Matrix */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <GitBranch className="w-4 h-4 text-indigo-600" />
            Automatic Cross-Criteria Data Mapping Pipeline
          </h2>
          <span className="text-xs text-slate-500">Strict zero-demo-data policy enforced</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          {[
            {
              source: 'Central Faculty Master',
              targets: 'C5 (SFR, Cadre, FQI, Retention) • C6 (R&D, FDPs) • C1–C9 Roles',
              href: '/faculty',
            },
            {
              source: 'Student Master',
              targets: 'C4 (Batch Metrics, Success Rate, API, Placements) • C8 Trends • C9 Mentoring',
              href: '/students',
            },
            {
              source: 'Course Master & VTU',
              targets: 'C1 (NcRF Credits & Articulation Matrix) • C2 Delivery • C3 CO Attainment',
              href: '/courses',
            },
            {
              source: 'Evidence Repository',
              targets: 'Unified Proof Index across C1–C9 & SAR Annexures',
              href: '/documents',
            },
          ].map((pipe) => (
            <div key={pipe.source} className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1.5">
              <div className="font-semibold text-slate-900 flex items-center justify-between">
                <span>{pipe.source}</span>
                <Link href={pipe.href} className="text-indigo-600 hover:underline inline-flex items-center gap-0.5">
                  Open <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
              <p className="text-slate-600 leading-relaxed">{pipe.targets}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Academic Year Master Configuration */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form
          onSubmit={handleSaveYear}
          className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4"
        >
          <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-indigo-600" />
            Configure Academic Year Master
          </h2>

          <div className="space-y-3 text-xs">
            <label className="block space-y-1">
              <span className="font-medium text-slate-600">Academic Year *</span>
              <input
                type="text"
                required
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                placeholder="e.g., 2025-26"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </label>

            <label className="block space-y-1">
              <span className="font-medium text-slate-600">NBA Evaluation Slot</span>
              <select
                value={nbaLabel}
                onChange={(e) => setNbaLabel(e.target.value as NBAYearLabel)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                {NBA_LABELS.map((lbl) => (
                  <option key={lbl} value={lbl}>
                    {lbl}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex items-center gap-4 pt-1">
              <label className="inline-flex items-center gap-1.5 text-slate-700">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
                Set as Active CAY
              </label>

              <label className="inline-flex items-center gap-1.5 text-slate-700">
                <input
                  type="checkbox"
                  checked={isLocked}
                  onChange={(e) => setIsLocked(e.target.checked)}
                />
                Lock Submissions
              </label>
            </div>
          </div>

          <button
            type="submit"
            disabled={!canManageYears || savingYear}
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            {savingYear ? 'Saving...' : 'Save Academic Year'}
          </button>
        </form>

        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Configured Academic Years ({years.length})
            </h2>
            <span className="text-xs text-slate-500">
              Window: CAY {nbaWindow.cay} • CAYm1 {nbaWindow.caym1} • CAYm2 {nbaWindow.caym2}
            </span>
          </div>

          {loading ? (
            <div className="p-6 text-xs text-slate-500">Loading Academic Year Master...</div>
          ) : years.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No custom academic year records saved yet (default active window: {overview?.activeAcademicYear ?? '2025-26'}). Add CAY, CAYm1, CAYm2, or LYG cycles on the left.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Academic Year</th>
                    <th className="px-4 py-2.5 font-semibold">NBA Slot</th>
                    <th className="px-4 py-2.5 font-semibold">Status</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {years.map((yr) => (
                    <tr key={yr.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-semibold text-slate-900">{yr.academic_year}</td>
                      <td className="px-4 py-2.5">
                        <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-medium border border-indigo-200">
                          {yr.nba_label}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 flex items-center gap-2">
                        {yr.is_active ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium">
                            <CheckCircle2 className="w-3 h-3" /> Active
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={!canManageYears}
                            onClick={() => handleActivateYear(yr.academic_year)}
                            className="text-indigo-600 hover:underline font-medium disabled:opacity-50"
                          >
                            Set Active
                          </button>
                        )}
                        {yr.is_locked ? (
                          <Lock className="w-3.5 h-3.5 text-amber-600" />
                        ) : (
                          <Unlock className="w-3.5 h-3.5 text-slate-400" />
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        {canManageYears && (
                          <button
                            type="button"
                            onClick={() => handleDeleteYear(yr.id)}
                            className="p-1 text-slate-400 hover:text-rose-600"
                            title="Delete year"
                          >
                            <Trash2 className="w-4 h-4" />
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
      </div>

      {/* Automatic Sync History */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">
            Recent Cross-Criteria Sync Runs ({syncLogs.length})
          </h2>
        </div>

        {syncLogs.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            No automatic sync runs recorded yet. Click &quot;Run Automatic Data Mapping (C1–C9)&quot; or add/import Faculty, Student, or Course records.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Timestamp</th>
                  <th className="px-4 py-2.5 font-semibold">Trigger</th>
                  <th className="px-4 py-2.5 font-semibold">Counts (F / S / C / E)</th>
                  <th className="px-4 py-2.5 font-semibold">Criteria Updated</th>
                  <th className="px-4 py-2.5 font-semibold">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {syncLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 text-slate-600">
                      {new Date(log.synced_at).toLocaleString()}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-slate-700">{log.trigger_source}</td>
                    <td className="px-4 py-2.5">
                      {log.faculty_synced} / {log.students_synced} / {log.courses_synced} /{' '}
                      {log.evidence_synced}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-indigo-700">
                      {log.criteria_updated.join(', ') || 'None'}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">{log.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
