'use client';

import { supabase } from './supabase';
import {
  fetchScopedRecords,
  insertScopedRecord,
  deleteScopedRecord,
  getActiveInstitutionId,
} from './storage';
import { calculateNcRFCredits } from './nba-math-engine';

// ─── TYPES ──────────────────────────────────────────────────────────────────

export type C1Category = 'vision_mission' | 'peo_statement' | 'dissemination' | 'curriculum_gap';
export interface C1CurriculumRecord {
  id: string;
  college_id?: string;
  category: C1Category;
  title: string;
  code?: string;
  description?: string;
  stakeholder_group?: string;
  ncrf_hours?: number;
  ncrf_credits?: number;
  status: 'verified' | 'pending';
  evidence_url?: string;
  created_at?: string;
}

export type C2Category =
  | 'academic_calendar'
  | 'pedagogical_initiative'
  | 'learner_support'
  | 'student_project';
export interface C2PedagogyRecord {
  id: string;
  college_id?: string;
  category: C2Category;
  title: string;
  course_code?: string;
  academic_year?: string;
  target_group?: string;
  ict_tool?: string;
  impact_metric?: string;
  participants_count?: number;
  adherence_percent?: number;
  evidence_url?: string;
  created_at?: string;
}

export type C3Category = 'co_formulation' | 'cie_moderation' | 'see_rubric' | 'indirect_survey';
export interface C3AssessmentRecord {
  id: string;
  college_id?: string;
  category: C3Category;
  course_code: string;
  course_name: string;
  semester?: number;
  bloom_coverage_percent?: number;
  direct_attainment?: number;
  indirect_attainment?: number;
  final_attainment?: number;
  target_level?: number;
  academic_year?: string;
  evidence_url?: string;
  created_at?: string;
}

export interface C1ScoreBreakdown {
  subCriteria: {
    c11_vision_peo: number;
    c12_dissemination: number;
    c13_curriculum_ncrf: number;
    c14_articulation: number;
  };
  totalScore: number;
  totalMax: number;
  recordCount: number;
}

export interface C2ScoreBreakdown {
  subCriteria: {
    c21_calendar_adherence: number;
    c22_pedagogy_ict: number;
    c23_learner_support: number;
    c24_student_projects: number;
  };
  totalScore: number;
  totalMax: number;
  recordCount: number;
}

export interface C3ScoreBreakdown {
  subCriteria: {
    c31_co_formulation: number;
    c32_cie_see_moderation: number;
    c33_direct_attainment: number;
    c34_indirect_final_attainment: number;
  };
  totalScore: number;
  totalMax: number;
  recordCount: number;
  avgDirect: number;
  avgIndirect: number;
  avgFinal: number;
}

const C1_KEY = 'c1_curriculum_records';
const C2_KEY = 'c2_pedagogy_records';
const C3_KEY = 'c3_assessment_records';

// ─── CRUD: CRITERION 1 ──────────────────────────────────────────────────────

export async function getC1Records(collegeId?: string): Promise<C1CurriculumRecord[]> {
  return fetchScopedRecords<C1CurriculumRecord>(supabase, 'c1_curriculum_records', C1_KEY, {
    collegeId: collegeId || getActiveInstitutionId(),
  });
}

export async function addC1Record(
  record: Omit<C1CurriculumRecord, 'id' | 'created_at'>,
  collegeId?: string
): Promise<C1CurriculumRecord> {
  const ncrf = record.ncrf_hours ? calculateNcRFCredits(record.ncrf_hours, 0, 0, 0).credits : record.ncrf_credits || 0;
  return insertScopedRecord<C1CurriculumRecord>(
    supabase,
    'c1_curriculum_records',
    C1_KEY,
    { ...record, ncrf_credits: ncrf },
    collegeId
  );
}

export async function deleteC1Record(id: string, collegeId?: string): Promise<void> {
  await deleteScopedRecord(supabase, 'c1_curriculum_records', C1_KEY, id, collegeId);
}

