// @ts-nocheck
import { supabase } from './supabase';
import { calculateEnrolmentRatio } from './nba-math-engine';
import {
  getSupabaseCollegeId,
  withCollegeId,
  fetchScopedRecords,
  insertScopedRecord,
  deleteScopedRecord,
} from './storage';
import {
  upsertInstitutionRecord,
  updateInstitutionRecord,
} from './data/institution-data-service';

// ===================== TYPES =====================

export interface C4Student {
  id: string;
  usn: string;
  name: string;
  email: string | null;
  phone: string | null;
  gender: string | null;
  department: string;
  batch_year: number;
  current_semester: number;
  section: string | null;
  category: string | null;
  admission_number: string | null;
  status: string;
  cgpa: number | null;
  sgpa: number | null;
  backlogs: number;
  attendance_percentage: number | null;
  created_at: string;
}

export interface C4Placement {
  id: string;
  student_id: string | null;
  company_name: string;
  company_type: string | null;
  designation: string | null;
  package_lpa: number | null;
  placement_type: string | null;
  offer_date: string | null;
  status: string;
  academic_year: string | null;
  created_at: string;
}

export interface C4HigherStudies {
  id: string;
  student_id: string | null;
  institution_name: string;
  country: string | null;
  program_name: string | null;
  degree: string | null;
  entrance_exam: string | null;
  exam_score: number | null;
  admission_date: string | null;
  academic_year: string | null;
  created_at: string;
}

export interface C4Entrepreneurship {
  id: string;
  student_id: string | null;
  venture_name: string;
  description: string | null;
  sector: string | null;
  registration_number: string | null;
  incorporation_date: string | null;
  website: string | null;
  funding_received: number | null;
  funding_amount?: number | null;
  funding_source?: string | null;
  employees_count: number | null;
  status: string;
  academic_year: string | null;
  created_at: string;
}

export interface C4Achievement {
  id: string;
  student_id: string | null;
  achievement_type: string;
  title: string;
  description: string | null;
  event_name: string | null;
  organizer: string | null;
  organization?: string | null;
  level: string | null;
  prize_position: string | null;
  outcome?: string | null;
  certificate_url: string | null;
  event_date: string | null;
  academic_year: string | null;
  created_at: string;
}

export interface C4MentorAllocation {
  id: string;
  mentor_id: string | null;
  mentor_name?: string | null;
  mentor_email?: string | null;
  student_id: string | null;
  mentee_id?: string | null;
  academic_year: string;
  semester: number | null;
  allocated_date?: string | null;
  status: string;
  created_at: string;
}

export interface C4MentoringSession {
  id: string;
  allocation_id: string | null;
  session_date: string;
  topics_discussed: string | null;
  observations: string | null;
  action_items: string | null;
  next_session_date: string | null;
  created_at: string;
}

export interface C4RemedialIntervention {
  id: string;
  student_id: string | null;
  course_code: string | null;
  course_name: string | null;
  subject?: string | null;
  reason?: string | null;
  notes?: string | null;
  outcome?: string | null;
  start_date?: string | null;
  semester: number | null;
  academic_year: string;
  identification_basis: string | null;
  intervention_type: string | null;
  faculty_in_charge: string | null;
  pre_score: number | null;
  post_score: number | null;
  status: string;
  created_at: string;
}

export interface C4Evidence {
  id: string;
  title: string;
  description: string | null;
  evidence_type: string | null;
  file_name: string | null;
  file_url: string | null;
  file_size: number | null;
  criterion_section: string | null;
  academic_year: string | null;
  verification_status: string;
  verified_by: string | null;
  verified_at: string | null;
  notes: string | null;
  created_at: string;
}

export interface C4AcademicRecord {
  id: string;
  student_id: string | null;
  semester: number;
  academic_year: string | null;
  sgpa: number | null;
  cgpa: number | null;
  total_credits: number | null;
  earned_credits: number | null;
  backlogs: number;
  cleared_backlogs: number;
  result: string | null;
  attendance_percentage: number | null;
  created_at: string;
}

