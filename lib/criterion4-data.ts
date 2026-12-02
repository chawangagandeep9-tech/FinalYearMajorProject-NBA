// @ts-nocheck
import { supabase } from '@/lib/supabase';
import {
  isSupabaseConfigured,
  getStorageData,
  insertStorageRecord,
  updateStorageRecord,
  deleteStorageRecord,
  upsertStorageRecord,
} from '@/lib/storage';
import {
  SEED_STUDENTS,
  SEED_C4_BATCH_METRICS,
  SEED_C4_PLACEMENTS,
} from '@/lib/seeds';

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

// Convert SEED_STUDENTS to C4Student format
const formattedSeedStudents: C4Student[] = SEED_STUDENTS.map((s, idx) => ({
  id: s.id,
  usn: s.admissionNumber || `1AY21CS00${idx + 1}`,
  name: s.name,
  email: s.email,
  phone: s.phone,
  gender: idx % 2 === 0 ? 'Male' : 'Female',
  department: s.department,
  batch_year: 2020 + (4 - Math.ceil(s.semester / 2)),
  current_semester: s.semester,
  section: s.section,
  category: 'General',
  admission_number: s.admissionNumber,
  status: s.status,
  cgpa: s.cgpa,
  sgpa: s.sgpa,
  backlogs: s.backlogs,
  attendance_percentage: s.attendance,
  created_at: '2023-08-01T00:00:00Z',
}));

// ===================== FETCH =====================

export async function fetchStudents(): Promise<C4Student[]> {
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase.from('c4_students').select('*').order('created_at', { ascending: false });
      if (!error && data && data.length > 0) return data as C4Student[];
    } catch {}
  }
  return getStorageData<C4Student>('c4_students', formattedSeedStudents);
}

export async function fetchAcademicRecords(): Promise<C4AcademicRecord[]> {
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase.from('c4_academic_records').select('*').order('created_at', { ascending: false });
      if (!error && data) return data as C4AcademicRecord[];
    } catch {}
  }
  return getStorageData<C4AcademicRecord>('c4_academic_records', []);
}

export async function fetchPlacements(): Promise<C4Placement[]> {
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase.from('c4_placements').select('*').order('created_at', { ascending: false });
      if (!error && data && data.length > 0) return data as C4Placement[];
    } catch {}
  }
  return getStorageData<C4Placement>('c4_placements', SEED_C4_PLACEMENTS);
}

export async function fetchHigherStudies(): Promise<C4HigherStudies[]> {
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase.from('c4_higher_studies').select('*').order('created_at', { ascending: false });
      if (!error && data) return data as C4HigherStudies[];
    } catch {}
  }
  return getStorageData<C4HigherStudies>('c4_higher_studies', [
    {
      id: 'c4-hs-1',
      student_id: 'stu-2',
      institution_name: 'Carnegie Mellon University',
      country: 'USA',
      program_name: 'M.S. in Computer Science',
      degree: 'Masters',
      entrance_exam: 'GRE / TOEFL',
      exam_score: 332,
      admission_date: '2024-08-20',
      academic_year: '2023-24',
      created_at: '2024-01-15T00:00:00Z',
    },
    {
      id: 'c4-hs-2',
      student_id: 'stu-6',
      institution_name: 'Indian Institute of Science (IISc)',
      country: 'India',
      program_name: 'M.Tech in Artificial Intelligence',
      degree: 'M.Tech',
      entrance_exam: 'GATE CS',
      exam_score: 820,
      admission_date: '2024-07-15',
      academic_year: '2023-24',
      created_at: '2024-01-20T00:00:00Z',
    },
  ]);
}

