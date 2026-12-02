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
  SEED_C6_LABS,
  SEED_C6_EQUIPMENT,
  SEED_C6_STAFF,
  SEED_C6_SAFETY,
  SEED_C6_MARKS,
} from '@/lib/seeds';

// ===================== TYPES =====================

export interface C6Laboratory {
  id: string;
  lab_name: string;
  lab_code: string | null;
  department: string;
  academic_year: string;
  floor_area_sqm: number;
  capacity: number;
  utilization_pct: number;
  lab_in_charge: string | null;
  established_year: number | null;
  purpose: string | null;
  created_at: string;
}

export interface C6Equipment {
  id: string;
  lab_id: string | null;
  equipment_name: string;
  make_model: string | null;
  department: string;
  academic_year: string;
  quantity: number;
  unit_cost: number;
  purchase_date: string | null;
  condition_status: string;
  status: string;
  last_service_date: string | null;
  created_at: string;
}

export interface C6TechnicalStaff {
  id: string;
  name: string;
  designation: string;
  department: string;
  academic_year: string;
  qualification: string | null;
  lab_assigned: string | null;
  experience_years: number;
  employment_type: string;
  status: string;
  created_at: string;
}

export interface C6MaintenanceRecord {
  id: string;
  lab_id: string | null;
  equipment_name: string | null;
  department: string;
  academic_year: string;
  maintenance_type: string;
  description: string | null;
  cost: number;
  service_date: string | null;
  next_service_date: string | null;
  performed_by: string | null;
  status: string;
  created_at: string;
}

export interface C6ProjectLab {
  id: string;
  project_title: string;
  department: string;
  academic_year: string;
  lab_name: string | null;
  student_count: number;
  faculty_mentor: string | null;
  funding_source: string | null;
  amount: number;
  outcome: string | null;
  start_date: string | null;
  end_date: string | null;
  status: string;
  created_at: string;
}

export interface C6SafetyChecklist {
  id: string;
  lab_name: string;
  department: string;
  academic_year: string;
  fire_safety: boolean;
  first_aid: boolean;
  emergency_exit: boolean;
  electrical_safety: boolean;
  chemical_safety: boolean;
  safety_training: boolean;
  signage: boolean;
  ppe: boolean;
  inspection_date: string | null;
  inspected_by: string | null;
  remarks: string | null;
  compliance_pct: number;
  created_at: string;
}

export interface C6Evidence {
  id: string;
  sub_criterion: string;
  department: string;
  academic_year: string;
  title: string;
  description: string | null;
  file_url: string | null;
  file_type: string | null;
  uploaded_by: string | null;
  verification_status: string;
  verified_by: string | null;
  verified_at: string | null;
  created_at: string;
}

export interface C6Marks {
  id: string;
  sub_criterion: string;
  department: string;
  academic_year: string;
  max_marks: number;
  earned_marks: number;
  verification_status: string;
  remarks: string | null;
  created_at: string;
}

export interface C6CalculationHistory {
  id: string;
  criterion_key: string;
  total_earned: number;
  total_max: number;
  sub_scores: Record<string, unknown>;
  calculated_by: string | null;
  notes: string | null;
  created_at: string;
}

// ===================== FETCH FUNCTIONS =====================

export async function fetchLaboratories(): Promise<C6Laboratory[]> {
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase.from('c6_laboratories').select('*').order('created_at', { ascending: false });
      if (!error && data && data.length > 0) return data as C6Laboratory[];
    } catch {}
  }
  return getStorageData<C6Laboratory>('c6_laboratories', SEED_C6_LABS);
}

export async function fetchEquipment(): Promise<C6Equipment[]> {
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase.from('c6_equipment').select('*').order('created_at', { ascending: false });
      if (!error && data && data.length > 0) return data as C6Equipment[];
    } catch {}
  }
  return getStorageData<C6Equipment>('c6_equipment', SEED_C6_EQUIPMENT);
}