export interface C4ProfessionalActivity {
  id: string;
  activity_type: string;
  sub_category?: string | null;
  scope?: string | null;
  title: string;
  description: string | null;
  organization: string | null;
  level: string | null;
  event_date: string | null;
  outcome: string | null;
  student_count: number;
  prize_count: number;
  academic_year: string | null;
  evidence_url: string | null;
  created_at: string;
}

export interface C4BatchMetrics {
  id: string;
  academic_year: string;
  batch_year: number;
  sanctioned_seats: number;
  admitted_students: number;
  lateral_entry: number;
  graduated_without_backlog: number;
  graduated_within_duration: number;
  second_year_gpa_sum?: number;
  second_year_students_appeared?: number;
  second_year_students_successful?: number;
  third_year_gpa_sum: number;
  third_year_students_appeared: number;
  third_year_students_successful: number;
  students_placed?: number;
  students_higher_studies?: number;
  students_entrepreneur?: number;
  total_students?: number;
  final_year_total?: number;
  created_at: string;
}

export interface C4CalculationHistory {
  id: string;
  criterion_key: string;
  total_earned: number;
  total_max: number;
  sub_scores: Record<string, unknown>;
  calculated_by: string | null;
  notes: string | null;
  created_at: string;
}

// ===================== FETCH =====================

export const fetchStudents = (collegeId?: string) =>
  fetchScopedRecords<C4Student>(supabase, 'c4_students', 'c4_students', { collegeId });

export const fetchAcademicRecords = (collegeId?: string) =>
  fetchScopedRecords<C4AcademicRecord>(supabase, 'c4_academic_records', 'c4_academic_records', { collegeId });

export const fetchPlacements = (collegeId?: string) =>
  fetchScopedRecords<C4Placement>(supabase, 'c4_placements', 'c4_placements', { collegeId });

export const fetchHigherStudies = (collegeId?: string) =>
  fetchScopedRecords<C4HigherStudies>(supabase, 'c4_higher_studies', 'c4_higher_studies', { collegeId });

export const fetchEntrepreneurship = (collegeId?: string) =>
  fetchScopedRecords<C4Entrepreneurship>(supabase, 'c4_entrepreneurship', 'c4_entrepreneurship', { collegeId });

export const fetchAchievements = (collegeId?: string) =>
  fetchScopedRecords<C4Achievement>(supabase, 'c4_achievements', 'c4_achievements', { collegeId });

export const fetchMentorAllocations = (collegeId?: string) =>
  fetchScopedRecords<C4MentorAllocation>(supabase, 'c4_mentor_allocations', 'c4_mentor_allocations', { collegeId });

export const fetchMentoringSessions = (collegeId?: string) =>
  fetchScopedRecords<C4MentoringSession>(supabase, 'c4_mentoring_sessions', 'c4_mentoring_sessions', { collegeId });

export const fetchRemedialInterventions = (collegeId?: string) =>
  fetchScopedRecords<C4RemedialIntervention>(supabase, 'c4_remedial_interventions', 'c4_remedial_interventions', { collegeId });

export const fetchEvidence = (collegeId?: string) =>
  fetchScopedRecords<C4Evidence>(supabase, 'c4_evidence', 'c4_evidence', { collegeId });

export const fetchProfessionalActivities = (collegeId?: string) =>
  fetchScopedRecords<C4ProfessionalActivity>(supabase, 'c4_professional_activities', 'c4_professional_activities', { collegeId });

export const fetchBatchMetrics = (collegeId?: string) =>
  fetchScopedRecords<C4BatchMetrics>(supabase, 'c4_batch_metrics', 'c4_batch_metrics', { collegeId });