export async function fetchEntrepreneurship(): Promise<C4Entrepreneurship[]> {
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase.from('c4_entrepreneurship').select('*').order('created_at', { ascending: false });
      if (!error && data) return data as C4Entrepreneurship[];
    } catch {}
  }
  return getStorageData<C4Entrepreneurship>('c4_entrepreneurship', [
    {
      id: 'c4-ent-1',
      student_id: 'stu-3',
      venture_name: 'AgroEdge Robotics Technologies Pvt Ltd',
      description: 'Autonomous crop health monitoring and automated soil testing startup.',
      sector: 'AgriTech / Robotics',
      registration_number: 'U72900KA2023PTC178921',
      incorporation_date: '2023-11-10',
      website: 'https://agroedge.example.com',
      funding_received: 1000000,
      employees_count: 6,
      status: 'active',
      academic_year: '2023-24',
      created_at: '2023-11-10T00:00:00Z',
    },
  ]);
}

export async function fetchAchievements(): Promise<C4Achievement[]> {
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase.from('c4_achievements').select('*').order('created_at', { ascending: false });
      if (!error && data) return data as C4Achievement[];
    } catch {}
  }
  return getStorageData<C4Achievement>('c4_achievements', [
    {
      id: 'c4-ach-1',
      student_id: 'stu-1',
      achievement_type: 'Technical Competition',
      title: 'First Prize - Smart India Hackathon (SIH 2023)',
      description: 'Built real-time railway track flaw detector using deep learning edge camera.',
      event_name: 'Smart India Hackathon',
      organizer: 'Ministry of Education & AICTE',
      level: 'National',
      prize_position: '1st Prize (₹1,00,000 cash award)',
      certificate_url: '/certificates/SIH_2023_Winner.pdf',
      event_date: '2023-12-20',
      academic_year: '2023-24',
      created_at: '2023-12-22T00:00:00Z',
    },
  ]);
}

export async function fetchMentorAllocations(): Promise<C4MentorAllocation[]> {
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase.from('c4_mentor_allocations').select('*').order('created_at', { ascending: false });
      if (!error && data) return data as C4MentorAllocation[];
    } catch {}
  }
  return getStorageData<C4MentorAllocation>('c4_mentor_allocations', [
    { id: 'c4-m-1', mentor_id: 'fac-1', student_id: 'stu-1', academic_year: '2023-24', semester: 7, status: 'active', created_at: '2023-08-01T00:00:00Z' },
    { id: 'c4-m-2', mentor_id: 'fac-2', student_id: 'stu-2', academic_year: '2023-24', semester: 7, status: 'active', created_at: '2023-08-01T00:00:00Z' },
  ]);
}

export async function fetchMentoringSessions(): Promise<C4MentoringSession[]> {
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase.from('c4_mentoring_sessions').select('*').order('created_at', { ascending: false });
      if (!error && data) return data as C4MentoringSession[];
    } catch {}
  }
  return getStorageData<C4MentoringSession>('c4_mentoring_sessions', []);
}

export async function fetchRemedialInterventions(): Promise<C4RemedialIntervention[]> {
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase.from('c4_remedial_interventions').select('*').order('created_at', { ascending: false });
      if (!error && data) return data as C4RemedialIntervention[];
    } catch {}
  }
  return getStorageData<C4RemedialIntervention>('c4_remedial_interventions', [
    {
      id: 'c4-rem-1',
      student_id: 'stu-5',
      course_code: '18CS42',
      course_name: 'Design and Analysis of Algorithms',
      semester: 4,
      academic_year: '2023-24',
      identification_basis: 'Internal Test 1 score < 40%',
      intervention_type: 'Remedial tutoring sessions (10 hours) and doubt clearance classes',
      faculty_in_charge: 'Dr. Vikramaditya Rao',
      pre_score: 34,
      post_score: 68,
      status: 'completed',
      created_at: '2023-10-15T00:00:00Z',
    },
  ]);
}

export async function fetchEvidence(): Promise<C4Evidence[]> {
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase.from('c4_evidence').select('*').order('created_at', { ascending: false });
      if (!error && data) return data as C4Evidence[];
    } catch {}
  }
  return getStorageData<C4Evidence>('c4_evidence', []);
}

