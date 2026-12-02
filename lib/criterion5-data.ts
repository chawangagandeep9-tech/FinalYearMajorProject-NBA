// @ts-nocheck
import { supabase } from '@/lib/supabase';
import {
  isSupabaseConfigured,
  getStorageData,
  insertStorageRecord,
  deleteStorageRecord,
  upsertStorageRecord,
} from '@/lib/storage';
import {
  SEED_C5_METRICS,
  SEED_C5_CADRE,
  SEED_C5_QUALIFICATION,
  SEED_C5_RETENTION,
} from '@/lib/seeds';

// ===================== TYPES =====================

export interface C5FacultyMetrics {
  id: string;
  academic_year: string;
  department: string;
  total_students: number;
  total_faculty: number;
  sfr_ratio: number;
  created_at: string;
}

export interface C5FacultyCadre {
  id: string;
  academic_year: string;
  department: string;
  professor_count: number;
  assoc_prof_count: number;
  asst_prof_count: number;
  total_faculty: number;
  created_at: string;
}

export interface C5FacultyQualification {
  id: string;
  academic_year: string;
  department: string;
  phd_count: number;
  masters_count: number;
  ug_count: number;
  total_faculty: number;
  created_at: string;
}

export interface C5FacultyRetention {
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

export async function fetchFacultyMetrics(): Promise<C5FacultyMetrics[]> {
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase.from('c5_faculty_metrics').select('*').order('created_at', { ascending: false });
      if (!error && data && data.length > 0) return data as C5FacultyMetrics[];
    } catch {}
  }
  return getStorageData<C5FacultyMetrics>('c5_faculty_metrics', SEED_C5_METRICS);
}

export async function fetchFacultyCadre(): Promise<C5FacultyCadre[]> {
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase.from('c5_faculty_cadre').select('*').order('created_at', { ascending: false });
      if (!error && data && data.length > 0) return data as C5FacultyCadre[];
    } catch {}
  }
  return getStorageData<C5FacultyCadre>('c5_faculty_cadre', SEED_C5_CADRE);
}

export async function fetchFacultyQualification(): Promise<C5FacultyQualification[]> {
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase.from('c5_faculty_qualification').select('*').order('created_at', { ascending: false });
      if (!error && data && data.length > 0) return data as C5FacultyQualification[];
    } catch {}
  }
  return getStorageData<C5FacultyQualification>('c5_faculty_qualification', SEED_C5_QUALIFICATION);
}

export async function fetchFacultyRetention(): Promise<C5FacultyRetention[]> {
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase.from('c5_faculty_retention').select('*').order('created_at', { ascending: false });
      if (!error && data && data.length > 0) return data as C5FacultyRetention[];
    } catch {}
  }
  return getStorageData<C5FacultyRetention>('c5_faculty_retention', SEED_C5_RETENTION);
}

export async function fetchInnovations(): Promise<C5Innovation[]> {
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase.from('c5_innovations').select('*').order('created_at', { ascending: false });
      if (!error && data) return data as C5Innovation[];
    } catch {}
  }
  return getStorageData<C5Innovation>('c5_innovations', [
    {
      id: 'c5-in-1',
      academic_year: '2023-24',
      department: 'Computer Science',
      title: 'Peer Instruction and Interactive Live Coding Workbenches',
      innovation_type: 'teaching',
      description: 'Integrated browser-based coding environments for continuous assessment.',
      faculty_name: 'Dr. Anand V. Kulkarni',
      created_at: '2023-08-01T00:00:00Z',
    },
    {
      id: 'c5-in-2',
      academic_year: '2023-24',
      department: 'Computer Science',
      title: 'Flipped Classroom Pedagogical Model for Operating Systems',
      innovation_type: 'process',
      description: 'Recorded micro-lectures followed by classroom kernel debugging exercises.',
      faculty_name: 'Prof. Suresh Kumar N.',
      created_at: '2023-08-01T00:00:00Z',
    },
  ]);
}

export async function fetchFDPActivities(): Promise<C5FDPActivity[]> {
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase.from('c5_fdp_activities').select('*').order('created_at', { ascending: false });
      if (!error && data) return data as C5FDPActivity[];
    } catch {}
  }
  return getStorageData<C5FDPActivity>('c5_fdp_activities', [
    {
      id: 'c5-fdp-1',
      academic_year: '2023-24',
      department: 'Computer Science',
      program_name: 'AICTE ATAL FDP on Deep Learning for Healthcare Informatics',
      program_type: 'fdp',
      faculty_name: 'Dr. Meenakshi Sundaram',
      duration_days: 5,
      organizer: 'IIT Dharwad & AICTE',
      created_at: '2023-09-10T00:00:00Z',
    },
    {
      id: 'c5-fdp-2',
      academic_year: '2023-24',
      department: 'Computer Science',
      program_name: 'National Workshop on Cyber Forensics & Threat Intelligence',
      program_type: 'workshop',
      faculty_name: 'Dr. Rajeshwari Patil',
      duration_days: 5,
      organizer: 'National Forensic Sciences University (NFSU)',
      created_at: '2023-10-15T00:00:00Z',
    },
  ]);
}