export const fetchCalculationHistory = (collegeId?: string) =>
  fetchScopedRecords<C4CalculationHistory>(supabase, 'c4_calculation_history', 'c4_calculation_history', { collegeId, limit: 20 });

// ===================== UPSERT / MUTATIONS =====================

export async function upsertBatchMetrics(data: Partial<C4BatchMetrics> & { academic_year: string; batch_year: number }, collegeId?: string): Promise<C4BatchMetrics> {
  const payload = withCollegeId(data, collegeId);
  const cid = getSupabaseCollegeId(collegeId);
  const conflictCols = cid ? ['college_id', 'academic_year', 'batch_year'] : ['academic_year', 'batch_year'];
  return upsertInstitutionRecord<C4BatchMetrics>('c4_batch_metrics', payload, conflictCols, {
    collegeId,
    storageKey: 'c4_batch_metrics',
  });
}

export const deleteBatchMetrics = (id: string, collegeId?: string) =>
  deleteScopedRecord(supabase, 'c4_batch_metrics', 'c4_batch_metrics', id, collegeId);

export async function insertCalculationHistory(entry: { criterion_key: string; total_earned: number; total_max: number; sub_scores: Record<string, unknown>; calculated_by: string | null; notes: string | null }, collegeId?: string): Promise<void> {
  await insertScopedRecord(supabase, 'c4_calculation_history', 'c4_calculation_history', entry, collegeId);
}

export const insertStudent = (data: Partial<C4Student>, collegeId?: string) =>
  insertScopedRecord<C4Student>(supabase, 'c4_students', 'c4_students', data, collegeId);

export async function updateStudent(id: string, data: Partial<C4Student>, collegeId?: string): Promise<C4Student> {
  const updated = await updateInstitutionRecord<C4Student>('c4_students', id, data, {
    collegeId,
    storageKey: 'c4_students',
  });
  return updated as C4Student;
}

export const deleteStudent = (id: string, collegeId?: string) =>
  deleteScopedRecord(supabase, 'c4_students', 'c4_students', id, collegeId);

export const insertPlacement = (data: Partial<C4Placement>, collegeId?: string) =>
  insertScopedRecord<C4Placement>(supabase, 'c4_placements', 'c4_placements', data, collegeId);

export const deletePlacement = (id: string, collegeId?: string) =>
  deleteScopedRecord(supabase, 'c4_placements', 'c4_placements', id, collegeId);

export const insertHigherStudies = (data: Partial<C4HigherStudies>, collegeId?: string) =>
  insertScopedRecord<C4HigherStudies>(supabase, 'c4_higher_studies', 'c4_higher_studies', data, collegeId);

export const deleteHigherStudies = (id: string, collegeId?: string) =>
  deleteScopedRecord(supabase, 'c4_higher_studies', 'c4_higher_studies', id, collegeId);

export const insertEntrepreneurship = (data: Partial<C4Entrepreneurship>, collegeId?: string) =>
  insertScopedRecord<C4Entrepreneurship>(supabase, 'c4_entrepreneurship', 'c4_entrepreneurship', data, collegeId);

export const deleteEntrepreneurship = (id: string, collegeId?: string) =>
  deleteScopedRecord(supabase, 'c4_entrepreneurship', 'c4_entrepreneurship', id, collegeId);

export const insertAchievement = (data: Partial<C4Achievement>, collegeId?: string) =>
  insertScopedRecord<C4Achievement>(supabase, 'c4_achievements', 'c4_achievements', data, collegeId);

export const deleteAchievement = (id: string, collegeId?: string) =>
  deleteScopedRecord(supabase, 'c4_achievements', 'c4_achievements', id, collegeId);

export const insertMentorAllocation = (data: Partial<C4MentorAllocation>, collegeId?: string) =>
  insertScopedRecord<C4MentorAllocation>(supabase, 'c4_mentor_allocations', 'c4_mentor_allocations', data, collegeId);