export function computeC1Score(
  records: C1CurriculumRecord[],
  articulationMappedCourses = 0
): C1ScoreBreakdown {
  if (records.length === 0 && articulationMappedCourses === 0) {
    return {
      subCriteria: {
        c11_vision_peo: 0,
        c12_dissemination: 0,
        c13_curriculum_ncrf: 0,
        c14_articulation: 0,
      },
      totalScore: 0,
      totalMax: 120,
      recordCount: 0,
    };
  }

  const visionPeoCount = records.filter(
    (r) => r.category === 'vision_mission' || r.category === 'peo_statement'
  ).length;
  const disseminationGroups = new Set(
    records
      .filter((r) => r.category === 'dissemination')
      .map((r) => (r.stakeholder_group || r.title).toLowerCase())
  ).size;
  const curriculumGapCount = records.filter((r) => r.category === 'curriculum_gap').length;

  const c11_vision_peo = Math.min(30, visionPeoCount * 7.5);
  const c12_dissemination = Math.min(20, disseminationGroups * 5);
  const c13_curriculum_ncrf = Math.min(35, curriculumGapCount * 8.75);
  const c14_articulation = Math.min(35, articulationMappedCourses * 3.5);

  const totalScore = Number(
    (c11_vision_peo + c12_dissemination + c13_curriculum_ncrf + c14_articulation).toFixed(1)
  );

  return {
    subCriteria: {
      c11_vision_peo: Number(c11_vision_peo.toFixed(1)),
      c12_dissemination: Number(c12_dissemination.toFixed(1)),
      c13_curriculum_ncrf: Number(c13_curriculum_ncrf.toFixed(1)),
      c14_articulation: Number(c14_articulation.toFixed(1)),
    },
    totalScore: Math.min(120, totalScore),
    totalMax: 120,
    recordCount: records.length,
  };
}

// ─── CRUD: CRITERION 2 ──────────────────────────────────────────────────────

export async function getC2Records(collegeId?: string): Promise<C2PedagogyRecord[]> {
  return fetchScopedRecords<C2PedagogyRecord>(supabase, 'c2_pedagogy_records', C2_KEY, {
    collegeId: collegeId || getActiveInstitutionId(),
  });
}

export async function addC2Record(
  record: Omit<C2PedagogyRecord, 'id' | 'created_at'>,
  collegeId?: string
): Promise<C2PedagogyRecord> {
  return insertScopedRecord<C2PedagogyRecord>(
    supabase,
    'c2_pedagogy_records',
    C2_KEY,
    record,
    collegeId
  );
}

export async function deleteC2Record(id: string, collegeId?: string): Promise<void> {
  await deleteScopedRecord(supabase, 'c2_pedagogy_records', C2_KEY, id, collegeId);
}

export function computeC2Score(records: C2PedagogyRecord[]): C2ScoreBreakdown {
  if (records.length === 0) {
    return {
      subCriteria: {
        c21_calendar_adherence: 0,
        c22_pedagogy_ict: 0,
        c23_learner_support: 0,
        c24_student_projects: 0,
      },
      totalScore: 0,
      totalMax: 120,
      recordCount: 0,
    };
  }

  const calRecords = records.filter((r) => r.category === 'academic_calendar');
  const avgAdherence =
    calRecords.length > 0
      ? calRecords.reduce((acc, r) => acc + Math.min(100, Math.max(0, Number(r.adherence_percent || 0))), 0) /
        calRecords.length
      : 0;
  const c21_calendar_adherence =
    calRecords.length > 0 ? Math.min(25, (avgAdherence / 100) * 20 + Math.min(5, calRecords.length * 2.5)) : 0;

  const pedCount = records.filter((r) => r.category === 'pedagogical_initiative').length;
  const c22_pedagogy_ict = Math.min(35, pedCount * 8.75);

  const supportCount = records.filter((r) => r.category === 'learner_support').length;
  const c23_learner_support = Math.min(30, supportCount * 10);

  const projectCount = records.filter((r) => r.category === 'student_project').length;
  const c24_student_projects = Math.min(30, projectCount * 7.5);

  const totalScore = Number(
    (c21_calendar_adherence + c22_pedagogy_ict + c23_learner_support + c24_student_projects).toFixed(1)
  );

  return {
    subCriteria: {
      c21_calendar_adherence: Number(c21_calendar_adherence.toFixed(1)),
      c22_pedagogy_ict: Number(c22_pedagogy_ict.toFixed(1)),
      c23_learner_support: Number(c23_learner_support.toFixed(1)),
      c24_student_projects: Number(c24_student_projects.toFixed(1)),
    },
    totalScore: Math.min(120, totalScore),
    totalMax: 120,
    recordCount: records.length,
  };
}

