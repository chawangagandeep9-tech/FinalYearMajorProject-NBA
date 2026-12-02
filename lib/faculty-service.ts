// @ts-nocheck
/**
 * Central Faculty Master Service (GAPC V4.0 Tier-II)
 * Shared Core Module: Single source of truth for faculty records, supporting documents,
 * qualifications, experience, appointments, and automatic mapping across all 9 NBA criteria (C1–C9).
 */

import * as XLSX from 'xlsx';
import { supabase } from './supabase';
import {
  isSupabaseConfigured,
  getStorageData,
  saveStorageData,
  insertStorageRecord,
  updateStorageRecord,
  deleteStorageRecord,
} from './storage';
import {
  FacultyMasterRecord,
  FacultyQualification,
  FacultyExperience,
  FacultyAppointment,
  FacultyDocument,
  FacultyContribution,
  FacultyCriterionMapping,
  CriterionEvidenceMapping,
  FacultyActivityRecord,
  MissingEvidenceAlert,
  calculateInstituteExperience,
  maskPan,
  generateUniqueFacultyId,
  validateFacultyMasterRecord,
  computeFacultyComplianceAlerts,
  NBACriterionCode,
  NBA_CRITERIA_METADATA,
} from './faculty-types';

// Database Table Identifiers
export const TABLES = {
  MASTER: 'faculty_master',
  LEGACY_FACULTY: 'faculty',
  QUALIFICATIONS: 'faculty_qualifications',
  EXPERIENCE: 'faculty_experience',
  APPOINTMENTS: 'faculty_appointments',
  DOCUMENTS: 'faculty_documents',
  CONTRIBUTIONS: 'faculty_contributions',
  CRITERION_MAPPING: 'faculty_criterion_mapping',
  LEGACY_LINKS: 'faculty_criterion_links',
  CRITERION_EVIDENCE: 'criterion_evidence_mapping',
  ACTIVITY_RECORDS: 'faculty_activity_records',
};

// ─── INITIAL AUTHENTIC SEED DATA ────────────────────────────────────
const INITIAL_FACULTY_SEEDS: FacultyMasterRecord[] = [
  {
    id: 'fac-master-001',
    faculty_id: 'FAC-2024-001',
    employee_id: 'FAC-2024-001',
    name: 'Dr. Ramesh Kumar',
    email: 'ramesh.kumar@institution.edu.in',
    phone: '+91 98450 12345',
    pan_no: 'ABCDE1234F',
    apaar_id: 'APAAR-98765432',
    highest_degree: 'Ph.D in Computer Science & Engineering',
    university: 'Visvesvaraya Technological University',
    specialization: 'Artificial Intelligence & Machine Learning',
    joining_date_institute: '2016-08-01',
    joining_date_department: '2016-08-01',
    experience_institute_years: 8.2,
    total_teaching_experience: 16.5,
    total_industry_experience: 2.0,
    designation_joining: 'Assistant Professor',
    present_designation: 'Professor',
    date_designated_prof: '2021-07-01',
    nature_of_association: 'Regular',
    contract_type: 'Full-time',
    currently_associated: true,
    department: 'Computer Science',
    publications: 18,
    patents: 3,
    projects: 2,
    consultancy_amount: 450000,
    api_score: 94,
    status: 'active',
    created_at: '2024-01-10T09:00:00Z',
    updated_at: '2024-09-15T11:30:00Z',
  },
  {
    id: 'fac-master-002',
    faculty_id: 'FAC-2024-002',
    employee_id: 'FAC-2024-002',
    name: 'Dr. Ananya Sen',
    email: 'ananya.sen@institution.edu.in',
    phone: '+91 94480 54321',
    pan_no: 'FGHIJ5678K',
    apaar_id: 'APAAR-55443322',
    highest_degree: 'Ph.D in Software Engineering',
    university: 'NIT Tiruchirappalli',
    specialization: 'Cloud Computing & Distributed Systems',
    joining_date_institute: '2018-07-15',
    joining_date_department: '2018-07-15',
    experience_institute_years: 6.3,
    total_teaching_experience: 12.0,
    total_industry_experience: 1.5,
    designation_joining: 'Assistant Professor',
    present_designation: 'Associate Professor',
    date_designated_prof: '2022-08-01',
    nature_of_association: 'Regular',
    contract_type: 'Full-time',
    currently_associated: true,
    department: 'Computer Science',
    publications: 12,
    patents: 1,
    projects: 1,
    consultancy_amount: 250000,
    api_score: 88,
    status: 'active',
    created_at: '2024-01-10T09:00:00Z',
    updated_at: '2024-09-15T11:30:00Z',
  },
  {
    id: 'fac-master-003',
    faculty_id: 'FAC-2024-003',
    employee_id: 'FAC-2024-003',
    name: 'Prof. Rajesh M. Sharma',
    email: 'rajesh.sharma@institution.edu.in',
    phone: '+91 98860 98765',
    pan_no: 'KLMNO9012P',
    apaar_id: 'APAAR-11223344',
    highest_degree: 'M.Tech in Computer Network Engineering',
    university: 'Anna University, Chennai',
    specialization: 'Cybersecurity & Computer Networks',
    joining_date_institute: '2020-09-01',
    joining_date_department: '2020-09-01',
    experience_institute_years: 4.1,
    total_teaching_experience: 8.5,
    total_industry_experience: 3.0,
    designation_joining: 'Assistant Professor',
    present_designation: 'Assistant Professor',
    nature_of_association: 'Regular',
    contract_type: 'Full-time',
    currently_associated: true,
    department: 'Computer Science',
    publications: 6,
    patents: 0,
    projects: 0,
    consultancy_amount: 80000,
    api_score: 76,
    status: 'active',
    created_at: '2024-01-10T09:00:00Z',
    updated_at: '2024-09-15T11:30:00Z',
  },
  {
    id: 'fac-master-004',
    faculty_id: 'FAC-2024-004',
    employee_id: 'FAC-2024-004',
    name: 'Dr. Priya V. Nair',
    email: 'priya.nair@institution.edu.in',
    phone: '+91 97410 45678',
    pan_no: 'QRSTU3456V',
    apaar_id: 'APAAR-66778899',
    highest_degree: 'Ph.D in Data Science & Big Data',
    university: 'Indian Institute of Science (IISc), Bangalore',
    specialization: 'Data Mining & Deep Neural Networks',
    joining_date_institute: '2017-01-10',
    joining_date_department: '2017-01-10',
    experience_institute_years: 7.8,
    total_teaching_experience: 14.0,
    total_industry_experience: 0,
    designation_joining: 'Associate Professor',
    present_designation: 'Professor & HOD',
    date_designated_prof: '2020-01-10',
    nature_of_association: 'Regular',
    contract_type: 'Full-time',
    currently_associated: true,
    department: 'Computer Science',
    publications: 24,
    patents: 4,
    projects: 3,
    consultancy_amount: 600000,
    api_score: 98,
    status: 'active',
    created_at: '2024-01-10T09:00:00Z',
    updated_at: '2024-09-15T11:30:00Z',
  },
];

