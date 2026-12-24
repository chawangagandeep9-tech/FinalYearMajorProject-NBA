/**
 * SAR Completeness & Mathematical Validation Engine
 * Audits all GAPC V4.0 Tier-II rules (1000-mark budget, C4/C5/C6 60% benchmarks,
 * Faculty Master verification state, institutional identity, evidence coverage, and sign-offs).
 */

import { NBA_TOTAL_MAX_MARKS } from '../nba-math-engine';
import type { VerifiedSARDataset } from './sar-data-collector';
import type { NBACriterionCode } from '../faculty-types';

export type ValidationSeverity = 'error' | 'warning' | 'info';

export interface SARValidationIssue {
  id: string;
  severity: ValidationSeverity;
  scope: NBACriterionCode | 'INSTITUTION' | 'MATHEMATICS' | 'FACULTY_MASTER';
  title: string;
  detail: string;
  remediation: string;
}

export interface CriterionValidationCheck {
  code: NBACriterionCode;
  title: string;
  earnedMarks: number;
  maxMarks: number;
  withinBounds: boolean;
  evidenceVerifiedCount: number;
  evidenceTotalCount: number;
  approvalStatus: string;
  passedQualifyingThreshold: boolean;
  status: 'pass' | 'warning' | 'fail';
}

export interface SARValidationReport {
  validatedAt: string;
  institutionName: string;
  academicYear: string;
  overallValid: boolean;
  readinessGate: 'Ready for Submission' | 'Conditional — Remediation Required' | 'Incomplete — Critical Blockers';
  errorCount: number;
  warningCount: number;
  infoCount: number;
  totalEarned: number;
  totalMax: number;
  issues: SARValidationIssue[];
  criterionChecks: CriterionValidationCheck[];
}

