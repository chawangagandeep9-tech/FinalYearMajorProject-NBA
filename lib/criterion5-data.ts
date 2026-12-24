// @ts-nocheck
import { supabase } from './supabase';
import {
  isSupabaseConfigured,
  getSupabaseCollegeId,
  withCollegeId,
  fetchScopedRecords,
  insertScopedRecord,
  deleteScopedRecord,
  upsertStorageRecord,
} from './storage';
import { upsertInstitutionRecord } from './data/institution-data-service';

// ===================== TYPES =====================

export interface C5SnapshotProvenance {
  source_faculty_count?: number;
  verified_faculty_count?: number;
  source_faculty_master_ids?: string[];
  is_verified_snapshot?: boolean;
  synced_at?: string;
  synced_by?: string;
}

export interface C5FacultyMetrics extends C5SnapshotProvenance {
  id: string;
  academic_year: string;
  department: string;
  total_students: number;
  total_faculty: number;
  sfr_ratio: number;
  created_at: string;
}

export interface C5FacultyCadre extends C5SnapshotProvenance {
  id: string;
  academic_year: string;
  department: string;
  professor_count: number;
  assoc_prof_count: number;
  asst_prof_count: number;
  total_faculty: number;
  created_at: string;
}

export interface C5FacultyQualification extends C5SnapshotProvenance {
  id: string;
  academic_year: string;
  department: string;
  phd_count: number;
  masters_count: number;
  ug_count: number;
  total_faculty: number;
  created_at: string;
}

export interface C5FacultyRetention extends C5SnapshotProvenance {
  id: string;
  batch_year: string;
  department: string;
  joined_count: number;
  retained_count: number;
  retention_rate: number;
  created_at: string;
}

export interface C5Innovation {
  id: string;
  academic_year: string;
  department: string;
  title: string;
  innovation_type: string;
  description: string | null;
  faculty_name: string | null;
  created_at: string;
}

export interface C5FDPActivity {
  id: string;
  academic_year: string;
  department: string;
  program_name: string;
  program_type: string;
  faculty_name: string | null;
  duration_days: number;
  organizer: string | null;
  created_at: string;
}

export interface C5ResearchPublication {
  id: string;
  academic_year: string;
  department: string;
  title: string;
  publication_type: string;
  journal_name: string | null;
  indexed_in: string | null;
  faculty_name: string | null;
  created_at: string;
}

export interface C5ResearchProject {
  id: string;
  academic_year: string;
  department: string;
  title: string;
  funding_agency: string | null;
  amount: number;
  status: string;
  pi_name: string | null;
  created_at: string;
}