// ─── 1. FACULTY MASTER CRUD (TABLE 5A) ──────────────────────────────

/**
 * Retrieves all Faculty Master records with optional filters.
 * Works seamlessly with Supabase if online, and persists locally in storage.
 */
export async function getFacultyMasterRecords(filters?: {
  department?: string;
  designation?: string;
  natureOfAssociation?: string;
  currentlyAssociated?: boolean;
  status?: string;
  searchQuery?: string;
}): Promise<FacultyMasterRecord[]> {
  let records: FacultyMasterRecord[] = [];

  if (isSupabaseConfigured()) {
    try {
      let query = supabase.from(TABLES.MASTER).select('*').order('name', { ascending: true });
      if (filters?.department && filters.department !== 'all') query = query.eq('department', filters.department);
      if (filters?.designation && filters.designation !== 'all') query = query.eq('present_designation', filters.designation);
      if (filters?.natureOfAssociation && filters.natureOfAssociation !== 'all') query = query.eq('nature_of_association', filters.natureOfAssociation);
      if (filters?.currentlyAssociated !== undefined) query = query.eq('currently_associated', filters.currentlyAssociated);

      const { data, error } = await query;
      if (!error && data && data.length > 0) {
        records = data;
      }
    } catch (err) {
      console.warn('Supabase faculty_master query fallback', err);
    }
  }

  // Fallback to local storage (or legacy table check)
  if (records.length === 0) {
    records = getStorageData<FacultyMasterRecord>(TABLES.MASTER, []);
    if (records.length === 0) {
      // Check legacy 'faculty' table
      const legacy = getStorageData<any>(TABLES.LEGACY_FACULTY, []);
      if (legacy.length > 0) {
        records = legacy.map((l, idx) => ({
          ...l,
          id: l.id || `fac-master-${idx + 1}`,
          faculty_id: l.faculty_id || l.employee_id || `FAC-2024-${String(idx + 1).padStart(3, '0')}`,
        }));
      } else {
        // Bootstrap seeds
        records = INITIAL_FACULTY_SEEDS;
        saveStorageData(TABLES.MASTER, records);
        // Also auto-sync criterion mappings for seeds
        setTimeout(() => {
          records.forEach((r) => autoSyncFacultyCriterionMappings(r.id));
        }, 100);
      }
    }
  }

  // Normalize Table 5A fields and dynamic experience calculation
  records = records.map((f, idx) => {
    const exp = calculateInstituteExperience(f.joining_date_institute || f.joining_date || '');
    const facId = f.faculty_id || f.employee_id || `FAC-2024-${String(idx + 1).padStart(3, '0')}`;
    return {
      ...f,
      id: f.id || `fac-master-${idx + 1}`,
      faculty_id: facId,
      employee_id: facId,
      name: f.name || '',
      email: f.email || '',
      phone: f.phone || '',
      pan_no: f.pan_no || '',
      apaar_id: f.apaar_id || '',
      highest_degree: f.highest_degree || f.qualification || 'M.Tech',
      university: f.university || 'Affiliated University',
      specialization: f.specialization || 'Computer Science & Engineering',
      joining_date_institute: f.joining_date_institute || f.joining_date || '2020-01-01',
      joining_date_department: f.joining_date_department || f.joining_date_institute || f.joining_date || '2020-01-01',
      experience_institute_years: exp.totalYearsDecimal,
      total_teaching_experience: f.total_teaching_experience || exp.totalYearsDecimal,
      total_industry_experience: f.total_industry_experience || 0,
      designation_joining: f.designation_joining || f.designation || 'Assistant Professor',
      present_designation: f.present_designation || f.designation || 'Assistant Professor',
      date_designated_prof: f.date_designated_prof || '',
      nature_of_association: f.nature_of_association || 'Regular',
      contract_type: f.contract_type || 'Full-time',
      currently_associated: f.currently_associated !== undefined ? f.currently_associated : true,
      date_of_leaving: f.date_of_leaving || '',
      department: f.department || 'Computer Science',
      status: f.status || 'active',
      publications: Number(f.publications) || 0,
      patents: Number(f.patents) || 0,
      projects: Number(f.projects) || 0,
      consultancy_amount: Number(f.consultancy_amount) || 0,
      api_score: Number(f.api_score) || 80,
      created_at: f.created_at || new Date().toISOString(),
      updated_at: f.updated_at || new Date().toISOString(),
    };
  });

  // Client-side filtering
  if (filters?.searchQuery) {
    const q = filters.searchQuery.toLowerCase().trim();
    records = records.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q) ||
        r.faculty_id.toLowerCase().includes(q) ||
        r.specialization.toLowerCase().includes(q) ||
        r.present_designation.toLowerCase().includes(q) ||
        (r.pan_no && r.pan_no.toLowerCase().includes(q))
    );
  }
  if (filters?.department && filters.department !== 'all') {
    records = records.filter((r) => r.department === filters.department);
  }
  if (filters?.designation && filters.designation !== 'all') {
    records = records.filter((r) => r.present_designation === filters.designation);
  }
  if (filters?.natureOfAssociation && filters.natureOfAssociation !== 'all') {
    records = records.filter((r) => r.nature_of_association === filters.natureOfAssociation);
  }
  if (filters?.currentlyAssociated !== undefined) {
    records = records.filter((r) => r.currently_associated === filters.currentlyAssociated);
  }

  return records;
}