export async function fetchTechnicalStaff(): Promise<C6TechnicalStaff[]> {
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase.from('c6_technical_staff').select('*').order('created_at', { ascending: false });
      if (!error && data && data.length > 0) return data as C6TechnicalStaff[];
    } catch {}
  }
  return getStorageData<C6TechnicalStaff>('c6_technical_staff', SEED_C6_STAFF);
}

export async function fetchMaintenanceRecords(): Promise<C6MaintenanceRecord[]> {
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase.from('c6_maintenance_records').select('*').order('created_at', { ascending: false });
      if (!error && data) return data as C6MaintenanceRecord[];
    } catch {}
  }
  return getStorageData<C6MaintenanceRecord>('c6_maintenance_records', [
    {
      id: 'c6-m-1',
      lab_id: 'c6-lab-1',
      equipment_name: 'HP ProDesk Lab Systems (45 units)',
      department: 'Computer Science',
      academic_year: '2023-24',
      maintenance_type: 'preventive',
      description: 'Annual comprehensive AMC service, OS image refresh, RAM/SSD testing.',
      cost: 45000,
      service_date: '2023-12-05',
      next_service_date: '2024-06-05',
      performed_by: 'HP Authorized Service Partner (Dynalog)',
      status: 'completed',
      created_at: '2023-12-05T00:00:00Z',
    },
    {
      id: 'c6-m-2',
      lab_id: 'c6-lab-5',
      equipment_name: 'Dell PowerEdge R750 Cloud Server Rack',
      department: 'Computer Science',
      academic_year: '2023-24',
      maintenance_type: 'calibration',
      description: 'Firmware upgrade, thermal paste re-application, cooling fan replacement.',
      cost: 28000,
      service_date: '2024-01-05',
      next_service_date: '2024-07-05',
      performed_by: 'Dell Enterprise Engineers',
      status: 'completed',
      created_at: '2024-01-05T00:00:00Z',
    },
  ]);
}

export async function fetchProjectLabs(): Promise<C6ProjectLab[]> {
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase.from('c6_project_labs').select('*').order('created_at', { ascending: false });
      if (!error && data) return data as C6ProjectLab[];
    } catch {}
  }
  return getStorageData<C6ProjectLab>('c6_project_labs', [
    {
      id: 'c6-pl-1',
      project_title: 'Autonomous Agricultural Drone with Edge AI Crop Disease Detection',
      department: 'Computer Science',
      academic_year: '2023-24',
      lab_name: 'Project & Incubation Research Laboratory',
      student_count: 4,
      faculty_mentor: 'Dr. Meenakshi Sundaram',
      funding_source: 'DST-SEED Grant & College Seed Fund',
      amount: 150000,
      outcome: 'Working prototype demonstrated at VTU Tech Fest, 1 IEEE Conference Paper published.',
      start_date: '2023-08-15',
      end_date: '2024-05-30',
      status: 'ongoing',
      created_at: '2023-08-15T00:00:00Z',
    },
    {
      id: 'c6-pl-2',
      project_title: 'Decentralized Academic Credential Verification using Blockchain',
      department: 'Computer Science',
      academic_year: '2023-24',
      lab_name: 'Project & Incubation Research Laboratory',
      student_count: 4,
      faculty_mentor: 'Dr. Rajeshwari Patil',
      funding_source: 'Department Research Grant',
      amount: 50000,
      outcome: 'Deployed smart contract testnet, applied for provisional patent.',
      start_date: '2023-09-01',
      end_date: '2024-04-30',
      status: 'ongoing',
      created_at: '2023-09-01T00:00:00Z',
    },
  ]);
}

export async function fetchSafetyChecklists(): Promise<C6SafetyChecklist[]> {
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase.from('c6_safety_checklists').select('*').order('created_at', { ascending: false });
      if (!error && data && data.length > 0) return data as C6SafetyChecklist[];
    } catch {}
  }
  return getStorageData<C6SafetyChecklist>('c6_safety_checklists', SEED_C6_SAFETY);
}

