/**
 * NBA Self-Assessment Report (SAR) Mathematical Calculation Engine
 * Driven by the single framework configuration in `lib/framework/gapc-v4-tier2.ts`.
 */
import {
  GAPC_V4_TIER_II,
  GAPC_V4_TIER_II_CONFIG,
  evaluateFrameworkReadiness,
  getCriterionMaxMarks,
  getFrameworkTotalMarks,
  type CriterionScoreKey,
  type NBAFrameworkConfig,
  type ReadinessEstimateStatus,
} from './framework/gapc-v4-tier2';

export {
  GAPC_V4_TIER_II,
  GAPC_V4_TIER_II_CONFIG,
  type NBAFrameworkConfig,
  type ReadinessEstimateStatus,
};

// ============================================================================
// CRITERION 1: OUTCOMES & CURRICULUM (Framework-Driven Marks)
// ============================================================================

/**
 * Calculates course credits according to the National Credit Framework (NcRF).
 * Total Hours / 30. Rounded to 1 decimal place.
 */
export function calculateNcRFCredits(
  lectureHours: number,
  tutorialHours: number = 0,
  labHours: number = 0,
  selfStudyHours: number = 0
): { totalHours: number; credits: number } {
  const totalHours = lectureHours + tutorialHours + labHours + selfStudyHours;
  const credits = Number((totalHours / 30).toFixed(1));
  return { totalHours, credits };
}

/**
 * Calculates average correlation for a specific PO/PSO in the Program Articulation Matrix.
 * Correlation values: 0 / '-' = No correlation, 1 = Low, 2 = Medium, 3 = High.
 */
export function calculateArticulationAverage(ratings: number[]): {
  average: number;
  mappedCount: number;
  totalCourses: number;
} {
  const activeRatings = ratings.filter((r) => r > 0);
  const totalCourses = ratings.length;
  const mappedCount = activeRatings.length;
  if (mappedCount === 0) return { average: 0, mappedCount: 0, totalCourses };
  const sum = activeRatings.reduce((acc, curr) => acc + curr, 0);
  const average = Number((sum / mappedCount).toFixed(2));
  return { average, mappedCount, totalCourses };
}

// ============================================================================
// CRITERION 4: STUDENTS' PERFORMANCE (120 MARKS)
// ============================================================================

export interface BatchEnrolmentInput {
  sanctionedN: number;
  admittedN1: number;
  supernumeraryN4?: number;
}

/**
 * Criterion 4.1: Enrolment Ratio (20 Marks)
 * ER = (N1 + N4) / N * 100
 * Average ER = (ER1 + ER2 + ER3) / 3
 * Score Table:
 * >= 90% -> 20
 * >= 80% -> 17
 * >= 70% -> 14
 * >= 60% -> 11
 * >= 50% -> 8
 * >= 40% -> 5
 * < 40%  -> 0
 */
export function calculateEnrolmentRatio(batches: BatchEnrolmentInput[]): {
  enrolmentRatios: number[];
  averageER: number;
  marks: number;
} {
  if (batches.length === 0) return { enrolmentRatios: [], averageER: 0, marks: 0 };

  const enrolmentRatios = batches.map((b) => {
    const totalAdmitted = b.admittedN1 + (b.supernumeraryN4 || 0);
    if (b.sanctionedN <= 0) return 0;
    return Number(((totalAdmitted / b.sanctionedN) * 100).toFixed(2));
  });

  const sumER = enrolmentRatios.reduce((acc, curr) => acc + curr, 0);
  const averageER = Number((sumER / batches.length).toFixed(2));

  let marks = 0;
  if (averageER >= 90) marks = 20;
  else if (averageER >= 80) marks = 17;
  else if (averageER >= 70) marks = 14;
  else if (averageER >= 60) marks = 11;
  else if (averageER >= 50) marks = 8;
  else if (averageER >= 40) marks = 5;
  else marks = 0;

  return { enrolmentRatios, averageER, marks };
}

export interface SuccessRateBatchInput {
  sanctionedN: number;
  admittedN1: number;
  lateralN2: number;
  graduatedWithoutBacklogs: number; // Graduated in 4 years without backlogs
  graduatedWithBacklogs: number; // Graduated in 4 years with backlogs
}

/**
 * Criterion 4.2: Success Rate in Stipulated Period (20 Marks in GAPC V4.0 Tier-II)
 * Capped lateral entry at 10% of sanctioned intake N
 * Success Rate = (Graduated / Effective Admitted) * 100
 * Points = (maxMarks / 100) * Average SR, capped at maxMarks (default 20)
 */