/**
 * Retrieves a single Faculty Master record by ID
 */
export async function getFacultyMasterById(id: string): Promise<FacultyMasterRecord | null> {
  const all = await getFacultyMasterRecords();
  return all.find((f) => f.id === id || f.faculty_id === id) || null;
}

/**
 * Creates a new Faculty Master record with validation & triggers automatic criterion mapping
 */
export async function createFacultyMasterRecord(
  record: Omit<FacultyMasterRecord, 'id' | 'created_at' | 'updated_at'>,
  userId: string = 'HOD / Coordinator'
): Promise<FacultyMasterRecord> {
  const existing = await getFacultyMasterRecords();
  const validation = validateFacultyMasterRecord(record, existing);
  if (!validation.isValid) {
    throw new Error(validation.errors.join(' '));
  }

  const now = new Date().toISOString();
  const id = `fac-master-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  const exp = calculateInstituteExperience(record.joining_date_institute);
  const faculty_id = record.faculty_id || generateUniqueFacultyId(existing);

  const fullRecord: FacultyMasterRecord = {
    ...record,
    id,
    faculty_id,
    employee_id: faculty_id,
    experience_institute_years: exp.totalYearsDecimal,
    created_at: now,
    updated_at: now,
    created_by: userId,
    updated_by: userId,
  };

  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase.from(TABLES.MASTER).insert(fullRecord).select().single();
      if (!error && data) {
        insertStorageRecord(TABLES.MASTER, data);
        await autoSyncFacultyCriterionMappings(data.id, userId);
        return data;
      }
    } catch (e) {
      console.warn('Supabase insert failed, storing locally', e);
    }
  }

  insertStorageRecord(TABLES.MASTER, fullRecord);
  // Auto-sync across C1–C9
  await autoSyncFacultyCriterionMappings(id, userId);
  return fullRecord;
}

/**
 * Updates an existing Faculty Master Record and automatically synchronizes connected criteria
 */
export async function updateFacultyMasterRecord(
  id: string,
  updates: Partial<FacultyMasterRecord>,
  userId: string = 'HOD / Coordinator'
): Promise<FacultyMasterRecord | null> {
  const existing = await getFacultyMasterById(id);
  if (!existing) return null;

  const allRecords = await getFacultyMasterRecords();
  const validation = validateFacultyMasterRecord({ ...existing, ...updates }, allRecords, id);
  if (!validation.isValid) {
    throw new Error(validation.errors.join(' '));
  }

  const now = new Date().toISOString();
  const joinDate = updates.joining_date_institute || existing.joining_date_institute;
  const exp = calculateInstituteExperience(joinDate);

  const merged: FacultyMasterRecord = {
    ...existing,
    ...updates,
    faculty_id: updates.faculty_id || existing.faculty_id || existing.employee_id,
    employee_id: updates.faculty_id || existing.faculty_id || existing.employee_id,
    experience_institute_years: exp.totalYearsDecimal,
    updated_at: now,
    updated_by: userId,
  };

  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase.from(TABLES.MASTER).update(merged).eq('id', id).select().single();
      if (!error && data) {
        updateStorageRecord(TABLES.MASTER, id, data);
        await autoSyncFacultyCriterionMappings(id, userId);
        return data;
      }
    } catch (e) {
      console.warn('Supabase update failed, updating storage', e);
    }
  }

  updateStorageRecord(TABLES.MASTER, id, merged);
  // Synchronize connected criteria automatically
  await autoSyncFacultyCriterionMappings(id, userId);
  return merged;
}

/**
 * Soft archives a faculty record while maintaining historical audit records
 */
export async function archiveFacultyRecord(id: string, userId: string = 'HOD / Coordinator'): Promise<boolean> {
  const res = await updateFacultyMasterRecord(
    id,
    { status: 'archived', currently_associated: false, date_of_leaving: new Date().toISOString().slice(0, 10) },
    userId
  );
  return !!res;
}

// ─── 2. AUTOMATIC CRITERION MAPPING ENGINE (C1 THROUGH C9) ──────────

/**
 * Automatically maps faculty records into applicable NBA Criteria (C1–C9).
 * Preserves user manual entries while ensuring complete, synchronised cross-criteria linkages.
 */
export async function autoSyncFacultyCriterionMappings(
  facultyId: string,
  userId: string = 'System Auto-Sync'
): Promise<FacultyCriterionMapping[]> {
  const faculty = await getFacultyMasterById(facultyId);
  if (!faculty) return [];

  const existingMappings = await getFacultyCriterionMappings(facultyId);
  const now = new Date().toISOString();
  const academicYear = '2023-24';
  const newMappings: FacultyCriterionMapping[] = [...existingMappings];

  // Helper to ensure mapping exists
  const ensureMapping = (
    criterion_code: NBACriterionCode,
    sub_criterion: string,
    role_title: string,
    responsibility_scope: 'Lead' | 'Coordinator' | 'Member' | 'Evaluator',
    sync_trigger: string
  ) => {
    const found = newMappings.find(
      (m) => m.criterion_code === criterion_code && m.academic_year === academicYear
    );
    if (!found) {
      const entry: FacultyCriterionMapping = {
        id: `crit-map-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        faculty_id: faculty.id,
        criterion_code,
        sub_criterion,
        academic_year: academicYear,
        role_title,
        responsibility_scope,
        mapping_type: 'automatic',
        sync_trigger,
        status: 'active',
        created_at: now,
        updated_at: now,
      };
      newMappings.push(entry);
      insertStorageRecord(TABLES.CRITERION_MAPPING, entry);
    } else if (found.mapping_type === 'automatic') {
      // Synchronize role if designation changed
      found.role_title = role_title;
      found.updated_at = now;
      updateStorageRecord(TABLES.CRITERION_MAPPING, found.id, found);
    }
  };

  // C1: Curriculum Development
  const isSenior = faculty.present_designation.toLowerCase().includes('professor') ||
                   faculty.present_designation.toLowerCase().includes('hod');
  ensureMapping(
    'C1',
    '1.2',
    isSenior ? 'Board of Studies (BOS) / DAC Member' : 'Program Assessment Committee (PAC) Member',
    isSenior ? 'Lead' : 'Member',
    'auto_cadre_sync'
  );

  // C2: Teaching & Learning
  ensureMapping(
    'C2',
    '2.2',
    `Course Instructor: ${faculty.specialization} Core Subjects`,
    'Coordinator',
    'auto_instruction_sync'
  );

  // C3: Assessment Activities
  ensureMapping(
    'C3',
    '3.1',
    'Course Coordinator (CO Assessment & Direct Attainment Evaluator)',
    'Evaluator',
    'auto_assessment_sync'
  );

  // C4: Student Performance & Mentoring
  ensureMapping(
    'C4',
    '4.1',
    'Faculty Proctor & Student Academic Mentor',
    'Member',
    'auto_mentoring_sync'
  );

  // C5: Faculty Information
  ensureMapping(
    'C5',
    '5.1',
    `NBA Table 5A Listed Faculty (${faculty.present_designation})`,
    'Lead',
    'auto_master_sync'
  );

  // C6: Research, Publications, FDPs & Contributions
  if ((faculty.publications && faculty.publications > 0) || /ph\.?d/i.test(faculty.highest_degree)) {
    ensureMapping(
      'C6',
      '6.1',
      'Research Publication Author / Sponsored R&D Contributor',
      'Lead',
      'auto_research_sync'
    );
  }

  // C7: Facilities & Technical Support
  if (faculty.specialization.toLowerCase().includes('network') ||
      faculty.specialization.toLowerCase().includes('cloud') ||
      faculty.present_designation.toLowerCase().includes('assistant')) {
    ensureMapping(
      'C7',
      '7.1',
      'Laboratory In-Charge & Computing Infrastructure Custodian',
      'Coordinator',
      'auto_infrastructure_sync'
    );
  }

  // C8: Continuous Improvement
  if ((faculty.experience_institute_years || 0) >= 3) {
    ensureMapping(
      'C8',
      '8.1',
      'Internal Academic Audit Committee Member',
      'Member',
      'auto_audit_sync'
    );
  }

  // C9: Student Support & Governance
  ensureMapping(
    'C9',
    '9.1',
    isSenior ? 'Grievance Redressal & Anti-Ragging Committee Member' : 'Student Career Guidance & Welfare Counselor',
    'Member',
    'auto_governance_sync'
  );

  saveStorageData(TABLES.CRITERION_MAPPING, newMappings);
  return newMappings;
}

