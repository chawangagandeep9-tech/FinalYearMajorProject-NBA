// @ts-nocheck
import { supabase } from './supabase';
import {
  withCollegeId,
  getSupabaseCollegeId,
  fetchScopedRecords,
  insertScopedRecord,
  deleteScopedRecord,
} from './storage';
import { upsertInstitutionRecord } from './data/institution-data-service';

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

export const fetchLaboratories = (collegeId?: string) =>
  fetchScopedRecords<C6Laboratory>(supabase, 'c6_laboratories', 'c6_laboratories', { collegeId });

export const fetchEquipment = (collegeId?: string) =>
  fetchScopedRecords<C6Equipment>(supabase, 'c6_equipment', 'c6_equipment', { collegeId });

export const fetchTechnicalStaff = (collegeId?: string) =>
  fetchScopedRecords<C6TechnicalStaff>(supabase, 'c6_technical_staff', 'c6_technical_staff', { collegeId });

export const fetchMaintenanceRecords = (collegeId?: string) =>
  fetchScopedRecords<C6MaintenanceRecord>(supabase, 'c6_maintenance_records', 'c6_maintenance_records', { collegeId });

export const fetchProjectLabs = (collegeId?: string) =>
  fetchScopedRecords<C6ProjectLab>(supabase, 'c6_project_labs', 'c6_project_labs', { collegeId });

export const fetchSafetyChecklists = (collegeId?: string) =>
  fetchScopedRecords<C6SafetyChecklist>(supabase, 'c6_safety_checklists', 'c6_safety_checklists', { collegeId });

export const fetchEvidence = (collegeId?: string) =>
  fetchScopedRecords<C6Evidence>(supabase, 'c6_evidence', 'c6_evidence', { collegeId });

export const fetchMarks = (collegeId?: string) =>
  fetchScopedRecords<C6Marks>(supabase, 'c6_marks', 'c6_marks', { collegeId });

export const fetchCalculationHistory = (collegeId?: string) =>
  fetchScopedRecords<{ id: string; total_earned: number; total_max: number; notes: string | null; created_at: string }>(
    supabase,
    'c6_calculation_history',
    'c6_calculation_history',
    { collegeId, limit: 20, select: 'id, total_earned, total_max, notes, created_at' }
  );

// ===================== UPSERT / MUTATIONS =====================

export async function upsertLaboratory(data: Partial<C6Laboratory> & { lab_name: string; academic_year: string }, collegeId?: string): Promise<C6Laboratory> {
  const payload = withCollegeId(data, collegeId);
  const cid = getSupabaseCollegeId(collegeId);
  const conflictCols = cid ? ['college_id', 'lab_name', 'academic_year'] : ['lab_name', 'academic_year'];
  return upsertInstitutionRecord<C6Laboratory>('c6_laboratories', payload, conflictCols, {
    collegeId,
    storageKey: 'c6_laboratories',
  });
}

export async function upsertSafetyChecklist(data: Partial<C6SafetyChecklist> & { lab_name: string; academic_year: string }, collegeId?: string): Promise<C6SafetyChecklist> {
  const payload = withCollegeId(data, collegeId);
  const cid = getSupabaseCollegeId(collegeId);
  const conflictCols = cid ? ['college_id', 'lab_name', 'academic_year'] : ['lab_name', 'academic_year'];
  return upsertInstitutionRecord<C6SafetyChecklist>('c6_safety_checklists', payload, conflictCols, {
    collegeId,
    storageKey: 'c6_safety_checklists',
  });
}

export async function upsertMarks(data: Partial<C6Marks> & { sub_criterion: string; department: string; academic_year: string }, collegeId?: string): Promise<C6Marks> {
  const payload = withCollegeId(data, collegeId);
  const cid = getSupabaseCollegeId(collegeId);
  const conflictCols = cid
    ? ['college_id', 'sub_criterion', 'department', 'academic_year']
    : ['sub_criterion', 'department', 'academic_year'];
  return upsertInstitutionRecord<C6Marks>('c6_marks', payload, conflictCols, {
    collegeId,
    storageKey: 'c6_marks',
  });
}

export const insertEquipment = (data: Partial<C6Equipment>, collegeId?: string) =>
  insertScopedRecord<C6Equipment>(supabase, 'c6_equipment', 'c6_equipment', data, collegeId);

export const deleteEquipment = (id: string, collegeId?: string) =>
  deleteScopedRecord(supabase, 'c6_equipment', 'c6_equipment', id, collegeId);

export const insertTechnicalStaff = (data: Partial<C6TechnicalStaff>, collegeId?: string) =>
  insertScopedRecord<C6TechnicalStaff>(supabase, 'c6_technical_staff', 'c6_technical_staff', data, collegeId);

export const deleteTechnicalStaff = (id: string, collegeId?: string) =>
  deleteScopedRecord(supabase, 'c6_technical_staff', 'c6_technical_staff', id, collegeId);

export const insertMaintenance = (data: Partial<C6MaintenanceRecord>, collegeId?: string) =>
  insertScopedRecord<C6MaintenanceRecord>(supabase, 'c6_maintenance_records', 'c6_maintenance_records', data, collegeId);