export async function fetchEvidence(): Promise<C6Evidence[]> {
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase.from('c6_evidence').select('*').order('created_at', { ascending: false });
      if (!error && data && data.length > 0) return data as C6Evidence[];
    } catch {}
  }
  return getStorageData<C6Evidence>('c6_evidence', [
    {
      id: 'c6-ev-1',
      sub_criterion: '6.1',
      department: 'Computer Science',
      academic_year: '2023-24',
      title: 'Lab Stock Register and Hardware Logbooks',
      description: 'Physical equipment verification and stock register endorsed by HOD & Principal.',
      file_url: '/documents/CSE_Lab_Stock_Register_2023.pdf',
      file_type: 'PDF',
      uploaded_by: 'Lab In-Charge',
      verification_status: 'verified',
      verified_by: 'Dr. Anand V. Kulkarni',
      verified_at: '2023-11-25T10:00:00Z',
      created_at: '2023-11-20T00:00:00Z',
    },
    {
      id: 'c6-ev-2',
      sub_criterion: '6.3',
      department: 'Computer Science',
      academic_year: '2023-24',
      title: 'Annual Maintenance Contracts (AMC) and Invoices',
      description: 'AMC signed contracts with HP, Cisco and Vertiv Liebert UPS systems.',
      file_url: '/documents/CSE_AMC_Contracts_2023.pdf',
      file_type: 'PDF',
      uploaded_by: 'Mr. Harish Kumar M.',
      verification_status: 'verified',
      verified_by: 'Dr. Anand V. Kulkarni',
      verified_at: '2023-12-10T14:30:00Z',
      created_at: '2023-12-05T00:00:00Z',
    },
  ]);
}

export async function fetchMarks(): Promise<C6Marks[]> {
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase.from('c6_marks').select('*').order('created_at', { ascending: false });
      if (!error && data && data.length > 0) return data as C6Marks[];
    } catch {}
  }
  return getStorageData<C6Marks>('c6_marks', SEED_C6_MARKS);
}

export async function fetchCalculationHistory(): Promise<{ id: string; total_earned: number; total_max: number; notes: string | null; created_at: string }[]> {
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase.from('c6_calculation_history').select('id, total_earned, total_max, notes, created_at').order('created_at', { ascending: false }).limit(20);
      if (!error && data && data.length > 0) return data;
    } catch {}
  }
  return getStorageData('c6_calculation_history', [
    {
      id: 'c6-h-1',
      total_earned: 74.5,
      total_max: 80,
      notes: 'Overall: 93.1% — High compliance in laboratory adequacy and equipment.',
      created_at: '2024-01-15T11:00:00Z',
    },
  ]);
}

// ===================== UPSERT / MUTATIONS =====================

export async function upsertLaboratory(data: Partial<C6Laboratory> & { lab_name: string; academic_year: string }): Promise<C6Laboratory> {
  if (isSupabaseConfigured()) {
    try {
      const { data: result, error } = await supabase.from('c6_laboratories').upsert(data, { onConflict: 'lab_name,academic_year' }).select().single();
      if (!error && result) return result as C6Laboratory;
    } catch {}
  }
  return upsertStorageRecord<C6Laboratory>('c6_laboratories', data, ['lab_name', 'academic_year'], SEED_C6_LABS);
}

export async function upsertSafetyChecklist(data: Partial<C6SafetyChecklist> & { lab_name: string; academic_year: string }): Promise<C6SafetyChecklist> {
  if (isSupabaseConfigured()) {
    try {
      const { data: result, error } = await supabase.from('c6_safety_checklists').upsert(data, { onConflict: 'lab_name,academic_year' }).select().single();
      if (!error && result) return result as C6SafetyChecklist;
    } catch {}
  }
  return upsertStorageRecord<C6SafetyChecklist>('c6_safety_checklists', data, ['lab_name', 'academic_year'], SEED_C6_SAFETY);
}

