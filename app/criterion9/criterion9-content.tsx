'use client';

import React, { useEffect, useState, useMemo, useCallback } from 'react';
import {
  Shield,
  Plus,
  Trash2,
  Users,
  MessageSquareHeart,
  Landmark,
  Wallet,
  Calculator,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { isFacultyManagerRole } from '@/lib/roles';
import { calculateFirstYearSFRMarks } from '@/lib/nba-math-engine';
import {
  C9Category,
  C9StudentSupportRecord,
  getC9Records,
  addC9Record,
  deleteC9Record,
  computeC9Score,
} from '@/lib/c8-c9-data';
import { CriterionApprovalPanel } from '@/components/criterion-approval-panel';
import { CriterionWorkflowHub } from '@/components/criterion-workflow-hub';

const C9_CATEGORY_LABELS: Record<C9Category, string> = {
  first_year_sfr: '9.1 First-Year Academics, Induction & SFR',
  mentoring_system: '9.1 Mentoring & Proctoring System',
  feedback_atr: '9.2 Stakeholder Feedback & ATR',
  governance_committee: '9.3 Statutory Committees & Governance',
  budget_utilization: '9.4 Institutional Budget Allocation & Utilization',
};

export function Criterion9Content() {
  const { profile } = useAuth();
  const [records, setRecords] = useState<C9StudentSupportRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [category, setCategory] = useState<C9Category>('first_year_sfr');
  const [title, setTitle] = useState('');
  const [ns1Students, setNs1Students] = useState('180');
  const [ns2Students, setNs2Students] = useState('0');
  const [rf4Faculty, setRf4Faculty] = useState('10');
  const [menteesPerMentor, setMenteesPerMentor] = useState('15');
  const [responseRate, setResponseRate] = useState('88');
  const [budgetAllocated, setBudgetAllocated] = useState('45');
  const [budgetUtilized, setBudgetUtilized] = useState('41');
  const [atrSummary, setAtrSummary] = useState('');

  const fyPreview = useMemo(
    () =>
      calculateFirstYearSFRMarks(
        Number(ns1Students || 0),
        Number(ns2Students || 0),
        Number(rf4Faculty || 0)
      ),
    [ns1Students, ns2Students, rf4Faculty]
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getC9Records(profile?.college_id || undefined);
      setRecords(data);
    } finally {
      setLoading(false);
    }
  }, [profile?.college_id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const score = useMemo(() => computeC9Score(records), [records]);
  const canWrite = profile ? profile.role !== 'student' && profile.role !== 'auditor' : false;
  const canDelete = profile ? isFacultyManagerRole(profile.role) : false;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !canWrite) return;
    setSaving(true);
    try {
      await addC9Record(
        {
          category,
          title: title.trim(),
          academic_year: '2025-26',
          ns1_students: category === 'first_year_sfr' ? Number(ns1Students || 0) : 0,
          ns2_students: category === 'first_year_sfr' ? Number(ns2Students || 0) : 0,
          rf4_faculty: category === 'first_year_sfr' ? Number(rf4Faculty || 0) : 0,
          mentees_per_mentor: category === 'mentoring_system' ? Number(menteesPerMentor || 0) : 0,
          response_rate: category === 'feedback_atr' ? Number(responseRate || 0) : 0,
          budget_allocated_lakhs: category === 'budget_utilization' ? Number(budgetAllocated || 0) : 0,
          budget_utilized_lakhs: category === 'budget_utilization' ? Number(budgetUtilized || 0) : 0,
          atr_summary: atrSummary.trim() || undefined,
        },
        profile?.college_id || undefined
      );
      setTitle('');
      setAtrSummary('');
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!canDelete) return;
    await deleteC9Record(id, profile?.college_id || undefined);
    await loadData();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-600">
            <Shield className="w-4 h-4" />
            NBA GAPC V4.0 • Criterion 9
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">
            Student Support Systems &amp; Governance (120 Marks)
          </h1>
          <p className="text-sm text-slate-500">
            First-Year Academics &amp; SFR, Mentoring Efficacy, Stakeholder Feedback ATR, Statutory Committees &amp; Institutional Budget Utilization.
          </p>
        </div>

        <div className="bg-indigo-50 border border-indigo-200 rounded-xl px-4 py-2 text-right">
          <div className="text-[11px] font-medium text-indigo-600">C9 Live Score</div>
          <div className="text-xl font-bold text-indigo-900">
            {score.totalScore} <span className="text-xs font-normal text-indigo-600">/ 120</span>
          </div>
        </div>
      </div>

      <CriterionApprovalPanel
        criterionNo={9}
        criterionTitle="Student Support Systems & Governance"
        currentScore={score.totalScore}
        maxMarks={120}
      />

      {/* Sub-Criteria Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: `9.1 Mentoring & 1st Year (SFR ${score.firstYearSFRMarks}/5)`,
            val: score.subCriteria.c91_mentoring_first_year,
            max: 30,
            icon: Users,
          },
          {
            label: '9.2 Stakeholder Feedback & ATR',
            val: score.subCriteria.c92_feedback_atr,
            max: 25,
            icon: MessageSquareHeart,
          },
          {
            label: '9.3 Statutory Governance',
            val: score.subCriteria.c93_governance_committees,
            max: 30,
            icon: Landmark,
          },
          {
            label: `9.4 Budget (${score.avgBudgetUtilizationPercent}% Utilized)`,
            val: score.subCriteria.c94_budget_utilization,
            max: 35,
            icon: Wallet,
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

      {/* Add Support / Governance Record */}
      <form
        onSubmit={handleAdd}
        className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <Calculator className="w-4 h-4 text-indigo-600" />
            Record Student Support, First-Year SFR, Governance or Budget Utilization
          </h2>
          {category === 'first_year_sfr' && (
            <span className="text-xs bg-indigo-50 text-indigo-700 border border-indigo-200 px-2.5 py-1 rounded-md font-medium">
              First-Year SFR Ratio: {fyPreview.percentage}% → <strong>{fyPreview.marks} / 5 Marks</strong>
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <label className="space-y-1">
            <span className="font-medium text-slate-600">Support / Governance Category</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as C9Category)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
            >
              {Object.entries(C9_CATEGORY_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 sm:col-span-2">
            <span className="font-medium text-slate-600">Record / Committee / Budget Head *</span>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., First-Year Induction & Proctor Cohort / IQAC Committee / Dept Lab Budget 2025-26"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </label>

          {category === 'first_year_sfr' && (
            <>
              <label className="space-y-1">
                <span className="font-medium text-slate-600">NS1 (Core First-Year Faculty / Staff)</span>
                <input
                  type="number"
                  min={0}
                  value={ns1Students}
                  onChange={(e) => setNs1Students(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-600">NS2 (Visiting / Shared Faculty)</span>
                <input
                  type="number"
                  min={0}
                  value={ns2Students}
                  onChange={(e) => setNs2Students(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-600">RF4 (Required First-Year Faculty)</span>
                <input
                  type="number"
                  min={1}
                  value={rf4Faculty}
                  onChange={(e) => setRf4Faculty(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </label>
            </>
          )}

          {category === 'mentoring_system' && (
            <label className="space-y-1">
              <span className="font-medium text-slate-600">Mentees per Mentor</span>
              <input
                type="number"
                min={1}
                value={menteesPerMentor}
                onChange={(e) => setMenteesPerMentor(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </label>
          )}

          {category === 'feedback_atr' && (
            <label className="space-y-1">
              <span className="font-medium text-slate-600">Feedback Response Rate (%)</span>
              <input
                type="number"
                min={0}
                max={100}
                value={responseRate}
                onChange={(e) => setResponseRate(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </label>
          )}

          {category === 'budget_utilization' && (
            <>
              <label className="space-y-1">
                <span className="font-medium text-slate-600">Budget Allocated (₹ Lakhs)</span>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  value={budgetAllocated}
                  onChange={(e) => setBudgetAllocated(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-600">Budget Utilized (₹ Lakhs)</span>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  value={budgetUtilized}
                  onChange={(e) => setBudgetUtilized(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </label>
            </>
          )}

          <label className="space-y-1 sm:col-span-3">
            <span className="font-medium text-slate-600">Governance / Action Taken / Utilization Summary</span>
            <textarea
              rows={2}
              value={atrSummary}
              onChange={(e) => setAtrSummary(e.target.value)}
              placeholder="Committee composition, meeting frequency, mentoring logs, or audited utilization voucher summary..."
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
            {saving ? 'Saving...' : 'Save C9 Record'}
          </button>
        </div>
      </form>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">
            Student Support, Governance &amp; Budget Records ({records.length})
          </h2>
        </div>

        {loading ? (
          <div className="p-6 text-xs text-slate-500">Loading Criterion 9 records...</div>
        ) : records.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No Criterion 9 support, governance, or budget records found yet (0 / 120 Marks).
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Category</th>
                  <th className="px-4 py-2.5 font-semibold">Title &amp; Summary</th>
                  <th className="px-4 py-2.5 font-semibold">Quantified Metric</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {records.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-medium text-indigo-700">
                      {C9_CATEGORY_LABELS[row.category]}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="font-medium text-slate-900">{row.title}</div>
                      {row.atr_summary && (
                        <div className="text-[11px] text-slate-500">{row.atr_summary}</div>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-slate-700">
                      {row.category === 'first_year_sfr' &&
                        `NS1=${row.ns1_students}, NS2=${row.ns2_students}, RF4=${row.rf4_faculty}`}
                      {row.category === 'mentoring_system' &&
                        `1 : ${row.mentees_per_mentor} Mentor-Mentee`}
                      {row.category === 'feedback_atr' && `${row.response_rate}% Response Rate`}
                      {row.category === 'governance_committee' && 'Active Statutory Governance Body'}
                      {row.category === 'budget_utilization' &&
                        `₹${row.budget_utilized_lakhs}L / ₹${row.budget_allocated_lakhs}L`}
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
        criterionNo={9}
        criterionTitle="Student Support Systems & Governance"
        totalScore={score.totalScore}
        maxMarks={120}
        subCriteriaSummary={[
          { code: '9.1', title: 'Mentoring, Induction & First-Year SFR', earned: score.subCriteria.c91_mentoring_first_year, max: 35 },
          { code: '9.2', title: 'Stakeholder Feedback & ATR', earned: score.subCriteria.c92_feedback_atr, max: 25 },
          { code: '9.3', title: 'Statutory Committees & Governance', earned: score.subCriteria.c93_governance_committees, max: 30 },
          { code: '9.4', title: 'Budget Allocation & Utilization', earned: score.subCriteria.c94_budget_utilization, max: 30 },
        ]}
        records={records}
        recordColumns={[
          { key: 'category', label: 'Category' },
          { key: 'title', label: 'Record / Committee / Head' },
          { key: 'mentees_per_mentor', label: 'Mentees / Mentor' },
          { key: 'response_rate', label: 'Feedback %' },
          { key: 'budget_allocated_lakhs', label: 'Budget Allocated (L)' },
          { key: 'budget_utilized_lakhs', label: 'Budget Utilized (L)' },
        ]}
        importFields={[
          { key: 'category', label: 'Category (first_year_sfr|mentoring_system|feedback_atr|governance_committee|budget_utilization)', required: true, example: 'governance_committee' },
          { key: 'title', label: 'Record / Committee / Head Title', required: true, example: 'Anti-Ragging & Internal Complaints Committee' },
          { key: 'ns1_students', label: 'NS1 Students', example: '180' },
          { key: 'rf4_faculty', label: 'RF4 First-Year Faculty', example: '10' },
          { key: 'mentees_per_mentor', label: 'Mentees Per Mentor', example: '15' },
          { key: 'response_rate', label: 'Feedback Response Rate %', example: '88' },
          { key: 'budget_allocated_lakhs', label: 'Budget Allocated (Lakhs)', example: '45' },
          { key: 'budget_utilized_lakhs', label: 'Budget Utilized (Lakhs)', example: '41' },
          { key: 'atr_summary', label: 'ATR / Governance Notes', example: 'Meetings held bi-annually' },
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
            const cat = (
              ['first_year_sfr', 'mentoring_system', 'feedback_atr', 'governance_committee', 'budget_utilization'].includes(
                String(row.category)
              )
                ? String(row.category)
                : 'governance_committee'
            ) as C9Category;
            await addC9Record(
              {
                category: cat,
                title: String(row.title).trim(),
                academic_year: '2025-26',
                ns1_students: Number(row.ns1_students || 0),
                ns2_students: Number(row.ns2_students || 0),
                rf4_faculty: Number(row.rf4_faculty || 0),
                mentees_per_mentor: Number(row.mentees_per_mentor || 0),
                response_rate: Number(row.response_rate || 0),
                budget_allocated_lakhs: Number(row.budget_allocated_lakhs || 0),
                budget_utilized_lakhs: Number(row.budget_utilized_lakhs || 0),
                atr_summary: row.atr_summary ? String(row.atr_summary).trim() : undefined,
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
