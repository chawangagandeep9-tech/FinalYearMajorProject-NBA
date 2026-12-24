'use client';

import * as XLSX from 'xlsx';
import { supabase } from './supabase';
import {
  getStorageData,
  getStorageObject,
  saveStorageData,
  saveStorageObject,
  getActiveInstitutionId,
  getSupabaseCollegeId,
  isSupabaseConfigured,
  withCollegeId,
} from './storage';
import { canApproveCriterion } from './criterion-approvals';
import { normalizeRole } from './roles';

// ─── TYPES ──────────────────────────────────────────────────────────────────

export type NAACInstitutionCategory =
  | 'affiliated_ug'
  | 'affiliated_pg'
  | 'autonomous'
  | 'university';

export type NAACCriterionNo = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type NAACMetricType = 'QnM' | 'QlM';
export type NAACGradeLetter = 'A++' | 'A+' | 'A' | 'B++' | 'B+' | 'B' | 'C' | 'D';
export type NAACResponseStatus = 'draft' | 'submitted' | 'verified' | 'dvv_clarification';

export interface NAACFrameworkConfig {
  id: string;
  college_id?: string;
  framework_code: string;
  framework_name: string;
  institution_category: NAACInstitutionCategory;
  max_cgpa: number;
  criterion_weights: Record<NAACCriterionNo, number>;
  is_active: boolean;
  updated_at: string;
}

export interface NAACMetricDefinition {
  id: string;
  criterion_no: NAACCriterionNo;
  key_indicator_code: string;
  key_indicator_name: string;
  metric_code: string;
  metric_title: string;
  metric_type: NAACMetricType;
  weightage_marks: number;
  benchmark_value: number;
  unit: string;
  is_enabled: boolean;
  is_custom?: boolean;
}

export interface NAACMetricResponse {
  id: string;
  college_id?: string;
  metric_code: string;
  academic_year: string;
  criterion_no: NAACCriterionNo;
  metric_type: NAACMetricType;
  numeric_value: number;
  grade_level: 0 | 1 | 2 | 3 | 4;
  qualitative_narrative?: string;
  calculated_gp: number;
  weighted_points: number;
  evidence_urls: string[];
  status: NAACResponseStatus;
  verified_by?: string;
  dvv_remarks?: string;
  updated_at: string;
}

export interface NAACCriterionScoreSummary {
  criterion_no: NAACCriterionNo;
  title: string;
  configuredWeight: number;
  definedMetricWeight: number;
  weightedGradePointsSum: number;
  criterionGPA: number; // 0.00 - 4.00
  qnmCount: number;
  qlmCount: number;
  completedMetrics: number;
  totalEnabledMetrics: number;
  verifiedMetrics: number;
}

export interface NAACScorecardResult {
  config: NAACFrameworkConfig;
  criteriaSummaries: NAACCriterionScoreSummary[];
  institutionalCGPA: number; // 0.00 - 4.00
  letterGrade: NAACGradeLetter;
  accreditationStatus: 'Accredited' | 'Not Accredited';
  qnmScoreSharePercent: number;
  qlmScoreSharePercent: number;
  totalConfiguredWeight: number;
  dvvClarificationCount: number;
  completedMetricsCount: number;
  totalEnabledMetricsCount: number;
}

export interface NAACReportRecord {
  id: string;
  report_type: 'IIQA' | 'SSR' | 'AQAR' | 'DVV';
  title: string;
  academic_year: string;
  institution_category: NAACInstitutionCategory;
  cgpa_snapshot: number;
  letter_grade_snapshot: NAACGradeLetter;
  accreditation_status: 'Accredited' | 'Not Accredited';
  created_by: string;
  created_at: string;
}

// ─── OFFICIAL NAAC RAF CONFIGURABLE WEIGHT PROFILES ─────────────────────────

export const NAAC_CATEGORY_PROFILES: Record<
  NAACInstitutionCategory,
  { label: string; weights: Record<NAACCriterionNo, number> }
> = {
  affiliated_ug: {
    label: 'Affiliated / Constituent College (UG)',
    weights: { 1: 100, 2: 350, 3: 120, 4: 100, 5: 130, 6: 100, 7: 100 },
  },
  affiliated_pg: {
    label: 'Affiliated / Constituent College (PG)',
    weights: { 1: 100, 2: 350, 3: 120, 4: 100, 5: 130, 6: 100, 7: 100 },
  },
  autonomous: {
    label: 'Autonomous College',
    weights: { 1: 150, 2: 300, 3: 150, 4: 100, 5: 100, 6: 100, 7: 100 },
  },
  university: {
    label: 'University',
    weights: { 1: 150, 2: 200, 3: 250, 4: 100, 5: 100, 6: 100, 7: 100 },
  },
};

export const NAAC_CRITERIA_TITLES: Record<NAACCriterionNo, string> = {
  1: 'Curricular Aspects',
  2: 'Teaching-Learning and Evaluation',
  3: 'Research, Innovations and Extension',
  4: 'Infrastructure and Learning Resources',
  5: 'Student Support and Progression',
  6: 'Governance, Leadership and Management',
  7: 'Institutional Values and Best Practices',
};

