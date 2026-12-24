'use client';

import React, { useEffect, useState, useMemo, useCallback } from 'react';
import {
  Presentation,
  Plus,
  Trash2,
  CalendarCheck,
  Sparkles,
  Users,
  FolderGit2,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { isFacultyManagerRole } from '@/lib/roles';
import {
  C2Category,
  C2PedagogyRecord,
  getC2Records,
  addC2Record,
  deleteC2Record,
  computeC2Score,
} from '@/lib/c1-c2-c3-data';
import { CriterionApprovalPanel } from '@/components/criterion-approval-panel';
import { CriterionWorkflowHub } from '@/components/criterion-workflow-hub';

const C2_CATEGORY_LABELS: Record<C2Category, string> = {
  academic_calendar: '2.1 Academic Calendar Adherence',
  pedagogical_initiative: '2.2 Pedagogical & ICT / LMS Initiative',
  learner_support: '2.3 Weak & Advanced Learner Support',
  student_project: '2.4 Student Projects & Experiential Learning',
};

export function Criterion2Content() {
  const { profile } = useAuth();
  const [records, setRecords] = useState<C2PedagogyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [category, setCategory] = useState<C2Category>('pedagogical_initiative');
  const [title, setTitle] = useState('');
  const [courseCode, setCourseCode] = useState('');
  const [targetGroup, setTargetGroup] = useState('All Semesters');
  const [ictTool, setIctTool] = useState('Moodle LMS / Virtual Labs');
  const [participantsCount, setParticipantsCount] = useState('60');
  const [adherencePercent, setAdherencePercent] = useState('96');
  const [impactMetric, setImpactMetric] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getC2Records(profile?.college_id || undefined);
      setRecords(data);
    } finally {
      setLoading(false);
    }
  }, [profile?.college_id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const score = useMemo(() => computeC2Score(records), [records]);

  const canWrite = profile ? profile.role !== 'student' && profile.role !== 'auditor' : false;
  const canDelete = profile ? isFacultyManagerRole(profile.role) : false;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !canWrite) return;
    setSaving(true);
    try {
      await addC2Record(
        {
          category,
          title: title.trim(),
          course_code: courseCode.trim() || undefined,
          academic_year: '2025-26',
          target_group: targetGroup.trim() || undefined,
          ict_tool: ictTool.trim() || undefined,
          participants_count: Number(participantsCount || 0),
          adherence_percent: Number(adherencePercent || 0),
          impact_metric: impactMetric.trim() || undefined,
        },
        profile?.college_id || undefined
      );
      setTitle('');
      setCourseCode('');
      setImpactMetric('');
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!canDelete) return;
    await deleteC2Record(id, profile?.college_id || undefined);
    await loadData();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-600">
            <Presentation className="w-4 h-4" />
            NBA GAPC V4.0 • Criterion 2
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">
            Outcome-Based Teaching–Learning (120 Marks)
          </h1>
          <p className="text-sm text-slate-500">
            Academic Calendar Adherence, Pedagogical &amp; ICT Innovations, Weak/Advanced Learner Support &amp; Student Projects.
          </p>
        </div>

        <div className="bg-indigo-50 border border-indigo-200 rounded-xl px-4 py-2 text-right">
          <div className="text-[11px] font-medium text-indigo-600">C2 Live Score</div>
          <div className="text-xl font-bold text-indigo-900">
            {score.totalScore} <span className="text-xs font-normal text-indigo-600">/ 120</span>
          </div>
        </div>
      </div>

      <CriterionApprovalPanel
        criterionNo={2}
        criterionTitle="Outcome-Based Teaching–Learning"
        currentScore={score.totalScore}
        maxMarks={120}
      />

      {/* Sub-criteria cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: '2.1 Calendar Adherence',
            val: score.subCriteria.c21_calendar_adherence,
            max: 25,
            icon: CalendarCheck,
          },
          {
            label: '2.2 Pedagogy & ICT / LMS',
            val: score.subCriteria.c22_pedagogy_ict,
            max: 35,
            icon: Sparkles,
          },
          {
            label: '2.3 Learner Support Programs',
            val: score.subCriteria.c23_learner_support,
            max: 30,
            icon: Users,
          },
          {
            label: '2.4 Student Projects & Rubrics',
            val: score.subCriteria.c24_student_projects,
            max: 30,
            icon: FolderGit2,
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

      {/* Add C2 Record Form */}
      <form
        onSubmit={handleAdd}
        className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4"
      >
        <h2 className="text-sm font-semibold text-slate-900">
          Add Teaching–Learning / Pedagogy / Project Record
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <label className="space-y-1">
            <span className="font-medium text-slate-600">Sub-Criterion Category</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as C2Category)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
            >
              {Object.entries(C2_CATEGORY_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 sm:col-span-2">
            <span className="font-medium text-slate-600">Initiative / Delivery Title *</span>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Flipped Classroom & GitHub Classroom Auto-Grading in BCS401"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </label>

          <label className="space-y-1">
            <span className="font-medium text-slate-600">Course Code</span>
            <input
              type="text"
              value={courseCode}
              onChange={(e) => setCourseCode(e.target.value)}
              placeholder="e.g., BCS401"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </label>

          <label className="space-y-1">
            <span className="font-medium text-slate-600">ICT / LMS Tool Used</span>
            <input
              type="text"
              value={ictTool}
              onChange={(e) => setIctTool(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </label>

          <label className="space-y-1">
            <span className="font-medium text-slate-600">Target Group</span>
            <input
              type="text"
              value={targetGroup}
              onChange={(e) => setTargetGroup(e.target.value)}
              placeholder="Weak Learners / Advanced / Batch 2023"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </label>

          <label className="space-y-1">
            <span className="font-medium text-slate-600">Students Impacted</span>
            <input
              type="number"
              min={0}
              value={participantsCount}
              onChange={(e) => setParticipantsCount(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </label>

          <label className="space-y-1">
            <span className="font-medium text-slate-600">Calendar Adherence (%)</span>
            <input
              type="number"
              min={0}
              max={100}
              value={adherencePercent}
              onChange={(e) => setAdherencePercent(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </label>

          <label className="space-y-1">
            <span className="font-medium text-slate-600">Measurable Outcome / Impact</span>
            <input
              type="text"
              value={impactMetric}
              onChange={(e) => setImpactMetric(e.target.value)}
              placeholder="e.g., +14% pass rate / 98% rubric completion"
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
            {saving ? 'Saving...' : 'Add C2 Record'}
          </button>
        </div>
      </form>

      {/* Records Table */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">
            Teaching–Learning Evidence Log ({records.length})
          </h2>
        </div>

        {loading ? (
          <div className="p-6 text-xs text-slate-500">Loading Criterion 2 records...</div>
        ) : records.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No Criterion 2 records found for this institution. Add academic calendar adherence, pedagogy initiatives, learner support, or capstone project logs above (0 / 120 Marks).
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Category</th>
                  <th className="px-4 py-2.5 font-semibold">Title &amp; Course</th>
                  <th className="px-4 py-2.5 font-semibold">ICT / Group</th>
                  <th className="px-4 py-2.5 font-semibold">Metrics</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {records.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-medium text-indigo-700">
                      {C2_CATEGORY_LABELS[row.category]}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="font-medium text-slate-900">{row.title}</div>
                      {row.course_code && (
                        <div className="text-[11px] font-mono text-slate-500">{row.course_code}</div>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">
                      <div>{row.ict_tool || '—'}</div>
                      <div className="text-[11px] text-slate-400">{row.target_group || ''}</div>
                    </td>
                    <td className="px-4 py-2.5 text-slate-700">
                      {row.participants_count ? `${row.participants_count} students • ` : ''}
                      {row.category === 'academic_calendar' && row.adherence_percent
                        ? `${row.adherence_percent}% adherence • `
                        : ''}
                      {row.impact_metric || 'Recorded'}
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
        criterionNo={2}
        criterionTitle="Outcome-Based Teaching–Learning"
        totalScore={score.totalScore}
        maxMarks={120}
        subCriteriaSummary={[
          { code: '2.1', title: 'Academic Calendar Adherence', earned: score.subCriteria.c21_calendar_adherence, max: 25 },
          { code: '2.2', title: 'Pedagogy & ICT / LMS', earned: score.subCriteria.c22_pedagogy_ict, max: 35 },
          { code: '2.3', title: 'Learner Support Programs', earned: score.subCriteria.c23_learner_support, max: 30 },
          { code: '2.4', title: 'Student Projects & Rubrics', earned: score.subCriteria.c24_student_projects, max: 30 },
        ]}
        records={records}
        recordColumns={[
          { key: 'category', label: 'Category' },
          { key: 'title', label: 'Title' },
          { key: 'course_code', label: 'Course Code' },
          { key: 'ict_tool', label: 'ICT / Method' },
          { key: 'participants_count', label: 'Participants' },
          { key: 'adherence_percent', label: 'Adherence %' },
        ]}
        importFields={[
          { key: 'category', label: 'Category (academic_calendar|pedagogical_initiative|learner_support|student_project)', required: true, example: 'pedagogical_initiative' },
          { key: 'title', label: 'Initiative / Calendar Title', required: true, example: 'Flipped Classroom with Virtual Lab' },
          { key: 'course_code', label: 'Course Code', example: '21CS51' },
          { key: 'ict_tool', label: 'ICT Tool / LMS', example: 'Moodle LMS' },
          { key: 'participants_count', label: 'Students Covered', example: '64' },
          { key: 'adherence_percent', label: 'Adherence %', example: '96' },
          { key: 'impact_metric', label: 'Outcome Impact', example: '+12% improvement in CIE attainment' },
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
            await addC2Record(
              {
                category: (['academic_calendar', 'pedagogical_initiative', 'learner_support', 'student_project'].includes(String(row.category))
                  ? String(row.category)
                  : 'pedagogical_initiative') as C2Category,
                title: String(row.title).trim(),
                course_code: row.course_code ? String(row.course_code).trim() : undefined,
                academic_year: '2025-26',
                ict_tool: row.ict_tool ? String(row.ict_tool).trim() : undefined,
                participants_count: Number(row.participants_count || 0),
                adherence_percent: Number(row.adherence_percent || 0),
                impact_metric: row.impact_metric ? String(row.impact_metric).trim() : undefined,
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