export function calculateSuccessRate(
  batches: SuccessRateBatchInput[],
  maxMarks: number = 20
): {
  batchSuccessRates: { withoutBacklog: number; withBacklog: number; totalSR: number }[];
  averageSuccessRate: number;
  marks: number;
} {
  if (batches.length === 0) return { batchSuccessRates: [], averageSuccessRate: 0, marks: 0 };

  const batchSuccessRates = batches.map((b) => {
    const effectiveLateral = Math.min(b.lateralN2, Math.round(b.sanctionedN * 0.1));
    const effectiveAdmitted = b.admittedN1 + effectiveLateral;
    if (effectiveAdmitted <= 0) {
      return { withoutBacklog: 0, withBacklog: 0, totalSR: 0 };
    }
    const withoutBacklog = Number(((b.graduatedWithoutBacklogs / effectiveAdmitted) * 100).toFixed(2));
    const withBacklog = Number(((b.graduatedWithBacklogs / effectiveAdmitted) * 100).toFixed(2));
    const totalSR = Number((((b.graduatedWithoutBacklogs + b.graduatedWithBacklogs) / effectiveAdmitted) * 100).toFixed(2));
    return { withoutBacklog, withBacklog, totalSR };
  });

  const avgSR =
    batchSuccessRates.reduce((acc, curr) => acc + curr.totalSR, 0) / batchSuccessRates.length;
  const averageSuccessRate = Number(avgSR.toFixed(2));
  const rawPoints = (maxMarks / 100) * averageSuccessRate;
  const marks = Number(Math.min(maxMarks, rawPoints).toFixed(2));

  return { batchSuccessRates, averageSuccessRate, marks };
}

export interface AcademicPerformanceYearInput {
  studyYear: 1 | 2 | 3; // 1st, 2nd, or 3rd year
  meanGpaPercentageX: number; // scaled to 10
  successfulProceedingY: number;
  totalAppearedZ: number;
}

/**
 * Criterion 4.3: Academic Performance Index (25 Marks in GAPC V4.0 Tier-II)
 * Yearly API = min(10, X * (Y / Z))
 * Total Marks = (Average API / 10) * maxMarks, capped at maxMarks (default 25)
 */
export function calculateAcademicPerformance(
  years: AcademicPerformanceYearInput[],
  maxMarks: number = 25
): {
  yearlyScores: { studyYear: number; api: number; marks: number }[];
  totalMarks: number;
} {
  if (years.length === 0) return { yearlyScores: [], totalMarks: 0 };

  const perYearCap = Number((maxMarks / years.length).toFixed(2));
  const yearlyScores = years.map((y) => {
    const ratio = y.totalAppearedZ > 0 ? y.successfulProceedingY / y.totalAppearedZ : 0;
    const api = Number(Math.min(10, y.meanGpaPercentageX * ratio).toFixed(2));
    const marks = Number(Math.min(perYearCap, (api / 10) * perYearCap).toFixed(2));
    return { studyYear: y.studyYear, api, marks };
  });

  const avgApi =
    yearlyScores.reduce((acc, curr) => acc + curr.api, 0) / yearlyScores.length;
  const totalMarks = Number(Math.min(maxMarks, (avgApi / 10) * maxMarks).toFixed(2));

  return { yearlyScores, totalMarks };
}

export interface PlacementYearInput {
  finalYearStrengthFS: number;
  placedX: number;
  higherStudiesY: number;
  entrepreneurshipZ: number;
}

/**
 * Criterion 4.4: Placement, Higher Studies & Entrepreneurship (30 Marks)
 * P = ((X + Y + Z) / FS) * 100
 * Points = 0.3 * Average P (Capped at 30)
 */
export function calculatePlacementIndex(records: PlacementYearInput[]): {
  percentages: number[];
  averageP: number;
  marks: number;
} {
  if (records.length === 0) return { percentages: [], averageP: 0, marks: 0 };

  const percentages = records.map((r) => {
    if (r.finalYearStrengthFS <= 0) return 0;
    const total = r.placedX + r.higherStudiesY + r.entrepreneurshipZ;
    return Number(((total / r.finalYearStrengthFS) * 100).toFixed(2));
  });

  const sumP = percentages.reduce((acc, curr) => acc + curr, 0);
  const averageP = Number((sumP / records.length).toFixed(2));
  const rawMarks = 0.3 * averageP;
  const marks = Number(Math.min(30, rawMarks).toFixed(2));

  return { percentages, averageP, marks };
}

// ============================================================================
// CRITERION 5: FACULTY INFORMATION & CONTRIBUTIONS (100 MARKS)
// ============================================================================

