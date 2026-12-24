'use client';

import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { TrendingUp, Plus, Trash2, CheckCircle2, ClipboardCheck, LineChart } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { isFacultyManagerRole } from '@/lib/roles';
import {
  C8Category,
  C8ImprovementRecord,
  getC8Records,
  addC8Record,
  deleteC8Record,
  computeC8Score,
} from '@/lib/c8-c9-data';
import { CriterionApprovalPanel } from '@/components/criterion-approval-panel';
import { CriterionWorkflowHub } from '@/components/criterion-workflow-hub';

const C8_CATEGORY_LABELS: Record<C8Category, string> = {
  po_pso_action: '8.1 PO/PSO Attainment Gap Action Taken',
  academic_audit: '8.2 Internal / External Academic Audit',
  outcome_trend: '8.3 Placement / Higher Studies / Intake Trend',
};

export function Criterion8Content() {
  const { profile } = useAuth();
  const [records, setRecords] = useState<C8ImprovementRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [category, setCategory] = useState<C8Category>('po_pso_action');
  const [title, setTitle] = useState('');
  const [targetOutcome, setTargetOutcome] = useState('PO1 / PO2 / PSO1');
  const [baselineValue, setBaselineValue] = useState('1.85');
  const [achievedValue, setAchievedValue] = useState('2.35');
  const [targetValue, setTargetValue] = useState('2.20');
  const [closureStatus, setClosureStatus] = useState<'closed' | 'in_progress' | 'open'>('closed');
  const [actionTaken, setActionTaken] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getC8Records(profile?.college_id || undefined);
      setRecords(data);
    } finally {
      setLoading(false);
    }
  }, [profile?.college_id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const score = useMemo(() => computeC8Score(records), [records]);
  const canWrite = profile ? profile.role !== 'student' && profile.role !== 'auditor' : false;
  const canDelete = profile ? isFacultyManagerRole(profile.role) : false;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !canWrite) return;
    setSaving(true);
    try {
      await addC8Record(
        {
          category,
          title: title.trim(),
          target_outcome: targetOutcome.trim() || undefined,
          academic_year: '2025-26',
          baseline_value: Number(baselineValue || 0),
          achieved_value: Number(achievedValue || 0),
          target_value: Number(targetValue || 0),
          closure_status: closureStatus,
          action_taken: actionTaken.trim() || undefined,
        },
        profile?.college_id || undefined
      );
      setTitle('');
      setActionTaken('');
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!canDelete) return;
    await deleteC8Record(id, profile?.college_id || undefined);
    await loadData();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-600">
            <TrendingUp className="w-4 h-4" />
            NBA GAPC V4.0 • Criterion 8
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">
            Continuous Improvement (80 Marks)
          </h1>
          <p className="text-sm text-slate-500">
            Actions Taken on PO/PSO Attainment Gaps, Internal/External Academic Audits &amp; Placement/Admission Improvement Trends.
          </p>
        </div>

        <div className="bg-indigo-50 border border-indigo-200 rounded-xl px-4 py-2 text-right">
          <div className="text-[11px] font-medium text-indigo-600">C8 Live Score</div>
          <div className="text-xl font-bold text-indigo-900">
            {score.totalScore} <span className="text-xs font-normal text-indigo-600">/ 80</span>
          </div>
        </div>
      </div>

      <CriterionApprovalPanel
        criterionNo={8}
        criterionTitle="Continuous Improvement"
        currentScore={score.totalScore}
        maxMarks={80}
      />

      {/* Sub-Criteria Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          {
            label: '8.1 PO / PSO Gap Closure Actions',
            val: score.subCriteria.c81_po_pso_actions,
            max: 35,
            icon: CheckCircle2,
          },
          {
            label: '8.2 Academic Audits & Closure',
            val: score.subCriteria.c82_academic_audits,
            max: 25,
            icon: ClipboardCheck,
          },
          {
            label: '8.3 Outcome Improvement Trends',
            val: score.subCriteria.c83_outcome_trends,
            max: 20,
            icon: LineChart,
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>{card.label}</span>
                <Icon className="w-4 h-4 text-indigo-500" />
              </div>
              <p className="text-xl font-bold text-slate-900 mt-1">
                {card.val} <span className="text-xs font-normal text-slate-400">/ {card.max}</span>
              </p>
              <div className="w-full h-1.5 bg-slate-100 rounded-full mt-2 overflow-hidden">
                <div
                  className="h-full bg-indigo-600 rounded-full"
                  style={{ width: `${Math.min(100, (card.val / card.max) * 100)}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Record Form */}
      <form
        onSubmit={handleAdd}
        className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4"
      >
        <h2 className="text-sm font-semibold text-slate-900">
          Log Continuous Improvement / Audit Action Taken Report
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <label className="space-y-1">
            <span className="font-medium text-slate-600">Category</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as C8Category)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
            >
              {Object.entries(C8_CATEGORY_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 sm:col-span-2">
            <span className="font-medium text-slate-600">Action / Audit Title *</span>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Added Cloud Security Mini-Project Workshop to bridge PO3 gap"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </label>

          <label className="space-y-1">
            <span className="font-medium text-slate-600">Target PO/PSO or Audit Scope</span>
            <input
              type="text"
              value={targetOutcome}
              onChange={(e) => setTargetOutcome(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </label>

          <label className="space-y-1">
            <span className="font-medium text-slate-600">Baseline → Achieved</span>
            <div className="flex gap-2">
              <input
                type="number"
                step="0.01"
                value={baselineValue}
                onChange={(e) => setBaselineValue(e.target.value)}
                className="w-1/2 px-2.5 py-2 border border-slate-200 rounded-lg"
                title="Baseline value"
              />
              <input
                type="number"
                step="0.01"
                value={achievedValue}
                onChange={(e) => setAchievedValue(e.target.value)}
                className="w-1/2 px-2.5 py-2 border border-slate-200 rounded-lg"
                title="Achieved value"
              />
            </div>
          </label>

          <label className="space-y-1">
            <span className="font-medium text-slate-600">Closure Status</span>
            <select
              value={closureStatus}
              onChange={(e) =>
                setClosureStatus(e.target.value as 'closed' | 'in_progress' | 'open')
              }
              className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
            >
              <option value="closed">Closed &amp; Verified</option>
              <option value="in_progress">In Progress</option>
              <option value="open">Open Observation</option>
            </select>
          </label>

          <label className="space-y-1 sm:col-span-3">
            <span className="font-medium text-slate-600">Corrective Action Taken / ATR Summary</span>
            <textarea
              rows={2}
              value={actionTaken}
              onChange={(e) => setActionTaken(e.target.value)}
              placeholder="Document exact corrective intervention and measured attainment lift..."
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </label>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={!canWrite || saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save C8 Improvement Record'}
          </button>
        </div>
      </form>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">
            Continuous Improvement Actions ({records.length})
          </h2>
        </div>

        {loading ? (
          <div className="p-6 text-xs text-slate-500">Loading Criterion 8 records...</div>
        ) : records.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No Criterion 8 continuous improvement actions logged yet (0 / 80 Marks).
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Category</th>
                  <th className="px-4 py-2.5 font-semibold">Action / Audit Title</th>
                  <th className="px-4 py-2.5 font-semibold">Outcome / Shift</th>
                  <th className="px-4 py-2.5 font-semibold">Closure</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {records.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-medium text-indigo-700">
                      {C8_CATEGORY_LABELS[row.category]}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="font-medium text-slate-900">{row.title}</div>
                      {row.action_taken && (
                        <div className="text-[11px] text-slate-500">{row.action_taken}</div>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-slate-700">
                      <div>{row.target_outcome || '—'}</div>
                      <div className="text-[11px] text-slate-500">
                        {row.baseline_value} → {row.achieved_value}
                      </div>
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                          row.closure_status === 'closed'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}
                      >
                        {row.closure_status}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => handleDelete(row.id)}
                          className="p-1 text-slate-400 hover:text-rose-600"
                          title="Delete record"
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

      {/* Unified Workflow Hub: Excel/CSV Import, Private Evidence, Verification, Reports & Audit */}
      <CriterionWorkflowHub
        criterionNo={8}
        criterionTitle="Continuous Improvement"
        totalScore={score.totalScore}
        maxMarks={80}
        subCriteriaSummary={[
          { code: '8.1', title: 'PO/PSO Attainment Gap Action Taken', earned: score.subCriteria.c81_po_pso_actions, max: 30 },
          { code: '8.2', title: 'Internal / External Academic Audits', earned: score.subCriteria.c82_academic_audits, max: 25 },
          { code: '8.3', title: 'Placement / Higher Studies / Intake Trends', earned: score.subCriteria.c83_outcome_trends, max: 25 },
        ]}
        records={records}
        recordColumns={[
          { key: 'category', label: 'Category' },
          { key: 'title', label: 'Action / Audit Title' },
          { key: 'target_outcome', label: 'Target Outcome' },
          { key: 'baseline_value', label: 'Baseline' },
          { key: 'achieved_value', label: 'Achieved' },
          { key: 'closure_status', label: 'Closure Status' },
        ]}
        importFields={[
          { key: 'category', label: 'Category (po_pso_action|academic_audit|outcome_trend)', required: true, example: 'po_pso_action' },
          { key: 'title', label: 'Action / Audit Title', required: true, example: 'Added Cloud Security Workshop to bridge PO3' },
          { key: 'target_outcome', label: 'Target PO/PSO', example: 'PO3 / PSO1' },
          { key: 'baseline_value', label: 'Baseline', example: '1.85' },
          { key: 'achieved_value', label: 'Achieved', example: '2.35' },
          { key: 'target_value', label: 'Target Benchmark', example: '2.20' },
          { key: 'closure_status', label: 'Closure (closed|in_progress|open)', example: 'closed' },
          { key: 'action_taken', label: 'ATR Summary', example: 'Completed 2-day hands-on workshop' },
        ]}
        onImportRows={async (rows) => {
          let imported = 0;
          let failed = 0;
          const errors: string[] = [];
          for (const row of rows) {
            if (!row.title) {
              failed++;
              errors.push('Missing mandatory "title" field');
              continue;
            }
            await addC8Record(
              {
                category: (['po_pso_action', 'academic_audit', 'outcome_trend'].includes(String(row.category))
                  ? String(row.category)
                  : 'po_pso_action') as C8Category,
                title: String(row.title).trim(),
                target_outcome: row.target_outcome ? String(row.target_outcome).trim() : undefined,
                academic_year: '2025-26',
                baseline_value: Number(row.baseline_value || 0),
                achieved_value: Number(row.achieved_value || 0),
                target_value: Number(row.target_value || 0),
                closure_status: (['closed', 'in_progress', 'open'].includes(String(row.closure_status))
                  ? String(row.closure_status)
                  : 'closed') as 'closed' | 'in_progress' | 'open',
                action_taken: row.action_taken ? String(row.action_taken).trim() : undefined,
              },
              profile?.college_id || undefined
            );
            imported++;
          }
          return { imported, failed, errors };
        }}
        onRefresh={loadData}
      />
    </div>
  );
}
