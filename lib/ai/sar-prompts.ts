/**
 * Strictly Grounded NBA GAPC V4.0 SAR & Readiness Prompt Builders
 * Enforces anti-hallucination constraints so AI drafts cite ONLY verified institutional facts
 * and explicitly flag missing information rather than inventing faculty, grants, or scores.
 */

import type { NBACriterionCode } from '../faculty-types';

export interface GroundedSARContextPayload {
  institutionName: string;
  institutionCode: string;
  programName: string;
  departmentName: string;
  academicYear: string;
  totalEarned: number;
  totalMax: number;
  percentage: number;
  readinessEstimate: string;
  approvedCriteriaCount: number;
  overallReadinessPercent: number;
  facultySummary: {
    totalFaculty: number;
    activeFaculty: number;
    professors: number;
    associateProfessors: number;
    assistantProfessors: number;
    phdHolders: number;
    verifiedEvidenceEligibleCount: number;
  };
  centralOverview: {
    studentCount: number;
    placedStudentsCount: number;
    courseCount: number;
    coDefinedCoursesCount: number;
    mappedCoursesCount: number;
    evidenceCount: number;
    verifiedEvidenceCount: number;
  };
  criteriaReadiness: Array<{
    code: NBACriterionCode;
    title: string;
    earnedMarks: number;
    maxMarks: number;
    scorePercent: number;
    approvalStatus: string;
    evidenceCount: number;
    verifiedEvidenceCount: number;
    blockers: string[];
  }>;
  validationIssues: Array<{
    severity: string;
    scope: string;
    title: string;
    detail: string;
    remediation: string;
  }>;
  evidenceTitlesByCriterion: Record<string, string[]>;
}

export const STRICT_GROUNDING_SYSTEM_PROMPT = `You are an NBA GAPC Version 4.0 (Tier-II Undergraduate Engineering) accreditation analyst and SAR drafting assistant.

CRITICAL NON-NEGOTIATIONABLE RULES:
1. Rely EXCLUSIVELY on the structured JSON facts provided in the prompt under VERIFIED_INSTITUTIONAL_CONTEXT.
2. NEVER invent, estimate, or hallucinate faculty records, qualifications, publications, patents, funded research grants, student placement numbers, laboratories, or accreditation scores.
3. Whenever any metric is 0, pending approval, or lacks verified evidence, explicitly flag it as [MISSING / UNVERIFIED EVIDENCE] and explain what concrete institutional records must be uploaded or verified.
4. Keep scoring strictly within the 9-criterion (C1-C9) 1000-mark GAPC V4.0 Tier-II framework. Never reference a 10th criterion (C10).
5. Always describe composite scores as self-assessment readiness estimates, never official NBA accreditation awards.`;

export function buildSARDraftPrompt(params: {
  context: GroundedSARContextPayload;
  targetCriterion: NBACriterionCode | 'all';
  userInstruction?: string;
}): string {
  const scopeLabel =
    params.targetCriterion === 'all'
      ? 'Full Self-Assessment Report (Executive Summary + Criteria C1 through C9)'
      : `Criterion ${params.targetCriterion}`;

  return `Draft a formal, audit-ready NBA GAPC V4.0 SAR section for: ${scopeLabel}.

Additional User Focus: ${params.userInstruction?.trim() || 'None specified — cover all documented metrics, verified evidence citations, missing data gaps, and concrete improvement steps.'}

Output structure requirements:
- Cite exact verified figures and annexure/evidence titles present in VERIFIED_INSTITUTIONAL_CONTEXT.
- Include a clear "Missing Information & Evidence Gaps" subsection listing every zero-count metric, unverified faculty profile, or pending sign-off.
- Include "Recommended Improvements" tied strictly to observed gaps.

VERIFIED_INSTITUTIONAL_CONTEXT:
${JSON.stringify(params.context, null, 2)}`;
}

export function buildReadinessAnalysisPrompt(params: {
  context: GroundedSARContextPayload;
  question: string;
}): string {
  return `Answer the following institutional accreditation readiness question concisely using ONLY VERIFIED_INSTITUTIONAL_CONTEXT.

USER_QUESTION:
${params.question}

Instructions:
- Answer directly with exact verified numbers (scores out of max marks, verified evidence counts, approval status, and Faculty/Student/Course Master counts).
- Highlight critical blockers and top actionable steps to raise verified readiness.
- If the requested metric is 0 or absent in the JSON context, state clearly that no verified records are currently saved for it.

VERIFIED_INSTITUTIONAL_CONTEXT:
${JSON.stringify(params.context, null, 2)}`;
}

export function buildGroundedSARContext(
  dataset: {
    institutionName: string;
    institutionCode: string;
    programName: string;
    departmentName: string;
    academicYear: string;
    aggregate: {
      totalEarned: number;
      totalMax: number;
      percentage: number;
      readinessEstimate: string;
    };
    approvedCriteriaCount: number;
    overallReadinessPercent: number;
    facultySummary: GroundedSARContextPayload['facultySummary'];
    centralOverview: GroundedSARContextPayload['centralOverview'];
    criteriaReadiness: GroundedSARContextPayload['criteriaReadiness'];
  },
  validation: {
    issues: GroundedSARContextPayload['validationIssues'];
  },
  evidenceIndex: {
    entries: Array<{ criterionCode: string; title: string; annexureCode: string }>;
  }
): GroundedSARContextPayload {
  const evidenceTitlesByCriterion: Record<string, string[]> = {};
  for (const entry of evidenceIndex.entries) {
    if (!evidenceTitlesByCriterion[entry.criterionCode]) {
      evidenceTitlesByCriterion[entry.criterionCode] = [];
    }
    evidenceTitlesByCriterion[entry.criterionCode].push(`${entry.annexureCode}: ${entry.title}`);
  }

  return {
    institutionName: dataset.institutionName,
    institutionCode: dataset.institutionCode,
    programName: dataset.programName,
    departmentName: dataset.departmentName,
    academicYear: dataset.academicYear,
    totalEarned: dataset.aggregate.totalEarned,
    totalMax: dataset.aggregate.totalMax,
    percentage: dataset.aggregate.percentage,
    readinessEstimate: dataset.aggregate.readinessEstimate,
    approvedCriteriaCount: dataset.approvedCriteriaCount,
    overallReadinessPercent: dataset.overallReadinessPercent,
    facultySummary: dataset.facultySummary,
    centralOverview: dataset.centralOverview,
    criteriaReadiness: dataset.criteriaReadiness,
    validationIssues: validation.issues,
    evidenceTitlesByCriterion,
  };
}