export interface SFRInput {
  totalStudentsS: number;
  regularFacultyF: number;
  professorsOfPracticePoP: number;
  womenPoP: number;
  contractAdjunctFF?: number;
}

/**
 * Criterion 5.1: Student-Faculty Ratio (30 Marks)
 * TF = F + PoP - FF
 * PoP capped at max 20% of regular faculty (5% reserved for women PoP)
 * SFR = S / TF
 * Scoring:
 * SFR <= 15 -> 30 Marks
 * 15 < SFR <= 25 -> 30 - 1.5 * (SFR - 15)
 * SFR > 25 -> 0 Marks
 */
export function calculateSFR(input: SFRInput): {
  effectivePoP: number;
  totalFacultyTF: number;
  sfr: number;
  marks: number;
} {
  const maxGeneralPoP = input.regularFacultyF * 0.15;
  const maxWomenPoP = input.regularFacultyF * 0.05;
  const cappedWomenPoP = Math.min(input.womenPoP, maxWomenPoP);
  const nonWomenPoP = Math.max(0, input.professorsOfPracticePoP - input.womenPoP);
  const cappedGeneralPoP = Math.min(nonWomenPoP, maxGeneralPoP);
  const effectivePoP = cappedGeneralPoP + cappedWomenPoP;

  const totalFacultyTF = input.regularFacultyF + effectivePoP - (input.contractAdjunctFF || 0);

  if (totalFacultyTF <= 0) {
    return { effectivePoP, totalFacultyTF: 0, sfr: 0, marks: 0 };
  }

  const sfr = Number((input.totalStudentsS / totalFacultyTF).toFixed(2));

  let marks = 0;
  if (sfr <= 15) {
    marks = 30;
  } else if (sfr <= 25) {
    marks = Number((30 - 1.5 * (sfr - 15)).toFixed(2));
  } else {
    marks = 0;
  }

  return { effectivePoP, totalFacultyTF, sfr, marks };
}

/**
 * Criterion 5.2: Faculty Qualification Index (25 Marks)
 * RF = S / 20
 * FQI = 2.5 * (10X + 4Y) / RF
 * where X = Ph.D. Faculty, Y = M.Tech Faculty.
 * Capped at 25 Marks.
 */
export function calculateFQI(
  totalStudentsS: number,
  phdFacultyX: number,
  mtechFacultyY: number
): {
  requiredFacultyRF: number;
  fqi: number;
  marks: number;
} {
  const requiredFacultyRF = totalStudentsS / 20;
  if (requiredFacultyRF <= 0) return { requiredFacultyRF: 0, fqi: 0, marks: 0 };

  const rawScore = (2.5 * (10 * phdFacultyX + 4 * mtechFacultyY)) / requiredFacultyRF;
  const marks = Number(Math.min(25, rawScore).toFixed(2));
  const fqi = Number(rawScore.toFixed(2));

  return { requiredFacultyRF, fqi, marks };
}

/**
 * Criterion 5.3: Faculty Cadre Proportion (25 Marks)
 * Benchmark ratio: 1 : 2 : 6 (Prof : Assoc Prof : Asst Prof)
 * RF1 = RF / 9, RF2 = (2 * RF) / 9, RF3 = (6 * RF) / 9
 * Score = ( (AF1 / RF1) + (AF2 * 0.6 / RF2) + (AF3 * 0.4 / RF3) ) * 12.5 (Capped at 25)
 */
export function calculateCadreProportion(
  totalStudentsS: number,
  actualProfAF1: number,
  actualAssocAF2: number,
  actualAsstAF3: number
): {
  requiredProfRF1: number;
  requiredAssocRF2: number;
  requiredAsstRF3: number;
  cadreScore: number;
  marks: number;
} {
  const rf = totalStudentsS / 20;
  if (rf <= 0) {
    return {
      requiredProfRF1: 0,
      requiredAssocRF2: 0,
      requiredAsstRF3: 0,
      cadreScore: 0,
      marks: 0,
    };
  }

  const rf1 = rf / 9;
  const rf2 = (2 * rf) / 9;
  const rf3 = (6 * rf) / 9;

  const profComponent = rf1 > 0 ? Math.min(1, actualProfAF1 / rf1) : 0;
  const assocComponent = rf2 > 0 ? Math.min(1, (actualAssocAF2 * 0.6) / rf2) : 0;
  const asstComponent = rf3 > 0 ? Math.min(1, (actualAsstAF3 * 0.4) / rf3) : 0;

  const rawScore = (profComponent + assocComponent + asstComponent) * 12.5;
  const marks = Number(Math.min(25, rawScore).toFixed(2));

  return {
    requiredProfRF1: Number(rf1.toFixed(2)),
    requiredAssocRF2: Number(rf2.toFixed(2)),
    requiredAsstRF3: Number(rf3.toFixed(2)),
    cadreScore: Number(rawScore.toFixed(2)),
    marks,
  };
}

