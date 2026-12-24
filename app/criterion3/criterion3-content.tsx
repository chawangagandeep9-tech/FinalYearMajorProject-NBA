'use client';

import React, { useEffect, useState, useMemo, useCallback } from 'react';
import Link from 'next/link';
import {
  Target,
  Plus,
  Trash2,
  ClipboardCheck,
  BarChart3,
  ArrowRight,
  GraduationCap,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { isFacultyManagerRole } from '@/lib/roles';
import {
  C3Category,
  C3AssessmentRecord,
  getC3Records,
  addC3Record,
  deleteC3Record,
  computeC3Score,
} from '@/lib/c1-c2-c3-data';
import { Criterion3VTUCurriculum } from '@/components/criterion3-vtu-curriculum';
import { CriterionApprovalPanel } from '@/components/criterion-approval-panel';
import { CriterionWorkflowHub } from '@/components/criterion-workflow-hub';
import { OBEContent } from '@/app/obe/obe-content';

const C3_CATEGORY_LABELS: Record<C3Category, string> = {
  co_formulation: '3.1 CO Formulation & Mapping',
  cie_moderation: '3.2 CIE Paper Moderation & Bloom Level',
  see_rubric: '3.2 SEE / Lab Rubric Moderation',
  indirect_survey: '3.4 Indirect Survey & Exit Attainment',
};

export function Criterion3Content() {
  const { profile } = useAuth();
  const [records, setRecords] = useState<C3AssessmentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showEmbeddedObe, setShowEmbeddedObe] = useState(false);

  const [category, setCategory] = useState<C3Category>('cie_moderation');
  const [courseCode, setCourseCode] = useState('');
  const [courseName, setCourseName] = useState('');
  const [semester, setSemester] = useState('4');
  const [bloomCoverage, setBloomCoverage] = useState('85');
  const [directAttainment, setDirectAttainment] = useState('2.45');
  const [indirectAttainment, setIndirectAttainment] = useState('2.60');
  const [targetLevel, setTargetLevel] = useState('2.0');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getC3Records(profile?.college_id || undefined);
      setRecords(data);
    } finally {
      setLoading(false);
    }
  }, [profile?.college_id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const score = useMemo(() => computeC3Score(records), [records]);

  const canWrite = profile ? profile.role !== 'student' && profile.role !== 'auditor' : false;
  const canDelete = profile ? isFacultyManagerRole(profile.role) : false;

  const previewFinal = useMemo(() => {
    const d = Number(directAttainment || 0);
    const i = Number(indirectAttainment || 0);
    return (d * 0.8 + i * 0.2).toFixed(2);
  }, [directAttainment, indirectAttainment]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseCode.trim() || !courseName.trim() || !canWrite) return;
    setSaving(true);
    try {
      await addC3Record(
        {
          category,
          course_code: courseCode.trim().toUpperCase(),
          course_name: courseName.trim(),
          semester: Number(semester || 1),
          bloom_coverage_percent: Number(bloomCoverage || 0),
          direct_attainment: Number(directAttainment || 0),
          indirect_attainment: Number(indirectAttainment || 0),
          target_level: Number(targetLevel || 2.0),
          academic_year: '2025-26',
        },
        profile?.college_id || undefined
      );
      setCourseCode('');
      setCourseName('');
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!canDelete) return;
    await deleteC3Record(id, profile?.college_id || undefined);
    await loadData();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-600">
            <Target className="w-4 h-4" />
            NBA GAPC V4.0 • Criterion 3
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">
            Outcome-Based Assessment (120 Marks)
          </h1>
          <p className="text-sm text-slate-500">
            CO Formulation, CIE/SEE Bloom&apos;s Moderation, Direct (80%) + Indirect (20%) PO/PSO Attainment &amp; VTU 2022 Scheme Course Repository.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/obe"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            <GraduationCap className="w-4 h-4 text-indigo-600" />
            OBE PO/CO Matrix
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <div className="bg-indigo-50 border border-indigo-200 rounded-xl px-4 py-2 text-right">
            <div className="text-[11px] font-medium text-indigo-600">C3 Live Score</div>
            <div className="text-xl font-bold text-indigo-900">
              {score.totalScore} <span className="text-xs font-normal text-indigo-600">/ 120</span>
            </div>
          </div>
        </div>
      </div>

      <CriterionApprovalPanel
        criterionNo={3}
        criterionTitle="Outcome-Based Assessment"
        currentScore={score.totalScore}
        maxMarks={120}
      />

      {/* Sub-criteria cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: '3.1 CO Formulation', val: score.subCriteria.c31_co_formulation, max: 25 },
          { label: '3.2 CIE & SEE Moderation', val: score.subCriteria.c32_cie_see_moderation, max: 35 },
          {
            label: `3.3 Direct Attainment (Avg ${score.avgDirect}/3)`,
            val: score.subCriteria.c33_direct_attainment,
            max: 40,
          },
          {
            label: `3.4 Indirect + Final (${score.avgFinal}/3)`,
            val: score.subCriteria.c34_indirect_final_attainment,
            max: 20,
          },
        ].map((card) => (
          <div key={card.label} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <p className="text-xs font-medium text-slate-500">{card.label}</p>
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
        ))}
      </div>

      {/* Add Course Assessment Record */}
      <form
        onSubmit={handleAdd}
        className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <ClipboardCheck className="w-4 h-4 text-indigo-600" />
            Record Course Assessment &amp; Attainment (80% Direct + 20% Indirect)
          </h2>
          <span className="text-xs bg-slate-100 text-slate-700 px-2.5 py-1 rounded-md font-medium">
            Computed Final Attainment: <strong className="text-indigo-700">{previewFinal} / 3.00</strong>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
          <label className="space-y-1">
            <span className="font-medium text-slate-600">Assessment Category</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as C3Category)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
            >
              {Object.entries(C3_CATEGORY_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-medium text-slate-600">Course Code *</span>
            <input
              type="text"
              required
              value={courseCode}
              onChange={(e) => setCourseCode(e.target.value)}
              placeholder="e.g., BCS401"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </label>

          <label className="space-y-1 sm:col-span-2">
            <span className="font-medium text-slate-600">Course Title *</span>
            <input
              type="text"
              required
              value={courseName}
              onChange={(e) => setCourseName(e.target.value)}
              placeholder="e.g., Analysis & Design of Algorithms"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </label>

          <label className="space-y-1">
            <span className="font-medium text-slate-600">Semester (1-8)</span>
            <input
              type="number"
              min={1}
              max={8}
              value={semester}
              onChange={(e) => setSemester(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </label>

          <label className="space-y-1">
            <span className="font-medium text-slate-600">Bloom&apos;s Coverage (%)</span>
            <input
              type="number"
              min={0}
              max={100}
              value={bloomCoverage}
              onChange={(e) => setBloomCoverage(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </label>

          <label className="space-y-1">
            <span className="font-medium text-slate-600">Direct Attainment (0–3)</span>
            <input
              type="number"
              step="0.01"
              min={0}
              max={3}
              value={directAttainment}
              onChange={(e) => setDirectAttainment(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </label>

          <label className="space-y-1">
            <span className="font-medium text-slate-600">Indirect Survey (0–3)</span>
            <input
              type="number"
              step="0.01"
              min={0}
              max={3}
              value={indirectAttainment}
              onChange={(e) => setIndirectAttainment(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </label>
        </div>

        <div className="flex items-center justify-between pt-1">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <BarChart3 className="w-3.5 h-3.5 text-indigo-500" />
            Target Attainment Threshold:{' '}
            <input
              type="number"
              step="0.1"
              min={0}
              max={3}
              value={targetLevel}
              onChange={(e) => setTargetLevel(e.target.value)}
              className="w-16 px-2 py-1 border border-slate-200 rounded text-slate-800"
            />
          </div>

          <button
            type="submit"
            disabled={!canWrite || saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Assessment Record'}
          </button>
        </div>
      </form>

      {/* Assessment Records Table */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">
            Recorded Course Assessments ({records.length})
          </h2>
        </div>

        {loading ? (
          <div className="p-6 text-xs text-slate-500">Loading Criterion 3 assessment logs...</div>
        ) : records.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No Criterion 3 course assessments recorded yet. Add CIE/SEE moderation and attainment evaluations above (0 / 120 Marks).
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Category</th>
                  <th className="px-4 py-2.5 font-semibold">Course</th>
                  <th className="px-4 py-2.5 font-semibold">Bloom&apos;s %</th>
                  <th className="px-4 py-2.5 font-semibold">Direct (80%)</th>
                  <th className="px-4 py-2.5 font-semibold">Indirect (20%)</th>
                  <th className="px-4 py-2.5 font-semibold">Final Attainment</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {records.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-medium text-indigo-700">
                      {C3_CATEGORY_LABELS[row.category]}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="font-mono font-semibold text-slate-800">{row.course_code}</span>{' '}
                      — {row.course_name}{' '}
                      <span className="text-slate-400">(Sem {row.semester || 1})</span>
                    </td>
                    <td className="px-4 py-2.5">{row.bloom_coverage_percent ?? 0}%</td>
                    <td className="px-4 py-2.5">{Number(row.direct_attainment || 0).toFixed(2)}</td>
                    <td className="px-4 py-2.5">{Number(row.indirect_attainment || 0).toFixed(2)}</td>
                    <td className="px-4 py-2.5 font-semibold text-emerald-700">
                      {Number(row.final_attainment || 0).toFixed(2)} / 3.00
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
        criterionNo={3}
        criterionTitle="Outcome-Based Assessment"
        totalScore={score.totalScore}
        maxMarks={120}
        subCriteriaSummary={[
          { code: '3.1', title: 'CO Formulation & Mapping', earned: score.subCriteria.c31_co_formulation, max: 25 },
          { code: '3.2', title: 'CIE & SEE Paper Moderation', earned: score.subCriteria.c32_cie_see_moderation, max: 35 },
          { code: '3.3', title: 'Direct CO-PO Attainment', earned: score.subCriteria.c33_direct_attainment, max: 40 },
          { code: '3.4', title: 'Indirect Survey & Final Attainment', earned: score.subCriteria.c34_indirect_final_attainment, max: 20 },
        ]}
        records={records}
        recordColumns={[
          { key: 'category', label: 'Category' },
          { key: 'course_code', label: 'Course Code' },
          { key: 'course_name', label: 'Course Name' },
          { key: 'semester', label: 'Semester' },
          { key: 'bloom_coverage_percent', label: 'Bloom %' },
          { key: 'direct_attainment', label: 'Direct (80%)' },
          { key: 'indirect_attainment', label: 'Indirect (20%)' },
          { key: 'final_attainment', label: 'Final Attainment' },
        ]}
        importFields={[
          { key: 'category', label: 'Category (co_formulation|cie_moderation|see_rubric|indirect_survey)', required: true, example: 'cie_moderation' },
          { key: 'course_code', label: 'Course Code', required: true, example: '21CS51' },
          { key: 'course_name', label: 'Course Name', required: true, example: 'Software Engineering & Project Management' },
          { key: 'semester', label: 'Semester (1-8)', example: '5' },
          { key: 'bloom_coverage_percent', label: 'Bloom Coverage %', example: '86' },
          { key: 'direct_attainment', label: 'Direct Attainment (0-3)', example: '2.45' },
          { key: 'indirect_attainment', label: 'Indirect Attainment (0-3)', example: '2.60' },
          { key: 'target_level', label: 'Target Level', example: '2.0' },
        ]}
        onImportRows={async (rows) => {
          let imported = 0;
          let failed = 0;
          const errors: string[] = [];
          for (const row of rows) {
            if (!row.course_code || !row.course_name) {
              failed++;
              errors.push('Missing mandatory course_code or course_name');
              continue;
            }
            await addC3Record(
              {
                category: (['co_formulation', 'cie_moderation', 'see_rubric', 'indirect_survey'].includes(String(row.category))
                  ? String(row.category)
                  : 'cie_moderation') as C3Category,
                course_code: String(row.course_code).trim().toUpperCase(),
                course_name: String(row.course_name).trim(),
                semester: Number(row.semester || 1),
                bloom_coverage_percent: Number(row.bloom_coverage_percent || 0),
                direct_attainment: Number(row.direct_attainment || 0),
                indirect_attainment: Number(row.indirect_attainment || 0),
                target_level: Number(row.target_level || 2.0),
                academic_year: '2025-26',
              },
              profile?.college_id || undefined
            );
            imported++;
          }
          return { imported, failed, errors };
        }}
        onRefresh={loadData}
      />

      {/* Preserved Embedded OBE CO-PO Attainment Studio (reuses app/obe/obe-content.tsx) */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              OBE CO–PO / PSO Direct &amp; Indirect Attainment Studio
            </h2>
            <p className="text-xs text-slate-500">
              Embedded interactive CO formulation, CIE/SEE calculation, and attainment computation workspace.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowEmbeddedObe((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700"
            >
              {showEmbeddedObe ? 'Collapse OBE Studio' : 'Open Embedded OBE Studio'}
            </button>
            <Link
              href="/obe"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              Full /obe View <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
        {showEmbeddedObe && (
          <div className="p-4 border-t border-slate-100">
            <OBEContent />
          </div>
        )}
      </div>

      {/* Preserved VTU 2022 Scheme Department & Semester Subject Explorer */}
      <Criterion3VTUCurriculum />
    </div>
  );
}