export const DEFAULT_NAAC_METRIC_DEFINITIONS: NAACMetricDefinition[] = [
  // Criterion 1: Curricular Aspects
  { id: 'naac-1.1.1', criterion_no: 1, key_indicator_code: '1.1', key_indicator_name: 'Curricular Planning & Implementation', metric_code: '1.1.1', metric_title: 'Effective curriculum planning and delivery through a well-planned documented process', metric_type: 'QlM', weightage_marks: 20, benchmark_value: 4, unit: 'GP', is_enabled: true },
  { id: 'naac-1.2.1', criterion_no: 1, key_indicator_code: '1.2', key_indicator_name: 'Academic Flexibility', metric_code: '1.2.1', metric_title: 'Percentage of Add-on / Certificate / Value-Added programs offered', metric_type: 'QnM', weightage_marks: 30, benchmark_value: 100, unit: '%', is_enabled: true },
  { id: 'naac-1.3.2', criterion_no: 1, key_indicator_code: '1.3', key_indicator_name: 'Curriculum Enrichment', metric_code: '1.3.2', metric_title: 'Percentage of students undertaking project work / field work / internships', metric_type: 'QnM', weightage_marks: 30, benchmark_value: 100, unit: '%', is_enabled: true },
  { id: 'naac-1.4.1', criterion_no: 1, key_indicator_code: '1.4', key_indicator_name: 'Feedback System', metric_code: '1.4.1', metric_title: 'Structured feedback received from students, teachers, employers and alumni for syllabus revision', metric_type: 'QnM', weightage_marks: 20, benchmark_value: 4, unit: 'Stakeholders', is_enabled: true },

  // Criterion 2: Teaching-Learning and Evaluation
  { id: 'naac-2.1.1', criterion_no: 2, key_indicator_code: '2.1', key_indicator_name: 'Student Enrolment & Profile', metric_code: '2.1.1', metric_title: 'Enrolment percentage against sanctioned seats across programs', metric_type: 'QnM', weightage_marks: 60, benchmark_value: 95, unit: '%', is_enabled: true },
  { id: 'naac-2.2.1', criterion_no: 2, key_indicator_code: '2.2', key_indicator_name: 'Student-Teacher Ratio', metric_code: '2.2.1', metric_title: 'Student - Full time Teacher ratio satisfaction (Benchmark <= 20:1)', metric_type: 'QnM', weightage_marks: 60, benchmark_value: 100, unit: '% Score', is_enabled: true },
  { id: 'naac-2.4.2', criterion_no: 2, key_indicator_code: '2.4', key_indicator_name: 'Teacher Profile & Quality', metric_code: '2.4.2', metric_title: 'Percentage of full-time teachers with Ph.D. / NET / SET / SLET', metric_type: 'QnM', weightage_marks: 80, benchmark_value: 60, unit: '%', is_enabled: true },
  { id: 'naac-2.6.1', criterion_no: 2, key_indicator_code: '2.6', key_indicator_name: 'Student Performance & Outcomes', metric_code: '2.6.1', metric_title: 'Programme Outcomes (POs) and Course Outcomes (COs) attainment & communication methodology', metric_type: 'QlM', weightage_marks: 70, benchmark_value: 4, unit: 'GP', is_enabled: true },
  { id: 'naac-2.7.1', criterion_no: 2, key_indicator_code: '2.7', key_indicator_name: 'Student Satisfaction Survey (SSS)', metric_code: '2.7.1', metric_title: 'Online Student Satisfaction Survey (SSS) on overall teaching-learning process', metric_type: 'QnM', weightage_marks: 80, benchmark_value: 100, unit: '%', is_enabled: true },

  // Criterion 3: Research, Innovations and Extension
  { id: 'naac-3.1.1', criterion_no: 3, key_indicator_code: '3.1', key_indicator_name: 'Resource Mobilization for Research', metric_code: '3.1.1', metric_title: 'Grants received from Government and non-governmental agencies for research projects (INR Lakhs)', metric_type: 'QnM', weightage_marks: 30, benchmark_value: 25, unit: 'Lakhs', is_enabled: true },
  { id: 'naac-3.2.2', criterion_no: 3, key_indicator_code: '3.2', key_indicator_name: 'Innovation Ecosystem', metric_code: '3.2.2', metric_title: 'Workshops / Seminars conducted on Research Methodology, IPR & Entrepreneurship', metric_type: 'QnM', weightage_marks: 25, benchmark_value: 15, unit: 'Events', is_enabled: true },
  { id: 'naac-3.3.1', criterion_no: 3, key_indicator_code: '3.3', key_indicator_name: 'Research Publications & Awards', metric_code: '3.3.1', metric_title: 'Research papers published in UGC-CARE / Scopus / WoS journals per teacher', metric_type: 'QnM', weightage_marks: 35, benchmark_value: 20, unit: 'Papers', is_enabled: true },
  { id: 'naac-3.4.3', criterion_no: 3, key_indicator_code: '3.4', key_indicator_name: 'Extension Activities & MoUs', metric_code: '3.4.3', metric_title: 'Functional MoUs and community extension / outreach activities conducted with NCC/NSS/industry', metric_type: 'QnM', weightage_marks: 30, benchmark_value: 10, unit: 'Activities', is_enabled: true },

  // Criterion 4: Infrastructure and Learning Resources
  { id: 'naac-4.1.1', criterion_no: 4, key_indicator_code: '4.1', key_indicator_name: 'Physical Facilities', metric_code: '4.1.1', metric_title: 'Availability of adequate classrooms, laboratories, seminar halls, and ICT-enabled facilities', metric_type: 'QlM', weightage_marks: 30, benchmark_value: 4, unit: 'GP', is_enabled: true },
  { id: 'naac-4.2.2', criterion_no: 4, key_indicator_code: '4.2', key_indicator_name: 'Library as a Learning Resource', metric_code: '4.2.2', metric_title: 'Percentage of annual expenditure for purchase of books / e-journals / e-resources', metric_type: 'QnM', weightage_marks: 30, benchmark_value: 100, unit: '%', is_enabled: true },
  { id: 'naac-4.3.2', criterion_no: 4, key_indicator_code: '4.3', key_indicator_name: 'IT Infrastructure', metric_code: '4.3.2', metric_title: 'Student-Computer ratio & high-bandwidth campus internet readiness', metric_type: 'QnM', weightage_marks: 40, benchmark_value: 100, unit: '%', is_enabled: true },

  // Criterion 5: Student Support and Progression
  { id: 'naac-5.1.1', criterion_no: 5, key_indicator_code: '5.1', key_indicator_name: 'Student Support', metric_code: '5.1.1', metric_title: 'Percentage of students benefited by scholarships / freeships & capability enhancement schemes', metric_type: 'QnM', weightage_marks: 40, benchmark_value: 60, unit: '%', is_enabled: true },
  { id: 'naac-5.2.1', criterion_no: 5, key_indicator_code: '5.2', key_indicator_name: 'Student Progression', metric_code: '5.2.1', metric_title: 'Percentage of placement of outgoing students and progression to higher education', metric_type: 'QnM', weightage_marks: 50, benchmark_value: 80, unit: '%', is_enabled: true },
  { id: 'naac-5.3.1', criterion_no: 5, key_indicator_code: '5.3', key_indicator_name: 'Student Participation & Alumni', metric_code: '5.3.1', metric_title: 'Awards / medals won in sports & cultural activities and active registered Alumni Association', metric_type: 'QlM', weightage_marks: 40, benchmark_value: 4, unit: 'GP', is_enabled: true },

  // Criterion 6: Governance, Leadership and Management
  { id: 'naac-6.1.1', criterion_no: 6, key_indicator_code: '6.1', key_indicator_name: 'Institutional Vision & Leadership', metric_code: '6.1.1', metric_title: 'Institutional governance, participative management, and perspective strategic plan', metric_type: 'QlM', weightage_marks: 30, benchmark_value: 4, unit: 'GP', is_enabled: true },
  { id: 'naac-6.3.3', criterion_no: 6, key_indicator_code: '6.3', key_indicator_name: 'Faculty Empowerment Strategies', metric_code: '6.3.3', metric_title: 'Percentage of teaching and non-teaching staff participating in FDPs / refresher programs', metric_type: 'QnM', weightage_marks: 35, benchmark_value: 60, unit: '%', is_enabled: true },
  { id: 'naac-6.5.2', criterion_no: 6, key_indicator_code: '6.5', key_indicator_name: 'Internal Quality Assurance System (IQAC)', metric_code: '6.5.2', metric_title: 'Quality assurance initiatives of the institution through IQAC academic & administrative audits', metric_type: 'QlM', weightage_marks: 35, benchmark_value: 4, unit: 'GP', is_enabled: true },

  // Criterion 7: Institutional Values and Best Practices
  { id: 'naac-7.1.1', criterion_no: 7, key_indicator_code: '7.1', key_indicator_name: 'Institutional Values & Social Responsibilities', metric_code: '7.1.1', metric_title: 'Measures for gender equity, green campus, waste management, and divyangjan friendliness', metric_type: 'QlM', weightage_marks: 40, benchmark_value: 4, unit: 'GP', is_enabled: true },
  { id: 'naac-7.2.1', criterion_no: 7, key_indicator_code: '7.2', key_indicator_name: 'Best Practices', metric_code: '7.2.1', metric_title: 'Describe two institutional Best Practices successfully implemented', metric_type: 'QlM', weightage_marks: 30, benchmark_value: 4, unit: 'GP', is_enabled: true },
  { id: 'naac-7.3.1', criterion_no: 7, key_indicator_code: '7.3', key_indicator_name: 'Institutional Distinctiveness', metric_code: '7.3.1', metric_title: 'Portray performance of the institution in one area distinctive to its priority and thrust', metric_type: 'QlM', weightage_marks: 30, benchmark_value: 4, unit: 'GP', is_enabled: true },
];