/**
 * Retrieves criterion mappings for a faculty member or for a specific criterion
 */
export async function getFacultyCriterionMappings(
  facultyId?: string,
  criterionCode?: NBACriterionCode
): Promise<FacultyCriterionMapping[]> {
  let list = getStorageData<FacultyCriterionMapping>(TABLES.CRITERION_MAPPING, []);

  // Check legacy links if storage is empty
  if (list.length === 0) {
    const legacy = getStorageData<any>(TABLES.LEGACY_LINKS, []);
    if (legacy.length > 0) {
      list = legacy.map((l) => ({
        id: l.id,
        faculty_id: l.faculty_id,
        criterion_code: (l.criterion || 'C5') as NBACriterionCode,
        sub_criterion: l.subcriterion || '5.1',
        academic_year: l.academic_year || '2023-24',
        role_title: l.role_title || 'Committee Member',
        responsibility_scope: 'Member',
        mapping_type: 'automatic',
        status: 'active',
        created_at: l.created_at || new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }));
      saveStorageData(TABLES.CRITERION_MAPPING, list);
    }
  }

  if (facultyId) {
    list = list.filter((m) => m.faculty_id === facultyId);
  }
  if (criterionCode) {
    list = list.filter((m) => m.criterion_code === criterionCode);
  }

  return list;
}

// Backward-compatible alias
export const getFacultyCriterionLinks = getFacultyCriterionMappings;

/**
 * Adds a new criterion mapping
 */
export async function addFacultyCriterionMapping(
  mapping: Omit<FacultyCriterionMapping, 'id' | 'created_at' | 'updated_at'>,
  userId: string = 'HOD / Coordinator'
): Promise<FacultyCriterionMapping> {
  const now = new Date().toISOString();
  const id = `crit-map-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  const full: FacultyCriterionMapping = {
    ...mapping,
    id,
    created_at: now,
    updated_at: now,
  };
  insertStorageRecord(TABLES.CRITERION_MAPPING, full);
  return full;
}

// Backward-compatible alias
export const addFacultyCriterionLink = addFacultyCriterionMapping;

/**
 * Deletes a faculty criterion mapping
 */
export async function deleteFacultyCriterionMapping(id: string): Promise<boolean> {
  deleteStorageRecord(TABLES.CRITERION_MAPPING, id);
  return true;
}

// Backward-compatible alias
export const deleteFacultyCriterionLink = deleteFacultyCriterionMapping;

// ─── 3. QUALIFICATIONS, EXPERIENCE & APPOINTMENTS CRUD ──────────────

export async function getFacultyQualifications(facultyId: string): Promise<FacultyQualification[]> {
  const all = getStorageData<FacultyQualification>(TABLES.QUALIFICATIONS, []);
  return all.filter((q) => q.faculty_id === facultyId);
}

export async function addFacultyQualification(
  qual: Omit<FacultyQualification, 'id' | 'created_at'>
): Promise<FacultyQualification> {
  const id = `qual-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  const record: FacultyQualification = { ...qual, id, created_at: new Date().toISOString() };
  insertStorageRecord(TABLES.QUALIFICATIONS, record);
  return record;
}