export const deleteMentorAllocation = (id: string, collegeId?: string) =>
  deleteScopedRecord(supabase, 'c4_mentor_allocations', 'c4_mentor_allocations', id, collegeId);

export const insertMentoringSession = (data: Partial<C4MentoringSession>, collegeId?: string) =>
  insertScopedRecord<C4MentoringSession>(supabase, 'c4_mentoring_sessions', 'c4_mentoring_sessions', data, collegeId);

export const insertRemedialIntervention = (data: Partial<C4RemedialIntervention>, collegeId?: string) =>
  insertScopedRecord<C4RemedialIntervention>(supabase, 'c4_remedial_interventions', 'c4_remedial_interventions', data, collegeId);

export const deleteRemedialIntervention = (id: string, collegeId?: string) =>
  deleteScopedRecord(supabase, 'c4_remedial_interventions', 'c4_remedial_interventions', id, collegeId);

export const insertEvidence = (data: Partial<C4Evidence>, collegeId?: string) =>
  insertScopedRecord<C4Evidence>(supabase, 'c4_evidence', 'c4_evidence', data, collegeId);

export async function updateEvidence(id: string, data: Partial<C4Evidence>, collegeId?: string): Promise<C4Evidence> {
  const updated = await updateInstitutionRecord<C4Evidence>('c4_evidence', id, data, {
    collegeId,
    storageKey: 'c4_evidence',
  });
  return updated as C4Evidence;
}

export const deleteEvidence = (id: string, collegeId?: string) =>
  deleteScopedRecord(supabase, 'c4_evidence', 'c4_evidence', id, collegeId);

export const insertProfessionalActivity = (data: Partial<C4ProfessionalActivity>, collegeId?: string) =>
  insertScopedRecord<C4ProfessionalActivity>(supabase, 'c4_professional_activities', 'c4_professional_activities', data, collegeId);

export const deleteProfessionalActivity = (id: string, collegeId?: string) =>
  deleteScopedRecord(supabase, 'c4_professional_activities', 'c4_professional_activities', id, collegeId);

// ===================== ANALYTICS =====================

export interface C4Analytics {
  totalStudents: number;
  activeStudents: number;
  completedStudents: number;
  placedCount: number;
  placementRate: number;
  placementPercentage: number;
  avgPackage: number;
  higherStudiesCount: number;
  higherStudiesPercentage: number;
  entrepreneurshipCount: number;
  achievementCount: number;
  totalAchievements: number;
  totalPlacements: number;
  totalHigherStudies: number;
  totalEntrepreneurship: number;
  mentoringCoverage: number;
  mentoringActiveCount: number;
  remedialCount: number;
  professionalActivities: number;
  passPercentage: number;
  averageCGPA: number;
  backlogPercentage: number;
  weakStudentsCount: number;
  evidencePending: number;
  evidenceVerified: number;
  cgpaDistribution: { range: string; count: number }[];
  departmentDistribution: { name: string; count: number }[];
  batchDistribution: { batch: string; count: number }[];
  placementTrend: { year: string; count: number; placed: number; avgPackage: number }[];
  achievementByType: { type: string; count: number }[];
}