const CONFIG_KEY = 'accreditation_framework_configs';
const METRICS_KEY = 'naac_metric_definitions';
const RESPONSES_KEY = 'naac_metric_responses';
const REPORTS_KEY = 'naac_iiqa_aqar_reports';

// ─── CONFIGURATION & METRIC DEFINITIONS ─────────────────────────────────────

export function getNAACFrameworkConfig(collegeId?: string): NAACFrameworkConfig {
  const scopeId = collegeId || getActiveInstitutionId();
  const stored = getStorageObject<NAACFrameworkConfig | null>(CONFIG_KEY, null, scopeId);
  if (stored && stored.criterion_weights) return stored;

  return {
    id: `naac-cfg-${scopeId}`,
    college_id: scopeId,
    framework_code: 'naac_aff_ug',
    framework_name: 'NAAC Revised Accreditation Framework (RAF)',
    institution_category: 'affiliated_ug',
    max_cgpa: 4.0,
    criterion_weights: { ...NAAC_CATEGORY_PROFILES.affiliated_ug.weights },
    is_active: true,
    updated_at: new Date().toISOString(),
  };
}

export function saveNAACFrameworkConfig(
  updates: Partial<NAACFrameworkConfig> & { institution_category?: NAACInstitutionCategory },
  actorRole: string,
  collegeId?: string
): { success: boolean; config?: NAACFrameworkConfig; error?: string } {
  const role = normalizeRole(actorRole);
  if (!canApproveCriterion(role)) {
    return {
      success: false,
      error: `Role "${role}" is not permitted to reconfigure the NAAC accreditation framework.`,
    };
  }

  const scopeId = collegeId || getActiveInstitutionId();
  const current = getNAACFrameworkConfig(scopeId);
  const category = updates.institution_category || current.institution_category;
  const defaultWeights = NAAC_CATEGORY_PROFILES[category].weights;

  const next: NAACFrameworkConfig = {
    ...current,
    ...updates,
    institution_category: category,
    framework_code: `naac_${category}`,
    criterion_weights:
      updates.criterion_weights ||
      (updates.institution_category && updates.institution_category !== current.institution_category
        ? { ...defaultWeights }
        : current.criterion_weights),
    updated_at: new Date().toISOString(),
  };

  saveStorageObject(CONFIG_KEY, next, scopeId);
  const cid = getSupabaseCollegeId(scopeId);
  if (cid && isSupabaseConfigured()) {
    void supabase
      .from(CONFIG_KEY)
      .upsert([withCollegeId({
        framework_code: next.framework_code,
        framework_name: next.framework_name,
        institution_category: next.institution_category,
        max_cgpa: next.max_cgpa,
        criterion_weights: next.criterion_weights,
        is_active: next.is_active,
        updated_at: next.updated_at,
      }, cid)], { onConflict: 'college_id,framework_code' });
  }
  return { success: true, config: next };
}