export interface C5CalculationHistory {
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

export const fetchFacultyMetrics = (collegeId?: string) =>
  fetchScopedRecords<C5FacultyMetrics>(supabase, 'c5_faculty_metrics', 'c5_faculty_metrics', { collegeId });

export const fetchFacultyCadre = (collegeId?: string) =>
  fetchScopedRecords<C5FacultyCadre>(supabase, 'c5_faculty_cadre', 'c5_faculty_cadre', { collegeId });

export const fetchFacultyQualification = (collegeId?: string) =>
  fetchScopedRecords<C5FacultyQualification>(supabase, 'c5_faculty_qualification', 'c5_faculty_qualification', { collegeId });

export const fetchFacultyRetention = (collegeId?: string) =>
  fetchScopedRecords<C5FacultyRetention>(supabase, 'c5_faculty_retention', 'c5_faculty_retention', { collegeId });

export const fetchInnovations = (collegeId?: string) =>
  fetchScopedRecords<C5Innovation>(supabase, 'c5_innovations', 'c5_innovations', { collegeId });

export const fetchFDPActivities = (collegeId?: string) =>
  fetchScopedRecords<C5FDPActivity>(supabase, 'c5_fdp_activities', 'c5_fdp_activities', { collegeId });

export const fetchResearchPublications = (collegeId?: string) =>
  fetchScopedRecords<C5ResearchPublication>(supabase, 'c5_research_publications', 'c5_research_publications', { collegeId });

export const fetchResearchProjects = (collegeId?: string) =>
  fetchScopedRecords<C5ResearchProject>(supabase, 'c5_research_projects', 'c5_research_projects', { collegeId });

export const fetchCalculationHistory = (collegeId?: string) =>
  fetchScopedRecords<{ id: string; total_earned: number; total_max: number; notes: string | null; created_at: string }>(
    supabase,
    'c5_calculation_history',
    'c5_calculation_history',
    { collegeId, limit: 20, select: 'id, total_earned, total_max, notes, created_at' }
  );

// ===================== UPSERT / MUTATIONS =====================

export async function upsertFacultyMetrics(data: Partial<C5FacultyMetrics> & { academic_year: string; department: string }, collegeId?: string): Promise<C5FacultyMetrics> {
  const payload = withCollegeId(data, collegeId);
  const cid = getSupabaseCollegeId(collegeId);
  const conflictCols = cid ? ['college_id', 'academic_year', 'department'] : ['academic_year', 'department'];
  return upsertInstitutionRecord<C5FacultyMetrics>('c5_faculty_metrics', payload, conflictCols, {
    collegeId,
    storageKey: 'c5_faculty_metrics',
  });
}

export async function upsertFacultyCadre(data: Partial<C5FacultyCadre> & { academic_year: string; department: string }, collegeId?: string): Promise<C5FacultyCadre> {
  const payload = withCollegeId(data, collegeId);
  const cid = getSupabaseCollegeId(collegeId);
  const conflictCols = cid ? ['college_id', 'academic_year', 'department'] : ['academic_year', 'department'];
  return upsertInstitutionRecord<C5FacultyCadre>('c5_faculty_cadre', payload, conflictCols, {
    collegeId,
    storageKey: 'c5_faculty_cadre',
  });
}

export async function upsertFacultyQualification(data: Partial<C5FacultyQualification> & { academic_year: string; department: string }, collegeId?: string): Promise<C5FacultyQualification> {
  const payload = withCollegeId(data, collegeId);
  const cid = getSupabaseCollegeId(collegeId);
  const conflictCols = cid ? ['college_id', 'academic_year', 'department'] : ['academic_year', 'department'];
  return upsertInstitutionRecord<C5FacultyQualification>('c5_faculty_qualification', payload, conflictCols, {
    collegeId,
    storageKey: 'c5_faculty_qualification',
  });
}

export async function upsertFacultyRetention(data: Partial<C5FacultyRetention> & { batch_year: string; department: string }, collegeId?: string): Promise<C5FacultyRetention> {
  const payload = withCollegeId(data, collegeId);
  const cid = getSupabaseCollegeId(collegeId);
  const conflictCols = cid ? ['college_id', 'batch_year', 'department'] : ['batch_year', 'department'];
  return upsertInstitutionRecord<C5FacultyRetention>('c5_faculty_retention', payload, conflictCols, {
    collegeId,
    storageKey: 'c5_faculty_retention',
  });
}

export const insertInnovation = (data: Partial<C5Innovation>, collegeId?: string) =>
  insertScopedRecord<C5Innovation>(supabase, 'c5_innovations', 'c5_innovations', data, collegeId);

export const deleteInnovation = (id: string, collegeId?: string) =>
  deleteScopedRecord(supabase, 'c5_innovations', 'c5_innovations', id, collegeId);

export const insertFDPActivity = (data: Partial<C5FDPActivity>, collegeId?: string) =>
  insertScopedRecord<C5FDPActivity>(supabase, 'c5_fdp_activities', 'c5_fdp_activities', data, collegeId);

export const deleteFDPActivity = (id: string, collegeId?: string) =>
  deleteScopedRecord(supabase, 'c5_fdp_activities', 'c5_fdp_activities', id, collegeId);

export const insertResearchPublication = (data: Partial<C5ResearchPublication>, collegeId?: string) =>
  insertScopedRecord<C5ResearchPublication>(supabase, 'c5_research_publications', 'c5_research_publications', data, collegeId);

export const deleteResearchPublication = (id: string, collegeId?: string) =>
  deleteScopedRecord(supabase, 'c5_research_publications', 'c5_research_publications', id, collegeId);

export const insertResearchProject = (data: Partial<C5ResearchProject>, collegeId?: string) =>
  insertScopedRecord<C5ResearchProject>(supabase, 'c5_research_projects', 'c5_research_projects', data, collegeId);

export const deleteResearchProject = (id: string, collegeId?: string) =>
  deleteScopedRecord(supabase, 'c5_research_projects', 'c5_research_projects', id, collegeId);

export const deleteFacultyMetrics = (id: string, collegeId?: string) =>
  deleteScopedRecord(supabase, 'c5_faculty_metrics', 'c5_faculty_metrics', id, collegeId);

export const deleteFacultyCadre = (id: string, collegeId?: string) =>
  deleteScopedRecord(supabase, 'c5_faculty_cadre', 'c5_faculty_cadre', id, collegeId);

export const deleteFacultyQualification = (id: string, collegeId?: string) =>
  deleteScopedRecord(supabase, 'c5_faculty_qualification', 'c5_faculty_qualification', id, collegeId);

export const deleteFacultyRetention = (id: string, collegeId?: string) =>
  deleteScopedRecord(supabase, 'c5_faculty_retention', 'c5_faculty_retention', id, collegeId);

export async function insertCalculationHistory(entry: { criterion_key: string; total_earned: number; total_max: number; sub_scores: Record<string, unknown>; calculated_by: string | null; notes: string | null }, collegeId?: string): Promise<void> {
  await insertScopedRecord(supabase, 'c5_calculation_history', 'c5_calculation_history', entry, collegeId);
}

// ===================== NBA SCORING (100 marks) =====================

export interface C5NBASubScore {
  key: string;
  title: string;
  maxMarks: number;
  earnedMarks: number;
  percentage: number;
  status: 'complete' | 'partial' | 'incomplete';
  description: string;
  dataPoints: { label: string; value: string }[];
}

export interface C5NBAScore {
  subScores: C5NBASubScore[];
  totalEarned: number;
  totalMax: number;
  overallPercentage: number;
  warnings: string[];
}

export function computeC5NBAScore(
  metrics: C5FacultyMetrics[],
  cadre: C5FacultyCadre[],
  qualification: C5FacultyQualification[],
  retention: C5FacultyRetention[],
  innovations: C5Innovation[],
  fdpActivities: C5FDPActivity[],
  publications: C5ResearchPublication[],
  projects: C5ResearchProject[]
): C5NBAScore {
  const warnings: string[] = [];

  // 5.1 SFR (30): average over 3 years — GAPC V4.0 linear formula (<=15 -> 30, 15<SFR<=25 -> 30 - 1.5*(SFR-15), >25 -> 0)
  let sfrScore = 0;
  const avgSFR = metrics.length > 0 ? metrics.reduce((s, m) => s + (m.sfr_ratio || 0), 0) / metrics.length : 0;
  if (avgSFR > 0) {
    if (avgSFR <= 15) sfrScore = 30;
    else if (avgSFR <= 25) sfrScore = Number((30 - 1.5 * (avgSFR - 15)).toFixed(2));
    else sfrScore = 0;
  }
  if (metrics.length === 0) warnings.push('5.1: No faculty metrics (SFR) recorded.');

  // 5.2 Cadre Proportion (25)
  let cadreScore = 0;
  if (cadre.length > 0) {
    const avgProf = cadre.reduce((s, c) => s + (c.total_faculty > 0 ? (c.professor_count / c.total_faculty) * 100 : 0), 0) / cadre.length;
    const avgAssoc = cadre.reduce((s, c) => s + (c.total_faculty > 0 ? (c.assoc_prof_count / c.total_faculty) * 100 : 0), 0) / cadre.length;
    const avgAsst = cadre.reduce((s, c) => s + (c.total_faculty > 0 ? (c.asst_prof_count / c.total_faculty) * 100 : 0), 0) / cadre.length;
    const profMarks = avgProf >= 11 ? 9 : avgProf >= 8 ? 7 : avgProf >= 5 ? 5 : 0;
    const assocMarks = avgAssoc >= 22 ? 8 : avgAssoc >= 15 ? 6 : avgAssoc >= 10 ? 4 : 0;
    const asstMarks = avgAsst >= 40 ? 8 : avgAsst >= 30 ? 6 : avgAsst >= 20 ? 4 : 0;
    cadreScore = profMarks + assocMarks + asstMarks;
  } else {
    warnings.push('5.2: No faculty cadre distribution recorded.');
  }

  // 5.3 Qualification FQI (25)
  let qualScore = 0;
  if (qualification.length > 0) {
    const avgPhd = qualification.reduce((s, q) => s + (q.total_faculty > 0 ? (q.phd_count / q.total_faculty) * 100 : 0), 0) / qualification.length;
    qualScore = avgPhd >= 50 ? 25 : avgPhd >= 40 ? 20 : avgPhd >= 30 ? 15 : avgPhd >= 20 ? 10 : avgPhd >= 10 ? 5 : 0;
  } else {
    warnings.push('5.3: No faculty qualification data recorded.');
  }

  // 5.4 Retention (10)
  let retentionScore = 0;
  if (retention.length > 0) {
    const avgRetention = retention.reduce((s, r) => s + (r.retention_rate || 0), 0) / retention.length;
    retentionScore = avgRetention >= 90 ? 10 : avgRetention >= 80 ? 8 : avgRetention >= 70 ? 6 : avgRetention >= 60 ? 4 : avgRetention >= 50 ? 2 : 0;
  } else {
    warnings.push('5.4: No faculty retention data recorded.');
  }

  // 5.5 Innovations (4)
  const innovationCount = innovations.length;
  const innovationScore = innovationCount >= 8 ? 4 : innovationCount >= 5 ? 3 : innovationCount >= 3 ? 2 : innovationCount >= 1 ? 1 : 0;
  if (innovationCount === 0) warnings.push('5.5: No innovations recorded.');

  // 5.6 FDP Activities (3) — primary FDP scoring also feeds Criterion 6
  const fdpCount = fdpActivities.length;
  const fdpScore = fdpCount >= 10 ? 3 : fdpCount >= 5 ? 2 : fdpCount >= 1 ? 1 : 0;
  if (fdpCount === 0) warnings.push('5.6: No FDP activities recorded.');

  // 5.7 R&D Contributions (3) — primary R&D scoring also feeds Criterion 6
  const pubCount = publications.length;
  const projectCount = projects.length;
  const pubScore = pubCount >= 5 ? 2 : pubCount >= 1 ? 1 : 0;
  const projScore = projectCount >= 1 ? 1 : 0;
  const rdScore = pubScore + projScore;
  if (pubCount === 0 && projectCount === 0) warnings.push('5.7: No research publications or projects recorded.');

  const subScores: C5NBASubScore[] = [
    { key: '5.1', title: 'Student-Faculty Ratio (SFR)', maxMarks: 30, earnedMarks: sfrScore, percentage: (sfrScore / 30) * 100, status: sfrScore >= 24 ? 'complete' : sfrScore >= 12 ? 'partial' : 'incomplete', description: 'Averaged over 3 years (S/TF)', dataPoints: [{ label: 'Avg SFR', value: avgSFR.toFixed(1) }, { label: 'Score', value: `${sfrScore} / 30` }] },
    { key: '5.2', title: 'Faculty Cadre Proportion', maxMarks: 25, earnedMarks: cadreScore, percentage: (cadreScore / 25) * 100, status: cadreScore >= 20 ? 'complete' : cadreScore >= 12 ? 'partial' : 'incomplete', description: '1:2:6 Benchmark (Prof + Assoc + Asst Prof)', dataPoints: [{ label: 'Score', value: `${cadreScore} / 25` }] },
    { key: '5.3', title: 'Faculty Qualification (FQI)', maxMarks: 25, earnedMarks: qualScore, percentage: (qualScore / 25) * 100, status: qualScore >= 20 ? 'complete' : qualScore >= 12 ? 'partial' : 'incomplete', description: 'PhD & M.Tech Faculty Qualification Index', dataPoints: [{ label: 'Score', value: `${qualScore} / 25` }] },
    { key: '5.4', title: 'Faculty Retention', maxMarks: 10, earnedMarks: retentionScore, percentage: (retentionScore / 10) * 100, status: retentionScore >= 8 ? 'complete' : retentionScore >= 4 ? 'partial' : 'incomplete', description: 'Average retention over 3 batches', dataPoints: [{ label: 'Score', value: `${retentionScore} / 10` }] },
    { key: '5.5', title: 'Innovations by Faculty', maxMarks: 4, earnedMarks: innovationScore, percentage: (innovationScore / 4) * 100, status: innovationScore >= 3 ? 'complete' : innovationScore >= 1 ? 'partial' : 'incomplete', description: 'Pedagogical & research innovations', dataPoints: [{ label: 'Innovations', value: String(innovationCount) }, { label: 'Score', value: `${innovationScore} / 4` }] },
    { key: '5.6', title: 'FDP Participation', maxMarks: 3, earnedMarks: fdpScore, percentage: (fdpScore / 3) * 100, status: fdpScore >= 2 ? 'complete' : fdpScore >= 1 ? 'partial' : 'incomplete', description: 'Faculty development programs attended', dataPoints: [{ label: 'FDP Count', value: String(fdpCount) }, { label: 'Score', value: `${fdpScore} / 3` }] },
    { key: '5.7', title: 'Research & Development Summary', maxMarks: 3, earnedMarks: rdScore, percentage: (rdScore / 3) * 100, status: rdScore >= 2 ? 'complete' : rdScore >= 1 ? 'partial' : 'incomplete', description: 'Publications (2) + Projects (1)', dataPoints: [{ label: 'Publications', value: String(pubCount) }, { label: 'Projects', value: String(projectCount) }, { label: 'Score', value: `${rdScore} / 3` }] },
  ];

  const totalEarned = subScores.reduce((sum, s) => sum + s.earnedMarks, 0);

  // Flag academic-year snapshots not backed by verified Central Faculty Master records
  const allSnapshotsVerified =
    cadre.length > 0 &&
    qualification.length > 0 &&
    cadre.every((c) => c.is_verified_snapshot === true) &&
    qualification.every((q) => q.is_verified_snapshot === true);
  if ((cadre.length > 0 || qualification.length > 0) && !allSnapshotsVerified) {
    warnings.push(
      'Verification notice: One or more C5 academic-year snapshots include faculty records lacking full HOD verification, profile approval, or verified degree certificates.'
    );
  }

  return { subScores, totalEarned, totalMax: 100, overallPercentage: (totalEarned / 100) * 100, warnings };
}

/**
 * Computes and stores academic-year Criterion 5 snapshots directly from Central Faculty Master
 * (`faculty_master` + `faculty_qualifications` + `faculty_documents`).
 * Maintains explicit `source_faculty_master_ids` provenance and verification counts.
 */
export async function syncCriterion5SnapshotsFromFacultyMaster(
  academicYear: string,
  actorName: string = 'Criterion 5 Sync',
  collegeId?: string,
  studentCountsByDept?: Map<string, number>
): Promise<{
  departmentsSynced: number;
  totalFaculty: number;
  verifiedFacultyCount: number;
}> {
  const {
    getFacultyMasterRecords,
    getFacultyDocuments,
    recordFacultyChangeHistory,
  } = await import('./faculty-service');
  const { getActiveInstitutionId } = await import('./storage');
  const scopeId = collegeId || getActiveInstitutionId();

  const [facultyList, docsList] = await Promise.all([
    getFacultyMasterRecords({ collegeId: scopeId }),
    getFacultyDocuments(undefined, undefined, scopeId),
  ]);

  const activeFaculty = facultyList.filter((f) => {
    const st = String(f.status || '').toLowerCase();
    return st !== 'archived' && st !== 'retired' && st !== 'resigned' && f.currently_associated !== false;
  });

  if (activeFaculty.length === 0) {
    return { departmentsSynced: 0, totalFaculty: 0, verifiedFacultyCount: 0 };
  }

  const byDept = new Map<string, typeof activeFaculty>();
  for (const f of activeFaculty) {
    const dept = (f.department || 'General').trim() || 'General';
    const arr = byDept.get(dept) || [];
    arr.push(f);
    byDept.set(dept, arr);
  }

  let totalVerifiedAll = 0;
  const syncedAt = new Date().toISOString();

  for (const [dept, list] of Array.from(byDept.entries())) {
    const total = list.length;
    let profs = 0;
    let assoc = 0;
    let asst = 0;
    let phds = 0;
    let masters = 0;
    let ug = 0;
    let retained3Yrs = 0;
    let deptVerifiedCount = 0;

    for (const f of list) {
      const des = (f.present_designation || '').toLowerCase();
      if (des.includes('professor') && !des.includes('associate') && !des.includes('assistant')) profs++;
      else if (des.includes('associate')) assoc++;
      else asst++;

      const deg = (f.highest_degree || '').toLowerCase();
      if (/ph\.?d|doctorate/.test(deg)) phds++;
      else if (/m\.?tech|m\.?e\b|m\.?s\b|master|mba|mca/.test(deg)) masters++;
      else ug++;

      if (Number(f.experience_institute_years || 0) >= 3) {
        retained3Yrs++;
      }

      const hasVerifiedDoc = docsList.some(
        (d) =>
          d.faculty_id === f.id &&
          (d.is_verified === true || d.verification_status === 'verified')
      );
      if (f.hod_verified === true && f.profile_approval_status === 'approved' && hasVerifiedDoc) {
        deptVerifiedCount++;
      }
    }

    totalVerifiedAll += deptVerifiedCount;
    const sourceIds = list.map((f) => f.id);
    const allVerified = deptVerifiedCount === total && total > 0;
    const deptStudents = studentCountsByDept?.get(dept) || 0;
    const sfrRatio = total > 0 && deptStudents > 0 ? Number((deptStudents / total).toFixed(2)) : 0;

    const provenance: C5SnapshotProvenance = {
      source_faculty_count: total,
      verified_faculty_count: deptVerifiedCount,
      source_faculty_master_ids: sourceIds,
      is_verified_snapshot: allVerified,
      synced_at: syncedAt,
      synced_by: actorName,
    };

    await Promise.all([
      upsertFacultyCadre(
        {
          academic_year: academicYear,
          department: dept,
          professor_count: profs,
          assoc_prof_count: assoc,
          asst_prof_count: asst,
          total_faculty: total,
          ...provenance,
        },
        scopeId
      ),
      upsertFacultyQualification(
        {
          academic_year: academicYear,
          department: dept,
          phd_count: phds,
          masters_count: masters,
          ug_count: ug,
          total_faculty: total,
          ...provenance,
        },
        scopeId
      ),
      upsertFacultyRetention(
        {
          batch_year: academicYear,
          department: dept,
          joined_count: total,
          retained_count: retained3Yrs,
          retention_rate: total > 0 ? Number(((retained3Yrs / total) * 100).toFixed(1)) : 0,
          ...provenance,
        },
        scopeId
      ),
      deptStudents > 0
        ? upsertFacultyMetrics(
            {
              academic_year: academicYear,
              department: dept,
              total_students: deptStudents,
              total_faculty: total,
              sfr_ratio: sfrRatio,
              ...provenance,
            },
            scopeId
          )
        : Promise.resolve(null),
    ]);
  }

  // Record audit entry on first synced faculty member for traceability
  if (activeFaculty[0]) {
    await recordFacultyChangeHistory(
      {
        faculty_id: activeFaculty[0].id,
        action_type: 'c5_snapshot_synced',
        field_changed: 'academic_year_snapshots',
        new_value: `${academicYear} (${activeFaculty.length} roster / ${totalVerifiedAll} verified)`,
        remarks: `Synced ${byDept.size} department snapshot(s) to Criterion 5`,
        actor_name: actorName,
      },
      scopeId
    );
  }

  return {
    departmentsSynced: byDept.size,
    totalFaculty: activeFaculty.length,
    verifiedFacultyCount: totalVerifiedAll,
  };
}

// ===================== CONSTANTS =====================

export const INNOVATION_TYPES = ['teaching', 'process', 'product', 'service', 'research'];
export const FDP_PROGRAM_TYPES = ['fdp', 'sttp', 'workshop', 'conference', 'seminar', 'training'];
export const PUBLICATION_TYPES = ['journal', 'conference', 'book', 'book_chapter', 'patent'];
export const INDEXED_IN_OPTIONS = ['scopus', 'wos', 'ugc_care', 'esci', 'sci', 'none'];
export const PROJECT_STATUS = ['ongoing', 'completed', 'submitted'];