export function validateSARDataset(dataset: VerifiedSARDataset): SARValidationReport {
  const issues: SARValidationIssue[] = [];

  // 1. Institution Metadata checks
  if (!dataset.institutionName || /unconfigured|authorized engineering institution/i.test(dataset.institutionName)) {
    issues.push({
      id: 'val-inst-name',
      severity: 'warning',
      scope: 'INSTITUTION',
      title: 'Official Institution Name Not Customized',
      detail: `Current institution header resolves to "${dataset.institutionName}".`,
      remediation: 'Complete college registration details in Settings before final SAR export.',
    });
  }

  // 2. Central Faculty Master governance checks
  if (dataset.facultySummary.totalFaculty === 0) {
    issues.push({
      id: 'val-fac-empty',
      severity: 'error',
      scope: 'FACULTY_MASTER',
      title: 'No Faculty Master (Table 5A) Records Found',
      detail: 'Central Faculty Master is empty; Criterion 5 SFR, FQI, and Cadre scores cannot be substantiated.',
      remediation: 'Import or add Faculty Master records under /faculty or /import.',
    });
  } else if (dataset.facultySummary.verifiedEvidenceEligibleCount < dataset.facultySummary.activeFaculty) {
    const unverified = dataset.facultySummary.activeFaculty - dataset.facultySummary.verifiedEvidenceEligibleCount;
    issues.push({
      id: 'val-fac-unverified',
      severity: 'warning',
      scope: 'FACULTY_MASTER',
      title: `${unverified} Active Faculty Profile(s) Pending HOD Verification / Approval`,
      detail: `Only ${dataset.facultySummary.verifiedEvidenceEligibleCount} of ${dataset.facultySummary.activeFaculty} active faculty records are both HOD-verified and profile-approved.`,
      remediation: 'Verify and approve pending faculty records in /faculty before counting them as verified SAR evidence.',
    });
  }

  // 3. Math consistency & bounds checks (9 criteria = 1000 max)
  const criterionMaxSum = dataset.criteriaReadiness.reduce((sum, c) => sum + c.maxMarks, 0);
  if (criterionMaxSum !== NBA_TOTAL_MAX_MARKS) {
    issues.push({
      id: 'val-math-max',
      severity: 'error',
      scope: 'MATHEMATICS',
      title: 'Framework Maximum Marks Mismatch',
      detail: `Criteria sum (${criterionMaxSum}) does not equal GAPC V4.0 total (${NBA_TOTAL_MAX_MARKS}).`,
      remediation: 'Ensure active GAPC V4.0 Tier-II 9-criterion weights are loaded.',
    });
  }

  for (const qCheck of dataset.aggregate.qualifyingChecks) {
    if (!qCheck.met) {
      issues.push({
        id: `val-qual-${qCheck.code}`,
        severity: 'warning',
        scope: qCheck.code as NBACriterionCode,
        title: `Qualifying Benchmark Below 60%: ${qCheck.label}`,
        detail: `${qCheck.code} is currently at ${qCheck.actualPercent}% (minimum ${qCheck.minPercent}% target).`,
        remediation: `Strengthen ${qCheck.code} documented metrics and verified supporting evidence.`,
      });
    }
  }

  // 4. Per-criterion bounds, approvals & evidence verification
  const criterionChecks: CriterionValidationCheck[] = dataset.criteriaReadiness.map((c) => {
    const withinBounds = c.earnedMarks >= 0 && c.earnedMarks <= c.maxMarks;
    const isQualifying = !['C4', 'C5', 'C6'].includes(c.code) || c.scorePercent >= 60;

    if (!withinBounds) {
      issues.push({
        id: `val-bounds-${c.code}`,
        severity: 'error',
        scope: c.code,
        title: `${c.code} Score Out of Bounds`,
        detail: `Earned ${c.earnedMarks} exceeds maximum ${c.maxMarks}.`,
        remediation: `Recalculate ${c.code} scores under ${c.route}.`,
      });
    }

    if (c.earnedMarks === 0) {
      issues.push({
        id: `val-zero-${c.code}`,
        severity: 'error',
        scope: c.code,
        title: `${c.code} (${c.title}) Has Zero Computed Marks`,
        detail: 'No scored institutional data has been persisted for this criterion.',
        remediation: `Enter or import verified records in ${c.route}.`,
      });
    }

    if (c.evidenceCount === 0) {
      issues.push({
        id: `val-noev-${c.code}`,
        severity: 'warning',
        scope: c.code,
        title: `${c.code} Missing Supporting Evidence`,
        detail: `No uploaded evidence documents are tagged to ${c.code}.`,
        remediation: `Upload authentic proof PDFs in ${c.route} or /documents.`,
      });
    } else if (c.verifiedEvidenceCount === 0) {
      issues.push({
        id: `val-unverev-${c.code}`,
        severity: 'warning',
        scope: c.code,
        title: `${c.code} Evidence Pending Coordinator Verification`,
        detail: `${c.evidenceCount} file(s) uploaded, 0 verified by HOD/Coordinator.`,
        remediation: `Review and verify ${c.code} evidence in ${c.route} or /documents.`,
      });
    }

    if (c.approvalStatus !== 'approved') {
      issues.push({
        id: `val-unapproved-${c.code}`,
        severity: c.approvalStatus === 'rejected' ? 'error' : 'info',
        scope: c.code,
        title: `${c.code} Sign-Off Status: ${c.approvalStatus.toUpperCase()}`,
        detail: `${c.code} has not completed HOD/NBA Coordinator formal approval.`,
        remediation: `Open ${c.route} and complete the Criterion Approval workflow.`,
      });
    }

    const status: CriterionValidationCheck['status'] =
      !withinBounds || c.earnedMarks === 0 || c.approvalStatus === 'rejected'
        ? 'fail'
        : c.verifiedEvidenceCount > 0 && c.approvalStatus === 'approved' && isQualifying
        ? 'pass'
        : 'warning';

    return {
      code: c.code,
      title: c.title,
      earnedMarks: c.earnedMarks,
      maxMarks: c.maxMarks,
      withinBounds,
      evidenceVerifiedCount: c.verifiedEvidenceCount,
      evidenceTotalCount: c.evidenceCount,
      approvalStatus: c.approvalStatus,
      passedQualifyingThreshold: isQualifying,
      status,
    };
  });

  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;
  const infoCount = issues.filter((i) => i.severity === 'info').length;
  const overallValid = errorCount === 0;

  const readinessGate: SARValidationReport['readinessGate'] =
    errorCount > 0
      ? 'Incomplete — Critical Blockers'
      : warningCount > 0 || dataset.approvedCriteriaCount < 9
      ? 'Conditional — Remediation Required'
      : 'Ready for Submission';

  return {
    validatedAt: new Date().toISOString(),
    institutionName: dataset.institutionName,
    academicYear: dataset.academicYear,
    overallValid,
    readinessGate,
    errorCount,
    warningCount,
    infoCount,
    totalEarned: dataset.aggregate.totalEarned,
    totalMax: dataset.aggregate.totalMax,
    issues,
    criterionChecks,
  };
}
