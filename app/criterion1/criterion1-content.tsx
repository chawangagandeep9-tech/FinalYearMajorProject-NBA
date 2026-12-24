'use client';

import React, { useEffect, useState, useMemo, useCallback } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  Compass,
  Plus,
  Trash2,
  Calculator,
  CheckCircle2,
  ArrowRight,
  Layers,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { isFacultyManagerRole } from '@/lib/roles';
import { calculateNcRFCredits } from '@/lib/nba-math-engine';
import { getStorageData } from '@/lib/storage';
import {
  C1Category,
  C1CurriculumRecord,
  getC1Records,
  addC1Record,
  deleteC1Record,
  computeC1Score,
} from '@/lib/c1-c2-c3-data';
import { CourseArticulationMatrix } from '@/components/course-articulation-matrix';
import { CriterionApprovalPanel } from '@/components/criterion-approval-panel';
import { CriterionWorkflowHub } from '@/components/criterion-workflow-hub';

const CATEGORY_LABELS: Record<C1Category, string> = {
  vision_mission: '1.1 Vision & Mission Statement',
  peo_statement: '1.1 PEO Formulation & Mapping',
  dissemination: '1.2 Stakeholder Dissemination',
  curriculum_gap: '1.3 Curriculum Structure / Gap Bridge',
};

