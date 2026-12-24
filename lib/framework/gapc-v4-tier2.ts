/**
 * Authoritative Accreditation Framework Configuration
 * Supports pluggable framework versions/tiers without changing application or scoring UI code.
 *
 * IMPORTANT: Self-assessment readiness bands are guidance estimates only; official NBA
 * accreditation awards depend on formal NBA evaluation team visits and statutory rules.
 */

export type NBACriterionCode = 'C1' | 'C2' | 'C3' | 'C4' | 'C5' | 'C6' | 'C7' | 'C8' | 'C9';
export type NBACriterionNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export type CriterionScoreKey =
  | 'c1_curriculum'
  | 'c2_teaching_learning'
  | 'c3_assessment_attainment'
  | 'c4_student_performance'
  | 'c5_faculty_information'
  | 'c6_faculty_contributions'
  | 'c7_facilities_support'
  | 'c8_continuous_improvement'
  | 'c9_support_governance';

export type ReadinessEstimateStatus =
  | 'Strong Readiness (Est. 6-Year Band)'
  | 'Moderate Readiness (Est. 3-Year Band)'
  | 'Developing Readiness (Below Target)';

export interface FrameworkSubCriterion {
  number: string;
  name: string;
  maxMarks: number;
}

export interface FrameworkCriterionDefinition {
  code: NBACriterionCode;
  number: NBACriterionNumber;
  scoreKey: CriterionScoreKey;
  title: string;
  shortTitle: string;
  description: string;
  route: string;
  maxMarks: number;
  evidenceRequired: number;
  subCriteria: readonly FrameworkSubCriterion[];
}

export interface NBAFrameworkReadinessRule {
  strongTotalMin: number;
  moderateTotalMin: number;
  qualifyingCriteria: readonly {
    code: NBACriterionCode;
    minPercent: number;
    label: string;
  }[];
  disclaimer: string;
}

export interface NBAFrameworkConfig {
  id: string;
  framework: string;
  version: string;
  tier: string;
  totalMarks: number;
  criteria: readonly { code: NBACriterionCode; maxMarks: number }[];
  criteriaDetails: readonly FrameworkCriterionDefinition[];
  readinessRules: NBAFrameworkReadinessRule;
}

export const GAPC_V4_TIER_II = {
  framework: 'NBA_GAPC',
  version: '4.0',
  tier: 'TIER_II',
  totalMarks: 1000,

  criteria: [
    { code: 'C1', maxMarks: 120 },
    { code: 'C2', maxMarks: 120 },
    { code: 'C3', maxMarks: 120 },
    { code: 'C4', maxMarks: 120 },
    { code: 'C5', maxMarks: 100 },
    { code: 'C6', maxMarks: 120 },
    { code: 'C7', maxMarks: 100 },
    { code: 'C8', maxMarks: 80 },
    { code: 'C9', maxMarks: 120 },
  ],
} as const;