export async function upsertMarks(data: Partial<C6Marks> & { sub_criterion: string; department: string; academic_year: string }): Promise<C6Marks> {
  if (isSupabaseConfigured()) {
    try {
      const { data: result, error } = await supabase.from('c6_marks').upsert(data, { onConflict: 'sub_criterion,department,academic_year' }).select().single();
      if (!error && result) return result as C6Marks;
    } catch {}
  }
  return upsertStorageRecord<C6Marks>('c6_marks', data, ['sub_criterion', 'department', 'academic_year'], SEED_C6_MARKS);
}

export async function insertEquipment(data: Partial<C6Equipment>): Promise<C6Equipment> {
  if (isSupabaseConfigured()) {
    try {
      const { data: result, error } = await supabase.from('c6_equipment').insert(data).select().single();
      if (!error && result) return result as C6Equipment;
    } catch {}
  }
  return insertStorageRecord<C6Equipment>('c6_equipment', data, SEED_C6_EQUIPMENT);
}

export async function deleteEquipment(id: string): Promise<void> {
  if (isSupabaseConfigured()) {
    try { await supabase.from('c6_equipment').delete().eq('id', id); } catch {}
  }
  deleteStorageRecord('c6_equipment', id, SEED_C6_EQUIPMENT);
}

export async function insertTechnicalStaff(data: Partial<C6TechnicalStaff>): Promise<C6TechnicalStaff> {
  if (isSupabaseConfigured()) {
    try {
      const { data: result, error } = await supabase.from('c6_technical_staff').insert(data).select().single();
      if (!error && result) return result as C6TechnicalStaff;
    } catch {}
  }
  return insertStorageRecord<C6TechnicalStaff>('c6_technical_staff', data, SEED_C6_STAFF);
}

export async function deleteTechnicalStaff(id: string): Promise<void> {
  if (isSupabaseConfigured()) {
    try { await supabase.from('c6_technical_staff').delete().eq('id', id); } catch {}
  }
  deleteStorageRecord('c6_technical_staff', id, SEED_C6_STAFF);
}

export async function insertMaintenance(data: Partial<C6MaintenanceRecord>): Promise<C6MaintenanceRecord> {
  if (isSupabaseConfigured()) {
    try {
      const { data: result, error } = await supabase.from('c6_maintenance_records').insert(data).select().single();
      if (!error && result) return result as C6MaintenanceRecord;
    } catch {}
  }
  return insertStorageRecord<C6MaintenanceRecord>('c6_maintenance_records', data);
}

export async function deleteMaintenance(id: string): Promise<void> {
  if (isSupabaseConfigured()) {
    try { await supabase.from('c6_maintenance_records').delete().eq('id', id); } catch {}
  }
  deleteStorageRecord('c6_maintenance_records', id);
}

export async function insertProjectLab(data: Partial<C6ProjectLab>): Promise<C6ProjectLab> {
  if (isSupabaseConfigured()) {
    try {
      const { data: result, error } = await supabase.from('c6_project_labs').insert(data).select().single();
      if (!error && result) return result as C6ProjectLab;
    } catch {}
  }
  return insertStorageRecord<C6ProjectLab>('c6_project_labs', data);
}

export async function deleteProjectLab(id: string): Promise<void> {
  if (isSupabaseConfigured()) {
    try { await supabase.from('c6_project_labs').delete().eq('id', id); } catch {}
  }
  deleteStorageRecord('c6_project_labs', id);
}

export async function insertEvidence(data: Partial<C6Evidence>): Promise<C6Evidence> {
  if (isSupabaseConfigured()) {
    try {
      const { data: result, error } = await supabase.from('c6_evidence').insert(data).select().single();
      if (!error && result) return result as C6Evidence;
    } catch {}
  }
  return insertStorageRecord<C6Evidence>('c6_evidence', data);
}

export async function deleteEvidence(id: string): Promise<void> {
  if (isSupabaseConfigured()) {
    try { await supabase.from('c6_evidence').delete().eq('id', id); } catch {}
  }
  deleteStorageRecord('c6_evidence', id);
}

export async function deleteLaboratory(id: string): Promise<void> {
  if (isSupabaseConfigured()) {
    try { await supabase.from('c6_laboratories').delete().eq('id', id); } catch {}
  }
  deleteStorageRecord('c6_laboratories', id, SEED_C6_LABS);
}