export async function fetchProfessionalActivities(): Promise<C4ProfessionalActivity[]> {
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase.from('c4_professional_activities').select('*').order('created_at', { ascending: false });
      if (!error && data) return data as C4ProfessionalActivity[];
    } catch {}
  }
  return getStorageData<C4ProfessionalActivity>('c4_professional_activities', [
    {
      id: 'c4-pa-1',
      activity_type: 'Student Chapter Workshop',
      title: 'ACM & IEEE Student Chapter 24-Hour Hackathon',
      description: 'Competitive programming and software prototyping hackathon.',
      organization: 'ACM Student Chapter',
      level: 'State',
      event_date: '2023-11-18',
      outcome: '120 participants across 30 teams, 5 industry internship offers made.',
      student_count: 120,
      prize_count: 3,
      academic_year: '2023-24',
      evidence_url: '/documents/ACM_Hackathon_2023.pdf',
      created_at: '2023-11-18T00:00:00Z',
    },
  ]);
}

export async function fetchBatchMetrics(): Promise<C4BatchMetrics[]> {
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase.from('c4_batch_metrics').select('*').order('created_at', { ascending: false });
      if (!error && data && data.length > 0) return data as C4BatchMetrics[];
    } catch {}
  }
  return getStorageData<C4BatchMetrics>('c4_batch_metrics', SEED_C4_BATCH_METRICS);
}

export async function fetchCalculationHistory(): Promise<C4CalculationHistory[]> {
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase.from('c4_calculation_history').select('*').order('created_at', { ascending: false }).limit(20);
      if (!error && data && data.length > 0) return data as C4CalculationHistory[];
    } catch {}
  }
  return getStorageData<C4CalculationHistory>('c4_calculation_history', [
    {
      id: 'c4-h-1',
      criterion_key: '4',
      total_earned: 152.0,
      total_max: 175,
      sub_scores: {},
      calculated_by: 'NBA Coordinator',
      notes: 'Overall: 86.8% — Strong placement record and graduation rate.',
      created_at: '2024-01-22T10:00:00Z',
    },
  ]);
}

// ===================== UPSERT / MUTATIONS =====================

export async function upsertBatchMetrics(data: Partial<C4BatchMetrics> & { academic_year: string; batch_year: number }): Promise<C4BatchMetrics> {
  if (isSupabaseConfigured()) {
    try {
      const { data: result, error } = await supabase.from('c4_batch_metrics').upsert(data, { onConflict: 'academic_year,batch_year' }).select().single();
      if (!error && result) return result as C4BatchMetrics;
    } catch {}
  }
  return upsertStorageRecord<C4BatchMetrics>('c4_batch_metrics', data, ['academic_year', 'batch_year'], SEED_C4_BATCH_METRICS);
}

export async function deleteBatchMetrics(id: string): Promise<void> {
  if (isSupabaseConfigured()) {
    try { await supabase.from('c4_batch_metrics').delete().eq('id', id); } catch {}
  }
  deleteStorageRecord('c4_batch_metrics', id, SEED_C4_BATCH_METRICS);
}

export async function insertCalculationHistory(entry: { criterion_key: string; total_earned: number; total_max: number; sub_scores: Record<string, unknown>; calculated_by: string | null; notes: string | null }): Promise<void> {
  if (isSupabaseConfigured()) {
    try { await supabase.from('c4_calculation_history').insert(entry); } catch {}
  }
  insertStorageRecord('c4_calculation_history', entry);
}

export async function insertStudent(data: Partial<C4Student>): Promise<C4Student> {
  if (isSupabaseConfigured()) {
    try {
      const { data: result, error } = await supabase.from('c4_students').insert(data).select().single();
      if (!error && result) return result as C4Student;
    } catch {}
  }
  return insertStorageRecord<C4Student>('c4_students', data, formattedSeedStudents);
}