export interface RetentionTiers {
  lessThan1YrA: number; // A * 0
  oneToTwoYrsB: number; // B * 1
  twoToThreeYrsC: number; // C * 2
  threeToFourYrsD: number; // D * 3
  fivePlusYrsE: number; // E * 4
}

/**
 * Criterion 5.4: Faculty Retention (10 Marks)
 * FR = ((A*0) + (B*1) + (C*2) + (D*3) + (E*4)) / RF * 2.5
 * Capped at 10 Marks.
 */
export function calculateFacultyRetention(
  totalStudentsS: number,
  tiers: RetentionTiers
): {
  weightedRetentionSum: number;
  marks: number;
} {
  const rf = totalStudentsS / 20;
  if (rf <= 0) return { weightedRetentionSum: 0, marks: 0 };

  const weightedSum =
    tiers.lessThan1YrA * 0 +
    tiers.oneToTwoYrsB * 1 +
    tiers.twoToThreeYrsC * 2 +
    tiers.threeToFourYrsD * 3 +
    tiers.fivePlusYrsE * 4;

  const rawScore = (weightedSum / rf) * 2.5;
  const marks = Number(Math.min(10, rawScore).toFixed(2));

  return { weightedRetentionSum: weightedSum, marks };
}

// ============================================================================
// CRITERION 6: FACULTY CONTRIBUTIONS (120 MARKS)
// ============================================================================

/**
 * Criterion 6 R&D / Consultancy Score Thresholds (Max 15 Marks for funding scale)
 * >= 15 Lacs -> 15 marks
 * 12 - 15   -> 12
 * 9 - 12    -> 9
 * 6 - 9     -> 6
 * 3 - 6     -> 3
 * 1 - 3     -> 1
 * < 1       -> 0
 */
export function calculateResearchConsultancyPoints(amountInLakhs: number): number {
  if (amountInLakhs >= 15) return 15;
  if (amountInLakhs >= 12) return 12;
  if (amountInLakhs >= 9) return 9;
  if (amountInLakhs >= 6) return 6;
  if (amountInLakhs >= 3) return 3;
  if (amountInLakhs >= 1) return 1;
  return 0;
}

// ============================================================================
// CRITERION 9: FIRST YEAR SFR & STUDENT SUPPORT (120 MARKS)
// ============================================================================

/**
 * Criterion 9: First Year Faculty Ratio (5 Marks)
 * Percentage = (NS1 * 0.8 + NS2 * 0.2) / RF4 * 100
 * > 80%   -> 5
 * 70 - 80 -> 4
 * 60 - 70 -> 3
 * 50 - 60 -> 2
 * 40 - 50 -> 1
 * < 40    -> 0
 */
export function calculateFirstYearSFRMarks(
  ns1: number,
  ns2: number,
  rf4: number
): { percentage: number; marks: number } {
  if (rf4 <= 0) return { percentage: 0, marks: 0 };

  const effectiveStaff = ns1 * 0.8 + ns2 * 0.2;
  const percentage = Number(((effectiveStaff / rf4) * 100).toFixed(2));

  let marks = 0;
  if (percentage > 80) marks = 5;
  else if (percentage >= 70) marks = 4;
  else if (percentage >= 60) marks = 3;
  else if (percentage >= 50) marks = 2;
  else if (percentage >= 40) marks = 1;
  else marks = 0;

  return { percentage, marks };
}

// ============================================================================
// COMPREHENSIVE 9-CRITERION AGGREGATOR (DRIVEN BY FRAMEWORK CONFIGURATION)
// ============================================================================

export type CriterionScoresBreakdown = Record<CriterionScoreKey, number>;

export const NBA_MAX_MARKS: Record<keyof CriterionScoresBreakdown, number> = {
  c1_curriculum: getCriterionMaxMarks('C1'),
  c2_teaching_learning: getCriterionMaxMarks('C2'),
  c3_assessment_attainment: getCriterionMaxMarks('C3'),
  c4_student_performance: getCriterionMaxMarks('C4'),
  c5_faculty_information: getCriterionMaxMarks('C5'),
  c6_faculty_contributions: getCriterionMaxMarks('C6'),
  c7_facilities_support: getCriterionMaxMarks('C7'),
  c8_continuous_improvement: getCriterionMaxMarks('C8'),
  c9_support_governance: getCriterionMaxMarks('C9'),
};