export async function deleteSafetyChecklist(id: string): Promise<void> {
  if (isSupabaseConfigured()) {
    try { await supabase.from('c6_safety_checklists').delete().eq('id', id); } catch {}
  }
  deleteStorageRecord('c6_safety_checklists', id, SEED_C6_SAFETY);
}

export async function deleteMarks(id: string): Promise<void> {
  if (isSupabaseConfigured()) {
    try { await supabase.from('c6_marks').delete().eq('id', id); } catch {}
  }
  deleteStorageRecord('c6_marks', id, SEED_C6_MARKS);
}

export async function insertCalculationHistory(entry: { criterion_key: string; total_earned: number; total_max: number; sub_scores: Record<string, unknown>; calculated_by: string | null; notes: string | null }): Promise<void> {
  if (isSupabaseConfigured()) {
    try { await supabase.from('c6_calculation_history').insert(entry); } catch {}
  }
  insertStorageRecord('c6_calculation_history', entry);
}

// ===================== NBA SCORING ENGINE (80 marks) =====================

export interface C6NBASubScore {
  key: string;
  title: string;
  maxMarks: number;
  earnedMarks: number;
  percentage: number;
  status: 'complete' | 'partial' | 'incomplete';
  description: string;
  dataPoints: { label: string; value: string }[];
}

export interface C6NBAScore {
  subScores: C6NBASubScore[];
  totalEarned: number;
  totalMax: number;
  overallPercentage: number;
  warnings: string[];
  evidenceUploaded: number;
  evidencePending: number;
  labUtilization: number;
  safetyCompliance: number;
}