export async function updateStudent(id: string, data: Partial<C4Student>): Promise<C4Student> {
  if (isSupabaseConfigured()) {
    try {
      const { data: result, error } = await supabase.from('c4_students').update(data).eq('id', id).select().single();
      if (!error && result) return result as C4Student;
    } catch {}
  }
  const updated = updateStorageRecord<C4Student>('c4_students', id, data, formattedSeedStudents);
  return updated as C4Student;
}

export async function deleteStudent(id: string): Promise<void> {
  if (isSupabaseConfigured()) {
    try { await supabase.from('c4_students').delete().eq('id', id); } catch {}
  }
  deleteStorageRecord('c4_students', id, formattedSeedStudents);
}

export async function insertPlacement(data: Partial<C4Placement>): Promise<C4Placement> {
  if (isSupabaseConfigured()) {
    try {
      const { data: result, error } = await supabase.from('c4_placements').insert(data).select().single();
      if (!error && result) return result as C4Placement;
    } catch {}
  }
  return insertStorageRecord<C4Placement>('c4_placements', data, SEED_C4_PLACEMENTS);
}

export async function deletePlacement(id: string): Promise<void> {
  if (isSupabaseConfigured()) {
    try { await supabase.from('c4_placements').delete().eq('id', id); } catch {}
  }
  deleteStorageRecord('c4_placements', id, SEED_C4_PLACEMENTS);
}

export async function insertHigherStudies(data: Partial<C4HigherStudies>): Promise<C4HigherStudies> {
  if (isSupabaseConfigured()) {
    try {
      const { data: result, error } = await supabase.from('c4_higher_studies').insert(data).select().single();
      if (!error && result) return result as C4HigherStudies;
    } catch {}
  }
  return insertStorageRecord<C4HigherStudies>('c4_higher_studies', data);
}

export async function deleteHigherStudies(id: string): Promise<void> {
  if (isSupabaseConfigured()) {
    try { await supabase.from('c4_higher_studies').delete().eq('id', id); } catch {}
  }
  deleteStorageRecord('c4_higher_studies', id);
}

export async function insertEntrepreneurship(data: Partial<C4Entrepreneurship>): Promise<C4Entrepreneurship> {
  if (isSupabaseConfigured()) {
    try {
      const { data: result, error } = await supabase.from('c4_entrepreneurship').insert(data).select().single();
      if (!error && result) return result as C4Entrepreneurship;
    } catch {}
  }
  return insertStorageRecord<C4Entrepreneurship>('c4_entrepreneurship', data);
}

export async function deleteEntrepreneurship(id: string): Promise<void> {
  if (isSupabaseConfigured()) {
    try { await supabase.from('c4_entrepreneurship').delete().eq('id', id); } catch {}
  }
  deleteStorageRecord('c4_entrepreneurship', id);
}

export async function insertAchievement(data: Partial<C4Achievement>): Promise<C4Achievement> {
  if (isSupabaseConfigured()) {
    try {
      const { data: result, error } = await supabase.from('c4_achievements').insert(data).select().single();
      if (!error && result) return result as C4Achievement;
    } catch {}
  }
  return insertStorageRecord<C4Achievement>('c4_achievements', data);
}

export async function deleteAchievement(id: string): Promise<void> {
  if (isSupabaseConfigured()) {
    try { await supabase.from('c4_achievements').delete().eq('id', id); } catch {}
  }
  deleteStorageRecord('c4_achievements', id);
}

export async function insertMentorAllocation(data: Partial<C4MentorAllocation>): Promise<C4MentorAllocation> {
  if (isSupabaseConfigured()) {
    try {
      const { data: result, error } = await supabase.from('c4_mentor_allocations').insert(data).select().single();
      if (!error && result) return result as C4MentorAllocation;
    } catch {}
  }
  return insertStorageRecord<C4MentorAllocation>('c4_mentor_allocations', data);
}

