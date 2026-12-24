'use client';

import { supabase } from './supabase';
import {
  fetchScopedRecords,
  insertScopedRecord,
  deleteScopedRecord,
  getActiveInstitutionId,
} from './storage';
import { calculateFirstYearSFRMarks } from './nba-math-engine';

// ─── CRITERION 8 TYPES & SCORING (80 MARKS) ─────────────────────────────────

export type C8Category = 'po_pso_action' | 'academic_audit' | 'outcome_trend';

export interface C8ImprovementRecord {
  id: string;
  college_id?: string;
  category: C8Category;
  title: string;
  target_outcome?: string;
  academic_year?: string;
  baseline_value?: number;
  achieved_value?: number;
  target_value?: number;
  audit_type?: string;
  action_taken?: string;
  closure_status: 'closed' | 'in_progress' | 'open';
  evidence_url?: string;
  created_at?: string;
}

export interface C8ScoreBreakdown {
  subCriteria: {
    c81_po_pso_actions: number;
    c82_academic_audits: number;
    c83_outcome_trends: number;
  };
  totalScore: number;
  totalMax: number;
  recordCount: number;
}

const C8_KEY = 'c8_improvement_records';

export async function getC8Records(collegeId?: string): Promise<C8ImprovementRecord[]> {
  return fetchScopedRecords<C8ImprovementRecord>(supabase, 'c8_improvement_records', C8_KEY, {
    collegeId: collegeId || getActiveInstitutionId(),
  });
}

export async function addC8Record(
  record: Omit<C8ImprovementRecord, 'id' | 'created_at'>,
  collegeId?: string
): Promise<C8ImprovementRecord> {
  return insertScopedRecord<C8ImprovementRecord>(
    supabase,
    'c8_improvement_records',
    C8_KEY,
    record,
    collegeId
  );
}

export async function deleteC8Record(id: string, collegeId?: string): Promise<void> {
  await deleteScopedRecord(supabase, 'c8_improvement_records', C8_KEY, id, collegeId);
}

export function computeC8Score(records: C8ImprovementRecord[]): C8ScoreBreakdown {
  if (records.length === 0) {
    return {
      subCriteria: {
        c81_po_pso_actions: 0,
        c82_academic_audits: 0,
        c83_outcome_trends: 0,
      },
      totalScore: 0,
      totalMax: 80,
      recordCount: 0,
    };
  }

  const poActions = records.filter((r) => r.category === 'po_pso_action');
  const poRaw = poActions.reduce(
    (sum, r) => sum + (r.closure_status === 'closed' ? 8.75 : r.closure_status === 'in_progress' ? 4.5 : 2),
    0
  );
  const c81_po_pso_actions = Number(Math.min(35, poRaw).toFixed(1));

  const audits = records.filter((r) => r.category === 'academic_audit');
  const auditRaw = audits.reduce(
    (sum, r) => sum + (r.closure_status === 'closed' ? 6.25 : r.closure_status === 'in_progress' ? 3 : 1.5),
    0
  );
  const c82_academic_audits = Number(Math.min(25, auditRaw).toFixed(1));

  const trends = records.filter((r) => r.category === 'outcome_trend');
  const trendRaw = trends.reduce((sum, r) => {
    const improved = Number(r.achieved_value || 0) >= Number(r.baseline_value || 0);
    return sum + (improved ? 5 : 2.5);
  }, 0);
  const c83_outcome_trends = Number(Math.min(20, trendRaw).toFixed(1));

  const totalScore = Number(
    Math.min(80, c81_po_pso_actions + c82_academic_audits + c83_outcome_trends).toFixed(1)
  );

  return {
    subCriteria: {
      c81_po_pso_actions,
      c82_academic_audits,
      c83_outcome_trends,
    },
    totalScore,
    totalMax: 80,
    recordCount: records.length,
  };
}

// ─── CRITERION 9 TYPES & SCORING (120 MARKS) ────────────────────────────────

export type C9Category =
  | 'first_year_sfr'
  | 'mentoring_system'
  | 'feedback_atr'
  | 'governance_committee'
  | 'budget_utilization';

export interface C9StudentSupportRecord {
  id: string;
  college_id?: string;
  category: C9Category;
  title: string;
  academic_year?: string;
  ns1_students?: number;
  ns2_students?: number;
  rf4_faculty?: number;
  mentees_per_mentor?: number;
  response_rate?: number;
  budget_allocated_lakhs?: number;
  budget_utilized_lakhs?: number;
  atr_summary?: string;
  evidence_url?: string;
  created_at?: string;
}

export interface C9ScoreBreakdown {
  subCriteria: {
    c91_mentoring_first_year: number;
    c92_feedback_atr: number;
    c93_governance_committees: number;
    c94_budget_utilization: number;
  };
  firstYearSFRMarks: number;
  firstYearSFRPercentage: number;
  avgBudgetUtilizationPercent: number;
  totalScore: number;
  totalMax: number;
  recordCount: number;
}

