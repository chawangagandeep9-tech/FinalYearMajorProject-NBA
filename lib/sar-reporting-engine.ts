'use client';

import * as XLSX from 'xlsx';
import {
  aggregateNBAScore,
  NBA_MAX_MARKS,
  NBA_TOTAL_MAX_MARKS,
} from './nba-math-engine';
import { NBA_CRITERIA_METADATA, NBACriterionCode } from './faculty-types';
import { getDashboardStats } from './dashboard-data';

type DashboardStats = Awaited<ReturnType<typeof getDashboardStats>>;
import {
  ApprovalStatus,
  CriterionApprovalRecord,
  CriterionNo,
  getAllCriterionApprovals,
} from './criterion-approvals';
import { getActiveAcademicYear } from './academic-year-master';
import {
  CentralMasterOverview,
  getCentralMasterOverview,
} from './central-integration-engine';
import {
  CentralEvidenceItem,
  getUnifiedEvidenceRepository,
} from './evidence-repository';
import { getStorageObject } from './storage';
import {
  C1CurriculumRecord,
  C2PedagogyRecord,
  C3AssessmentRecord,
  getC1Records,
  getC2Records,
  getC3Records,
} from './c1-c2-c3-data';
import {
  C8ImprovementRecord,
  C9StudentSupportRecord,
  getC8Records,
  getC9Records,
} from './c8-c9-data';

export interface CriterionReadinessItem {
  criterionNo: CriterionNo;
  code: NBACriterionCode;
  title: string;
  route: string;
  maxMarks: number;
  earnedMarks: number;
  scorePercent: number;
  approvalStatus: ApprovalStatus;
  evidenceCount: number;
  verifiedEvidenceCount: number;
  blockers: string[];
}

export interface ComplianceGapAlert {
  id: string;
  severity: 'critical' | 'warning' | 'info';
  criterion: NBACriterionCode | 'CENTRAL';
  title: string;
  description: string;
  recommendedAction: string;
  routeHref: string;
}

export interface LiveSARSnapshot {
  institutionName: string;
  institutionCode: string;
  affiliatedUniversity: string;
  programName: string;
  departmentName: string;
  academicYear: string;
  principalName: string;
  hodName: string;
  nbaCoordinator: string;
  email: string;
  phone: string;
  address: string;
  generatedAt: string;
  dashboard: DashboardStats;
  aggregate: ReturnType<typeof aggregateNBAScore>;
  centralOverview: CentralMasterOverview;
  approvals: Record<CriterionNo, CriterionApprovalRecord>;
  criteriaReadiness: CriterionReadinessItem[];
  overallReadinessPercent: number;
  approvedCriteriaCount: number;
  actionableGaps: ComplianceGapAlert[];
  evidenceItems: CentralEvidenceItem[];
  c1Records: C1CurriculumRecord[];
  c2Records: C2PedagogyRecord[];
  c3Records: C3AssessmentRecord[];
  c8Records: C8ImprovementRecord[];
  c9Records: C9StudentSupportRecord[];
}

const CRITERION_MAX_BY_NO: Record<CriterionNo, number> = {
  1: NBA_MAX_MARKS.c1_curriculum,
  2: NBA_MAX_MARKS.c2_teaching_learning,
  3: NBA_MAX_MARKS.c3_assessment_attainment,
  4: NBA_MAX_MARKS.c4_student_performance,
  5: NBA_MAX_MARKS.c5_faculty_information,
  6: NBA_MAX_MARKS.c6_faculty_contributions,
  7: NBA_MAX_MARKS.c7_facilities_support,
  8: NBA_MAX_MARKS.c8_continuous_improvement,
  9: NBA_MAX_MARKS.c9_support_governance,
};