export async function deleteFacultyQualification(id: string): Promise<boolean> {
  deleteStorageRecord(TABLES.QUALIFICATIONS, id);
  return true;
}

export async function getFacultyExperience(facultyId: string): Promise<FacultyExperience[]> {
  const all = getStorageData<FacultyExperience>(TABLES.EXPERIENCE, []);
  return all.filter((e) => e.faculty_id === facultyId);
}

export async function addFacultyExperience(
  exp: Omit<FacultyExperience, 'id' | 'created_at'>
): Promise<FacultyExperience> {
  const id = `exp-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  const record: FacultyExperience = { ...exp, id, created_at: new Date().toISOString() };
  insertStorageRecord(TABLES.EXPERIENCE, record);
  return record;
}

export async function deleteFacultyExperience(id: string): Promise<boolean> {
  deleteStorageRecord(TABLES.EXPERIENCE, id);
  return true;
}

export async function getFacultyAppointments(facultyId: string): Promise<FacultyAppointment[]> {
  const all = getStorageData<FacultyAppointment>(TABLES.APPOINTMENTS, []);
  return all.filter((a) => a.faculty_id === facultyId);
}

export async function addFacultyAppointment(
  app: Omit<FacultyAppointment, 'id' | 'created_at'>
): Promise<FacultyAppointment> {
  const id = `app-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  const record: FacultyAppointment = { ...app, id, created_at: new Date().toISOString() };
  insertStorageRecord(TABLES.APPOINTMENTS, record);
  return record;
}

export async function deleteFacultyAppointment(id: string): Promise<boolean> {
  deleteStorageRecord(TABLES.APPOINTMENTS, id);
  return true;
}

// ─── 4. SHARED SUPPORTING DOCUMENTS VAULT (REUSABLE C1–C9) ─────────

export async function getFacultyDocuments(
  facultyId?: string,
  criterionCode?: NBACriterionCode
): Promise<FacultyDocument[]> {
  let list = getStorageData<FacultyDocument>(TABLES.DOCUMENTS, []);

  // Default initial documents if empty
  if (list.length === 0) {
    list = [
      {
        id: 'doc-001',
        faculty_id: 'fac-master-001',
        document_title: 'Ph.D Degree Certificate & Convocation Order',
        document_type: 'Degree Certificate',
        file_url: 'https://institution.edu/docs/dr_ramesh_phd.pdf',
        file_size: 1450000,
        mime_type: 'application/pdf',
        academic_year: '2023-24',
        is_verified: true,
        verified_by: 'NBA Coordinator',
        verified_at: '2024-02-15T10:00:00Z',
        tags: ['Ph.D', 'Degree', 'Table 5A'],
        reusable_criteria: ['C1', 'C5', 'C6'],
        created_at: '2024-01-15T09:00:00Z',
      },
      {
        id: 'doc-002',
        faculty_id: 'fac-master-001',
        document_title: 'Professor Promotion & Cadre Appointment Order',
        document_type: 'Promotion Order',
        file_url: 'https://institution.edu/docs/dr_ramesh_prof_order.pdf',
        file_size: 890000,
        mime_type: 'application/pdf',
        academic_year: '2023-24',
        is_verified: true,
        verified_by: 'Principal / HOD',
        verified_at: '2024-02-15T10:00:00Z',
        tags: ['Cadre', 'Promotion', 'Professor'],
        reusable_criteria: ['C1', 'C5'],
        created_at: '2024-01-15T09:00:00Z',
      },
      {
        id: 'doc-003',
        faculty_id: 'fac-master-002',
        document_title: 'Course File & LMS ICT Pedagogy Log - 21CS52',
        document_type: 'Course File',
        file_url: 'https://institution.edu/docs/ananya_coursefile.pdf',
        file_size: 3200000,
        mime_type: 'application/pdf',
        academic_year: '2023-24',
        is_verified: true,
        verified_by: 'NBA Coordinator',
        verified_at: '2024-03-01T14:00:00Z',
        tags: ['Course File', 'ICT', 'Teaching'],
        reusable_criteria: ['C2', 'C3'],
        created_at: '2024-02-01T10:00:00Z',
      },
      {
        id: 'doc-004',
        faculty_id: 'fac-master-002',
        document_title: 'Student Proctoring & Mentoring Diary Batches',
        document_type: 'Mentoring Record',
        file_url: 'https://institution.edu/docs/ananya_mentoring.pdf',
        file_size: 1100000,
        mime_type: 'application/pdf',
        academic_year: '2023-24',
        is_verified: true,
        verified_by: 'HOD',
        verified_at: '2024-03-10T11:00:00Z',
        tags: ['Proctoring', 'Mentoring', 'Counseling'],
        reusable_criteria: ['C4', 'C9'],
        created_at: '2024-02-10T10:00:00Z',
      },
    ];
    saveStorageData(TABLES.DOCUMENTS, list);
  }

  if (facultyId) {
    list = list.filter((d) => d.faculty_id === facultyId);
  }
  if (criterionCode) {
    list = list.filter((d) => d.reusable_criteria.includes(criterionCode));
  }

  return list;
}