export function computeC6NBAScore(
  labs: C6Laboratory[],
  equipment: C6Equipment[],
  staff: C6TechnicalStaff[],
  maintenance: C6MaintenanceRecord[],
  projects: C6ProjectLab[],
  safety: C6SafetyChecklist[],
  evidence: C6Evidence[],
  marks: C6Marks[]
): C6NBAScore {
  const warnings: string[] = [];

  // 6.1 Labs & Technical Manpower (30)
  const labCount = labs.length;
  const totalEquipment = equipment.reduce((s, e) => s + (e.quantity || 0), 0);
  const activeStaff = staff.filter((s) => s.status === 'active').length;
  const labAdequacy = labCount >= 8 ? 15 : labCount >= 6 ? 12 : labCount >= 4 ? 9 : labCount >= 2 ? 6 : labCount >= 1 ? 3 : 0;
  const equipAdequacy = totalEquipment >= 50 ? 10 : totalEquipment >= 30 ? 8 : totalEquipment >= 20 ? 6 : totalEquipment >= 10 ? 4 : totalEquipment >= 5 ? 2 : 0;
  const staffAdequacy = activeStaff >= 10 ? 5 : activeStaff >= 7 ? 4 : activeStaff >= 5 ? 3 : activeStaff >= 3 ? 2 : activeStaff >= 1 ? 1 : 0;
  let labScore = labAdequacy + equipAdequacy + staffAdequacy;
  if (labCount === 0) warnings.push('6.1: No laboratories registered.');
  if (activeStaff === 0) warnings.push('6.1: No technical staff recorded.');

  // 6.2 Additional Facilities (25)
  const modernEquipment = equipment.filter((e) => e.condition_status === 'excellent' || e.condition_status === 'good').length;
  const avgUtilization = labs.length > 0 ? labs.reduce((s, l) => s + (l.utilization_pct || 0), 0) / labs.length : 0;
  let additionalScore = 0;
  if (modernEquipment >= 20 && avgUtilization >= 80) additionalScore = 25;
  else if (modernEquipment >= 15 && avgUtilization >= 70) additionalScore = 20;
  else if (modernEquipment >= 10 && avgUtilization >= 60) additionalScore = 15;
  else if (modernEquipment >= 5) additionalScore = 10;
  else if (modernEquipment >= 1) additionalScore = 5;
  if (modernEquipment === 0) warnings.push('6.2: No additional/specialized facilities recorded.');

  // 6.3 Lab Maintenance & Ambience (10)
  const maintenanceCount = maintenance.length;
  const completedMaintenance = maintenance.filter((m) => m.status === 'completed').length;
  let maintenanceScore = 0;
  if (maintenanceCount >= 10 && completedMaintenance / Math.max(maintenanceCount, 1) >= 0.8) maintenanceScore = 10;
  else if (maintenanceCount >= 7) maintenanceScore = 8;
  else if (maintenanceCount >= 5) maintenanceScore = 6;
  else if (maintenanceCount >= 3) maintenanceScore = 4;
  else if (maintenanceCount >= 1) maintenanceScore = 2;
  if (maintenanceCount === 0) warnings.push('6.3: No maintenance records found.');

  // 6.4 Project Laboratory (5)
  const projectCount = projects.length;
  let projectScore = projectCount >= 5 ? 5 : projectCount >= 3 ? 4 : projectCount >= 2 ? 3 : projectCount >= 1 ? 2 : 0;
  if (projectCount === 0) warnings.push('6.4: No project laboratory entries found.');

  // 6.5 Safety Measures (10)
  const safetyChecklists = safety.length;
  let safetyScore = 0;
  let avgCompliance = 0;
  if (safetyChecklists > 0) {
    avgCompliance = safety.reduce((s, c) => s + (c.compliance_pct || 0), 0) / safetyChecklists;
    safetyScore = avgCompliance >= 90 ? 10 : avgCompliance >= 80 ? 8 : avgCompliance >= 70 ? 6 : avgCompliance >= 50 ? 4 : avgCompliance >= 30 ? 2 : 0;
  } else {
    warnings.push('6.5: No safety checklists recorded.');
  }

  // Override with verified marks if higher
  const sub6_1Mark = marks.find((m) => m.sub_criterion === '6.1' && m.verification_status === 'verified');
  const sub6_2Mark = marks.find((m) => m.sub_criterion === '6.2' && m.verification_status === 'verified');
  const sub6_3Mark = marks.find((m) => m.sub_criterion === '6.3' && m.verification_status === 'verified');
  const sub6_4Mark = marks.find((m) => m.sub_criterion === '6.4' && m.verification_status === 'verified');
  const sub6_5Mark = marks.find((m) => m.sub_criterion === '6.5' && m.verification_status === 'verified');
  if (sub6_1Mark) labScore = Math.max(labScore, sub6_1Mark.earned_marks);
  if (sub6_2Mark) additionalScore = Math.max(additionalScore, sub6_2Mark.earned_marks);
  if (sub6_3Mark) maintenanceScore = Math.max(maintenanceScore, sub6_3Mark.earned_marks);
  if (sub6_4Mark) projectScore = Math.max(projectScore, sub6_4Mark.earned_marks);
  if (sub6_5Mark) safetyScore = Math.max(safetyScore, sub6_5Mark.earned_marks);

  const subScores: C6NBASubScore[] = [
    { key: '6.1', title: 'Adequate & well-equipped laboratories and technical manpower', maxMarks: 30, earnedMarks: labScore, percentage: (labScore / 30) * 100, status: labScore >= 24 ? 'complete' : labScore >= 15 ? 'partial' : 'incomplete', description: 'Lab adequacy (15) + Equipment (10) + Technical manpower (5)', dataPoints: [{ label: 'Total Labs', value: String(labCount) }, { label: 'Total Equipment', value: String(totalEquipment) }, { label: 'Active Staff', value: String(activeStaff) }, { label: 'Score', value: `${labScore} / 30` }] },
    { key: '6.2', title: 'Additional facilities for improving laboratory learning', maxMarks: 25, earnedMarks: additionalScore, percentage: (additionalScore / 25) * 100, status: additionalScore >= 20 ? 'complete' : additionalScore >= 12 ? 'partial' : 'incomplete', description: 'Modern equipment + lab utilization rate', dataPoints: [{ label: 'Modern Equipment', value: String(modernEquipment) }, { label: 'Avg Utilization', value: `${avgUtilization.toFixed(1)}%` }, { label: 'Score', value: `${additionalScore} / 25` }] },
    { key: '6.3', title: 'Laboratory maintenance & overall ambience', maxMarks: 10, earnedMarks: maintenanceScore, percentage: (maintenanceScore / 10) * 100, status: maintenanceScore >= 8 ? 'complete' : maintenanceScore >= 5 ? 'partial' : 'incomplete', description: 'Maintenance records and completion rate', dataPoints: [{ label: 'Records', value: String(maintenanceCount) }, { label: 'Completed', value: `${completedMaintenance}/${maintenanceCount}` }, { label: 'Score', value: `${maintenanceScore} / 10` }] },
    { key: '6.4', title: 'Project laboratory', maxMarks: 5, earnedMarks: projectScore, percentage: (projectScore / 5) * 100, status: projectScore >= 4 ? 'complete' : projectScore >= 2 ? 'partial' : 'incomplete', description: 'Student project lab entries', dataPoints: [{ label: 'Projects', value: String(projectCount) }, { label: 'Score', value: `${projectScore} / 5` }] },
    { key: '6.5', title: 'Safety measures in laboratories', maxMarks: 10, earnedMarks: safetyScore, percentage: (safetyScore / 10) * 100, status: safetyScore >= 8 ? 'complete' : safetyScore >= 5 ? 'partial' : 'incomplete', description: 'Safety compliance from inspections', dataPoints: [{ label: 'Checklists', value: String(safetyChecklists) }, { label: 'Avg Compliance', value: `${avgCompliance.toFixed(1)}%` }, { label: 'Score', value: `${safetyScore} / 10` }] },
  ];

  const totalEarned = subScores.reduce((sum, s) => sum + s.earnedMarks, 0);
  return {
    subScores, totalEarned, totalMax: 80, overallPercentage: (totalEarned / 80) * 100, warnings,
    evidenceUploaded: evidence.length,
    evidencePending: evidence.filter((e) => e.verification_status === 'pending').length,
    labUtilization: avgUtilization,
    safetyCompliance: avgCompliance,
  };
}