export function getNAACMetricDefinitions(collegeId?: string): NAACMetricDefinition[] {
  const scopeId = collegeId || getActiveInstitutionId();
  const stored = getStorageData<NAACMetricDefinition>(METRICS_KEY, [], scopeId);
  return stored.length > 0 ? stored : DEFAULT_NAAC_METRIC_DEFINITIONS;
}

export function saveCustomNAACMetric(
  metric: Omit<NAACMetricDefinition, 'id' | 'is_custom'>,
  actorRole: string,
  collegeId?: string
): { success: boolean; metrics?: NAACMetricDefinition[]; error?: string } {
  const role = normalizeRole(actorRole);
  if (!canApproveCriterion(role)) {
    return {
      success: false,
      error: `Role "${role}" is not permitted to modify NAAC metric definitions.`,
    };
  }

  const scopeId = collegeId || getActiveInstitutionId();
  const current = [...getNAACMetricDefinitions(scopeId)];
  const code = metric.metric_code.trim();
  const idx = current.findIndex((m) => m.metric_code === code);
  const full: NAACMetricDefinition = {
    ...metric,
    id: idx >= 0 ? current[idx].id : `naac-${code}-${Date.now()}`,
    metric_code: code,
    is_custom: idx >= 0 ? current[idx].is_custom : true,
  };

  if (idx >= 0) current[idx] = full;
  else current.push(full);

  saveStorageData(METRICS_KEY, current, scopeId);
  return { success: true, metrics: current };
}

export function toggleNAACMetricEnabled(
  metricCode: string,
  enabled: boolean,
  actorRole: string,
  collegeId?: string
): { success: boolean; metrics?: NAACMetricDefinition[]; error?: string } {
  const role = normalizeRole(actorRole);
  if (!canApproveCriterion(role)) {
    return { success: false, error: 'Coordinator or Admin role required to toggle metrics.' };
  }
  const scopeId = collegeId || getActiveInstitutionId();
  const next = getNAACMetricDefinitions(scopeId).map((m) =>
    m.metric_code === metricCode ? { ...m, is_enabled: enabled } : m
  );
  saveStorageData(METRICS_KEY, next, scopeId);
  return { success: true, metrics: next };
}

