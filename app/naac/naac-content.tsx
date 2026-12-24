'use client';

import React, { useState, useCallback, useMemo } from 'react';
import {
  Award,
  Sliders,
  FileSpreadsheet,
  FileText,
  RefreshCw,
  CheckCircle2,
  Plus,
  Sparkles,
  BookOpenCheck,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { canApproveCriterion } from '@/lib/criterion-approvals';
import { normalizeRole } from '@/lib/roles';
import {
  NAACCriterionNo,
  NAACInstitutionCategory,
  NAACMetricDefinition,
  NAACMetricType,
  NAACResponseStatus,
  NAAC_CATEGORY_PROFILES,
  NAAC_CRITERIA_TITLES,
  computeMetricGradePoint,
  computeNAACScorecard,
  createNAACReportSnapshot,
  exportNAACToExcel,
  exportNAACToWord,
  getNAACMetricDefinitions,
  getNAACMetricResponses,
  getNAACReports,
  populateNAACMetricsFromCentralMasters,
  saveCustomNAACMetric,
  saveNAACFrameworkConfig,
  toggleNAACMetricEnabled,
  upsertNAACMetricResponse,
} from '@/lib/naac-framework-engine';

export function NAACContent() {
  const { profile } = useAuth();
  const role = normalizeRole(profile?.role);
  const canConfigure = canApproveCriterion(role);
  const canEditResponses = role !== 'student' && role !== 'auditor';
  const collegeId = profile?.college_id || undefined;

  const [academicYear, setAcademicYear] = useState('2025-26');
  const [selectedCriterion, setSelectedCriterion] = useState<NAACCriterionNo | 'all'>('all');
  const [activeTab, setActiveTab] = useState<'workspace' | 'configure' | 'reports'>('workspace');
  const [version, setVersion] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Custom metric form state
  const [customCrit, setCustomCrit] = useState<NAACCriterionNo>(1);
  const [customCode, setCustomCode] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [customType, setCustomType] = useState<NAACMetricType>('QnM');
  const [customWeight, setCustomWeight] = useState('20');
  const [customBench, setCustomBench] = useState('100');

  // Report generation state
  const [repType, setRepType] = useState<'IIQA' | 'SSR' | 'AQAR' | 'DVV'>('SSR');
  const [repTitle, setRepTitle] = useState('');

  const refresh = useCallback(() => setVersion((v) => v + 1), []);

  const scorecard = useMemo(
    () => computeNAACScorecard(academicYear, collegeId),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [academicYear, collegeId, version]
  );

  const metricDefs = useMemo(
    () => getNAACMetricDefinitions(collegeId),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [collegeId, version]
  );

  const responsesMap = useMemo(() => {
    const resps = getNAACMetricResponses(academicYear, collegeId);
    return new Map(resps.map((r) => [r.metric_code, r]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [academicYear, collegeId, version]);

  const reports = useMemo(
    () => getNAACReports(collegeId),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [collegeId, version]
  );

  const handleCategoryChange = (category: NAACInstitutionCategory) => {
    setError(null);
    const res = saveNAACFrameworkConfig({ institution_category: category }, role, collegeId);
    if (!res.success) {
      setError(res.error || 'Permission denied');
      return;
    }
    setFeedback(`Switched NAAC profile to "${NAAC_CATEGORY_PROFILES[category].label}".`);
    refresh();
  };

  const handleWeightChange = (criterionNo: NAACCriterionNo, value: number) => {
    setError(null);
    const nextWeights = {
      ...scorecard.config.criterion_weights,
      [criterionNo]: Math.max(0, value),
    };
    const res = saveNAACFrameworkConfig({ criterion_weights: nextWeights }, role, collegeId);
    if (!res.success) setError(res.error || 'Permission denied');
    else refresh();
  };

  const handleSaveResponse = (
    def: NAACMetricDefinition,
    numericValue: number,
    gradeLevel: 0 | 1 | 2 | 3 | 4,
    narrative: string,
    status: NAACResponseStatus
  ) => {
    if (!canEditResponses) return;
    upsertNAACMetricResponse(
      {
        metric_code: def.metric_code,
        academic_year: academicYear,
        numeric_value: numericValue,
        grade_level: gradeLevel,
        qualitative_narrative: narrative,
        status,
        verified_by: status === 'verified' ? profile?.full_name || 'Coordinator' : undefined,
      },
      collegeId
    );
    setFeedback(`Saved NAAC metric ${def.metric_code}.`);
    refresh();
  };

  const handlePopulateFromCentral = () => {
    if (!canEditResponses) return;
    const count = populateNAACMetricsFromCentralMasters(academicYear, collegeId);
    setFeedback(
      count > 0
        ? `Populated ${count} NAAC QnM metrics from Central Masters without altering NBA calculations.`
        : 'No Central Master records found to import.'
    );
    refresh();
  };

  const handleAddCustomMetric = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customCode.trim() || !customTitle.trim()) return;
    setError(null);
    const res = saveCustomNAACMetric(
      {
        criterion_no: customCrit,
        key_indicator_code: `${customCrit}.9`,
        key_indicator_name: 'Custom Institutional Indicator',
        metric_code: customCode.trim(),
        metric_title: customTitle.trim(),
        metric_type: customType,
        weightage_marks: Number(customWeight || 10),
        benchmark_value: Number(customBench || 100),
        unit: customType === 'QlM' ? 'GP' : '%',
        is_enabled: true,
      },
      role,
      collegeId
    );
    if (!res.success) {
      setError(res.error || 'Could not add custom metric');
      return;
    }
    setCustomCode('');
    setCustomTitle('');
    setFeedback(`Added custom NAAC metric ${customCode.trim()}.`);
    refresh();
  };

  const handleCreateReport = (e: React.FormEvent) => {
    e.preventDefault();
    const rec = createNAACReportSnapshot(
      repType,
      repTitle || `NAAC ${repType} (${academicYear})`,
      academicYear,
      profile?.full_name || 'Coordinator',
      collegeId
    );
    setRepTitle('');
    setFeedback(
      `Snapshot "${rec.title}" captured (CGPA ${rec.cgpa_snapshot.toFixed(2)} • Grade ${rec.letter_grade_snapshot}).`
    );
    refresh();
  };

  const visibleDefs = metricDefs.filter(
    (d) => d.is_enabled && (selectedCriterion === 'all' || d.criterion_no === selectedCriterion)
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-teal-700">
            <Award className="w-4 h-4" />
            Phase 6 • Independent Configurable Accreditation Framework
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">
            NAAC Accreditation &amp; CGPA Engine (RAF 7 Criteria)
          </h1>
          <p className="text-sm text-slate-500">
            Configurable NAAC Institutional Profile (0.00–4.00 CGPA, QnM/QlM Weightage, IIQA/SSR/AQAR &amp; DVV) decoupled from NBA scoring logic.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={academicYear}
            onChange={(e) => setAcademicYear(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white font-medium"
          >
            <option value="2025-26">2025-26</option>
            <option value="2024-25">2024-25</option>
            <option value="2023-24">2023-24</option>
          </select>

          <button
            type="button"
            disabled={!canEditResponses}
            onClick={handlePopulateFromCentral}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-teal-300 bg-teal-50 text-teal-800 hover:bg-teal-100 disabled:opacity-50"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Sync QnM from Central Masters
          </button>

          <button
            type="button"
            onClick={() => exportNAACToWord(academicYear, collegeId)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            <FileText className="w-3.5 h-3.5 text-blue-600" />
            Word (.doc)
          </button>

          <button
            type="button"
            onClick={() => exportNAACToExcel(academicYear, collegeId)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-teal-700 text-white hover:bg-teal-800"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Excel (.xlsx)
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl px-4 py-2.5 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}
      {feedback && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl px-4 py-2.5 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {feedback}
        </div>
      )}

      {/* NAAC CGPA Scorecard KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <div className="text-xs font-medium text-slate-500">Institutional CGPA</div>
          <p className="text-2xl font-extrabold text-teal-800 mt-1">
            {scorecard.institutionalCGPA.toFixed(2)}{' '}
            <span className="text-xs font-normal text-slate-400">/ {scorecard.config.max_cgpa.toFixed(2)}</span>
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {NAAC_CATEGORY_PROFILES[scorecard.config.institution_category].label}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <div className="text-xs font-medium text-slate-500">NAAC Grade Prediction</div>
          <p className="text-2xl font-extrabold text-slate-900 mt-1">
            Grade {scorecard.letterGrade}
          </p>
          <p className="text-xs font-semibold text-teal-700 mt-1">{scorecard.accreditationStatus}</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <div className="text-xs font-medium text-slate-500">Metrics Completed</div>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {scorecard.completedMetricsCount}{' '}
            <span className="text-xs font-normal text-slate-400">/ {scorecard.totalEnabledMetricsCount}</span>
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            DVV Clarifications: {scorecard.dvvClarificationCount}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <div className="text-xs font-medium text-slate-500">QnM / QlM Weightage Split</div>
          <p className="text-xl font-bold text-slate-900 mt-1">
            {scorecard.qnmScoreSharePercent}% QnM / {scorecard.qlmScoreSharePercent}% QlM
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            Configured Total Weight: {scorecard.totalConfiguredWeight}
          </p>
        </div>
      </div>

      {/* 7-Criterion GPA Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
        {scorecard.criteriaSummaries.map((c) => (
          <button
            key={c.criterion_no}
            type="button"
            onClick={() => {
              setSelectedCriterion(c.criterion_no);
              setActiveTab('workspace');
            }}
            className={`text-left p-3 rounded-xl border transition-colors ${
              selectedCriterion === c.criterion_no
                ? 'border-teal-600 bg-teal-50/70'
                : 'border-slate-200 bg-white hover:border-teal-300'
            }`}
          >
            <div className="text-[11px] font-bold text-teal-700">
              C{c.criterion_no} (Wt {c.configuredWeight})
            </div>
            <div className="text-lg font-extrabold text-slate-900 mt-0.5">
              {c.criterionGPA.toFixed(2)}
            </div>
            <div className="text-[11px] text-slate-500 truncate" title={c.title}>
              {c.title}
            </div>
          </button>
        ))}
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {[
          { id: 'workspace', label: '7-Criteria QnM & QlM Metrics', icon: BookOpenCheck },
          { id: 'configure', label: 'Framework & Weights Configurator', icon: Sliders },
          { id: 'reports', label: 'IIQA / SSR / AQAR / DVV Reports', icon: Sparkles },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id as any)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold ${
                activeTab === t.id
                  ? 'bg-teal-700 text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: WORKSPACE */}
      {activeTab === 'workspace' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedCriterion('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                selectedCriterion === 'all'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              All Criteria ({metricDefs.filter((d) => d.is_enabled).length})
            </button>
            {([1, 2, 3, 4, 5, 6, 7] as NAACCriterionNo[]).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setSelectedCriterion(c)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                  selectedCriterion === c
                    ? 'bg-teal-700 text-white border-teal-700'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                C{c}: {NAAC_CRITERIA_TITLES[c].split(' ')[0]}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            {visibleDefs.map((def) => {
              const existing = responsesMap.get(def.metric_code);
              const numVal = existing?.numeric_value ?? 0;
              const gpVal = existing?.grade_level ?? 0;
              const computedGP = existing
                ? computeMetricGradePoint(def, numVal, gpVal)
                : 0;
              return (
                <MetricEditorCard
                  key={`${def.metric_code}-${academicYear}-${version}`}
                  def={def}
                  initialNumeric={numVal}
                  initialGrade={gpVal}
                  initialNarrative={existing?.qualitative_narrative || ''}
                  initialStatus={existing?.status || 'draft'}
                  computedGP={computedGP}
                  canEdit={canEditResponses}
                  canVerify={canConfigure}
                  onSave={(n, g, nar, st) => handleSaveResponse(def, n, g, nar, st)}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: FRAMEWORK CONFIGURATOR */}
      {activeTab === 'configure' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Institution Category &amp; 7-Criterion Weightage Matrix
            </h2>
            <div className="space-y-2 text-xs">
              <label className="block font-medium text-slate-600">Institution Profile</label>
              <select
                disabled={!canConfigure}
                value={scorecard.config.institution_category}
                onChange={(e) => handleCategoryChange(e.target.value as NAACInstitutionCategory)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white disabled:opacity-50"
              >
                {Object.entries(NAAC_CATEGORY_PROFILES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2 text-xs pt-2">
              {([1, 2, 3, 4, 5, 6, 7] as NAACCriterionNo[]).map((c) => (
                <div key={c} className="flex items-center justify-between gap-3 py-1 border-b border-slate-100">
                  <span className="text-slate-700 font-medium">
                    C{c}: {NAAC_CRITERIA_TITLES[c]}
                  </span>
                  <input
                    type="number"
                    min={0}
                    disabled={!canConfigure}
                    value={scorecard.config.criterion_weights[c] ?? 0}
                    onChange={(e) => handleWeightChange(c, Number(e.target.value || 0))}
                    className="w-24 px-2.5 py-1 border border-slate-200 rounded text-right font-semibold"
                  />
                </div>
              ))}
              <div className="flex justify-between pt-2 font-bold text-slate-900">
                <span>Total Configured Weight</span>
                <span>{scorecard.totalConfiguredWeight}</span>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <form
              onSubmit={handleAddCustomMetric}
              className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3 text-xs"
            >
              <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <Plus className="w-4 h-4 text-teal-700" />
                Add Custom NAAC Metric (QnM / QlM)
              </h2>
              <div className="grid grid-cols-2 gap-2.5">
                <select
                  value={customCrit}
                  onChange={(e) => setCustomCrit(Number(e.target.value) as NAACCriterionNo)}
                  className="px-2.5 py-2 border rounded-lg bg-white"
                >
                  {([1, 2, 3, 4, 5, 6, 7] as NAACCriterionNo[]).map((c) => (
                    <option key={c} value={c}>
                      Criterion {c}
                    </option>
                  ))}
                </select>
                <select
                  value={customType}
                  onChange={(e) => setCustomType(e.target.value as NAACMetricType)}
                  className="px-2.5 py-2 border rounded-lg bg-white"
                >
                  <option value="QnM">QnM (Quantitative)</option>
                  <option value="QlM">QlM (Qualitative)</option>
                </select>
                <input
                  type="text"
                  required
                  value={customCode}
                  onChange={(e) => setCustomCode(e.target.value)}
                  placeholder="Metric Code (e.g. 7.1.9)"
                  className="px-2.5 py-2 border rounded-lg"
                />
                <input
                  type="number"
                  min={1}
                  value={customWeight}
                  onChange={(e) => setCustomWeight(e.target.value)}
                  placeholder="Weightage Marks"
                  className="px-2.5 py-2 border rounded-lg"
                />
                <input
                  type="text"
                  required
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="Metric Title / Indicator Statement *"
                  className="col-span-2 px-2.5 py-2 border rounded-lg"
                />
                <input
                  type="number"
                  min={1}
                  value={customBench}
                  onChange={(e) => setCustomBench(e.target.value)}
                  placeholder="Benchmark (4 for QlM)"
                  className="px-2.5 py-2 border rounded-lg"
                />
                <button
                  type="submit"
                  disabled={!canConfigure}
                  className="px-3 py-2 rounded-lg bg-teal-700 text-white font-semibold hover:bg-teal-800 disabled:opacity-50"
                >
                  Save Custom Metric
                </button>
              </div>
            </form>

            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-2 max-h-72 overflow-y-auto text-xs">
              <h3 className="font-semibold text-slate-900">Enable / Disable Metric Catalog</h3>
              {metricDefs.map((m) => (
                <label key={m.metric_code} className="flex items-center justify-between py-1 border-b border-slate-100">
                  <span>
                    <strong className="text-teal-700">{m.metric_code}</strong> ({m.metric_type}) — {m.metric_title}
                  </span>
                  <input
                    type="checkbox"
                    disabled={!canConfigure}
                    checked={m.is_enabled}
                    onChange={(e) => {
                      const res = toggleNAACMetricEnabled(m.metric_code, e.target.checked, role, collegeId);
                      if (res.success) refresh();
                    }}
                  />
                </label>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: REPORTS */}
      {activeTab === 'reports' && (
        <div className="space-y-4">
          <form
            onSubmit={handleCreateReport}
            className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm flex flex-wrap items-end gap-3 text-xs"
          >
            <label className="space-y-1">
              <span className="font-medium text-slate-600">NAAC Filing Type</span>
              <select
                value={repType}
                onChange={(e) => setRepType(e.target.value as any)}
                className="block px-3 py-2 border rounded-lg bg-white"
              >
                <option value="IIQA">IIQA (Institutional Eligibility)</option>
                <option value="SSR">SSR (Self Study Report)</option>
                <option value="AQAR">AQAR (Annual Quality Assurance)</option>
                <option value="DVV">DVV Clarification Pack</option>
              </select>
            </label>
            <label className="flex-1 min-w-[220px] space-y-1">
              <span className="font-medium text-slate-600">Report Title</span>
              <input
                type="text"
                value={repTitle}
                onChange={(e) => setRepTitle(e.target.value)}
                placeholder={`NAAC ${repType} Cycle ${academicYear}`}
                className="w-full px-3 py-2 border rounded-lg"
              />
            </label>
            <button
              type="submit"
              disabled={!canEditResponses}
              className="px-4 py-2 rounded-lg bg-teal-700 text-white font-semibold hover:bg-teal-800 disabled:opacity-50"
            >
              Capture CGPA Report Snapshot
            </button>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
            {reports.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No NAAC IIQA / SSR / AQAR snapshots captured yet.
              </div>
            ) : (
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 border-b">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Type</th>
                    <th className="px-4 py-2.5 font-semibold">Title</th>
                    <th className="px-4 py-2.5 font-semibold">CGPA / Grade</th>
                    <th className="px-4 py-2.5 font-semibold">Status</th>
                    <th className="px-4 py-2.5 font-semibold">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {reports.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-2.5 font-bold text-teal-700">{r.report_type}</td>
                      <td className="px-4 py-2.5 font-medium text-slate-900">{r.title}</td>
                      <td className="px-4 py-2.5 font-semibold">
                        {r.cgpa_snapshot.toFixed(2)} / 4.00 (Grade {r.letter_grade_snapshot})
                      </td>
                      <td className="px-4 py-2.5">{r.accreditation_status}</td>
                      <td className="px-4 py-2.5 text-slate-500">
                        {new Date(r.created_at).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function MetricEditorCard({
  def,
  initialNumeric,
  initialGrade,
  initialNarrative,
  initialStatus,
  computedGP,
  canEdit,
  canVerify,
  onSave,
}: {
  def: NAACMetricDefinition;
  initialNumeric: number;
  initialGrade: 0 | 1 | 2 | 3 | 4;
  initialNarrative: string;
  initialStatus: NAACResponseStatus;
  computedGP: number;
  canEdit: boolean;
  canVerify: boolean;
  onSave: (n: number, g: 0 | 1 | 2 | 3 | 4, narrative: string, status: NAACResponseStatus) => void;
}) {
  const [numeric, setNumeric] = useState(String(initialNumeric));
  const [grade, setGrade] = useState<0 | 1 | 2 | 3 | 4>(initialGrade);
  const [narrative, setNarrative] = useState(initialNarrative);
  const [status, setStatus] = useState<NAACResponseStatus>(initialStatus);

  const wordCount = narrative.trim() ? narrative.trim().split(/\s+/).length : 0;

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200 text-xs font-bold">
              {def.metric_code}
            </span>
            <span
              className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                def.metric_type === 'QnM'
                  ? 'bg-blue-50 text-blue-700 border border-blue-200'
                  : 'bg-purple-50 text-purple-700 border border-purple-200'
              }`}
            >
              {def.metric_type} • Weight {def.weightage_marks}
            </span>
            <span className="text-xs text-slate-500">KI {def.key_indicator_code}: {def.key_indicator_name}</span>
          </div>
          <p className="text-sm font-semibold text-slate-900 mt-1">{def.metric_title}</p>
        </div>

        <div className="text-right text-xs">
          <div className="font-bold text-teal-800">GP: {computedGP.toFixed(2)} / 4.00</div>
          <div className="text-[11px] text-slate-500 capitalize">Status: {status.replace('_', ' ')}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs items-end">
        {def.metric_type === 'QnM' ? (
          <label className="space-y-1">
            <span className="font-medium text-slate-600">
              Quantitative Value ({def.unit} • Benchmark {def.benchmark_value})
            </span>
            <input
              type="number"
              step="0.01"
              min={0}
              disabled={!canEdit}
              value={numeric}
              onChange={(e) => setNumeric(e.target.value)}
              className="w-full px-3 py-1.5 border border-slate-200 rounded-lg"
            />
          </label>
        ) : (
          <label className="space-y-1">
            <span className="font-medium text-slate-600">Qualitative Rubric Grade (0–4 GP)</span>
            <select
              disabled={!canEdit}
              value={grade}
              onChange={(e) => setGrade(Number(e.target.value) as 0 | 1 | 2 | 3 | 4)}
              className="w-full px-3 py-1.5 border border-slate-200 rounded-lg bg-white"
            >
              <option value={0}>0 — Not Implemented</option>
              <option value={1}>1 — Basic Documentation</option>
              <option value={2}>2 — Functional Implementation</option>
              <option value={3}>3 — Verified Institutional Practice</option>
              <option value={4}>4 — Exemplary / Benchmark Standard</option>
            </select>
          </label>
        )}

        <label className="md:col-span-2 space-y-1">
          <span className="font-medium text-slate-600">
            Narrative / DVV Justification ({wordCount} / 500 words)
          </span>
          <input
            type="text"
            disabled={!canEdit}
            value={narrative}
            onChange={(e) => setNarrative(e.target.value)}
            placeholder="Document process, evidence links, or DVV response..."
            className="w-full px-3 py-1.5 border border-slate-200 rounded-lg"
          />
        </label>

        <div className="flex items-center gap-2">
          <select
            disabled={!canEdit}
            value={status}
            onChange={(e) => setStatus(e.target.value as NAACResponseStatus)}
            className="flex-1 px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
          >
            <option value="draft">Draft</option>
            <option value="submitted">Submitted</option>
            {canVerify && <option value="verified">Verified</option>}
            {canVerify && <option value="dvv_clarification">DVV Clarification</option>}
          </select>
          <button
            type="button"
            disabled={!canEdit}
            onClick={() => onSave(Number(numeric || 0), grade, narrative, status)}
            className="px-3 py-1.5 rounded-lg bg-slate-900 text-white font-semibold hover:bg-slate-800 disabled:opacity-50"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