export async function uploadFacultyDocument(
  doc: Omit<FacultyDocument, 'id' | 'created_at'>,
  userId: string = 'Faculty'
): Promise<FacultyDocument> {
  const id = `doc-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  const full: FacultyDocument = {
    ...doc,
    id,
    created_at: new Date().toISOString(),
  };
  insertStorageRecord(TABLES.DOCUMENTS, full);

  // Link to evidence mapping for every reused criterion
  if (doc.reusable_criteria && doc.reusable_criteria.length > 0) {
    doc.reusable_criteria.forEach((crit) => {
      linkDocumentToCriterionEvidence({
        faculty_id: doc.faculty_id,
        criterion_code: crit,
        document_id: id,
        evidence_tag: `${crit} ${doc.document_type} Proof`,
        academic_year: doc.academic_year || '2023-24',
        verification_status: doc.is_verified ? 'verified' : 'pending',
      });
    });
  }

  return full;
}

export async function deleteFacultyDocument(id: string): Promise<boolean> {
  deleteStorageRecord(TABLES.DOCUMENTS, id);
  // Also clean up evidence mappings pointing to this document
  const evidence = getStorageData<CriterionEvidenceMapping>(TABLES.CRITERION_EVIDENCE, []);
  const filtered = evidence.filter((e) => e.document_id !== id);
  saveStorageData(TABLES.CRITERION_EVIDENCE, filtered);
  return true;
}

// ─── 5. CRITERION EVIDENCE MAPPING CRUD ─────────────────────────────

export async function getCriterionEvidenceMappings(
  criterionCode?: NBACriterionCode,
  facultyId?: string
): Promise<CriterionEvidenceMapping[]> {
  let list = getStorageData<CriterionEvidenceMapping>(TABLES.CRITERION_EVIDENCE, []);
  if (criterionCode) {
    list = list.filter((e) => e.criterion_code === criterionCode);
  }
  if (facultyId) {
    list = list.filter((e) => e.faculty_id === facultyId);
  }
  return list;
}

export async function linkDocumentToCriterionEvidence(
  evidence: Omit<CriterionEvidenceMapping, 'id' | 'created_at'>,
  userId: string = 'HOD / Coordinator'
): Promise<CriterionEvidenceMapping> {
  const id = `evid-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  const record: CriterionEvidenceMapping = {
    ...evidence,
    id,
    created_at: new Date().toISOString(),
  };
  insertStorageRecord(TABLES.CRITERION_EVIDENCE, record);
  return record;
}

// ─── 6. ACTIVITY RECORDS & CONTRIBUTIONS CRUD ───────────────────────

export async function getFacultyContributions(facultyId?: string): Promise<FacultyContribution[]> {
  let list = getStorageData<FacultyContribution>(TABLES.CONTRIBUTIONS, []);
  if (facultyId) list = list.filter((c) => c.faculty_id === facultyId);
  return list;
}

export async function addFacultyContribution(
  contrib: Omit<FacultyContribution, 'id' | 'created_at'>
): Promise<FacultyContribution> {
  const id = `contrib-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  const record: FacultyContribution = { ...contrib, id, created_at: new Date().toISOString() };
  insertStorageRecord(TABLES.CONTRIBUTIONS, record);
  return record;
}

export async function getFacultyActivityRecords(
  facultyId?: string,
  criterionCode?: NBACriterionCode
): Promise<FacultyActivityRecord[]> {
  let list = getStorageData<FacultyActivityRecord>(TABLES.ACTIVITY_RECORDS, []);
  if (facultyId) list = list.filter((a) => a.faculty_id === facultyId);
  if (criterionCode) list = list.filter((a) => a.criterion_code === criterionCode);
  return list;
}

export async function addFacultyActivityRecord(
  act: Omit<FacultyActivityRecord, 'id' | 'created_at'>
): Promise<FacultyActivityRecord> {
  const id = `act-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  const record: FacultyActivityRecord = { ...act, id, created_at: new Date().toISOString() };
  insertStorageRecord(TABLES.ACTIVITY_RECORDS, record);
  return record;
}

// ─── 7. MISSING INFORMATION & EVIDENCE ALERTS ENGINE ────────────────

/**
 * Computes missing evidence & compliance alerts across all 9 criteria
 */
export async function getMissingInformationAndEvidenceAlerts(
  facultyId?: string
): Promise<MissingEvidenceAlert[]> {
  const [faculty, quals, docs, maps] = await Promise.all([
    getFacultyMasterRecords(),
    facultyId ? getFacultyQualifications(facultyId) : getStorageData<FacultyQualification>(TABLES.QUALIFICATIONS, []),
    facultyId ? getFacultyDocuments(facultyId) : getFacultyDocuments(),
    facultyId ? getFacultyCriterionMappings(facultyId) : getFacultyCriterionMappings(),
  ]);

  const targetFaculty = facultyId ? faculty.filter((f) => f.id === facultyId) : faculty;
  return computeFacultyComplianceAlerts(targetFaculty, quals, docs, maps);
}

// ─── 8. OFFICIAL NBA TABLE 5A FORMATTING & EXPORT ENGINE ─────────────

/**
 * Formats records strictly conforming to NBA Tier-II Criterion 5, Table No. 5A
 */
export function formatRecordsForTable5A(records: FacultyMasterRecord[], maskSensitive: boolean = false) {
  return records.map((f, index) => {
    const exp = calculateInstituteExperience(f.joining_date_institute);
    return {
      'S.N.': index + 1,
      'Faculty ID': f.faculty_id || f.employee_id || `FAC-${index + 1}`,
      'Name of the Faculty': f.name,
      'PAN No.': maskSensitive ? maskPan(f.pan_no) : (f.pan_no || '—'),
      'APAAR Faculty ID': f.apaar_id || '—',
      'Highest Degree': f.highest_degree,
      'University': f.university,
      'Area of Specialization': f.specialization,
      'Date of Joining in this Institution': f.joining_date_institute,
      'Date of Joining in the Department': f.joining_date_department || f.joining_date_institute,
      'Experience in Years in Current Institute': exp.totalYearsDecimal,
      'Designation at Time of Joining': f.designation_joining,
      'Present Designation': f.present_designation,
      'Date Designated as Professor/Associate Professor': f.date_designated_prof || '—',
      'Nature of Association': f.nature_of_association,
      'Contractual Employment Type': f.contract_type || 'N/A',
      'Currently Associated': f.currently_associated ? 'Yes' : 'No',
      'Date of Leaving': f.currently_associated ? '—' : (f.date_of_leaving || '—'),
      'Department': f.department,
    };
  });
}