export const GAPC_V4_TIER_II_DETAILS: readonly FrameworkCriterionDefinition[] = [
  {
    code: 'C1',
    number: 1,
    scoreKey: 'c1_curriculum',
    title: 'Outcome-Based Curriculum',
    shortTitle: 'Vision, Mission, PEOs & NcRF',
    description:
      'Vision, Mission, PEOs, dissemination process, National Credit Framework curriculum structure, and Course Articulation Matrix.',
    route: '/criterion1',
    maxMarks: GAPC_V4_TIER_II.criteria[0].maxMarks,
    evidenceRequired: 8,
    subCriteria: [
      { number: '1.1', name: 'Vision and Mission Statements of Dept & Institution (20 Marks)', maxMarks: 20 },
      { number: '1.2', name: 'Program Educational Objectives (PEOs) Formulation (25 Marks)', maxMarks: 25 },
      { number: '1.3', name: 'Dissemination Process to Stakeholders (15 Marks)', maxMarks: 15 },
      { number: '1.4', name: 'Curriculum Structure & NcRF (Total Hours / 30) (35 Marks)', maxMarks: 35 },
      { number: '1.5', name: 'Table 1.4.2.1 Course Articulation Matrix (25 Marks)', maxMarks: 25 },
    ],
  },
  {
    code: 'C2',
    number: 2,
    scoreKey: 'c2_teaching_learning',
    title: 'Outcome-Based Teaching-Learning',
    shortTitle: 'Pedagogy, ICT & Projects',
    description:
      'Adherence to academic calendar, pedagogical initiatives, ICT/LMS tools, experiential learning, and support for weak & advanced learners.',
    route: '/criterion2',
    maxMarks: GAPC_V4_TIER_II.criteria[1].maxMarks,
    evidenceRequired: 10,
    subCriteria: [
      { number: '2.1', name: 'Pedagogical Initiatives & ICT Teaching Tools (35 Marks)', maxMarks: 35 },
      { number: '2.2', name: 'Course Delivery, Lesson Plans & Academic Calendar (30 Marks)', maxMarks: 30 },
      { number: '2.3', name: 'Support for Weak & Advanced Learners (25 Marks)', maxMarks: 25 },
      { number: '2.4', name: 'Quality of Student Projects & Experiential Learning (30 Marks)', maxMarks: 30 },
    ],
  },
  {
    code: 'C3',
    number: 3,
    scoreKey: 'c3_assessment_attainment',
    title: 'Outcome-Based Assessment',
    shortTitle: 'CO-PO/PSO Attainment',
    description:
      'Course syllabus, Course Outcomes (COs), CIE/SEE rubrics, and PO1–PO12 & PSO attainment (80% direct + 20% indirect).',
    route: '/criterion3',
    maxMarks: GAPC_V4_TIER_II.criteria[2].maxMarks,
    evidenceRequired: 12,
    subCriteria: [
      { number: '3.1', name: 'Establishment of CO-PO/PSO Correlation (30 Marks)', maxMarks: 30 },
      { number: '3.2', name: 'CIE & SEE Assessment Tools (80% Direct + 20% Indirect) (50 Marks)', maxMarks: 50 },
      { number: '3.3', name: 'Evidence of Evaluation of CO & PO/PSO Attainment (40 Marks)', maxMarks: 40 },
    ],
  },
  {
    code: 'C4',
    number: 4,
    scoreKey: 'c4_student_performance',
    title: "Students' Performance",
    shortTitle: 'Enrolment, Success, API & Placements',
    description:
      'Enrolment ratio (20), success rate (20), academic performance API (25), placement / higher studies / startups (30), and professional activities (25).',
    route: '/criterion4',
    maxMarks: GAPC_V4_TIER_II.criteria[3].maxMarks,
    evidenceRequired: 10,
    subCriteria: [
      { number: '4.1', name: 'Enrolment Ratio (Table 4.1.1 - 20 Marks)', maxMarks: 20 },
      { number: '4.2', name: 'Success Rate in Stipulated Period (20 Marks)', maxMarks: 20 },
      { number: '4.3', name: 'Academic Performance Index API: X*(Y/Z) (25 Marks)', maxMarks: 25 },
      { number: '4.4', name: 'Placement, Higher Studies & Startups: P=0.3*Avg(P) (30 Marks)', maxMarks: 30 },
      { number: '4.5', name: 'Professional Activities, Chapters & Achievements (25 Marks)', maxMarks: 25 },
    ],
  },
  {
    code: 'C5',
    number: 5,
    scoreKey: 'c5_faculty_information',
    title: 'Faculty Information',
    shortTitle: 'Table 5A, SFR, Cadre & FQI',
    description:
      'Table 5A Faculty Master, Student-Faculty Ratio SFR (30), Faculty Cadre Proportion 1:2:6 (25), Faculty Qualification Index FQI (25), Retention (10) & Development (10).',
    route: '/criterion5',
    maxMarks: GAPC_V4_TIER_II.criteria[4].maxMarks,
    evidenceRequired: 12,
    subCriteria: [
      { number: '5.1', name: 'Student-Faculty Ratio SFR = S/TF (30 Marks)', maxMarks: 30 },
      { number: '5.2', name: 'Faculty Cadre Proportion 1:2:6 Benchmark (25 Marks)', maxMarks: 25 },
      { number: '5.3', name: 'Faculty Qualification Index FQI = 2.5*(10X+4Y)/RF (25 Marks)', maxMarks: 25 },
      { number: '5.4', name: 'Faculty Retention Index (10 Marks)', maxMarks: 10 },
      { number: '5.5', name: 'Faculty Innovations & Visiting/Adjunct Support (10 Marks)', maxMarks: 10 },
    ],
  },
  {
    code: 'C6',
    number: 6,
    scoreKey: 'c6_faculty_contributions',
    title: 'Faculty Contributions',
    shortTitle: 'Research, R&D, Consultancy, FDPs & IPR',
    description:
      'Faculty development (FDPs/MOOCs), pedagogical innovations, indexed research publications, sponsored R&D & consultancy grants, and patents/IPR.',
    route: '/criterion6',
    maxMarks: GAPC_V4_TIER_II.criteria[5].maxMarks,
    evidenceRequired: 10,
    subCriteria: [
      { number: '6.1', name: 'Professional Development (FDPs, STTPs & MOOCs) (20 Marks)', maxMarks: 20 },
      { number: '6.2', name: 'Academic, Pedagogical & Product Innovations (20 Marks)', maxMarks: 20 },
      { number: '6.3', name: 'Peer-Reviewed Research Publications (SCI/Scopus/WoS) (35 Marks)', maxMarks: 35 },
      { number: '6.4', name: 'Sponsored R&D Grants & Consultancy Projects (30 Marks)', maxMarks: 30 },
      { number: '6.5', name: 'Patents Published / Granted & IPR Contributions (15 Marks)', maxMarks: 15 },
    ],
  },
  {
    code: 'C7',
    number: 7,
    scoreKey: 'c7_facilities_support',
    title: 'Facilities and Technical Support',
    shortTitle: 'Labs, Technical Staff & Safety',
    description:
      'Adequacy of laboratories & technical staff, specialized facilities, maintenance logs, project laboratory, and laboratory safety compliance.',
    route: '/criterion7',
    maxMarks: GAPC_V4_TIER_II.criteria[6].maxMarks,
    evidenceRequired: 10,
    subCriteria: [
      { number: '7.1', name: 'Adequacy of Laboratories & Technical Manpower (35 Marks)', maxMarks: 35 },
      { number: '7.2', name: 'Additional Specialized Facilities & Utilization (25 Marks)', maxMarks: 25 },
      { number: '7.3', name: 'Laboratory Maintenance & Ambience (15 Marks)', maxMarks: 15 },
      { number: '7.4', name: 'Project Laboratory & Student Prototyping (10 Marks)', maxMarks: 10 },
      { number: '7.5', name: 'Laboratory Safety Measures & Checklists (15 Marks)', maxMarks: 15 },
    ],
  },
  {
    code: 'C8',
    number: 8,
    scoreKey: 'c8_continuous_improvement',
    title: 'Continuous Improvement',
    shortTitle: 'Audit & Corrective Action Plans',
    description:
      'Action taken based on PO/PSO attainment evaluation, internal/external academic audits, and measurable improvement in placement/admissions.',
    route: '/criterion8',
    maxMarks: GAPC_V4_TIER_II.criteria[7].maxMarks,
    evidenceRequired: 8,
    subCriteria: [
      { number: '8.1', name: 'Actions Taken on PO/PSO Attainment Gaps (35 Marks)', maxMarks: 35 },
      { number: '8.2', name: 'Academic Audit & Follow-up Implementation (25 Marks)', maxMarks: 25 },
      { number: '8.3', name: 'Improvements in Placement, Higher Studies & Intake (20 Marks)', maxMarks: 20 },
    ],
  },
  {
    code: 'C9',
    number: 9,
    scoreKey: 'c9_support_governance',
    title: 'Student Support Systems and Governance',
    shortTitle: 'First-Year Support, Mentoring & Governance',
    description:
      'Mentoring system, first-year induction & academics, stakeholder feedback, professional chapters, institutional governance, and budget allocation.',
    route: '/criterion9',
    maxMarks: GAPC_V4_TIER_II.criteria[8].maxMarks,
    evidenceRequired: 10,
    subCriteria: [
      { number: '9.1', name: 'Mentoring, Induction & First-Year Support (35 Marks)', maxMarks: 35 },
      { number: '9.2', name: 'Feedback Collection, Analysis & Action Taken (25 Marks)', maxMarks: 25 },
      { number: '9.3', name: 'Governance Structure & Strategic Plan (30 Marks)', maxMarks: 30 },
      { number: '9.4', name: 'Budget Allocation vs Expenditure & Learning Resources (30 Marks)', maxMarks: 30 },
    ],
  },
] as const;