// ─── CRUD: CRITERION 3 ──────────────────────────────────────────────────────

export async function getC3Records(collegeId?: string): Promise<C3AssessmentRecord[]> {
  return fetchScopedRecords<C3AssessmentRecord>(supabase, 'c3_assessment_records', C3_KEY, {
    collegeId: collegeId || getActiveInstitutionId(),
  });
}

export async function addC3Record(
  record: Omit<C3AssessmentRecord, 'id' | 'created_at'>,
  collegeId?: string
): Promise<C3AssessmentRecord> {
  const direct = Number(record.direct_attainment || 0);
  const indirect = Number(record.indirect_attainment || 0);
  const finalAttainment =
    record.final_attainment !== undefined
      ? Number(record.final_attainment)
      : Number((direct * 0.8 + indirect * 0.2).toFixed(2));

  return insertScopedRecord<C3AssessmentRecord>(
    supabase,
    'c3_assessment_records',
    C3_KEY,
    { ...record, final_attainment: finalAttainment },
    collegeId
  );
}

export async function deleteC3Record(id: string, collegeId?: string): Promise<void> {
  await deleteScopedRecord(supabase, 'c3_assessment_records', C3_KEY, id, collegeId);
}

export function computeC3Score(records: C3AssessmentRecord[]): C3ScoreBreakdown {
  if (records.length === 0) {
    return {
      subCriteria: {
        c31_co_formulation: 0,
        c32_cie_see_moderation: 0,
        c33_direct_attainment: 0,
        c34_indirect_final_attainment: 0,
      },
      totalScore: 0,
      totalMax: 120,
      recordCount: 0,
      avgDirect: 0,
      avgIndirect: 0,
      avgFinal: 0,
    };
  }

  const coCount = records.filter((r) => r.category === 'co_formulation').length;
  const c31_co_formulation = Math.min(25, coCount * 6.25);

  const modRecords = records.filter((r) => r.category === 'cie_moderation' || r.category === 'see_rubric');
  const avgBloom =
    modRecords.length > 0
      ? modRecords.reduce((acc, r) => acc + Math.min(100, Number(r.bloom_coverage_percent || 0)), 0) /
        modRecords.length
      : 0;
  const c32_cie_see_moderation =
    modRecords.length > 0 ? Math.min(35, (avgBloom / 100) * 25 + Math.min(10, modRecords.length * 2.5)) : 0;

  const attRecords = records.filter((r) => Number(r.direct_attainment || 0) > 0);
  const avgDirect =
    attRecords.length > 0
      ? attRecords.reduce((acc, r) => acc + Number(r.direct_attainment || 0), 0) / attRecords.length
      : 0;
  const c33_direct_attainment =
    attRecords.length > 0 ? Math.min(40, (Math.min(3, avgDirect) / 3) * 40) : 0;

  const indRecords = records.filter(
    (r) => r.category === 'indirect_survey' || Number(r.indirect_attainment || 0) > 0
  );
  const avgIndirect =
    indRecords.length > 0
      ? indRecords.reduce((acc, r) => acc + Number(r.indirect_attainment || 0), 0) / indRecords.length
      : 0;
  const avgFinal = Number((avgDirect * 0.8 + avgIndirect * 0.2).toFixed(2));
  const c34_indirect_final_attainment =
    indRecords.length > 0 ? Math.min(20, (Math.min(3, avgFinal) / 3) * 20) : 0;

  const totalScore = Number(
    (
      c31_co_formulation +
      c32_cie_see_moderation +
      c33_direct_attainment +
      c34_indirect_final_attainment
    ).toFixed(1)
  );

  return {
    subCriteria: {
      c31_co_formulation: Number(c31_co_formulation.toFixed(1)),
      c32_cie_see_moderation: Number(c32_cie_see_moderation.toFixed(1)),
      c33_direct_attainment: Number(c33_direct_attainment.toFixed(1)),
      c34_indirect_final_attainment: Number(c34_indirect_final_attainment.toFixed(1)),
    },
    totalScore: Math.min(120, totalScore),
    totalMax: 120,
    recordCount: records.length,
    avgDirect: Number(avgDirect.toFixed(2)),
    avgIndirect: Number(avgIndirect.toFixed(2)),
    avgFinal,
  };
}