// ─── METRIC RESPONSES & INDEPENDENT 0-4 CGPA CALCULATION ────────────────────

export function getNAACMetricResponses(
  academicYear = '2025-26',
  collegeId?: string
): NAACMetricResponse[] {
  const scopeId = collegeId || getActiveInstitutionId();
  const all = getStorageData<NAACMetricResponse>(RESPONSES_KEY, [], scopeId);
  return all.filter((r) => (r.academic_year || '2025-26') === academicYear);
}

export function computeMetricGradePoint(
  def: NAACMetricDefinition,
  numericValue: number,
  gradeLevel: 0 | 1 | 2 | 3 | 4
): number {
  if (def.metric_type === 'QlM') {
    return Math.max(0, Math.min(4, Number(gradeLevel || 0)));
  }
  const bench = Number(def.benchmark_value || 0);
  if (bench <= 0) return Math.max(0, Math.min(4, Number(gradeLevel || 0)));
  const ratio = Math.max(0, Number(numericValue || 0)) / bench;
  return Number(Math.min(4, ratio * 4).toFixed(2));
}

export function upsertNAACMetricResponse(
  input: {
    metric_code: string;
    academic_year?: string;
    numeric_value?: number;
    grade_level?: 0 | 1 | 2 | 3 | 4;
    qualitative_narrative?: string;
    evidence_urls?: string[];
    status?: NAACResponseStatus;
    verified_by?: string;
    dvv_remarks?: string;
  },
  collegeId?: string
): NAACMetricResponse {
  const scopeId = collegeId || getActiveInstitutionId();
  const year = input.academic_year || '2025-26';
  const defs = getNAACMetricDefinitions(scopeId);
  const def = defs.find((d) => d.metric_code === input.metric_code);
  if (!def) {
    throw new Error(`Unknown NAAC metric code: ${input.metric_code}`);
  }

  const numVal = Number(input.numeric_value ?? 0);
  const gpInput = (input.grade_level ?? 0) as 0 | 1 | 2 | 3 | 4;
  const calculated_gp = computeMetricGradePoint(def, numVal, gpInput);
  const weighted_points = Number((def.weightage_marks * calculated_gp).toFixed(2));

  const all = getStorageData<NAACMetricResponse>(RESPONSES_KEY, [], scopeId);
  const idx = all.findIndex(
    (r) => r.metric_code === def.metric_code && (r.academic_year || '2025-26') === year
  );

  const record: NAACMetricResponse = {
    id: idx >= 0 ? all[idx].id : `naac-resp-${def.metric_code}-${year}`,
    college_id: scopeId,
    metric_code: def.metric_code,
    academic_year: year,
    criterion_no: def.criterion_no,
    metric_type: def.metric_type,
    numeric_value: numVal,
    grade_level: def.metric_type === 'QlM' ? gpInput : (Math.round(calculated_gp) as 0 | 1 | 2 | 3 | 4),
    qualitative_narrative: input.qualitative_narrative,
    calculated_gp,
    weighted_points,
    evidence_urls: input.evidence_urls || [],
    status: input.status || (idx >= 0 ? all[idx].status : 'draft'),
    verified_by: input.verified_by ?? (idx >= 0 ? all[idx].verified_by : undefined),
    dvv_remarks: input.dvv_remarks ?? (idx >= 0 ? all[idx].dvv_remarks : undefined),
    updated_at: new Date().toISOString(),
  };

  if (idx >= 0) all[idx] = record;
  else all.push(record);
  saveStorageData(RESPONSES_KEY, all, scopeId);

  const cid = getSupabaseCollegeId(scopeId);
  if (cid && isSupabaseConfigured()) {
    void supabase
      .from(RESPONSES_KEY)
      .upsert([withCollegeId({
        metric_code: record.metric_code,
        academic_year: record.academic_year,
        criterion_no: record.criterion_no,
        metric_type: record.metric_type,
        numeric_value: record.numeric_value,
        grade_level: record.grade_level,
        qualitative_narrative: record.qualitative_narrative ?? null,
        calculated_gp: record.calculated_gp,
        weighted_points: record.weighted_points,
        evidence_urls: record.evidence_urls,
        status: record.status,
        verified_by: record.verified_by ?? null,
        dvv_remarks: record.dvv_remarks ?? null,
        updated_at: record.updated_at,
      }, cid)], { onConflict: 'college_id,academic_year,metric_code' });
  }
  return record;
}