function buildGapsForCriterion(
  criterionNo: CriterionNo,
  earned: number,
  maxMarks: number,
  approval: ApprovalStatus,
  evidenceCount: number,
  verifiedEvidenceCount: number
): string[] {
  const blockers: string[] = [];
  if (earned <= 0) blockers.push('No scored records available yet (0 marks).');
  else if (earned < maxMarks * 0.5) blockers.push(`Score below 50% threshold (${earned}/${maxMarks}).`);
  if (evidenceCount === 0) blockers.push('No supporting evidence attached.');
  else if (verifiedEvidenceCount === 0) blockers.push('Attached evidence pending coordinator verification.');
  if (approval === 'rejected') blockers.push('Criterion was returned/rejected — check remarks.');
  else if (approval !== 'approved') blockers.push(`Sign-off status is "${approval}" (requires approval).`);
  return blockers;
}

export async function compileLiveSARSnapshot(options?: {
  collegeId?: string;
  programName?: string;
  departmentName?: string;
  academicYear?: string;
}): Promise<LiveSARSnapshot> {
  const collegeId = options?.collegeId;
  const activeYear = options?.academicYear || (await getActiveAcademicYear(collegeId));

  const settings = getStorageObject<any>('college_settings', {}, collegeId);
  const profileObj = getStorageObject<any>('college_profile', {}, collegeId);
  const inst = { ...profileObj, ...settings };

  const [
    dashboard,
    approvals,
    centralOverview,
    evidenceItems,
    c1Records,
    c2Records,
    c3Records,
    c8Records,
    c9Records,
  ] = await Promise.all([
    getDashboardStats(collegeId),
    getAllCriterionApprovals(activeYear, collegeId),
    getCentralMasterOverview(collegeId),
    getUnifiedEvidenceRepository({}, collegeId),
    getC1Records(collegeId),
    getC2Records(collegeId),
    getC3Records(collegeId),
    getC8Records(collegeId),
    getC9Records(collegeId),
  ]);

  const aggregate = aggregateNBAScore({
    c1_curriculum: dashboard.criterion_scores['1'],
    c2_teaching_learning: dashboard.criterion_scores['2'],
    c3_assessment_attainment: dashboard.criterion_scores['3'],
    c4_student_performance: dashboard.criterion_scores['4'],
    c5_faculty_information: dashboard.criterion_scores['5'],
    c6_faculty_contributions: dashboard.criterion_scores['6'],
    c7_facilities_support: dashboard.criterion_scores['7'],
    c8_continuous_improvement: dashboard.criterion_scores['8'],
    c9_support_governance: dashboard.criterion_scores['9'],
  });

  const criteriaReadiness: CriterionReadinessItem[] = [];
  const actionableGaps: ComplianceGapAlert[] = [];

  for (let i = 1 as CriterionNo; i <= 9; i = (i + 1) as CriterionNo) {
    const code = `C${i}` as NBACriterionCode;
    const meta = NBA_CRITERIA_METADATA[code];
    const maxMarks = CRITERION_MAX_BY_NO[i];
    const earnedMarks = Number(Math.min(maxMarks, Number(dashboard.criterion_scores[String(i)] || 0)).toFixed(1));
    const scorePercent = maxMarks > 0 ? Number(((earnedMarks / maxMarks) * 100).toFixed(1)) : 0;
    const approvalStatus = approvals[i]?.status || 'incomplete';
    const critEvidence = evidenceItems.filter((e) => e.criteria_tags.includes(code));
    const verifiedEvidenceCount = critEvidence.filter((e) => e.verification_status === 'verified').length;
    const blockers = buildGapsForCriterion(
      i,
      earnedMarks,
      maxMarks,
      approvalStatus,
      critEvidence.length,
      verifiedEvidenceCount
    );

    criteriaReadiness.push({
      criterionNo: i,
      code,
      title: meta.title,
      route: meta.route,
      maxMarks,
      earnedMarks,
      scorePercent,
      approvalStatus,
      evidenceCount: critEvidence.length,
      verifiedEvidenceCount,
      blockers,
    });

    if (blockers.length > 0) {
      actionableGaps.push({
        id: `gap-${code}`,
        severity: earnedMarks === 0 || approvalStatus === 'rejected' ? 'critical' : scorePercent < 60 ? 'warning' : 'info',
        criterion: code,
        title: `${code}: ${meta.title} (${earnedMarks}/${maxMarks})`,
        description: blockers[0],
        recommendedAction: `Open ${code} (${meta.route}) to upload missing data/evidence and submit for approval.`,
        routeHref: meta.route,
      });
    }
  }

  if (centralOverview.facultyCount === 0 || centralOverview.studentCount === 0 || centralOverview.courseCount === 0) {
    actionableGaps.unshift({
      id: 'gap-central-masters',
      severity: 'critical',
      criterion: 'CENTRAL',
      title: 'Central Master Data Incomplete',
      description: `Active records: ${centralOverview.facultyCount} Faculty, ${centralOverview.studentCount} Students, ${centralOverview.courseCount} Courses.`,
      recommendedAction: 'Populate Central Masters and run Automatic Data Mapping in Central Data Hub.',
      routeHref: '/central-data',
    });
  }

  const approvedCriteriaCount = criteriaReadiness.filter((c) => c.approvalStatus === 'approved').length;
  const approvalRate = (approvedCriteriaCount / 9) * 100;
  const scorePct = aggregate.percentage;
  const overallReadinessPercent = Number((scorePct * 0.65 + approvalRate * 0.35).toFixed(1));

  return {
    institutionName: inst.institutionName || inst.collegeName || 'Authorized Engineering Institution',
    institutionCode: inst.institutionCode || inst.collegeCode || 'INST-CODE',
    affiliatedUniversity: inst.affiliatedUniversity || 'Affiliating Technological University',
    programName: options?.programName || inst.programName || 'B.E. Computer Science & Engineering',
    departmentName: options?.departmentName || inst.departmentName || 'Department of Computer Science & Engineering',
    academicYear: activeYear,
    principalName: inst.principalName || 'Principal & Head of Institution',
    hodName: inst.headOfDepartment || 'Head of Department',
    nbaCoordinator: inst.nbaCoordinator || 'NBA Program Coordinator',
    email: inst.email || 'nba.office@institution.edu.in',
    phone: inst.phone || '+91 00000 00000',
    address: inst.address || 'Institutional Campus Address',
    generatedAt: new Date().toISOString(),
    dashboard,
    aggregate,
    centralOverview,
    approvals,
    criteriaReadiness,
    overallReadinessPercent,
    approvedCriteriaCount,
    actionableGaps,
    evidenceItems,
    c1Records,
    c2Records,
    c3Records,
    c8Records,
    c9Records,
  };
}