export async function fetchResearchPublications(): Promise<C5ResearchPublication[]> {
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase.from('c5_research_publications').select('*').order('created_at', { ascending: false });
      if (!error && data) return data as C5ResearchPublication[];
    } catch {}
  }
  return getStorageData<C5ResearchPublication>('c5_research_publications', [
    {
      id: 'c5-pub-1',
      academic_year: '2023-24',
      department: 'Computer Science',
      title: 'Robust Federated Learning Framework for Privacy-Preserving Clinical Image Segmentation',
      publication_type: 'journal',
      journal_name: 'IEEE Transactions on Medical Imaging',
      indexed_in: 'sci',
      faculty_name: 'Dr. Meenakshi Sundaram',
      created_at: '2023-11-01T00:00:00Z',
    },
    {
      id: 'c5-pub-2',
      academic_year: '2023-24',
      department: 'Computer Science',
      title: 'Zero-Knowledge Proofs for Verifiable Academic Credential Management',
      publication_type: 'conference',
      journal_name: 'IEEE International Conference on Blockchain (Blockchain 2023)',
      indexed_in: 'scopus',
      faculty_name: 'Dr. Rajeshwari Patil',
      created_at: '2023-12-05T00:00:00Z',
    },
  ]);
}

export async function fetchResearchProjects(): Promise<C5ResearchProject[]> {
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase.from('c5_research_projects').select('*').order('created_at', { ascending: false });
      if (!error && data) return data as C5ResearchProject[];
    } catch {}
  }
  return getStorageData<C5ResearchProject>('c5_research_projects', [
    {
      id: 'c5-proj-1',
      academic_year: '2023-24',
      department: 'Computer Science',
      title: 'AI-Driven Smart Grid Energy Load Forecasting System',
      funding_agency: 'Department of Science and Technology (DST)',
      amount: 2450000,
      status: 'ongoing',
      pi_name: 'Dr. Anand V. Kulkarni',
      created_at: '2023-06-15T00:00:00Z',
    },
  ]);
}

export async function fetchCalculationHistory(): Promise<{ id: string; total_earned: number; total_max: number; notes: string | null; created_at: string }[]> {
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase.from('c5_calculation_history').select('id, total_earned, total_max, notes, created_at').order('created_at', { ascending: false }).limit(20);
      if (!error && data && data.length > 0) return data;
    } catch {}
  }
  return getStorageData('c5_calculation_history', [
    {
      id: 'c5-h-1',
      total_earned: 92.5,
      total_max: 100,
      notes: 'Overall: 92.5% — Excellent SFR (15:1), 38.8% PhD holders, high retention.',
      created_at: '2024-01-20T10:00:00Z',
    },
  ]);
}

// ===================== UPSERT / MUTATIONS =====================

export async function upsertFacultyMetrics(data: Partial<C5FacultyMetrics> & { academic_year: string; department: string }): Promise<C5FacultyMetrics> {
  if (isSupabaseConfigured()) {
    try {
      const { data: result, error } = await supabase.from('c5_faculty_metrics').upsert(data, { onConflict: 'academic_year,department' }).select().single();
      if (!error && result) return result as C5FacultyMetrics;
    } catch {}
  }
  return upsertStorageRecord<C5FacultyMetrics>('c5_faculty_metrics', data, ['academic_year', 'department'], SEED_C5_METRICS);
}

export async function upsertFacultyCadre(data: Partial<C5FacultyCadre> & { academic_year: string; department: string }): Promise<C5FacultyCadre> {
  if (isSupabaseConfigured()) {
    try {
      const { data: result, error } = await supabase.from('c5_faculty_cadre').upsert(data, { onConflict: 'academic_year,department' }).select().single();
      if (!error && result) return result as C5FacultyCadre;
    } catch {}
  }
  return upsertStorageRecord<C5FacultyCadre>('c5_faculty_cadre', data, ['academic_year', 'department'], SEED_C5_CADRE);
}