export const GAPC_V4_TIER_II_CONFIG: NBAFrameworkConfig = {
  id: 'NBA_GAPC_4.0_TIER_II',
  framework: GAPC_V4_TIER_II.framework,
  version: GAPC_V4_TIER_II.version,
  tier: GAPC_V4_TIER_II.tier,
  totalMarks: GAPC_V4_TIER_II.totalMarks,
  criteria: GAPC_V4_TIER_II.criteria,
  criteriaDetails: GAPC_V4_TIER_II_DETAILS,
  readinessRules: {
    strongTotalMin: 750,
    moderateTotalMin: 650,
    qualifyingCriteria: [
      { code: 'C4', minPercent: 60, label: 'Criterion 4 >= 60% target benchmark' },
      { code: 'C5', minPercent: 60, label: 'Criterion 5 >= 60% target benchmark' },
      { code: 'C6', minPercent: 60, label: 'Criterion 6 >= 60% target benchmark' },
    ],
    disclaimer:
      'Self-assessment readiness estimate only — official NBA accreditation status requires formal peer-team evaluation and manual verification.',
  },
};

/**
 * Pluggable framework registry allowing future NBA versions / tiers to be registered
 * and selected dynamically without rewriting UI or scoring code.
 */
export const NBA_FRAMEWORK_REGISTRY: Record<string, NBAFrameworkConfig> = {
  [GAPC_V4_TIER_II_CONFIG.id]: GAPC_V4_TIER_II_CONFIG,
};