/**
 * Generates structured NBA Tier-II GAPC V4.0 SAR narratives strictly grounded in
 * live institutional metrics — never inventing fake statistics when data is absent.
 */
export function generateAIDraftedSARNarrative(
  snapshot: LiveSARSnapshot,
  section: NBACriterionCode | 'all' = 'all',
  customPrompt?: string
): {
  section: NBACriterionCode | 'all';
  title: string;
  markdown: string;
  wordCount: number;
  sections: { code: NBACriterionCode; heading: string; content: string; scoreText: string }[];
} {
  const focusNote = customPrompt?.trim()
    ? `Author Focus Directive: ${customPrompt.trim()}\n\n`
    : '';

  const draftOne = (c: CriterionReadinessItem): { code: NBACriterionCode; heading: string; content: string; scoreText: string } => {
    const scoreText = `${c.earnedMarks} / ${c.maxMarks} (${c.scorePercent}%)`;
    const statusLine = `Approval Status: ${c.approvalStatus.toUpperCase()} | Verified Evidence Items: ${c.verifiedEvidenceCount}/${c.evidenceCount}`;
    let body = '';

    switch (c.code) {
      case 'C1': {
        const peos = snapshot.c1Records.filter((r) => r.category === 'peo_statement').length;
        const vis = snapshot.c1Records.filter((r) => r.category === 'vision_mission').length;
        body = `${snapshot.departmentName} at ${snapshot.institutionName} aligns its academic curriculum with the NBA GAPC V4.0 Outcome-Based Education framework for ${snapshot.academicYear}. ` +
          `Currently, ${snapshot.centralOverview.courseCount} courses are registered in the Central Course Master (${snapshot.centralOverview.coDefinedCoursesCount} with defined COs, ${snapshot.centralOverview.mappedCoursesCount} mapped in Table 1.4.2.1), alongside ${vis} Vision/Mission records and ${peos} PEO statements under NcRF credit compliance (Total Hours / 30).`;
        break;
      }
      case 'C2':
        body = `Teaching-learning effectiveness for ${snapshot.programName} leverages ${snapshot.c2Records.length} documented pedagogical initiatives, academic calendar adherence logs, weak/advanced learner support interventions, and student project evaluations across ${snapshot.centralOverview.courseCount} active courses.`;
        break;
      case 'C3': {
        const att = snapshot.dashboard.attainment_summary;
        body = `Course Outcome (CO) formulation and PO/PSO attainment evaluation follow the NBA 80% Direct (CIE + SEE) + 20% Indirect assessment weightage. Across ${snapshot.c3Records.length} recorded course assessment evaluations, combined institution-wide attainment stands at ${att?.combined_attainment ?? 0}% (Direct: ${att?.direct_attainment ?? 0}%, Indirect: ${att?.indirect_attainment ?? 0}%).`;
        break;
      }
      case 'C4':
        body = `Student performance tracks ${snapshot.centralOverview.studentCount} enrolled records and ${snapshot.centralOverview.placedStudentsCount} verified placement records for academic cycle ${snapshot.academicYear}. Enrolment ratios, stipulated-period success rate (with 10% lateral-entry cap enforcement), 3rd-year API, and progression indices yield ${scoreText}.`;
        break;
      case 'C5':
        body = `The department maintains ${snapshot.centralOverview.activeFacultyCount} active faculty members in the Table 5A Central Faculty Master (${snapshot.centralOverview.phdFacultyCount} Ph.D. holders). Student-Faculty Ratio (SFR), 1:2:6 Cadre Proportion, Faculty Qualification Index (FQI), and Retention yield ${scoreText}.`;
        break;
      case 'C6':
        body = `Faculty scholarly contributions cover ${snapshot.dashboard.publications_count} recorded publications/patents alongside sponsored R&D projects, consultancy revenue, and FDP/STTP participation synced between Criterion 5/6 and the Central Faculty Master.`;
        break;
      case 'C7':
        body = `Adequacy of laboratories, specialized computing facilities, technical support staff, equipment maintenance logs, project prototyping spaces, and lab safety checklists yield ${scoreText}.`;
        break;
      case 'C8':
        body = `Continuous improvement cycles track ${snapshot.c8Records.length} documented PO/PSO attainment gap closure actions, internal/external academic audit follow-ups, and placement/intake trend reviews for ${snapshot.academicYear}.`;
        break;
      case 'C9':
        body = `Student support systems, first-year induction/SFR metrics, mentoring cohorts, stakeholder feedback Action Taken Reports (ATRs), statutory governance committees, and institutional budget utilization cover ${snapshot.c9Records.length} verified records.`;
        break;
    }

    const gapNote =
      c.blockers.length > 0
        ? `\nVerification Checklist / Gaps Identified:\n${c.blockers.map((b) => `- ${b}`).join('\n')}`
        : `\nVerification Checklist: All mandatory score inputs, evidence verifications, and sign-off approvals are in order.`;

    return {
      code: c.code,
      heading: `${c.code}: ${c.title} (${c.maxMarks} Marks)`,
      scoreText,
      content: `${body}\n\n${statusLine}${gapNote}`,
    };
  };

  const targetCriteria =
    section === 'all'
      ? snapshot.criteriaReadiness
      : snapshot.criteriaReadiness.filter((c) => c.code === section);

  const sections = targetCriteria.map(draftOne);
  const title =
    section === 'all'
      ? `NBA SAR Comprehensive Draft — ${snapshot.programName} (${snapshot.academicYear})`
      : `NBA SAR ${section} Draft — ${targetCriteria[0]?.title || section} (${snapshot.academicYear})`;

  const header = `# ${title}\nInstitution: ${snapshot.institutionName} (${snapshot.institutionCode})\nUniversity: ${snapshot.affiliatedUniversity}\nComposite Score: ${snapshot.aggregate.totalEarned} / ${NBA_TOTAL_MAX_MARKS} (${snapshot.aggregate.percentage}%) — ${snapshot.aggregate.readinessEstimate}\nReadiness Index: ${snapshot.overallReadinessPercent}% (${snapshot.approvedCriteriaCount}/9 Criteria Approved)\n_${snapshot.aggregate.disclaimer}_\n\n${focusNote}`;
  const markdown =
    header +
    sections
      .map((s) => `## ${s.heading}\nScore Claimed: ${s.scoreText}\n\n${s.content}`)
      .join('\n\n---\n\n');

  const wordCount = markdown.trim().split(/\s+/).filter(Boolean).length;
  return { section, title, markdown, wordCount, sections };
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function buildSARWordHtml(
  snapshot: LiveSARSnapshot,
  draft?: ReturnType<typeof generateAIDraftedSARNarrative>
): string {
  const drafted = draft || generateAIDraftedSARNarrative(snapshot, 'all');
  const criteriaRows = snapshot.criteriaReadiness
    .map(
      (c) => `
      <tr>
        <td>${c.code}</td>
        <td>${escapeHtml(c.title)}</td>
        <td style="text-align:center;">${c.maxMarks}</td>
        <td style="text-align:center;"><strong>${c.earnedMarks}</strong></td>
        <td style="text-align:center;">${c.scorePercent}%</td>
        <td style="text-align:center;">${c.approvalStatus.toUpperCase()}</td>
        <td style="text-align:center;">${c.verifiedEvidenceCount}/${c.evidenceCount}</td>
      </tr>`
    )
    .join('');

  const sectionBlocks = drafted.sections
    .map(
      (s) => `
      <div style="margin-top:18px;page-break-inside:avoid;">
        <h2 style="color:#1e3a8a;border-bottom:1px solid #cbd5e1;padding-bottom:4px;">${escapeHtml(s.heading)} — ${escapeHtml(s.scoreText)}</h2>
        <p style="white-space:pre-line;line-height:1.55;font-size:11pt;">${escapeHtml(s.content)}</p>
      </div>`
    )
    .join('');

  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(drafted.title)}</title>
  <style>
    body { font-family: Calibri, Arial, sans-serif; color: #0f172a; margin: 28px; }
    table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 10pt; }
    th, td { border: 1px solid #94a3b8; padding: 6px 8px; }
    th { background-color: #f1f5f9; text-align: left; }
    .banner { text-align: center; border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 16px; }
  </style>
</head>
<body>
  <div class="banner">
    <div style="font-size:10pt;font-weight:bold;color:#475569;">NATIONAL BOARD OF ACCREDITATION (NBA) — TIER II UG ENGINEERING (GAPC V4.0)</div>
    <h1 style="margin:6px 0;">SELF ASSESSMENT REPORT (SAR)</h1>
    <div><strong>${escapeHtml(snapshot.institutionName)}</strong> (${escapeHtml(snapshot.institutionCode)}) • ${escapeHtml(snapshot.programName)}</div>
    <div style="font-size:10pt;color:#475569;">Academic Year: ${escapeHtml(snapshot.academicYear)} • Composite Score: ${snapshot.aggregate.totalEarned} / ${NBA_TOTAL_MAX_MARKS} (${snapshot.aggregate.percentage}%) • ${escapeHtml(snapshot.aggregate.readinessEstimate)}</div>
  </div>

  <h2>Part A: Institutional Profile &amp; Governance Signatories</h2>
  <table>
    <tr><th>Institution Name</th><td>${escapeHtml(snapshot.institutionName)}</td><th>Affiliating University</th><td>${escapeHtml(snapshot.affiliatedUniversity)}</td></tr>
    <tr><th>Department / Program</th><td>${escapeHtml(snapshot.departmentName)} — ${escapeHtml(snapshot.programName)}</td><th>Academic Window</th><td>${escapeHtml(snapshot.academicYear)}</td></tr>
    <tr><th>Head of Institution</th><td>${escapeHtml(snapshot.principalName)}</td><th>HOD / NBA Coordinator</th><td>${escapeHtml(snapshot.hodName)} / ${escapeHtml(snapshot.nbaCoordinator)}</td></tr>
    <tr><th>Central Masters Summary</th><td colspan="3">Faculty: ${snapshot.centralOverview.activeFacultyCount} (${snapshot.centralOverview.phdFacultyCount} Ph.D.) • Students: ${snapshot.centralOverview.studentCount} • Courses: ${snapshot.centralOverview.courseCount} • Evidence: ${snapshot.centralOverview.verifiedEvidenceCount}/${snapshot.centralOverview.evidenceCount} verified</td></tr>
  </table>

  <h2 style="margin-top:20px;">Part B: C1–C9 Master Scorecard &amp; Criterion Approvals</h2>
  <table>
    <thead>
      <tr><th>Code</th><th>Criterion Title</th><th>Max Marks</th><th>Earned Marks</th><th>%</th><th>Approval</th><th>Verified Proofs</th></tr>
    </thead>
    <tbody>
      ${criteriaRows}
      <tr style="background:#f8fafc;font-weight:bold;">
        <td colspan="2">TOTAL NBA SAR SCORE (GAPC V4.0)</td>
        <td style="text-align:center;">1000</td>
        <td style="text-align:center;">${snapshot.aggregate.totalEarned}</td>
        <td style="text-align:center;">${snapshot.aggregate.percentage}%</td>
        <td style="text-align:center;">${snapshot.approvedCriteriaCount}/9 Approved</td>
        <td style="text-align:center;">${snapshot.centralOverview.verifiedEvidenceCount}/${snapshot.centralOverview.evidenceCount}</td>
      </tr>
    </tbody>
  </table>

  ${sectionBlocks}
</body>
</html>`;
}

export function exportSARToWord(
  snapshot: LiveSARSnapshot,
  draft?: ReturnType<typeof generateAIDraftedSARNarrative>
): void {
  const html = buildSARWordHtml(snapshot, draft);
  const blob = new Blob(['\ufeff', html], { type: 'application/msword;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `NBA_SAR_${snapshot.institutionCode}_${snapshot.academicYear}.doc`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportSARToPDF(
  snapshot: LiveSARSnapshot,
  draft?: ReturnType<typeof generateAIDraftedSARNarrative>
): void {
  const html = buildSARWordHtml(snapshot, draft);
  const win = window.open('', '_blank');
  if (!win) {
    window.print();
    return;
  }
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => {
    win.print();
  }, 300);
}

export function buildSARExcelWorkbook(snapshot: LiveSARSnapshot): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Part A - Institutional Profile
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet([
      { Parameter: 'Institution Name', Value: snapshot.institutionName },
      { Parameter: 'Institution Code', Value: snapshot.institutionCode },
      { Parameter: 'Affiliating University', Value: snapshot.affiliatedUniversity },
      { Parameter: 'Department', Value: snapshot.departmentName },
      { Parameter: 'Program Name', Value: snapshot.programName },
      { Parameter: 'Academic Year', Value: snapshot.academicYear },
      { Parameter: 'Principal', Value: snapshot.principalName },
      { Parameter: 'HOD', Value: snapshot.hodName },
      { Parameter: 'NBA Coordinator', Value: snapshot.nbaCoordinator },
      { Parameter: 'Readiness Estimate (Guidance Only)', Value: snapshot.aggregate.readinessEstimate },
      { Parameter: 'Overall Readiness (%)', Value: `${snapshot.overallReadinessPercent}%` },
    ]),
    'Part A - Profile'
  );

  // Sheet 2: C1-C9 Scorecard & Approvals
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet([
      ...snapshot.criteriaReadiness.map((c) => ({
        Criterion: c.code,
        Title: c.title,
        MaxMarks: c.maxMarks,
        EarnedMarks: c.earnedMarks,
        ScorePercent: `${c.scorePercent}%`,
        ApprovalStatus: c.approvalStatus,
        VerifiedEvidence: `${c.verifiedEvidenceCount}/${c.evidenceCount}`,
        Blockers: c.blockers.join(' | ') || 'None',
      })),
      {
        Criterion: 'TOTAL',
        Title: 'Composite NBA GAPC V4.0 Score',
        MaxMarks: NBA_TOTAL_MAX_MARKS,
        EarnedMarks: snapshot.aggregate.totalEarned,
        ScorePercent: `${snapshot.aggregate.percentage}%`,
        ApprovalStatus: `${snapshot.approvedCriteriaCount}/9 Approved`,
        VerifiedEvidence: `${snapshot.centralOverview.verifiedEvidenceCount}/${snapshot.centralOverview.evidenceCount}`,
        Blockers: snapshot.aggregate.readinessEstimate,
      },
    ]),
    'Scorecard & Approvals'
  );

  // Sheet 3: Central Masters Health
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet([
      { Master: 'Central Faculty Master', Total: snapshot.centralOverview.facultyCount, Detail: `${snapshot.centralOverview.activeFacultyCount} Active, ${snapshot.centralOverview.phdFacultyCount} Ph.D.` },
      { Master: 'Student Master', Total: snapshot.centralOverview.studentCount, Detail: `${snapshot.centralOverview.placedStudentsCount} Placed` },
      { Master: 'Course Master', Total: snapshot.centralOverview.courseCount, Detail: `${snapshot.centralOverview.coDefinedCoursesCount} CO-Defined, ${snapshot.centralOverview.mappedCoursesCount} Mapped` },
      { Master: 'Academic Year Master', Total: snapshot.centralOverview.academicYearsCount, Detail: `Active: ${snapshot.academicYear}` },
      { Master: 'Central Evidence Repository', Total: snapshot.centralOverview.evidenceCount, Detail: `${snapshot.centralOverview.verifiedEvidenceCount} Verified` },
    ]),
    'Central Masters'
  );

  // Sheet 4: Evidence Vault
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      snapshot.evidenceItems.length > 0
        ? snapshot.evidenceItems.map((e) => ({
            Title: e.title,
            FileName: e.file_name,
            CriteriaTags: e.criteria_tags.join(', '),
            SourceModule: e.source_module,
            AcademicYear: e.academic_year,
            Status: e.verification_status,
            UploadedBy: e.uploaded_by || '',
          }))
        : [{ Note: 'No evidence uploaded yet for this institution.' }]
    ),
    'Evidence Repository'
  );

  // Sheet 5: Compliance Gaps & Actions
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      snapshot.actionableGaps.length > 0
        ? snapshot.actionableGaps.map((g) => ({
            Severity: g.severity.toUpperCase(),
            Scope: g.criterion,
            Gap: g.title,
            Detail: g.description,
            RecommendedAction: g.recommendedAction,
          }))
        : [{ Status: 'Zero compliance blockers detected!' }]
    ),
    'Compliance Gaps'
  );

  return wb;
}

export function exportSARToExcel(snapshot: LiveSARSnapshot): void {
  const wb = buildSARExcelWorkbook(snapshot);
  XLSX.writeFile(wb, `NBA_SAR_${snapshot.institutionCode}_${snapshot.academicYear}_Bundle.xlsx`);
}