export function resolveNAACLetterGrade(cgpa: number): {
  letterGrade: NAACGradeLetter;
  accreditationStatus: 'Accredited' | 'Not Accredited';
} {
  if (cgpa >= 3.51) return { letterGrade: 'A++', accreditationStatus: 'Accredited' };
  if (cgpa >= 3.26) return { letterGrade: 'A+', accreditationStatus: 'Accredited' };
  if (cgpa >= 3.01) return { letterGrade: 'A', accreditationStatus: 'Accredited' };
  if (cgpa >= 2.76) return { letterGrade: 'B++', accreditationStatus: 'Accredited' };
  if (cgpa >= 2.51) return { letterGrade: 'B+', accreditationStatus: 'Accredited' };
  if (cgpa >= 2.01) return { letterGrade: 'B', accreditationStatus: 'Accredited' };
  if (cgpa >= 1.51) return { letterGrade: 'C', accreditationStatus: 'Accredited' };
  return { letterGrade: 'D', accreditationStatus: 'Not Accredited' };
}

/**
 * Pure NAAC RAF CGPA computation across Criteria 1–7 (0.00–4.00 scale).
 * Completely independent from NBA's 1000-mark C1–C9 math engine.
 */
export function computeNAACScorecard(
  academicYear = '2025-26',
  collegeId?: string
): NAACScorecardResult {
  const scopeId = collegeId || getActiveInstitutionId();
  const config = getNAACFrameworkConfig(scopeId);
  const defs = getNAACMetricDefinitions(scopeId).filter((d) => d.is_enabled);
  const responses = getNAACMetricResponses(academicYear, scopeId);

  const responseByCode = new Map<string, NAACMetricResponse>();
  for (const r of responses) {
    responseByCode.set(r.metric_code, r);
  }

  let totalConfiguredWeight = 0;
  let totalWeightedCriteriaSum = 0;
  let totalQnmWeightedGP = 0;
  let totalQlmWeightedGP = 0;
  let dvvClarificationCount = 0;
  let completedMetricsCount = 0;

  const criteriaSummaries: NAACCriterionScoreSummary[] = [];

  for (let c = 1 as NAACCriterionNo; c <= 7; c = (c + 1) as NAACCriterionNo) {
    const critDefs = defs.filter((d) => d.criterion_no === c);
    const configuredWeight = Number(config.criterion_weights[c] || 0);
    totalConfiguredWeight += configuredWeight;

    let definedMetricWeight = 0;
    let weightedGradePointsSum = 0;
    let verifiedMetrics = 0;
    let critCompleted = 0;

    for (const def of critDefs) {
      definedMetricWeight += Number(def.weightage_marks || 0);
      const resp = responseByCode.get(def.metric_code);
      if (resp) {
        const gp = computeMetricGradePoint(def, resp.numeric_value, resp.grade_level);
        const wp = def.weightage_marks * gp;
        weightedGradePointsSum += wp;
        if (def.metric_type === 'QnM') totalQnmWeightedGP += wp;
        else totalQlmWeightedGP += wp;

        if (gp > 0 || (resp.qualitative_narrative || '').trim().length > 0) {
          critCompleted++;
          completedMetricsCount++;
        }
        if (resp.status === 'verified') verifiedMetrics++;
        if (resp.status === 'dvv_clarification') dvvClarificationCount++;
      }
    }

    const criterionGPA =
      definedMetricWeight > 0
        ? Number(Math.min(4, weightedGradePointsSum / definedMetricWeight).toFixed(2))
        : 0;
    totalWeightedCriteriaSum += configuredWeight * criterionGPA;

    criteriaSummaries.push({
      criterion_no: c,
      title: NAAC_CRITERIA_TITLES[c],
      configuredWeight,
      definedMetricWeight: Number(definedMetricWeight.toFixed(1)),
      weightedGradePointsSum: Number(weightedGradePointsSum.toFixed(2)),
      criterionGPA,
      qnmCount: critDefs.filter((d) => d.metric_type === 'QnM').length,
      qlmCount: critDefs.filter((d) => d.metric_type === 'QlM').length,
      completedMetrics: critCompleted,
      totalEnabledMetrics: critDefs.length,
      verifiedMetrics,
    });
  }

  const institutionalCGPA =
    totalConfiguredWeight > 0
      ? Number(Math.min(config.max_cgpa || 4, totalWeightedCriteriaSum / totalConfiguredWeight).toFixed(2))
      : 0;

  const { letterGrade, accreditationStatus } = resolveNAACLetterGrade(institutionalCGPA);
  const totalGP = totalQnmWeightedGP + totalQlmWeightedGP;
  const qnmScoreSharePercent = totalGP > 0 ? Number(((totalQnmWeightedGP / totalGP) * 100).toFixed(1)) : 0;
  const qlmScoreSharePercent = totalGP > 0 ? Number(((totalQlmWeightedGP / totalGP) * 100).toFixed(1)) : 0;

  return {
    config,
    criteriaSummaries,
    institutionalCGPA,
    letterGrade,
    accreditationStatus,
    qnmScoreSharePercent,
    qlmScoreSharePercent,
    totalConfiguredWeight,
    dvvClarificationCount,
    completedMetricsCount,
    totalEnabledMetricsCount: defs.length,
  };
}