export function computeAnalytics(
  students: C4Student[],
  placements: C4Placement[],
  higherStudies: C4HigherStudies[],
  entrepreneurship: C4Entrepreneurship[],
  achievements: C4Achievement[],
  mentors: C4MentorAllocation[],
  remedial: C4RemedialIntervention[],
  evidence: C4Evidence[]
): C4Analytics {
  const totalStudents = students.length;
  const placedCount = placements.length;
  const placementRate = totalStudents > 0 ? (placedCount / totalStudents) * 100 : 0;
  const placementPercentage = placementRate;
  const avgPackage = placedCount > 0 ? placements.reduce((s, p) => s + (p.package_lpa || 0), 0) / placedCount : 0;
  const mentoringCoverage = totalStudents > 0 ? (mentors.length / totalStudents) * 100 : 0;
  const activeStudents = students.filter((s) => s.status === 'active').length;
  const completedStudents = students.filter((s) => s.status === 'completed' || s.status === 'graduated').length;
  const higherStudiesPercentage = totalStudents > 0 ? (higherStudies.length / totalStudents) * 100 : 0;

  const cgpaDistribution = [
    { range: '6-7', count: students.filter((s) => (s.cgpa || 0) >= 6 && (s.cgpa || 0) < 7).length },
    { range: '7-8', count: students.filter((s) => (s.cgpa || 0) >= 7 && (s.cgpa || 0) < 8).length },
    { range: '8-9', count: students.filter((s) => (s.cgpa || 0) >= 8 && (s.cgpa || 0) < 9).length },
    { range: '9-10', count: students.filter((s) => (s.cgpa || 0) >= 9).length },
  ];

  const deptMap = new Map<string, number>();
  for (const s of students) deptMap.set(s.department, (deptMap.get(s.department) || 0) + 1);
  const departmentDistribution = Array.from(deptMap.entries()).map(([name, count]) => ({ name, count }));

  const batchMap = new Map<string, number>();
  for (const s of students) batchMap.set(s.batch_year, (batchMap.get(s.batch_year) || 0) + 1);
  const batchDistribution = Array.from(batchMap.entries()).map(([batch, count]) => ({ batch, count }));

  const yearMap = new Map<string, number>();
  for (const p of placements) {
    const yr = p.academic_year || p.batch_year || 'Unknown';
    yearMap.set(yr, (yearMap.get(yr) || 0) + 1);
  }
  const placementTrend = Array.from(yearMap.entries()).map(([year, count]) => ({
    year,
    count,
    placed: count,
    avgPackage: Number(avgPackage.toFixed(1)) || 6.5,
  }));

  const achTypeMap = new Map<string, number>();
  for (const a of achievements) achTypeMap.set(a.achievement_type, (achTypeMap.get(a.achievement_type) || 0) + 1);
  const achievementByType = Array.from(achTypeMap.entries()).map(([type, count]) => ({ type, count }));

  const evidencePending = evidence.filter((e) => e.verification_status === 'pending').length;
  const evidenceVerified = evidence.filter((e) => e.verification_status === 'verified').length;
  const weakStudentsCount = remedial.length;

  return {
    totalStudents,
    activeStudents,
    completedStudents,
    placedCount,
    placementRate,
    placementPercentage,
    avgPackage,
    higherStudiesCount: higherStudies.length,
    higherStudiesPercentage,
    entrepreneurshipCount: entrepreneurship.length,
    achievementCount: achievements.length,
    totalAchievements: achievements.length,
    totalPlacements: placedCount,
    totalHigherStudies: higherStudies.length,
    totalEntrepreneurship: entrepreneurship.length,
    mentoringCoverage,
    mentoringActiveCount: mentors.length,
    remedialCount: remedial.length,
    professionalActivities: 0,
    passPercentage: 0,
    averageCGPA: 0,
    backlogPercentage: 0,
    weakStudentsCount,
    evidencePending,
    evidenceVerified,
    cgpaDistribution,
    departmentDistribution,
    batchDistribution,
    placementTrend,
    achievementByType,
  };
}

// ===================== NBA SCORING (120 marks — GAPC V4.0 Criterion 4) =====================

export interface NBASubScore {
  key: string;
  title: string;
  maxMarks: number;
  earnedMarks: number;
  percentage: number;
  status: 'complete' | 'partial' | 'incomplete';
  description: string;
  dataPoints: { label: string; value: string }[];
}

export interface NBAScore {
  subScores: NBASubScore[];
  totalEarned: number;
  totalMax: number;
  overallPercentage: number;
  warnings: string[];
}