export async function upsertFacultyQualification(data: Partial<C5FacultyQualification> & { academic_year: string; department: string }): Promise<C5FacultyQualification> {
  if (isSupabaseConfigured()) {
    try {
      const { data: result, error } = await supabase.from('c5_faculty_qualification').upsert(data, { onConflict: 'academic_year,department' }).select().single();
      if (!error && result) return result as C5FacultyQualification;
    } catch {}
  }
  return upsertStorageRecord<C5FacultyQualification>('c5_faculty_qualification', data, ['academic_year', 'department'], SEED_C5_QUALIFICATION);
}

export async function upsertFacultyRetention(data: Partial<C5FacultyRetention> & { batch_year: string; department: string }): Promise<C5FacultyRetention> {
  if (isSupabaseConfigured()) {
    try {
      const { data: result, error } = await supabase.from('c5_faculty_retention').upsert(data, { onConflict: 'batch_year,department' }).select().single();
      if (!error && result) return result as C5FacultyRetention;
    } catch {}
  }
  return upsertStorageRecord<C5FacultyRetention>('c5_faculty_retention', data, ['batch_year', 'department'], SEED_C5_RETENTION);
}

export async function insertInnovation(data: Partial<C5Innovation>): Promise<C5Innovation> {
  if (isSupabaseConfigured()) {
    try {
      const { data: result, error } = await supabase.from('c5_innovations').insert(data).select().single();
      if (!error && result) return result as C5Innovation;
    } catch {}
  }
  return insertStorageRecord<C5Innovation>('c5_innovations', data);
}

export async function deleteInnovation(id: string): Promise<void> {
  if (isSupabaseConfigured()) {
    try { await supabase.from('c5_innovations').delete().eq('id', id); } catch {}
  }
  deleteStorageRecord('c5_innovations', id);
}

export async function insertFDPActivity(data: Partial<C5FDPActivity>): Promise<C5FDPActivity> {
  if (isSupabaseConfigured()) {
    try {
      const { data: result, error } = await supabase.from('c5_fdp_activities').insert(data).select().single();
      if (!error && result) return result as C5FDPActivity;
    } catch {}
  }
  return insertStorageRecord<C5FDPActivity>('c5_fdp_activities', data);
}

export async function deleteFDPActivity(id: string): Promise<void> {
  if (isSupabaseConfigured()) {
    try { await supabase.from('c5_fdp_activities').delete().eq('id', id); } catch {}
  }
  deleteStorageRecord('c5_fdp_activities', id);
}

export async function insertResearchPublication(data: Partial<C5ResearchPublication>): Promise<C5ResearchPublication> {
  if (isSupabaseConfigured()) {
    try {
      const { data: result, error } = await supabase.from('c5_research_publications').insert(data).select().single();
      if (!error && result) return result as C5ResearchPublication;
    } catch {}
  }
  return insertStorageRecord<C5ResearchPublication>('c5_research_publications', data);
}

export async function deleteResearchPublication(id: string): Promise<void> {
  if (isSupabaseConfigured()) {
    try { await supabase.from('c5_research_publications').delete().eq('id', id); } catch {}
  }
  deleteStorageRecord('c5_research_publications', id);
}

export async function insertResearchProject(data: Partial<C5ResearchProject>): Promise<C5ResearchProject> {
  if (isSupabaseConfigured()) {
    try {
      const { data: result, error } = await supabase.from('c5_research_projects').insert(data).select().single();
      if (!error && result) return result as C5ResearchProject;
    } catch {}
  }
  return insertStorageRecord<C5ResearchProject>('c5_research_projects', data);
}

export async function deleteResearchProject(id: string): Promise<void> {
  if (isSupabaseConfigured()) {
    try { await supabase.from('c5_research_projects').delete().eq('id', id); } catch {}
  }
  deleteStorageRecord('c5_research_projects', id);
}

export async function deleteFacultyMetrics(id: string): Promise<void> {
  if (isSupabaseConfigured()) {
    try { await supabase.from('c5_faculty_metrics').delete().eq('id', id); } catch {}
  }
  deleteStorageRecord('c5_faculty_metrics', id, SEED_C5_METRICS);
}

export async function deleteFacultyCadre(id: string): Promise<void> {
  if (isSupabaseConfigured()) {
    try { await supabase.from('c5_faculty_cadre').delete().eq('id', id); } catch {}
  }
  deleteStorageRecord('c5_faculty_cadre', id, SEED_C5_CADRE);
}

export async function deleteFacultyQualification(id: string): Promise<void> {
  if (isSupabaseConfigured()) {
    try { await supabase.from('c5_faculty_qualification').delete().eq('id', id); } catch {}
  }
  deleteStorageRecord('c5_faculty_qualification', id, SEED_C5_QUALIFICATION);
}