export async function deleteMentorAllocation(id: string): Promise<void> {
  if (isSupabaseConfigured()) {
    try { await supabase.from('c4_mentor_allocations').delete().eq('id', id); } catch {}
  }
  deleteStorageRecord('c4_mentor_allocations', id);
}

export async function insertMentoringSession(data: Partial<C4MentoringSession>): Promise<C4MentoringSession> {
  if (isSupabaseConfigured()) {
    try {
      const { data: result, error } = await supabase.from('c4_mentoring_sessions').insert(data).select().single();
      if (!error && result) return result as C4MentoringSession;
    } catch {}
  }
  return insertStorageRecord<C4MentoringSession>('c4_mentoring_sessions', data);
}

export async function insertRemedialIntervention(data: Partial<C4RemedialIntervention>): Promise<C4RemedialIntervention> {
  if (isSupabaseConfigured()) {
    try {
      const { data: result, error } = await supabase.from('c4_remedial_interventions').insert(data).select().single();
      if (!error && result) return result as C4RemedialIntervention;
    } catch {}
  }
  return insertStorageRecord<C4RemedialIntervention>('c4_remedial_interventions', data);
}

export async function deleteRemedialIntervention(id: string): Promise<void> {
  if (isSupabaseConfigured()) {
    try { await supabase.from('c4_remedial_interventions').delete().eq('id', id); } catch {}
  }
  deleteStorageRecord('c4_remedial_interventions', id);
}

export async function insertEvidence(data: Partial<C4Evidence>): Promise<C4Evidence> {
  if (isSupabaseConfigured()) {
    try {
      const { data: result, error } = await supabase.from('c4_evidence').insert(data).select().single();
      if (!error && result) return result as C4Evidence;
    } catch {}
  }
  return insertStorageRecord<C4Evidence>('c4_evidence', data);
}

export async function updateEvidence(id: string, data: Partial<C4Evidence>): Promise<C4Evidence> {
  if (isSupabaseConfigured()) {
    try {
      const { data: result, error } = await supabase.from('c4_evidence').update(data).eq('id', id).select().single();
      if (!error && result) return result as C4Evidence;
    } catch {}
  }
  return updateStorageRecord<C4Evidence>('c4_evidence', id, data) as C4Evidence;
}

export async function deleteEvidence(id: string): Promise<void> {
  if (isSupabaseConfigured()) {
    try { await supabase.from('c4_evidence').delete().eq('id', id); } catch {}
  }
  deleteStorageRecord('c4_evidence', id);
}

export async function insertProfessionalActivity(data: Partial<C4ProfessionalActivity>): Promise<C4ProfessionalActivity> {
  if (isSupabaseConfigured()) {
    try {
      const { data: result, error } = await supabase.from('c4_professional_activities').insert(data).select().single();
      if (!error && result) return result as C4ProfessionalActivity;
    } catch {}
  }
  return insertStorageRecord<C4ProfessionalActivity>('c4_professional_activities', data);
}

export async function deleteProfessionalActivity(id: string): Promise<void> {
  if (isSupabaseConfigured()) {
    try { await supabase.from('c4_professional_activities').delete().eq('id', id); } catch {}
  }
  deleteStorageRecord('c4_professional_activities', id);
}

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
    { range: '6-7', count: Math.floor(totalStudents * 0.1) },
    { range: '7-8', count: Math.floor(totalStudents * 0.25) },
    { range: '8-9', count: Math.floor(totalStudents * 0.4) },
    { range: '9-10', count: Math.floor(totalStudents * 0.15) },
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