/**
 * Exports authentic faculty records to an Excel file conforming to NBA Table No. 5A
 */
export function exportFacultyMasterToExcel(
  records: FacultyMasterRecord[],
  fileName: string = 'NBA_Table_5A_Faculty_Master.xlsx'
) {
  const tableData = formatRecordsForTable5A(records, false);
  const worksheet = XLSX.utils.json_to_sheet(tableData);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Table 5A Faculty Details');
  XLSX.writeFile(workbook, fileName);
}

/**
 * Exports authentic faculty records to a CSV file conforming to NBA Table No. 5A
 */
export function exportFacultyMasterToCsv(
  records: FacultyMasterRecord[],
  fileName: string = 'NBA_Table_5A_Faculty_Master.csv'
) {
  const tableData = formatRecordsForTable5A(records, false);
  const worksheet = XLSX.utils.json_to_sheet(tableData);
  const csv = XLSX.utils.sheet_to_csv(worksheet);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Downloads an empty Excel template for NBA Table No. 5A Faculty Master
 */
export function downloadFacultyMasterTemplate() {
  const sampleHeaders = [
    {
      'S.N.': 1,
      'Faculty ID': 'FAC-2024-001',
      'Name of the Faculty': 'Dr. Ramesh Kumar',
      'PAN No.': 'ABCDE1234F',
      'APAAR Faculty ID': 'APAAR-98765432',
      'Highest Degree': 'Ph.D in Computer Science & Engineering',
      'University': 'Visvesvaraya Technological University',
      'Area of Specialization': 'Artificial Intelligence & Machine Learning',
      'Date of Joining in this Institution': '2016-08-01',
      'Date of Joining in the Department': '2016-08-01',
      'Designation at Time of Joining': 'Assistant Professor',
      'Present Designation': 'Professor',
      'Date Designated as Professor/Associate Professor': '2021-07-01',
      'Nature of Association': 'Regular',
      'Contractual Employment Type': 'Full-time',
      'Currently Associated': 'Yes',
      'Date of Leaving': '',
      'Department': 'Computer Science',
      'Email Address': 'ramesh.kumar@institution.edu.in',
      'Phone Number': '+91 98450 12345',
    },
  ];

  const worksheet = XLSX.utils.json_to_sheet(sampleHeaders);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'NBA_Table_5A_Template');
  XLSX.writeFile(workbook, 'NBA_Table_5A_Faculty_Master_Template.xlsx');
}

// ─── 9. MULTI-FORMAT CRITERION-WISE EXPORTS (EXCEL, WORD, PDF) ───────

/**
 * Exports a Criterion-Wise Report to Excel (.xlsx)
 */
export async function exportCriterionReportToExcel(
  criterionCode: NBACriterionCode,
  facultyList: FacultyMasterRecord[],
  mappings: FacultyCriterionMapping[],
  documents: FacultyDocument[]
) {
  const meta = NBA_CRITERIA_METADATA[criterionCode];
  const critMappings = mappings.filter((m) => m.criterion_code === criterionCode);

  const reportData = critMappings.map((m, idx) => {
    const fac = facultyList.find((f) => f.id === m.faculty_id);
    const linkedDocs = documents.filter(
      (d) => d.faculty_id === m.faculty_id && d.reusable_criteria.includes(criterionCode)
    );
    return {
      'S.N.': idx + 1,
      'Faculty ID': fac?.faculty_id || 'FAC-N/A',
      'Faculty Name': fac?.name || 'Unknown',
      'Designation': fac?.present_designation || 'Assistant Professor',
      'Criterion': `${criterionCode}: ${meta.title}`,
      'Sub-Criterion': m.sub_criterion || '—',
      'Academic Year': m.academic_year,
      'Role / Responsibility': m.role_title,
      'Scope': m.responsibility_scope,
      'Mapping Type': m.mapping_type,
      'Verified Supporting Evidence': linkedDocs.map((d) => d.document_title).join('; ') || 'None attached',
    };
  });

  const worksheet = XLSX.utils.json_to_sheet(reportData);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, `${criterionCode}_Report`);
  XLSX.writeFile(workbook, `NBA_${criterionCode}_${meta.title.replace(/[^a-zA-Z0-9]/g, '_')}_Report.xlsx`);
}

/**
 * Exports a Criterion-Wise Report to Microsoft Word (.doc) with official formatting
 */