const C9_KEY = 'c9_student_support_records';

export async function getC9Records(collegeId?: string): Promise<C9StudentSupportRecord[]> {
  return fetchScopedRecords<C9StudentSupportRecord>(supabase, 'c9_student_support_records', C9_KEY, {
    collegeId: collegeId || getActiveInstitutionId(),
  });
}

export async function addC9Record(
  record: Omit<C9StudentSupportRecord, 'id' | 'created_at'>,
  collegeId?: string
): Promise<C9StudentSupportRecord> {
  return insertScopedRecord<C9StudentSupportRecord>(
    supabase,
    'c9_student_support_records',
    C9_KEY,
    record,
    collegeId
  );
}

export async function deleteC9Record(id: string, collegeId?: string): Promise<void> {
  await deleteScopedRecord(supabase, 'c9_student_support_records', C9_KEY, id, collegeId);
}

export function computeC9Score(records: C9StudentSupportRecord[]): C9ScoreBreakdown {
  if (records.length === 0) {
    return {
      subCriteria: {
        c91_mentoring_first_year: 0,
        c92_feedback_atr: 0,
        c93_governance_committees: 0,
        c94_budget_utilization: 0,
      },
      firstYearSFRMarks: 0,
      firstYearSFRPercentage: 0,
      avgBudgetUtilizationPercent: 0,
      totalScore: 0,
      totalMax: 120,
      recordCount: 0,
    };
  }

  // 9.1 First-Year SFR (5 marks via nba-math-engine) + Induction/Academic Support (10) + Mentoring (15) = 30
  const fyRecords = records.filter((r) => r.category === 'first_year_sfr');
  let firstYearSFRMarks = 0;
  let firstYearSFRPercentage = 0;
  if (fyRecords.length > 0) {
    const latestFY = fyRecords[0];
    const calc = calculateFirstYearSFRMarks(
      Number(latestFY.ns1_students || 0),
      Number(latestFY.ns2_students || 0),
      Number(latestFY.rf4_faculty || 0)
    );
    firstYearSFRMarks = calc.marks;
    firstYearSFRPercentage = calc.percentage;
  }
  const fySupportMarks = Math.min(10, fyRecords.length * 5);

  const mentoringRecords = records.filter((r) => r.category === 'mentoring_system');
  const mentoringMarks = Math.min(
    15,
    mentoringRecords.reduce((sum, r) => {
      const ratio = Number(r.mentees_per_mentor || 20);
      return sum + (ratio > 0 && ratio <= 20 ? 7.5 : 4);
    }, 0)
  );
  const c91_mentoring_first_year = Number(
    Math.min(30, firstYearSFRMarks + fySupportMarks + mentoringMarks).toFixed(1)
  );

  // 9.2 Feedback & Action Taken Report (25 Marks)
  const fbRecords = records.filter((r) => r.category === 'feedback_atr');
  const fbRaw = fbRecords.reduce((sum, r) => {
    const rateFactor = Math.min(1, Number(r.response_rate || 70) / 100);
    return sum + 6.25 * (0.5 + 0.5 * rateFactor);
  }, 0);
  const c92_feedback_atr = Number(Math.min(25, fbRaw).toFixed(1));

  // 9.3 Governance Structure & Statutory Committees (30 Marks)
  const govRecords = records.filter((r) => r.category === 'governance_committee');
  const c93_governance_committees = Number(Math.min(30, govRecords.length * 6).toFixed(1));

  // 9.4 Budget Allocation vs Utilization (35 Marks)
  const budgetRecords = records.filter((r) => r.category === 'budget_utilization');
  const totalAllocated = budgetRecords.reduce(
    (s, r) => s + Number(r.budget_allocated_lakhs || 0),
    0
  );
  const totalUtilized = budgetRecords.reduce(
    (s, r) => s + Number(r.budget_utilized_lakhs || 0),
    0
  );
  const avgBudgetUtilizationPercent =
    totalAllocated > 0 ? Number(Math.min(100, (totalUtilized / totalAllocated) * 100).toFixed(1)) : 0;
  const c94_budget_utilization =
    budgetRecords.length > 0
      ? Number(
          Math.min(
            35,
            (avgBudgetUtilizationPercent / 100) * 25 + Math.min(10, budgetRecords.length * 5)
          ).toFixed(1)
        )
      : 0;

  const totalScore = Number(
    Math.min(
      120,
      c91_mentoring_first_year +
        c92_feedback_atr +
        c93_governance_committees +
        c94_budget_utilization
    ).toFixed(1)
  );

  return {
    subCriteria: {
      c91_mentoring_first_year,
      c92_feedback_atr,
      c93_governance_committees,
      c94_budget_utilization,
    },
    firstYearSFRMarks,
    firstYearSFRPercentage,
    avgBudgetUtilizationPercent,
    totalScore,
    totalMax: 120,
    recordCount: records.length,
  };
}