export async function deleteFacultyRetention(id: string): Promise<void> {
  if (isSupabaseConfigured()) {
    try { await supabase.from('c5_faculty_retention').delete().eq('id', id); } catch {}
  }
  deleteStorageRecord('c5_faculty_retention', id, SEED_C5_RETENTION);
}

export async function insertCalculationHistory(entry: { criterion_key: string; total_earned: number; total_max: number; sub_scores: Record<string, unknown>; calculated_by: string | null; notes: string | null }): Promise<void> {
  if (isSupabaseConfigured()) {
    try { await supabase.from('c5_calculation_history').insert(entry); } catch {}
  }
  insertStorageRecord('c5_calculation_history', entry);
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

  // 5.1 SFR (20): average over 3 years
  let sfrScore = 0;
  const avgSFR = metrics.length > 0 ? metrics.reduce((s, m) => s + (m.sfr_ratio || 0), 0) / metrics.length : 0;
  if (avgSFR > 0) {
    sfrScore = avgSFR <= 15 ? 20 : avgSFR <= 20 ? 16 : avgSFR <= 25 ? 12 : avgSFR <= 30 ? 8 : 0;
  }
  if (metrics.length === 0) warnings.push('5.1: No faculty metrics (SFR) recorded.');

  // 5.2 Cadre (15)
  let cadreScore = 0;
  if (cadre.length > 0) {
    const avgProf = cadre.reduce((s, c) => s + (c.total_faculty > 0 ? (c.professor_count / c.total_faculty) * 100 : 0), 0) / cadre.length;
    const avgAssoc = cadre.reduce((s, c) => s + (c.total_faculty > 0 ? (c.assoc_prof_count / c.total_faculty) * 100 : 0), 0) / cadre.length;
    const avgAsst = cadre.reduce((s, c) => s + (c.total_faculty > 0 ? (c.asst_prof_count / c.total_faculty) * 100 : 0), 0) / cadre.length;
    const profMarks = avgProf >= 20 ? 5 : avgProf >= 15 ? 4 : avgProf >= 10 ? 3 : 0;
    const assocMarks = avgAssoc >= 30 ? 5 : avgAssoc >= 20 ? 4 : avgAssoc >= 10 ? 3 : 0;
    const asstMarks = avgAsst <= 30 ? 5 : avgAsst <= 40 ? 4 : avgAsst <= 50 ? 3 : 0;
    cadreScore = profMarks + assocMarks + asstMarks;
  } else {
    warnings.push('5.2: No faculty cadre distribution recorded.');
  }

  // 5.3 Qualification (20)
  let qualScore = 0;
  if (qualification.length > 0) {
    const avgPhd = qualification.reduce((s, q) => s + (q.total_faculty > 0 ? (q.phd_count / q.total_faculty) * 100 : 0), 0) / qualification.length;
    qualScore = avgPhd >= 50 ? 20 : avgPhd >= 40 ? 16 : avgPhd >= 30 ? 12 : avgPhd >= 20 ? 8 : avgPhd >= 10 ? 4 : 0;
  } else {
    warnings.push('5.3: No faculty qualification data recorded.');
  }

  // 5.4 Retention (15)
  let retentionScore = 0;
  if (retention.length > 0) {
    const avgRetention = retention.reduce((s, r) => s + (r.retention_rate || 0), 0) / retention.length;
    retentionScore = avgRetention >= 90 ? 15 : avgRetention >= 80 ? 12 : avgRetention >= 70 ? 9 : avgRetention >= 60 ? 6 : avgRetention >= 50 ? 3 : 0;
  } else {
    warnings.push('5.4: No faculty retention data recorded.');
  }

  // 5.5 Innovations (10)
  const innovationCount = innovations.length;
  let innovationScore = innovationCount >= 10 ? 10 : innovationCount >= 7 ? 8 : innovationCount >= 5 ? 6 : innovationCount >= 3 ? 4 : innovationCount >= 1 ? 2 : 0;
  if (innovationCount === 0) warnings.push('5.5: No innovations recorded.');

  // 5.6 FDP (10)
  const fdpCount = fdpActivities.length;
  let fdpScore = fdpCount >= 15 ? 10 : fdpCount >= 10 ? 8 : fdpCount >= 7 ? 6 : fdpCount >= 4 ? 4 : fdpCount >= 1 ? 2 : 0;
  if (fdpCount === 0) warnings.push('5.6: No FDP activities recorded.');

  // 5.7 R&D (10): Publications (6) + Projects (4)
  const pubCount = publications.length;
  const projectCount = projects.length;
  const pubScore = pubCount >= 10 ? 6 : pubCount >= 7 ? 5 : pubCount >= 5 ? 4 : pubCount >= 3 ? 3 : pubCount >= 1 ? 2 : 0;
  const projScore = projectCount >= 3 ? 4 : projectCount >= 2 ? 3 : projectCount >= 1 ? 2 : 0;
  const rdScore = pubScore + projScore;
  if (pubCount === 0 && projectCount === 0) warnings.push('5.7: No research publications or projects recorded.');

  const subScores: C5NBASubScore[] = [
    { key: '5.1', title: 'Student-Faculty Ratio (SFR)', maxMarks: 20, earnedMarks: sfrScore, percentage: (sfrScore / 20) * 100, status: sfrScore >= 16 ? 'complete' : sfrScore >= 8 ? 'partial' : 'incomplete', description: 'Averaged over 3 years', dataPoints: [{ label: 'Avg SFR', value: avgSFR.toFixed(1) }, { label: 'Score', value: `${sfrScore} / 20` }] },
    { key: '5.2', title: 'Faculty Cadre Distribution', maxMarks: 15, earnedMarks: cadreScore, percentage: (cadreScore / 15) * 100, status: cadreScore >= 12 ? 'complete' : cadreScore >= 8 ? 'partial' : 'incomplete', description: 'Prof + Assoc Prof + Asst Prof balance', dataPoints: [{ label: 'Score', value: `${cadreScore} / 15` }] },
    { key: '5.3', title: 'Faculty Qualification', maxMarks: 20, earnedMarks: qualScore, percentage: (qualScore / 20) * 100, status: qualScore >= 16 ? 'complete' : qualScore >= 8 ? 'partial' : 'incomplete', description: 'PhD percentage of total faculty', dataPoints: [{ label: 'Score', value: `${qualScore} / 20` }] },
    { key: '5.4', title: 'Faculty Retention', maxMarks: 15, earnedMarks: retentionScore, percentage: (retentionScore / 15) * 100, status: retentionScore >= 12 ? 'complete' : retentionScore >= 6 ? 'partial' : 'incomplete', description: 'Average retention over 3 batches', dataPoints: [{ label: 'Score', value: `${retentionScore} / 15` }] },
    { key: '5.5', title: 'Innovations by Faculty', maxMarks: 10, earnedMarks: innovationScore, percentage: (innovationScore / 10) * 100, status: innovationScore >= 8 ? 'complete' : innovationScore >= 4 ? 'partial' : 'incomplete', description: 'Count of faculty innovations', dataPoints: [{ label: 'Innovations', value: String(innovationCount) }, { label: 'Score', value: `${innovationScore} / 10` }] },
    { key: '5.6', title: 'FDP Activities', maxMarks: 10, earnedMarks: fdpScore, percentage: (fdpScore / 10) * 100, status: fdpScore >= 8 ? 'complete' : fdpScore >= 4 ? 'partial' : 'incomplete', description: 'Faculty development programs attended', dataPoints: [{ label: 'FDP Count', value: String(fdpCount) }, { label: 'Score', value: `${fdpScore} / 10` }] },
    { key: '5.7', title: 'Research & Development', maxMarks: 10, earnedMarks: rdScore, percentage: (rdScore / 10) * 100, status: rdScore >= 8 ? 'complete' : rdScore >= 4 ? 'partial' : 'incomplete', description: 'Publications (6) + Projects (4)', dataPoints: [{ label: 'Publications', value: String(pubCount) }, { label: 'Projects', value: String(projectCount) }, { label: 'Score', value: `${rdScore} / 10` }] },
  ];

  const totalEarned = subScores.reduce((sum, s) => sum + s.earnedMarks, 0);
  return { subScores, totalEarned, totalMax: 100, overallPercentage: (totalEarned / 100) * 100, warnings };
}

// ===================== CONSTANTS =====================

export const INNOVATION_TYPES = ['teaching', 'process', 'product', 'service', 'research'];
export const FDP_PROGRAM_TYPES = ['fdp', 'sttp', 'workshop', 'conference', 'seminar', 'training'];
export const PUBLICATION_TYPES = ['journal', 'conference', 'book', 'book_chapter', 'patent'];
export const INDEXED_IN_OPTIONS = ['scopus', 'wos', 'ugc_care', 'esci', 'sci', 'none'];
export const PROJECT_STATUS = ['ongoing', 'completed', 'submitted'];