export async function exportCriterionReportToWord(
  criterionCode: NBACriterionCode,
  facultyList: FacultyMasterRecord[],
  mappings: FacultyCriterionMapping[],
  documents: FacultyDocument[]
) {
  const meta = NBA_CRITERIA_METADATA[criterionCode];
  const critMappings = mappings.filter((m) => m.criterion_code === criterionCode);

  let rowsHtml = '';
  critMappings.forEach((m, idx) => {
    const fac = facultyList.find((f) => f.id === m.faculty_id);
    const linkedDocs = documents.filter(
      (d) => d.faculty_id === m.faculty_id && d.reusable_criteria.includes(criterionCode)
    );
    rowsHtml += `
      <tr>
        <td style="border:1px solid #ccc; padding:8px; text-align:center;">${idx + 1}</td>
        <td style="border:1px solid #ccc; padding:8px; font-weight:bold;">${fac?.faculty_id || 'N/A'}</td>
        <td style="border:1px solid #ccc; padding:8px;">${fac?.name || 'Unknown'}</td>
        <td style="border:1px solid #ccc; padding:8px;">${fac?.present_designation || 'N/A'}</td>
        <td style="border:1px solid #ccc; padding:8px;">${m.role_title}</td>
        <td style="border:1px solid #ccc; padding:8px; text-align:center;">${m.responsibility_scope}</td>
        <td style="border:1px solid #ccc; padding:8px;">${m.academic_year}</td>
        <td style="border:1px solid #ccc; padding:8px;">${linkedDocs.map((d) => d.document_title).join('<br/>') || '<em>Pending upload</em>'}</td>
      </tr>
    `;
  });

  const wordContent = `
    <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
    <head>
      <meta charset="utf-8">
      <title>NBA Accreditation Report - ${criterionCode}</title>
      <style>
        body { font-family: 'Calibri', Arial, sans-serif; margin: 30px; }
        h1 { color: #1e3a8a; font-size: 20pt; margin-bottom: 4px; }
        h2 { color: #374151; font-size: 14pt; margin-top: 0; }
        p { font-size: 11pt; line-height: 1.5; color: #4b5563; }
        table { width: 100%; border-collapse: collapse; margin-top: 20px; font-size: 10pt; }
        th { background-color: #f3f4f6; color: #111827; border: 1px solid #ccc; padding: 10px; font-weight: bold; text-align: left; }
        .meta-box { background: #f8fafc; border: 1px solid #e2e8f0; padding: 16px; border-radius: 6px; margin-bottom: 20px; }
      </style>
    </head>
    <body>
      <div class="meta-box">
        <h1>NATIONAL BOARD OF ACCREDITATION (NBA) TIER-II</h1>
        <h2>Self Assessment Report (SAR) - GAPC V4.0</h2>
        <p><strong>Criterion ${criterionCode}:</strong> ${meta.title} (Max Marks: ${meta.maxMarks})</p>
        <p><strong>Description:</strong> ${meta.description}</p>
        <p><strong>Generated On:</strong> ${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })} | <strong>Module:</strong> Central Faculty Master Database</p>
      </div>

      <h3>Faculty Allocation & Evidence Dossier</h3>
      <table>
        <thead>
          <tr>
            <th>S.N.</th>
            <th>Faculty ID</th>
            <th>Faculty Name</th>
            <th>Present Designation</th>
            <th>Role / Responsibility</th>
            <th>Scope</th>
            <th>Academic Year</th>
            <th>Verified Evidence Document</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml || '<tr><td colspan="8" style="text-align:center; padding:16px;">No faculty mappings found for this criterion.</td></tr>'}
        </tbody>
      </table>
    </body>
    </html>
  `;

  const blob = new Blob([wordContent], { type: 'application/msword;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `NBA_${criterionCode}_${meta.title.replace(/[^a-zA-Z0-9]/g, '_')}_Report.doc`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Triggers browser print/PDF export dialog for a Criterion Report
 */
export function printCriterionReportToPdf(
  criterionCode: NBACriterionCode,
  facultyList: FacultyMasterRecord[],
  mappings: FacultyCriterionMapping[],
  documents: FacultyDocument[]
) {
  const meta = NBA_CRITERIA_METADATA[criterionCode];
  const critMappings = mappings.filter((m) => m.criterion_code === criterionCode);

  const printWindow = window.open('', '_blank');
  if (!printWindow) return;

  let rowsHtml = '';
  critMappings.forEach((m, idx) => {
    const fac = facultyList.find((f) => f.id === m.faculty_id);
    const linkedDocs = documents.filter(
      (d) => d.faculty_id === m.faculty_id && d.reusable_criteria.includes(criterionCode)
    );
    rowsHtml += `
      <tr>
        <td style="border:1px solid #ddd; padding:6px; text-align:center;">${idx + 1}</td>
        <td style="border:1px solid #ddd; padding:6px; font-weight:600;">${fac?.faculty_id || 'N/A'}</td>
        <td style="border:1px solid #ddd; padding:6px;">${fac?.name || 'Unknown'}</td>
        <td style="border:1px solid #ddd; padding:6px;">${fac?.present_designation || 'N/A'}</td>
        <td style="border:1px solid #ddd; padding:6px;">${m.role_title}</td>
        <td style="border:1px solid #ddd; padding:6px; text-align:center;">${m.responsibility_scope}</td>
        <td style="border:1px solid #ddd; padding:6px;">${linkedDocs.map((d) => d.document_title).join(', ') || 'None'}</td>
      </tr>
    `;
  });

  printWindow.document.write(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>NBA SAR - ${criterionCode} ${meta.title}</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; padding: 24px; color: #111; }
        .header { border-bottom: 2px solid #2563eb; padding-bottom: 12px; margin-bottom: 20px; }
        h1 { font-size: 20px; margin: 0 0 4px; color: #1e3a8a; }
        h2 { font-size: 15px; margin: 0; color: #4b5563; }
        table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 11px; }
        th { background: #f3f4f6; border: 1px solid #ddd; padding: 8px; text-align: left; }
        @media print {
          button { display: none; }
          body { padding: 0; }
        }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>NATIONAL BOARD OF ACCREDITATION (NBA) TIER-II REPORT</h1>
        <h2>Criterion ${criterionCode}: ${meta.title} (Max Marks: ${meta.maxMarks})</h2>
        <p style="font-size:12px; color:#6b7280; margin:4px 0 0;">AccrediSaaS Central Faculty Master Module • Generated: ${new Date().toLocaleString()}</p>
      </div>
      <table>
        <thead>
          <tr>
            <th>S.N.</th>
            <th>Faculty ID</th>
            <th>Name</th>
            <th>Designation</th>
            <th>Assigned NBA Role</th>
            <th>Scope</th>
            <th>Evidence Attached</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>
      <script>
        window.onload = function() {
          window.print();
        };
      </script>
    </body>
    </html>
  `);
  printWindow.document.close();
}