export const deleteMaintenance = (id: string, collegeId?: string) =>
  deleteScopedRecord(supabase, 'c6_maintenance_records', 'c6_maintenance_records', id, collegeId);

export const insertProjectLab = (data: Partial<C6ProjectLab>, collegeId?: string) =>
  insertScopedRecord<C6ProjectLab>(supabase, 'c6_project_labs', 'c6_project_labs', data, collegeId);

export const deleteProjectLab = (id: string, collegeId?: string) =>
  deleteScopedRecord(supabase, 'c6_project_labs', 'c6_project_labs', id, collegeId);

export const insertEvidence = (data: Partial<C6Evidence>, collegeId?: string) =>
  insertScopedRecord<C6Evidence>(supabase, 'c6_evidence', 'c6_evidence', data, collegeId);

export const deleteEvidence = (id: string, collegeId?: string) =>
  deleteScopedRecord(supabase, 'c6_evidence', 'c6_evidence', id, collegeId);

export const deleteLaboratory = (id: string, collegeId?: string) =>
  deleteScopedRecord(supabase, 'c6_laboratories', 'c6_laboratories', id, collegeId);

export const deleteSafetyChecklist = (id: string, collegeId?: string) =>
  deleteScopedRecord(supabase, 'c6_safety_checklists', 'c6_safety_checklists', id, collegeId);

export const deleteMarks = (id: string, collegeId?: string) =>
  deleteScopedRecord(supabase, 'c6_marks', 'c6_marks', id, collegeId);

export async function insertCalculationHistory(entry: { criterion_key: string; total_earned: number; total_max: number; sub_scores: Record<string, unknown>; calculated_by: string | null; notes: string | null }, collegeId?: string): Promise<void> {
  await insertScopedRecord(supabase, 'c6_calculation_history', 'c6_calculation_history', entry, collegeId);
}