export function getNBAFrameworkConfig(frameworkId: string = GAPC_V4_TIER_II_CONFIG.id): NBAFrameworkConfig {
  return NBA_FRAMEWORK_REGISTRY[frameworkId] || GAPC_V4_TIER_II_CONFIG;
}

export function getFrameworkCriteria(
  framework: NBAFrameworkConfig = GAPC_V4_TIER_II_CONFIG
): readonly FrameworkCriterionDefinition[] {
  return framework.criteriaDetails;
}

export function getCriterionDefinition(
  criterion: NBACriterionCode | NBACriterionNumber | string,
  framework: NBAFrameworkConfig = GAPC_V4_TIER_II_CONFIG
): FrameworkCriterionDefinition | undefined {
  const normalized = String(criterion).toUpperCase().trim();
  const code = normalized.startsWith('C') ? normalized : `C${normalized}`;
  return framework.criteriaDetails.find((c) => c.code === code);
}

export function getCriterionMaxMarks(
  criterion: NBACriterionCode | NBACriterionNumber | string,
  framework: NBAFrameworkConfig = GAPC_V4_TIER_II_CONFIG
): number {
  return getCriterionDefinition(criterion, framework)?.maxMarks ?? 0;
}

export function getFrameworkTotalMarks(
  framework: NBAFrameworkConfig = GAPC_V4_TIER_II_CONFIG
): number {
  return framework.criteria.reduce((sum, item) => sum + item.maxMarks, 0);
}

export function isValidNBACriterionCode(
  value: string,
  framework: NBAFrameworkConfig = GAPC_V4_TIER_II_CONFIG
): boolean {
  const normalized = value.toUpperCase().trim();
  return framework.criteria.some((c) => c.code === normalized);
}

export function evaluateFrameworkReadiness(
  scoresByKey: Record<CriterionScoreKey, number>,
  framework: NBAFrameworkConfig = GAPC_V4_TIER_II_CONFIG
): {
  totalEarned: number;
  totalMax: number;
  percentage: number;
  readinessEstimate: ReadinessEstimateStatus;
  qualifyingChecks: { code: NBACriterionCode; label: string; minPercent: number; actualPercent: number; met: boolean }[];
  disclaimer: string;
} {
  const totalMax = getFrameworkTotalMarks(framework);
  const totalEarned = Number(
    framework.criteriaDetails
      .reduce((acc, def) => acc + (scoresByKey[def.scoreKey] || 0), 0)
      .toFixed(2)
  );
  const percentage = totalMax > 0 ? Number(((totalEarned / totalMax) * 100).toFixed(2)) : 0;

  const qualifyingChecks = framework.readinessRules.qualifyingCriteria.map((rule) => {
    const def = getCriterionDefinition(rule.code, framework);
    const earned = def ? scoresByKey[def.scoreKey] || 0 : 0;
    const maxMarks = def?.maxMarks || 100;
    const actualPercent = Number(((earned / maxMarks) * 100).toFixed(2));
    return {
      code: rule.code,
      label: rule.label,
      minPercent: rule.minPercent,
      actualPercent,
      met: actualPercent >= rule.minPercent,
    };
  });

  const allQualifyingMet = qualifyingChecks.every((q) => q.met);
  let readinessEstimate: ReadinessEstimateStatus;
  if (totalEarned >= framework.readinessRules.strongTotalMin && allQualifyingMet) {
    readinessEstimate = 'Strong Readiness (Est. 6-Year Band)';
  } else if (totalEarned >= framework.readinessRules.moderateTotalMin) {
    readinessEstimate = 'Moderate Readiness (Est. 3-Year Band)';
  } else {
    readinessEstimate = 'Developing Readiness (Below Target)';
  }

  return {
    totalEarned,
    totalMax,
    percentage,
    readinessEstimate,
    qualifyingChecks,
    disclaimer: framework.readinessRules.disclaimer,
  };
}