export function Criterion1Content() {
  const { profile } = useAuth();
  const [records, setRecords] = useState<C1CurriculumRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [articulationCount, setArticulationCount] = useState(0);

  // Add record state
  const [category, setCategory] = useState<C1Category>('peo_statement');
  const [title, setTitle] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [stakeholderGroup, setStakeholderGroup] = useState('Faculty & BoS');
  const [ncrfHours, setNcrfHours] = useState('45');
  const [saving, setSaving] = useState(false);

  // Quick NcRF calculator widget
  const [lectureH, setLectureH] = useState(30);
  const [tutorialH, setTutorialH] = useState(15);
  const [labH, setLabH] = useState(0);
  const [selfStudyH, setSelfStudyH] = useState(15);

  const ncrfPreview = useMemo(
    () => calculateNcRFCredits(lectureH, tutorialH, labH, selfStudyH),
    [lectureH, tutorialH, labH, selfStudyH]
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getC1Records(profile?.college_id || undefined);
      setRecords(data);
      const matrixCourses = getStorageData<unknown[]>(
        'c1_articulation_matrix',
        [],
        profile?.college_id || undefined
      );
      setArticulationCount(Array.isArray(matrixCourses) ? matrixCourses.length : 0);
    } finally {
      setLoading(false);
    }
  }, [profile?.college_id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const score = useMemo(
    () => computeC1Score(records, articulationCount),
    [records, articulationCount]
  );

  const canWrite = profile ? profile.role !== 'student' && profile.role !== 'auditor' : false;
  const canDelete = profile ? isFacultyManagerRole(profile.role) : false;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !canWrite) return;
    setSaving(true);
    try {
      await addC1Record(
        {
          category,
          title: title.trim(),
          code: code.trim() || undefined,
          description: description.trim() || undefined,
          stakeholder_group: category === 'dissemination' ? stakeholderGroup : undefined,
          ncrf_hours: category === 'curriculum_gap' ? Number(ncrfHours || 0) : 0,
          status: 'verified',
        },
        profile?.college_id || undefined
      );
      setTitle('');
      setCode('');
      setDescription('');
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!canDelete) return;
    await deleteC1Record(id, profile?.college_id || undefined);
    await loadData();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-600">
            <Compass className="w-4 h-4" />
            NBA GAPC V4.0 • Criterion 1
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">
            Outcome-Based Curriculum (120 Marks)
          </h1>
          <p className="text-sm text-slate-500">
            Vision, Mission, PEOs, Stakeholder Dissemination, NcRF Credit Architecture &amp; Course Articulation Matrix.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/courses"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            <BookOpen className="w-4 h-4 text-indigo-600" />
            Courses &amp; Credits
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <div className="bg-indigo-50 border border-indigo-200 rounded-xl px-4 py-2 text-right">
            <div className="text-[11px] font-medium text-indigo-600">C1 Live Score</div>
            <div className="text-xl font-bold text-indigo-900">
              {score.totalScore} <span className="text-xs font-normal text-indigo-600">/ 120</span>
            </div>
          </div>
        </div>
      </div>

      {/* Criterion Sign-off Approval Panel */}
      <CriterionApprovalPanel
        criterionNo={1}
        criterionTitle="Outcome-Based Curriculum"
        currentScore={score.totalScore}
        maxMarks={120}
      />

      {/* Sub-criteria Breakdown */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: '1.1 Vision, Mission & PEOs', value: score.subCriteria.c11_vision_peo, max: 30 },
          { label: '1.2 Stakeholder Dissemination', value: score.subCriteria.c12_dissemination, max: 20 },
          { label: '1.3 Curriculum & NcRF Credits', value: score.subCriteria.c13_curriculum_ncrf, max: 35 },
          { label: '1.4 Course Articulation Matrix', value: score.subCriteria.c14_articulation, max: 35 },
        ].map((card) => (
          <div key={card.label} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <p className="text-xs font-medium text-slate-500">{card.label}</p>
            <p className="text-xl font-bold text-slate-900 mt-1">
              {card.value} <span className="text-xs font-normal text-slate-400">/ {card.max}</span>
            </p>
            <div className="w-full h-1.5 bg-slate-100 rounded-full mt-2 overflow-hidden">
              <div
                className="h-full bg-indigo-600 rounded-full"
                style={{ width: `${Math.min(100, (card.value / card.max) * 100)}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* NcRF Credit Calculator + Add C1 Evidence */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <Calculator className="w-4 h-4 text-indigo-600" />
            <h2 className="text-sm font-semibold text-slate-900">
              NcRF Credit Equivalence Calculator
            </h2>
          </div>
          <p className="text-xs text-slate-500">
            GAPC V4.0 Formula: <code className="bg-slate-100 px-1 rounded">Credits = Total Learning Hours / 30</code>
          </p>
          <div className="grid grid-cols-2 gap-3 text-xs">
            {[
              { label: 'Lecture Hours', val: lectureH, set: setLectureH },
              { label: 'Tutorial Hours', val: tutorialH, set: setTutorialH },
              { label: 'Lab / Studio Hours', val: labH, set: setLabH },
              { label: 'Self-Study Hours', val: selfStudyH, set: setSelfStudyH },
            ].map((f) => (
              <label key={f.label} className="space-y-1">
                <span className="text-slate-600 font-medium">{f.label}</span>
                <input
                  type="number"
                  min={0}
                  value={f.val}
                  onChange={(e) => f.set(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-slate-900"
                />
              </label>
            ))}
          </div>
          <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-3 flex items-center justify-between">
            <div className="text-xs text-indigo-700">
              Total Hours: <span className="font-bold">{ncrfPreview.totalHours}h</span>
            </div>
            <div className="text-sm font-bold text-indigo-900">
              {ncrfPreview.credits} NcRF Credits
            </div>
          </div>
        </div>

        {/* Add Curriculum Record Form */}
        <form
          onSubmit={handleAdd}
          className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Layers className="w-4 h-4 text-indigo-600" />
              Record Vision / PEO / Dissemination / Curriculum Gap Evidence
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label className="space-y-1">
              <span className="font-medium text-slate-600">Sub-Criterion Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as C1Category)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="font-medium text-slate-600">Code / Reference ID</span>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g., PEO-1, VIS-DEPT, GAP-2025"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </label>

            <label className="space-y-1 sm:col-span-2">
              <span className="font-medium text-slate-600">Statement / Title *</span>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Graduates will demonstrate core software engineering leadership..."
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </label>

            {category === 'dissemination' && (
              <label className="space-y-1">
                <span className="font-medium text-slate-600">Stakeholder Group</span>
                <input
                  type="text"
                  value={stakeholderGroup}
                  onChange={(e) => setStakeholderGroup(e.target.value)}
                  placeholder="Students / Parents / Alumni / Industry"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </label>
            )}

            {category === 'curriculum_gap' && (
              <label className="space-y-1">
                <span className="font-medium text-slate-600">Additional Learning Hours (NcRF)</span>
                <input
                  type="number"
                  min={0}
                  value={ncrfHours}
                  onChange={(e) => setNcrfHours(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </label>
            )}

            <label className="space-y-1 sm:col-span-2">
              <span className="font-medium text-slate-600">Justification / Mapping Summary</span>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Mission correlation M1–M3, BoS approval date, or gap bridging action..."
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
              {saving ? 'Saving...' : 'Add C1 Evidence Record'}
            </button>
          </div>
        </form>
      </div>

      {/* Recorded C1 Evidence Table */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">
            Institutional C1 Records ({records.length})
          </h2>
          <span className="text-xs text-slate-500">Strict institution-isolated persistence</span>
        </div>

        {loading ? (
          <div className="p-6 text-xs text-slate-500">Loading Criterion 1 records...</div>
        ) : records.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No Criterion 1 evidence recorded for this institution yet. Add Vision/Mission, PEOs, Dissemination, or Curriculum Gap items above to score C1 (0 / 120 Marks).
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Category</th>
                  <th className="px-4 py-2.5 font-semibold">Code</th>
                  <th className="px-4 py-2.5 font-semibold">Statement / Title</th>
                  <th className="px-4 py-2.5 font-semibold">Details</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {records.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-medium text-indigo-700">
                      {CATEGORY_LABELS[row.category]}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-slate-700">{row.code || '—'}</td>
                    <td className="px-4 py-2.5 font-medium text-slate-900">{row.title}</td>
                    <td className="px-4 py-2.5 text-slate-600">
                      {row.stakeholder_group && <span className="mr-2">Group: {row.stakeholder_group}</span>}
                      {row.ncrf_hours ? (
                        <span className="mr-2">
                          {row.ncrf_hours}h ({row.ncrf_credits} Cr)
                        </span>
                      ) : null}
                      {row.description || ''}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <CheckCircle2 className="w-3 h-3" />
                        {row.status}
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
        criterionNo={1}
        criterionTitle="Outcome-Based Curriculum"
        totalScore={score.totalScore}
        maxMarks={120}
        subCriteriaSummary={[
          { code: '1.1', title: 'Vision, Mission & PEOs', earned: score.subCriteria.c11_vision_peo, max: 30 },
          { code: '1.2', title: 'Stakeholder Dissemination', earned: score.subCriteria.c12_dissemination, max: 20 },
          { code: '1.3', title: 'Curriculum & NcRF Credits', earned: score.subCriteria.c13_curriculum_ncrf, max: 35 },
          { code: '1.4', title: 'Course Articulation Matrix', earned: score.subCriteria.c14_articulation, max: 35 },
        ]}
        records={records}
        recordColumns={[
          { key: 'category', label: 'Category' },
          { key: 'code', label: 'Code' },
          { key: 'title', label: 'Title' },
          { key: 'stakeholder_group', label: 'Stakeholders' },
          { key: 'ncrf_hours', label: 'NcRF Hours' },
          { key: 'status', label: 'Status' },
        ]}
        importFields={[
          { key: 'category', label: 'Category (vision_mission|peo_statement|dissemination|curriculum_gap)', required: true, example: 'peo_statement' },
          { key: 'title', label: 'Statement / Title', required: true, example: 'Graduates apply engineering principles in industry' },
          { key: 'code', label: 'Code', example: 'PEO-1' },
          { key: 'stakeholder_group', label: 'Stakeholder Group', example: 'Faculty, Alumni & Industry' },
          { key: 'ncrf_hours', label: 'NcRF Learning Hours', example: '45' },
          { key: 'description', label: 'Description', example: 'Approved by BoS 2025-26' },
        ]}
        onImportRows={async (rows) => {
          let imported = 0;
          let failed = 0;
          const errors: string[] = [];
          for (const row of rows) {
            if (!row.title) {
              failed++;
              errors.push('Missing mandatory "title" value');
              continue;
            }
            await addC1Record(
              {
                category: (['vision_mission', 'peo_statement', 'dissemination', 'curriculum_gap'].includes(String(row.category))
                  ? String(row.category)
                  : 'peo_statement') as C1Category,
                title: String(row.title).trim(),
                code: row.code ? String(row.code).trim() : undefined,
                description: row.description ? String(row.description).trim() : undefined,
                stakeholder_group: row.stakeholder_group ? String(row.stakeholder_group).trim() : undefined,
                ncrf_hours: Number(row.ncrf_hours || 0),
                status: 'pending',
              },
              profile?.college_id || undefined
            );
            imported++;
          }
          return { imported, failed, errors };
        }}
        onRefresh={loadData}
      />

      {/* Table 1.4.2.1 Course Articulation Matrix */}
      <CourseArticulationMatrix />
    </div>
  );
}