// ===================== CONSTANTS =====================

export const DEPARTMENTS = ['Computer Science', 'Electronics', 'Mechanical', 'Civil'];
export const ACADEMIC_YEARS = ['2025-2026', '2024-2025', '2023-2024', '2022-2023', '2021-2022'];
export const EQUIPMENT_CONDITIONS = ['excellent', 'good', 'fair', 'poor', 'damaged'];
export const EQUIPMENT_STATUS = ['operational', 'under_repair', 'non_functional', 'obsolete'];
export const MAINTENANCE_TYPES = ['preventive', 'corrective', 'calibration', 'upgrade', 'annual'];
export const MAINTENANCE_STATUS = ['completed', 'in_progress', 'scheduled', 'overdue'];
export const PROJECT_STATUS = ['ongoing', 'completed', 'submitted', 'dropped'];
export const EMPLOYMENT_TYPES = ['regular', 'contract', 'guest', 'outsourced'];
export const STAFF_STATUS = ['active', 'on_leave', 'inactive'];
export const VERIFICATION_STATUSES = ['pending', 'verified', 'rejected'];
export const SAFETY_CHECKLIST_ITEMS = [
  { key: 'fire_safety', label: 'Fire Safety (extinguishers, alarms)' },
  { key: 'first_aid', label: 'First Aid Kit' },
  { key: 'emergency_exit', label: 'Emergency Exit Routes' },
  { key: 'electrical_safety', label: 'Electrical Safety (earthing, MCBs)' },
  { key: 'chemical_safety', label: 'Chemical Safety Storage' },
  { key: 'safety_training', label: 'Safety Training Conducted' },
  { key: 'signage', label: 'Safety Signage Displayed' },
  { key: 'ppe', label: 'Personal Protective Equipment' },
] as const;