/**
 * Optional one-way bridge pulling factual institutional counts from Central Masters
 * into NAAC QnM numeric inputs (strictly read-only toward Central Masters;
 * zero dependency on NBA math).
 */
export function populateNAACMetricsFromCentralMasters(
  academicYear = '2025-26',
  collegeId?: string
): number {
  const scopeId = collegeId || getActiveInstitutionId();
  const faculty = getStorageData<any>('faculty_master', [], scopeId);
  const studentsPortal = getStorageData<any>('students_portal', [], scopeId);
  const studentsC4 = getStorageData<any>('c4_students', [], scopeId);
  const studentsCount = Math.max(studentsPortal.length, studentsC4.length);
  const pubs = getStorageData<any>('c5_research_publications', [], scopeId);
  const projs = getStorageData<any>('c5_research_projects', [], scopeId);
  const fdps = getStorageData<any>('c5_fdp_activities', [], scopeId);
  const placements = getStorageData<any>('c4_placements', [], scopeId);

  let updated = 0;

  if (faculty.length > 0) {
    const phds = faculty.filter((f) =>
      String(f.highest_degree || f.qualification || '').toLowerCase().includes('ph')
    ).length;
    const phdPct = Number(((phds / faculty.length) * 100).toFixed(1));
    upsertNAACMetricResponse({ metric_code: '2.4.2', academic_year: academicYear, numeric_value: phdPct }, scopeId);
    updated++;

    const fdpPct = Math.min(100, Number(((fdps.length / faculty.length) * 100).toFixed(1)));
    if (fdps.length > 0) {
      upsertNAACMetricResponse({ metric_code: '6.3.3', academic_year: academicYear, numeric_value: fdpPct }, scopeId);
      updated++;
    }
  }

  if (faculty.length > 0 && studentsCount > 0) {
    const ratio = studentsCount / faculty.length;
    const sfrSatisfactionPct = ratio <= 20 ? 100 : Math.max(0, Number(((20 / ratio) * 100).toFixed(1)));
    upsertNAACMetricResponse({ metric_code: '2.2.1', academic_year: academicYear, numeric_value: sfrSatisfactionPct }, scopeId);
    updated++;
  }

  if (pubs.length > 0) {
    upsertNAACMetricResponse({ metric_code: '3.3.1', academic_year: academicYear, numeric_value: pubs.length }, scopeId);
    updated++;
  }

  if (projs.length > 0) {
    const lakhs = projs.reduce((sum, p) => {
      const raw = Number(p.amount_sanctioned ?? p.amount ?? 0);
      return sum + (raw >= 1000 ? raw / 100000 : raw);
    }, 0);
    upsertNAACMetricResponse({ metric_code: '3.1.1', academic_year: academicYear, numeric_value: Number(lakhs.toFixed(2)) }, scopeId);
    updated++;
  }

  if (studentsCount > 0 && placements.length > 0) {
    const placePct = Math.min(100, Number(((placements.length / studentsCount) * 100).toFixed(1)));
    upsertNAACMetricResponse({ metric_code: '5.2.1', academic_year: academicYear, numeric_value: placePct }, scopeId);
    updated++;
  }

  return updated;
}

// ─── NAAC REPORTS & EXPORTS (IIQA / SSR / AQAR / DVV) ────────────────────────

export function getNAACReports(collegeId?: string): NAACReportRecord[] {
  const scopeId = collegeId || getActiveInstitutionId();
  return getStorageData<NAACReportRecord>(REPORTS_KEY, [], scopeId);
}

export function createNAACReportSnapshot(
  reportType: NAACReportRecord['report_type'],
  title: string,
  academicYear: string,
  createdBy: string,
  collegeId?: string
): NAACReportRecord {
  const scopeId = collegeId || getActiveInstitutionId();
  const scorecard = computeNAACScorecard(academicYear, scopeId);
  const record: NAACReportRecord = {
    id: `naac-rep-${Date.now()}`,
    report_type: reportType,
    title: title.trim() || `NAAC ${reportType} (${academicYear})`,
    academic_year: academicYear,
    institution_category: scorecard.config.institution_category,
    cgpa_snapshot: scorecard.institutionalCGPA,
    letter_grade_snapshot: scorecard.letterGrade,
    accreditation_status: scorecard.accreditationStatus,
    created_by: createdBy,
    created_at: new Date().toISOString(),
  };
  const list = getNAACReports(scopeId);
  saveStorageData(REPORTS_KEY, [record, ...list], scopeId);
  const cid = getSupabaseCollegeId(scopeId);
  if (cid && isSupabaseConfigured()) {
    void supabase
      .from(REPORTS_KEY)
      .insert([withCollegeId({
        report_type: record.report_type,
        title: record.title,
        academic_year: record.academic_year,
        institution_category: record.institution_category,
        cgpa_snapshot: record.cgpa_snapshot,
        letter_grade_snapshot: record.letter_grade_snapshot,
        accreditation_status: record.accreditation_status,
        created_by: record.created_by,
        created_at: record.created_at,
      }, cid)]);
  }
  return record;
}