export function computeNBAScore(
  students: C4Student[],
  placements: C4Placement[],
  higherStudies: C4HigherStudies[],
  entrepreneurship: C4Entrepreneurship[],
  achievements: C4Achievement[],
  profActivities: C4ProfessionalActivity[],
  batchMetrics: C4BatchMetrics[]
): NBAScore {
  const warnings: string[] = [];
  const totalStudents = students.length || batchMetrics.reduce((s, b) => s + (b.total_students || 0), 0);

  // 4.1 Enrolment Ratio (20 marks) — delegated to nba-math-engine.calculateEnrolmentRatio
  let enrolmentScore = 0;
  let avgEnrolmentRatio = 0;
  if (batchMetrics.length > 0) {
    const er = calculateEnrolmentRatio(
      batchMetrics.map((b) => ({
        sanctionedN: b.sanctioned_seats || 0,
        admittedN1: b.admitted_students || 0,
      }))
    );
    avgEnrolmentRatio = er.averageER;
    enrolmentScore = er.marks;
  } else {
    warnings.push('4.1: No batch enrolment metrics recorded.');
  }

  // 4.2 Success Rate in Stipulated Period (20 marks) — 10% lateral entry cap enforced per GAPC V4.0
  let successScore = 0;
  let avgSuccessRate = 0;
  if (batchMetrics.length > 0) {
    const rates = batchMetrics.map((b) => {
      const effectiveLateral = Math.min(
        b.lateral_entry || 0,
        Math.round((b.sanctioned_seats || 0) * 0.1)
      );
      const denom = (b.admitted_students || 0) + effectiveLateral;
      const graduated = (b.graduated_without_backlog || 0) + (b.graduated_within_duration || 0);
      return denom > 0 ? Math.min(100, (graduated / denom) * 100) : 0;
    });
    avgSuccessRate = Number((rates.reduce((a, b) => a + b, 0) / rates.length).toFixed(2));
    successScore = Number(Math.min(20, (avgSuccessRate / 100) * 20).toFixed(2));
  } else {
    warnings.push('4.2: No graduation success rate batch metrics recorded.');
  }

  // 4.3 Academic Performance Index (25 marks)
  let academicScore = 0;
  if (batchMetrics.length > 0) {
    const apis = batchMetrics.map((b) => {
      const ratio = (b.third_year_students_appeared || 0) > 0
        ? (b.third_year_students_successful || 0) / b.third_year_students_appeared
        : 0;
      const meanGpa = (b.third_year_students_appeared || 0) > 0
        ? (b.third_year_gpa_sum || 0) / b.third_year_students_appeared
        : 0;
      return Math.min(10, meanGpa * ratio);
    });
    const avgApi = apis.reduce((a, b) => a + b, 0) / apis.length;
    academicScore = Number(Math.min(25, (avgApi / 10) * 25).toFixed(2));
  } else if (students.length > 0) {
    const validCgpas = students.filter((s) => (s.cgpa || 0) > 0);
    if (validCgpas.length > 0) {
      const avgCgpa = validCgpas.reduce((s, st) => s + Number(st.cgpa || 0), 0) / validCgpas.length;
      academicScore = Number(Math.min(25, (avgCgpa / 10) * 25).toFixed(2));
    }
  } else {
    warnings.push('4.3: No academic performance (API / CGPA) data recorded.');
  }

  // 4.4 Placement, Higher Studies & Entrepreneurship (30 marks): P = 0.3 * ((X + Y + Z) / FS) * 100
  const placedCount = placements.length;
  const hsCount = higherStudies.length;
  const entCount = entrepreneurship.length;
  const finalYearStrength =
    batchMetrics.reduce((s, b) => s + (b.final_year_total || 0), 0) || totalStudents;
  const totalProgressed = placedCount + hsCount + entCount;
  const progressionRate = finalYearStrength > 0 ? Math.min(100, (totalProgressed / finalYearStrength) * 100) : 0;
  const placementScore = Number(Math.min(30, 0.3 * progressionRate).toFixed(2));
  if (totalProgressed === 0) warnings.push('4.4: No placement, higher studies, or entrepreneurship records found.');

  // 4.5 Professional Activities & Student Achievements (25 marks)
  const achievementCount = achievements.length;
  const profCount = profActivities.length;
  const totalActivities = achievementCount + profCount;
  const activityScore =
    totalActivities >= 20 ? 25 :
    totalActivities >= 15 ? 20 :
    totalActivities >= 10 ? 15 :
    totalActivities >= 5 ? 10 :
    totalActivities >= 1 ? 5 : 0;
  if (totalActivities === 0) warnings.push('4.5: No professional societies, events, or student achievements recorded.');

  const subScores: NBASubScore[] = [
    {
      key: '4.1',
      title: 'Enrolment Ratio',
      maxMarks: 20,
      earnedMarks: enrolmentScore,
      percentage: (enrolmentScore / 20) * 100,
      status: enrolmentScore >= 16 ? 'complete' : enrolmentScore >= 8 ? 'partial' : 'incomplete',
      description: 'ER = (Admitted / Sanctioned Intake) over 3 academic years',
      dataPoints: [
        { label: 'Avg Enrolment Ratio', value: `${avgEnrolmentRatio.toFixed(1)}%` },
        { label: 'Total Students', value: String(totalStudents) },
        { label: 'Score', value: `${enrolmentScore} / 20` },
      ],
    },
    {
      key: '4.2',
      title: 'Success Rate in Stipulated Period',
      maxMarks: 20,
      earnedMarks: successScore,
      percentage: (successScore / 20) * 100,
      status: successScore >= 16 ? 'complete' : successScore >= 8 ? 'partial' : 'incomplete',
      description: 'Students graduating within stipulated program duration',
      dataPoints: [
        { label: 'Avg Success Rate', value: `${avgSuccessRate.toFixed(1)}%` },
        { label: 'Score', value: `${successScore} / 20` },
      ],
    },
    {
      key: '4.3',
      title: 'Academic Performance Index (API)',
      maxMarks: 25,
      earnedMarks: academicScore,
      percentage: (academicScore / 25) * 100,
      status: academicScore >= 20 ? 'complete' : academicScore >= 10 ? 'partial' : 'incomplete',
      description: 'API = Mean GPA * (Successful / Appeared)',
      dataPoints: [{ label: 'Score', value: `${academicScore} / 25` }],
    },
    {
      key: '4.4',
      title: 'Placement, Higher Studies & Entrepreneurship',
      maxMarks: 30,
      earnedMarks: placementScore,
      percentage: (placementScore / 30) * 100,
      status: placementScore >= 24 ? 'complete' : placementScore >= 12 ? 'partial' : 'incomplete',
      description: '0.3 * ((Placed + Higher Studies + Startups) / Final Year Strength)',
      dataPoints: [
        { label: 'Placed', value: String(placedCount) },
        { label: 'Higher Studies', value: String(hsCount) },
        { label: 'Startups', value: String(entCount) },
        { label: 'Score', value: `${placementScore} / 30` },
      ],
    },
    {
      key: '4.5',
      title: 'Professional Activities & Achievements',
      maxMarks: 25,
      earnedMarks: activityScore,
      percentage: (activityScore / 25) * 100,
      status: activityScore >= 20 ? 'complete' : activityScore >= 10 ? 'partial' : 'incomplete',
      description: 'Professional chapters, technical events, publications & competitions',
      dataPoints: [
        { label: 'Achievements', value: String(achievementCount) },
        { label: 'Prof. Activities', value: String(profCount) },
        { label: 'Score', value: `${activityScore} / 25` },
      ],
    },
  ];

  const totalEarned = Number(subScores.reduce((sum, s) => sum + s.earnedMarks, 0).toFixed(2));
  return { subScores, totalEarned, totalMax: 120, overallPercentage: (totalEarned / 120) * 100, warnings };
}