export const NBA_CRITERION_MAX_BY_NUMBER: Record<'1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9', number> = {
  '1': getCriterionMaxMarks('C1'),
  '2': getCriterionMaxMarks('C2'),
  '3': getCriterionMaxMarks('C3'),
  '4': getCriterionMaxMarks('C4'),
  '5': getCriterionMaxMarks('C5'),
  '6': getCriterionMaxMarks('C6'),
  '7': getCriterionMaxMarks('C7'),
  '8': getCriterionMaxMarks('C8'),
  '9': getCriterionMaxMarks('C9'),
};

export const NBA_TOTAL_MAX_MARKS = getFrameworkTotalMarks(GAPC_V4_TIER_II_CONFIG);

export function aggregateNBAScore(
  scores: Partial<CriterionScoresBreakdown>,
  framework: NBAFrameworkConfig = GAPC_V4_TIER_II_CONFIG
): {
  frameworkId: string;
  frameworkVersion: string;
  breakdown: CriterionScoresBreakdown;
  totalEarned: number;
  totalMax: number;
  percentage: number;
  readinessEstimate: ReadinessEstimateStatus;
  qualifyingChecks: ReturnType<typeof evaluateFrameworkReadiness>['qualifyingChecks'];
  disclaimer: string;
} {
  const clamp = (val: number | undefined, max: number) =>
    Number(Math.max(0, Math.min(max, Number(val) || 0)).toFixed(2));

  const maxFor = (code: 'C1' | 'C2' | 'C3' | 'C4' | 'C5' | 'C6' | 'C7' | 'C8' | 'C9') =>
    getCriterionMaxMarks(code, framework);

  const breakdown: CriterionScoresBreakdown = {
    c1_curriculum: clamp(scores.c1_curriculum, maxFor('C1')),
    c2_teaching_learning: clamp(scores.c2_teaching_learning, maxFor('C2')),
    c3_assessment_attainment: clamp(scores.c3_assessment_attainment, maxFor('C3')),
    c4_student_performance: clamp(scores.c4_student_performance, maxFor('C4')),
    c5_faculty_information: clamp(scores.c5_faculty_information, maxFor('C5')),
    c6_faculty_contributions: clamp(scores.c6_faculty_contributions, maxFor('C6')),
    c7_facilities_support: clamp(scores.c7_facilities_support, maxFor('C7')),
    c8_continuous_improvement: clamp(scores.c8_continuous_improvement, maxFor('C8')),
    c9_support_governance: clamp(scores.c9_support_governance, maxFor('C9')),
  };

  const evaluation = evaluateFrameworkReadiness(breakdown, framework);

  return {
    frameworkId: framework.id,
    frameworkVersion: framework.version,
    breakdown,
    totalEarned: evaluation.totalEarned,
    totalMax: evaluation.totalMax,
    percentage: evaluation.percentage,
    readinessEstimate: evaluation.readinessEstimate,
    qualifyingChecks: evaluation.qualifyingChecks,
    disclaimer: evaluation.disclaimer,
  };
}

// ─── CONVENIENCE WRAPPERS FOR DASHBOARD & REPORTS ──────────────────
export function calculateSFRMarks(totalStudents: number, totalFaculty: number): { sfr: number; marks: number } {
  const res = calculateSFR({
    totalStudentsS: totalStudents,
    regularFacultyF: totalFaculty,
    professorsOfPracticePoP: 0,
    womenPoP: 0,
  });
  return { sfr: res.sfr, marks: res.marks };
}

export function calculateCadreRatioMarks(
  totalFaculty: number,
  profs: number,
  assocProfs: number,
  asstProfs: number
): { cadreScore: number; marks: number } {
  const students = totalFaculty > 0 ? totalFaculty * 20 : 0;
  const res = calculateCadreProportion(students, profs, assocProfs, asstProfs);
  return { cadreScore: res.cadreScore, marks: res.marks };
}

export function calculateFacultyQualificationMarks(
  totalFaculty: number,
  phdCount: number
): { fqi: number; marks: number } {
  const students = totalFaculty > 0 ? totalFaculty * 20 : 0;
  const mtechCount = Math.max(0, totalFaculty - phdCount);
  const res = calculateFQI(students, phdCount, mtechCount);
  return { fqi: res.fqi, marks: res.marks };
}

export function calculateFacultyRetentionMarks(
  totalStudents: number,
  tiers: RetentionTiers
): { weightedRetentionSum: number; marks: number } {
  return calculateFacultyRetention(totalStudents, tiers);
}