export function buildNAACExcelWorkbook(academicYear = '2025-26', collegeId?: string): XLSX.WorkBook {
  const scopeId = collegeId || getActiveInstitutionId();
  const scorecard = computeNAACScorecard(academicYear, scopeId);
  const defs = getNAACMetricDefinitions(scopeId).filter((d) => d.is_enabled);
  const resps = getNAACMetricResponses(academicYear, scopeId);
  const respMap = new Map(resps.map((r) => [r.metric_code, r]));

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet([
      { Parameter: 'Framework', Value: scorecard.config.framework_name },
      { Parameter: 'Institution Category', Value: NAAC_CATEGORY_PROFILES[scorecard.config.institution_category].label },
      { Parameter: 'Academic Year', Value: academicYear },
      { Parameter: 'Institutional CGPA', Value: `${scorecard.institutionalCGPA} / 4.00` },
      { Parameter: 'NAAC Letter Grade', Value: scorecard.letterGrade },
      { Parameter: 'Accreditation Outcome', Value: scorecard.accreditationStatus },
    ]),
    'NAAC Summary'
  );

  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      scorecard.criteriaSummaries.map((c) => ({
        Criterion: `Criterion ${c.criterion_no}`,
        Title: c.title,
        Weightage: c.configuredWeight,
        CriterionGPA_0_to_4: c.criterionGPA,
        CompletedMetrics: `${c.completedMetrics}/${c.totalEnabledMetrics}`,
        VerifiedMetrics: c.verifiedMetrics,
      }))
    ),
    '7-Criteria GPA'
  );

  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      defs.map((d) => {
        const r = respMap.get(d.metric_code);
        return {
          Criterion: `C${d.criterion_no}`,
          MetricCode: d.metric_code,
          Type: d.metric_type,
          Weight: d.weightage_marks,
          NumericValue: r?.numeric_value ?? 0,
          CalculatedGP: r ? computeMetricGradePoint(d, r.numeric_value, r.grade_level) : 0,
          Status: r?.status ?? 'not_started',
          Title: d.metric_title,
        };
      })
    ),
    'QnM & QlM Metrics'
  );

  return wb;
}

export function exportNAACToExcel(academicYear = '2025-26', collegeId?: string): void {
  const scopeId = collegeId || getActiveInstitutionId();
  const wb = buildNAACExcelWorkbook(academicYear, scopeId);
  XLSX.writeFile(wb, `NAAC_SSR_${scopeId}_${academicYear}.xlsx`);
}

export function buildNAACWordHtml(academicYear = '2025-26', collegeId?: string): string {
  const scopeId = collegeId || getActiveInstitutionId();
  const scorecard = computeNAACScorecard(academicYear, scopeId);
  const prof = getStorageObject<any>('college_profile', {}, scopeId);
  const instName = prof.institutionName || prof.collegeName || 'Authorized Institution';

  const rows = scorecard.criteriaSummaries
    .map(
      (c) => `<tr><td>Criterion ${c.criterion_no}</td><td>${c.title}</td><td style="text-align:center;">${c.configuredWeight}</td><td style="text-align:center;"><strong>${c.criterionGPA.toFixed(2)}</strong></td><td style="text-align:center;">${c.completedMetrics}/${c.totalEnabledMetrics}</td></tr>`
    )
    .join('');

  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
<head><meta charset="utf-8" /><title>NAAC SSR - ${instName}</title>
<style>body{font-family:Calibri,Arial,sans-serif;margin:28px;}table{width:100%;border-collapse:collapse;margin-top:12px;}th,td{border:1px solid #94a3b8;padding:6px 8px;font-size:10pt;}th{background:#f1f5f9;}</style>
</head>
<body>
  <h1 style="text-align:center;color:#1e3a8a;">NATIONAL ASSESSMENT AND ACCREDITATION COUNCIL (NAAC)</h1>
  <p style="text-align:center;"><strong>${instName}</strong> • Category: ${NAAC_CATEGORY_PROFILES[scorecard.config.institution_category].label} • Cycle: ${academicYear}</p>
  <p style="text-align:center;font-size:12pt;"><strong>Institutional CGPA: ${scorecard.institutionalCGPA.toFixed(2)} / 4.00 | Grade: ${scorecard.letterGrade} (${scorecard.accreditationStatus})</strong></p>
  <table>
    <thead><tr><th>Criterion</th><th>Title</th><th>Weightage</th><th>Criterion GPA (0–4)</th><th>Completed</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>
</body>
</html>`;
}

export function exportNAACToWord(academicYear = '2025-26', collegeId?: string): void {
  const scopeId = collegeId || getActiveInstitutionId();
  const html = buildNAACWordHtml(academicYear, scopeId);
  const blob = new Blob(['\ufeff', html], { type: 'application/msword;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `NAAC_SSR_${scopeId}_${academicYear}.doc`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