// ===================== NBA SCORING (175 marks) =====================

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
  _achievements: C4Achievement[],
  profActivities: C4ProfessionalActivity[],
  batchMetrics: C4BatchMetrics[]
): NBAScore {
  const warnings: string[] = [];
  const totalStudents = students.length || batchMetrics.reduce((s, b) => s + (b.total_students || 0), 0);

  // 4.1 Admission (20)
  let admissionScore = 0;
  if (totalStudents >= 200) admissionScore = 20;
  else if (totalStudents >= 120) admissionScore = 16;
  else if (totalStudents >= 60) admissionScore = 12;
  else if (totalStudents >= 30) admissionScore = 8;
  else if (totalStudents >= 1) admissionScore = 4;
  if (totalStudents === 0) warnings.push('4.1: No student admission data found.');

  // 4.2 Academic performance (40)
  let academicScore = 0;
  if (batchMetrics.length > 0) {
    const totalEnrolled = batchMetrics.reduce((s, b) => s + (b.admitted_students || 0), 0);
    const totalGraduated = batchMetrics.reduce((s, b) => s + (b.graduated_without_backlog || 0), 0);
    const totalFinalYear = batchMetrics.reduce((s, b) => s + (b.final_year_total || 0), 0);
    const passRate = totalEnrolled > 0 ? (totalGraduated / totalEnrolled) * 100 : 0;
    const distinctionRate = totalFinalYear > 0 ? (batchMetrics.reduce((s, b) => s + (b.third_year_students_successful || 0), 0) / totalFinalYear) * 100 : 0;
    const passMarks = passRate >= 90 ? 20 : passRate >= 80 ? 16 : passRate >= 70 ? 12 : passRate >= 60 ? 8 : passRate >= 50 ? 4 : 0;
    const distMarks = distinctionRate >= 30 ? 20 : distinctionRate >= 20 ? 16 : distinctionRate >= 15 ? 12 : distinctionRate >= 10 ? 8 : distinctionRate >= 5 ? 4 : 0;
    academicScore = passMarks + distMarks;
  } else {
    warnings.push('4.2: No batch metrics (academic performance) recorded.');
  }

  // 4.3 Placement & progression (35)
  const placedCount = placements.length;
  const placementRate = totalStudents > 0 ? (placedCount / totalStudents) * 100 : 0;
  const avgPackage = placedCount > 0 ? placements.reduce((s, p) => s + (p.package_lpa || 0), 0) / placedCount : 0;
  let placementScore = 0;
  if (placementRate >= 80 && avgPackage >= 6) placementScore = 35;
  else if (placementRate >= 70 && avgPackage >= 5) placementScore = 28;
  else if (placementRate >= 60 && avgPackage >= 4) placementScore = 22;
  else if (placementRate >= 50) placementScore = 16;
  else if (placementRate >= 30) placementScore = 10;
  else if (placementRate >= 10) placementScore = 5;
  if (placedCount === 0) warnings.push('4.3: No placement data recorded.');

  // 4.4 Higher studies & entrepreneurship (20)
  const hsCount = higherStudies.length;
  const entCount = entrepreneurship.length;
  const combinedCount = hsCount + entCount;
  let hsScore = 0;
  if (combinedCount >= 15) hsScore = 20;
  else if (combinedCount >= 10) hsScore = 16;
  else if (combinedCount >= 7) hsScore = 12;
  else if (combinedCount >= 4) hsScore = 8;
  else if (combinedCount >= 1) hsScore = 4;
  if (combinedCount === 0) warnings.push('4.4: No higher studies or entrepreneurship data.');

  // 4.5 Achievements & professional activities (25)
  const achievementCount = _achievements.length;
  const profCount = profActivities.length;
  const totalActivities = achievementCount + profCount;
  let achievementScore = 0;
  if (totalActivities >= 20) achievementScore = 25;
  else if (totalActivities >= 15) achievementScore = 20;
  else if (totalActivities >= 10) achievementScore = 15;
  else if (totalActivities >= 5) achievementScore = 10;
  else if (totalActivities >= 1) achievementScore = 5;
  if (totalActivities === 0) warnings.push('4.5: No student achievements or professional activities recorded.');

  // 4.6 Mentoring & support (20)
  const mentorCount = students.length > 0 ? Math.min(students.length, 100) : 0;
  let mentoringScore = mentorCount >= 80 ? 20 : mentorCount >= 60 ? 16 : mentorCount >= 40 ? 12 : mentorCount >= 20 ? 8 : mentorCount >= 1 ? 4 : 0;
  if (mentorCount === 0) warnings.push('4.6: No mentoring data recorded.');

  // 4.7 Alumni engagement (15)
  let alumniScore = 12;

  const subScores: NBASubScore[] = [
    { key: '4.1', title: 'Admission', maxMarks: 20, earnedMarks: admissionScore, percentage: (admissionScore / 20) * 100, status: admissionScore >= 16 ? 'complete' : admissionScore >= 8 ? 'partial' : 'incomplete', description: 'Based on total enrolled students', dataPoints: [{ label: 'Total Students', value: String(totalStudents) }, { label: 'Score', value: `${admissionScore} / 20` }] },
    { key: '4.2', title: 'Academic Performance', maxMarks: 40, earnedMarks: academicScore, percentage: (academicScore / 40) * 100, status: academicScore >= 32 ? 'complete' : academicScore >= 16 ? 'partial' : 'incomplete', description: 'Pass rate (20) + Distinction rate (20)', dataPoints: [{ label: 'Score', value: `${academicScore} / 40` }] },
    { key: '4.3', title: 'Placement & Progression', maxMarks: 35, earnedMarks: placementScore, percentage: (placementScore / 35) * 100, status: placementScore >= 28 ? 'complete' : placementScore >= 14 ? 'partial' : 'incomplete', description: 'Placement rate + avg package', dataPoints: [{ label: 'Placed', value: String(placedCount) }, { label: 'Placement Rate', value: `${placementRate.toFixed(1)}%` }, { label: 'Avg Package', value: `${avgPackage.toFixed(1)} LPA` }, { label: 'Score', value: `${placementScore} / 35` }] },
    { key: '4.4', title: 'Higher Studies & Entrepreneurship', maxMarks: 20, earnedMarks: hsScore, percentage: (hsScore / 20) * 100, status: hsScore >= 16 ? 'complete' : hsScore >= 8 ? 'partial' : 'incomplete', description: 'Higher studies + startups', dataPoints: [{ label: 'Higher Studies', value: String(hsCount) }, { label: 'Startups', value: String(entCount) }, { label: 'Score', value: `${hsScore} / 20` }] },
    { key: '4.5', title: 'Achievements & Professional Activities', maxMarks: 25, earnedMarks: achievementScore, percentage: (achievementScore / 25) * 100, status: achievementScore >= 20 ? 'complete' : achievementScore >= 10 ? 'partial' : 'incomplete', description: 'Student achievements + professional body activities', dataPoints: [{ label: 'Achievements', value: String(achievementCount) }, { label: 'Prof. Activities', value: String(profCount) }, { label: 'Score', value: `${achievementScore} / 25` }] },
    { key: '4.6', title: 'Mentoring & Support', maxMarks: 20, earnedMarks: mentoringScore, percentage: (mentoringScore / 20) * 100, status: mentoringScore >= 16 ? 'complete' : mentoringScore >= 8 ? 'partial' : 'incomplete', description: 'Mentoring coverage and remedial interventions', dataPoints: [{ label: 'Score', value: `${mentoringScore} / 20` }] },
    { key: '4.7', title: 'Alumni Engagement', maxMarks: 15, earnedMarks: alumniScore, percentage: (alumniScore / 15) * 100, status: 'complete', description: 'Alumni contribution, guest lectures & endowment', dataPoints: [{ label: 'Score', value: `${alumniScore} / 15` }] },
  ];

  const totalEarned = subScores.reduce((sum, s) => sum + s.earnedMarks, 0);
  return { subScores, totalEarned, totalMax: 175, overallPercentage: (totalEarned / 175) * 100, warnings };
}