// ===================== NBA SCORING ENGINE (100 marks — GAPC V4.0 Criterion 7) =====================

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

  // 7.1 Labs & Technical Manpower (35)
  const labCount = labs.length;
  const totalEquipment = equipment.reduce((s, e) => s + (e.quantity || 0), 0);
  const activeStaff = staff.filter((s) => s.status === 'active').length;
  const labAdequacy = labCount >= 8 ? 15 : labCount >= 6 ? 12 : labCount >= 4 ? 9 : labCount >= 2 ? 6 : labCount >= 1 ? 3 : 0;
  const equipAdequacy = totalEquipment >= 50 ? 10 : totalEquipment >= 30 ? 8 : totalEquipment >= 20 ? 6 : totalEquipment >= 10 ? 4 : totalEquipment >= 5 ? 2 : 0;
  const staffAdequacy = activeStaff >= 10 ? 10 : activeStaff >= 7 ? 8 : activeStaff >= 5 ? 6 : activeStaff >= 3 ? 4 : activeStaff >= 1 ? 2 : 0;
  let labScore = labAdequacy + equipAdequacy + staffAdequacy;
  if (labCount === 0) warnings.push('7.1: No laboratories registered.');
  if (activeStaff === 0) warnings.push('7.1: No technical staff recorded.');

  // 7.2 Additional Facilities (25)
  const modernEquipment = equipment.filter((e) => e.condition_status === 'excellent' || e.condition_status === 'good').length;
  const avgUtilization = labs.length > 0 ? labs.reduce((s, l) => s + (l.utilization_pct || 0), 0) / labs.length : 0;
  let additionalScore = 0;
  if (modernEquipment >= 20 && avgUtilization >= 80) additionalScore = 25;
  else if (modernEquipment >= 15 && avgUtilization >= 70) additionalScore = 20;
  else if (modernEquipment >= 10 && avgUtilization >= 60) additionalScore = 15;
  else if (modernEquipment >= 5) additionalScore = 10;
  else if (modernEquipment >= 1) additionalScore = 5;
  if (modernEquipment === 0) warnings.push('7.2: No additional/specialized facilities recorded.');

  // 7.3 Lab Maintenance & Ambience (15)
  const maintenanceCount = maintenance.length;
  const completedMaintenance = maintenance.filter((m) => m.status === 'completed').length;
  let maintenanceScore = 0;
  if (maintenanceCount >= 10 && completedMaintenance / Math.max(maintenanceCount, 1) >= 0.8) maintenanceScore = 15;
  else if (maintenanceCount >= 7) maintenanceScore = 12;
  else if (maintenanceCount >= 5) maintenanceScore = 9;
  else if (maintenanceCount >= 3) maintenanceScore = 6;
  else if (maintenanceCount >= 1) maintenanceScore = 3;
  if (maintenanceCount === 0) warnings.push('7.3: No maintenance records found.');

  // 7.4 Project Laboratory (10)
  const projectCount = projects.length;
  let projectScore = projectCount >= 5 ? 10 : projectCount >= 3 ? 8 : projectCount >= 2 ? 6 : projectCount >= 1 ? 3 : 0;
  if (projectCount === 0) warnings.push('7.4: No project laboratory entries found.');

  // 7.5 Safety Measures (15)
  const safetyChecklists = safety.length;
  let safetyScore = 0;
  let avgCompliance = 0;
  if (safetyChecklists > 0) {
    avgCompliance = safety.reduce((s, c) => s + (c.compliance_pct || 0), 0) / safetyChecklists;
    safetyScore = avgCompliance >= 90 ? 15 : avgCompliance >= 80 ? 12 : avgCompliance >= 70 ? 9 : avgCompliance >= 50 ? 6 : avgCompliance >= 30 ? 3 : 0;
  } else {
    warnings.push('7.5: No safety checklists recorded.');
  }

  // Override with verified marks if higher
  const sub6_1Mark = marks.find((m) => (m.sub_criterion === '6.1' || m.sub_criterion === '7.1') && m.verification_status === 'verified');
  const sub6_2Mark = marks.find((m) => (m.sub_criterion === '6.2' || m.sub_criterion === '7.2') && m.verification_status === 'verified');
  const sub6_3Mark = marks.find((m) => (m.sub_criterion === '6.3' || m.sub_criterion === '7.3') && m.verification_status === 'verified');
  const sub6_4Mark = marks.find((m) => (m.sub_criterion === '6.4' || m.sub_criterion === '7.4') && m.verification_status === 'verified');
  const sub6_5Mark = marks.find((m) => (m.sub_criterion === '6.5' || m.sub_criterion === '7.5') && m.verification_status === 'verified');
  if (sub6_1Mark) labScore = Math.min(35, Math.max(labScore, sub6_1Mark.earned_marks));
  if (sub6_2Mark) additionalScore = Math.min(25, Math.max(additionalScore, sub6_2Mark.earned_marks));
  if (sub6_3Mark) maintenanceScore = Math.min(15, Math.max(maintenanceScore, sub6_3Mark.earned_marks));
  if (sub6_4Mark) projectScore = Math.min(10, Math.max(projectScore, sub6_4Mark.earned_marks));
  if (sub6_5Mark) safetyScore = Math.min(15, Math.max(safetyScore, sub6_5Mark.earned_marks));

  const subScores: C6NBASubScore[] = [
    { key: '7.1', title: 'Adequate & well-equipped laboratories and technical manpower', maxMarks: 35, earnedMarks: labScore, percentage: (labScore / 35) * 100, status: labScore >= 28 ? 'complete' : labScore >= 17 ? 'partial' : 'incomplete', description: 'Lab adequacy (15) + Equipment (10) + Technical manpower (10)', dataPoints: [{ label: 'Total Labs', value: String(labCount) }, { label: 'Total Equipment', value: String(totalEquipment) }, { label: 'Active Staff', value: String(activeStaff) }, { label: 'Score', value: `${labScore} / 35` }] },
    { key: '7.2', title: 'Additional facilities for improving laboratory learning', maxMarks: 25, earnedMarks: additionalScore, percentage: (additionalScore / 25) * 100, status: additionalScore >= 20 ? 'complete' : additionalScore >= 12 ? 'partial' : 'incomplete', description: 'Modern equipment + lab utilization rate', dataPoints: [{ label: 'Modern Equipment', value: String(modernEquipment) }, { label: 'Avg Utilization', value: `${avgUtilization.toFixed(1)}%` }, { label: 'Score', value: `${additionalScore} / 25` }] },
    { key: '7.3', title: 'Laboratory maintenance & overall ambience', maxMarks: 15, earnedMarks: maintenanceScore, percentage: (maintenanceScore / 15) * 100, status: maintenanceScore >= 12 ? 'complete' : maintenanceScore >= 7 ? 'partial' : 'incomplete', description: 'Maintenance records and completion rate', dataPoints: [{ label: 'Records', value: String(maintenanceCount) }, { label: 'Completed', value: `${completedMaintenance}/${maintenanceCount}` }, { label: 'Score', value: `${maintenanceScore} / 15` }] },
    { key: '7.4', title: 'Project laboratory', maxMarks: 10, earnedMarks: projectScore, percentage: (projectScore / 10) * 100, status: projectScore >= 8 ? 'complete' : projectScore >= 4 ? 'partial' : 'incomplete', description: 'Student project lab entries', dataPoints: [{ label: 'Projects', value: String(projectCount) }, { label: 'Score', value: `${projectScore} / 10` }] },
    { key: '7.5', title: 'Safety measures in laboratories', maxMarks: 15, earnedMarks: safetyScore, percentage: (safetyScore / 15) * 100, status: safetyScore >= 12 ? 'complete' : safetyScore >= 7 ? 'partial' : 'incomplete', description: 'Safety compliance from inspections', dataPoints: [{ label: 'Checklists', value: String(safetyChecklists) }, { label: 'Avg Compliance', value: `${avgCompliance.toFixed(1)}%` }, { label: 'Score', value: `${safetyScore} / 15` }] },
  ];

  const totalEarned = subScores.reduce((sum, s) => sum + s.earnedMarks, 0);
  return {
    subScores, totalEarned, totalMax: 100, overallPercentage: (totalEarned / 100) * 100, warnings,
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
