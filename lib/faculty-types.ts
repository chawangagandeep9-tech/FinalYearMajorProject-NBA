/**
 * Central Faculty Master Database Type Definitions
 * Conforming to NBA GAPC V4.0 Tier-II (UG-EG) Table No. 5A: Faculty Details
 * and Comprehensive Cross-Criteria Relationship Architecture (Criteria C1 through C9).
 */

export type NatureOfAssociation = 'Regular' | 'Contract' | 'Ad Hoc';
export type ContractualType = 'Full-time' | 'Part-time' | 'Hourly' | 'N/A';
export type FacultyStatus = 'active' | 'on_leave' | 'inactive' | 'left' | 'archived';

export type NBACriterionCode = 'C1' | 'C2' | 'C3' | 'C4' | 'C5' | 'C6' | 'C7' | 'C8' | 'C9';

// ─── 1. TABLE 5A FACULTY MASTER RECORD ──────────────────────────────
export interface FacultyMasterRecord {
  // Primary Identifiers
  id: string; // Unique UUID in database
  faculty_id: string; // Unique Institutional Faculty / Employee Code (e.g. FAC-2024-001)
  employee_id?: string; // Legacy alias for faculty_id
  name: string; // 1. Name of the Faculty
  email: string; // Institutional Email Address
  phone?: string; // Contact Phone Number
  pan_no?: string; // 2. PAN No. (Stored securely, masked in UI)
  apaar_id?: string; // 3. APAAR Faculty ID (One Nation One Teacher ID)

  // Academic Qualifications
  highest_degree: string; // 4. Highest Degree (Ph.D., M.Tech., M.E., M.S., etc.)
  university: string; // 5. University where highest degree was earned
  specialization: string; // 6. Area of Specialization

  // Institutional Service & Experience
  joining_date_institute: string; // 7. Date of Joining in this Institution (YYYY-MM-DD)
  joining_date_department?: string; // 8. Date of Joining in the Department (YYYY-MM-DD)
  experience_institute_years?: number; // 9. Experience in Years in Current Institute (Computed)
  total_teaching_experience?: number; // Total teaching experience in years
  total_industry_experience?: number; // Total industry experience in years
  designation_joining: string; // 10. Designation at Time of Joining (Lecturer, Assistant Professor)
  present_designation: string; // 11. Present Designation (Professor, Associate Professor, etc.)
  date_designated_prof?: string; // 12. Date Designated as Professor/Associate Professor (YYYY-MM-DD)

  // Association & Contractual Terms
  nature_of_association: NatureOfAssociation; // 13. Regular, Contract or Ad Hoc
  contract_type?: ContractualType; // 14. Full-time, part-time or hourly
  currently_associated: boolean; // 15. Currently Associated (Yes/No)
  date_of_leaving?: string; // 16. Date of Leaving (Required if not currently associated)

  // Institutional Organization
  department: string; // e.g. Computer Science
  department_id?: string;
  institution_id?: string;

  // Research & Metrics (Criterion 5 & 6)
  publications?: number; // Scopus / WoS / UGC papers
  patents?: number; // Patents granted or published
  projects?: number; // Sponsored R&D projects
  consultancy_amount?: number; // Consultancy revenue earned in INR
  api_score?: number; // Academic Performance Indicator

  // Audit Trail & Lifecycle
  status: FacultyStatus;
  created_at: string;
  updated_at: string;
  created_by?: string;
  updated_by?: string;
}

// ─── 2. ADDITIONAL QUALIFICATION RECORDS ───────────────────────────
export interface FacultyQualification {
  id: string;
  faculty_id: string; // References FacultyMasterRecord.id
  degree_level: 'Ph.D' | 'Post-Doc' | 'Master' | 'Bachelor' | 'Diploma' | 'Certification';
  degree_name: string; // e.g. "Ph.D in Computer Science & Engineering"
  university_board: string; // e.g. "Anna University, Chennai"
  specialization?: string; // e.g. "Distributed Systems & Cloud Computing"
  year_of_passing?: number;
  percentage_or_cgpa?: string;
  class_division?: string; // e.g. "First Class with Distinction"
  certificate_doc_id?: string; // Link to faculty_documents
  is_highest_degree: boolean;
  created_at: string;
  updated_at?: string;
}

// ─── 3. PRIOR & EXTERNAL EXPERIENCE RECORDS ────────────────────────
export interface FacultyExperience {
  id: string;
  faculty_id: string; // References FacultyMasterRecord.id
  organization: string; // University, Institute or Company
  designation: string;
  experience_type: 'Teaching' | 'Industry' | 'Research';
  from_date: string; // YYYY-MM-DD
  to_date?: string; // YYYY-MM-DD
  years: number;
  roles_responsibilities?: string;
  document_id?: string; // Link to faculty_documents (Relieving / Experience letter)
  created_at: string;
}

// ─── 4. APPOINTMENT & PROMOTION PROGRESSION ────────────────────────
export interface FacultyAppointment {
  id: string;
  faculty_id: string; // References FacultyMasterRecord.id
  designation: string;
  cadre: 'Professor' | 'Associate Professor' | 'Assistant Professor' | 'Lecturer' | 'Adjunct Faculty';
  order_no?: string; // Appointment / Promotion order number
  order_date?: string; // YYYY-MM-DD
  effective_date: string; // YYYY-MM-DD
  nature_of_association: NatureOfAssociation;
  pay_scale_or_level?: string; // e.g. "Level 13A (131400-217100)"
  document_id?: string; // Link to faculty_documents (Appointment Order)
  is_current: boolean;
  created_at: string;
}

// ─── 5. SUPPORTING DOCUMENT VAULT (REUSABLE ACROSS C1–C9) ───────────
export interface FacultyDocument {
  id: string;
  faculty_id: string;
  document_title: string;
  document_type:
    | 'Joining Order'
    | 'Degree Certificate'
    | 'Promotion Order'
    | 'PAN Card'
    | 'Service Book'
    | 'Publication Proof'
    | 'FDP Certificate'
    | 'Patent Grant'
    | 'Course File'
    | 'Mentoring Record'
    | 'Lab Incharge Order'
    | 'Audit Action Proof'
    | 'Governance Appointment'
    | 'Other';
  file_url: string;
  file_size?: number; // In bytes
  mime_type?: string;
  academic_year: string; // e.g. "2023-24"
  is_verified: boolean;
  verified_by?: string;
  verified_at?: string;
  tags: string[];
  reusable_criteria: NBACriterionCode[]; // Criteria where this document can be cited
  created_at: string;
}

// ─── 6. RESEARCH, PATENTS, FDPS & CONTRIBUTIONS ─────────────────────
export interface FacultyContribution {
  id: string;
  faculty_id: string;
  category:
    | 'Journal (SCI/Scopus)'
    | 'Conference'
    | 'Book / Chapter'
    | 'Patent'
    | 'Sponsored Research'
    | 'Consultancy'
    | 'FDP Attended'
    | 'FDP Organized'
    | 'Seed Money'
    | 'Award / Honor';
  title: string;
  description?: string;
  role?: string; // Principal Investigator, First Author, Coordinator, Co-PI
  academic_year: string;
  event_or_publication_date?: string;
  indexing_or_agency?: string; // e.g. "IEEE Xplore / Scopus", "DST-SERB"
  sanctioned_amount_inr?: number;
  document_id?: string;
  status: 'Approved' | 'Pending' | 'Draft';
  created_at: string;
}

// ─── 7. CRITERION MAPPING (MANY-TO-MANY FACULTY <-> C1–C9) ─────────
export interface FacultyCriterionMapping {
  id: string;
  faculty_id: string;
  criterion_code: NBACriterionCode; // C1 to C9
  sub_criterion?: string; // e.g. "1.1", "2.2", "4.1", "5.1", "6.2", "7.1", "8.2", "9.1"
  academic_year: string; // e.g. "2023-24"
  role_title: string; // e.g. "Curriculum Reviewer", "Course Instructor", "Student Mentor"
  responsibility_scope: 'Lead' | 'Coordinator' | 'Member' | 'Evaluator';
  mapping_type: 'automatic' | 'manual';
  sync_trigger?: string; // e.g. "auto_course_allocation", "auto_research_grant", "manual_assignment"
  status: 'active' | 'archived';
  created_at: string;
  updated_at: string;
}

// Backward-compatible alias
export type FacultyCriterionLink = FacultyCriterionMapping;

// ─── 8. CRITERION EVIDENCE MAPPING (CROSS-CRITERIA EVIDENCE CITATIONS)
export interface CriterionEvidenceMapping {
  id: string;
  faculty_id: string;
  criterion_code: NBACriterionCode;
  sub_criterion?: string;
  academic_year: string;
  document_id: string; // References FacultyDocument.id
  evidence_tag: string; // e.g. "Table 5A Master Verification", "Mentoring Log Sample"
  verification_status: 'verified' | 'pending' | 'flagged' | 'rejected';
  verified_by?: string;
  verified_at?: string;
  remarks?: string;
  created_at: string;
}

// ─── 9. FACULTY ACTIVITY RECORDS ───────────────────────────────────
export interface FacultyActivityRecord {
  id: string;
  faculty_id: string;
  criterion_code: NBACriterionCode;
  activity_type: string; // "BOS Meeting", "Pedagogical Delivery", "CO Assessment", etc.
  activity_title: string;
  description?: string;
  date_conducted: string;
  academic_year: string;
  impact_metrics?: string; // e.g. "64 students benefited", "5 COs evaluated"
  outcome?: string;
  document_id?: string;
  created_at: string;
}

// ─── MISSING INFORMATION & EVIDENCE ALERT MODEL ─────────────────────
export interface MissingEvidenceAlert {
  id: string;
  faculty_id: string;
  faculty_name: string;
  faculty_code: string;
  criterion_code: NBACriterionCode;
  severity: 'critical' | 'warning' | 'info';
  title: string;
  description: string;
  action_type:
    | 'missing_pan'
    | 'missing_degree_proof'
    | 'missing_course_file'
    | 'missing_mentoring'
    | 'missing_fdp'
    | 'missing_lab_order'
    | 'missing_audit'
    | 'missing_governance'
    | 'unlinked_faculty';
}

// ─── NBA CRITERIA METADATA (GAPC V4.0 TIER-II C1 THROUGH C9) ─────────
export const NBA_CRITERIA_METADATA: Record<
  NBACriterionCode,
  {
    code: NBACriterionCode;
    title: string;
    route: string;
    maxMarks: number;
    facultyRoleTypes: string[];
    description: string;
    keySubcriteria: string[];
    requiredEvidenceTypes: string[];
  }
> = {
  C1: {
    code: 'C1',
    title: 'Curriculum Development',
    route: '/criteria',
    maxMarks: 100,
    facultyRoleTypes: [
      'Board of Studies (BOS) Member',
      'Department Advisory Committee (DAC) Member',
      'Program Assessment Committee (PAC) Member',
      'Curriculum Design & Syllabi Revision In-Charge',
      'Stakeholder Feedback Analysis Coordinator',
    ],
    description:
      'Faculty leadership in curriculum design, alignment with PEOs/POs, stakeholder consultations, and industry-oriented syllabus revisions.',
    keySubcriteria: ['1.1 State Vision, Mission & PEOs', '1.2 Governing Process & Stakeholders', '1.3 Curriculum Structure & Updation'],
    requiredEvidenceTypes: ['Curriculum Revision Minutes', 'BOS Resolution', 'Stakeholder Survey Feedback'],
  },
  C2: {
    code: 'C2',
    title: 'Teaching & Learning',
    route: '/courses',
    maxMarks: 120,
    facultyRoleTypes: [
      'Course Instructor / Teaching Faculty',
      'Pedagogical Innovation / ICT In-charge',
      'LMS & Blended Learning Contributor',
      'Flipped Classroom & Project-Based Learning Lead',
      'Industrial Visit / Guest Lecture Coordinator',
    ],
    description:
      'Faculty instructional delivery, innovative teaching-learning methodologies, ICT/LMS utilization, and active pedagogical interventions.',
    keySubcriteria: ['2.1 Pedagogical Initiatives & ICT', '2.2 Course Delivery & Lesson Plans', '2.3 Experiential & Collaborative Learning'],
    requiredEvidenceTypes: ['Course File', 'Pedagogy Innovation Log', 'LMS Usage Analytics'],
  },
  C3: {
    code: 'C3',
    title: 'Assessment Activities',
    route: '/obe',
    maxMarks: 120,
    facultyRoleTypes: [
      'Course Coordinator (CO Formulation & Rubrics)',
      'Direct Attainment (CIE & SEE) Evaluator',
      'Question Paper Setter & Bloom’s Taxonomy Moderator',
      'CO-PO / CO-PSO Articulation Matrix Assessor',
      'Indirect Survey & Exit Survey Evaluator',
    ],
    description:
      'Faculty ownership of course outcome assessment, CIE/SEE question paper moderation, rubrics-based evaluation, and attainment computations.',
    keySubcriteria: ['3.1 CO Formulation & Mapping', '3.2 Internal CIE Assessment & Rubrics', '3.3 Direct & Indirect Attainment Calculation'],
    requiredEvidenceTypes: ['CO-PO Attainment Sheet', 'CIE Question Paper with Bloom Levels', 'Evaluation Rubrics'],
  },
  C4: {
    code: 'C4',
    title: 'Student Performance & Mentoring',
    route: '/criterion4',
    maxMarks: 150,
    facultyRoleTypes: [
      'Faculty Proctor / Student Mentor',
      'Final Year Capstone Project Guide',
      'Student Research Publication Mentor',
      'Professional Society (IEEE/ACM/CSI) Branch Counselor',
      'Student Hackathon & Competition Coach',
    ],
    description:
      'Systematic faculty-student proctoring, academic counselling, capstone project supervision, student publication guidance, and technical chapters.',
    keySubcriteria: ['4.1 Mentoring & Proctoring System', '4.2 Capstone Project Guidance & Rubrics', '4.3 Professional Activities & Competitions'],
    requiredEvidenceTypes: ['Mentoring Record Log', 'Project Review Evaluation Sheet', 'Student Publication Proof'],
  },
  C5: {
    code: 'C5',
    title: 'Faculty Information',
    route: '/criterion5',
    maxMarks: 200,
    facultyRoleTypes: [
      'NBA Table 5A Listed Faculty',
      'Department HOD / Academic Head',
      'Cadre Ratio Contributor (Prof / Assoc / Asst)',
      'Faculty Qualification Index (Ph.D) Holder',
      'Faculty Retention Benchmark Contributor',
    ],
    description:
      'Official Table 5A Master, Student-Faculty Ratio (SFR 1:15 or 1:20), Cadre Proportion (1:2:6), Faculty Qualification Index (FQI), and Faculty Retention.',
    keySubcriteria: ['5.1 Student-Faculty Ratio (SFR)', '5.2 Cadre Proportion', '5.3 Faculty Qualification (FQI)', '5.4 Faculty Retention Rate'],
    requiredEvidenceTypes: ['Joining Order', 'Highest Degree Certificate', 'Table 5A Official Master Record', 'Promotion Order'],
  },
  C6: {
    code: 'C6',
    title: 'Research, Publications, FDPs & Contributions',
    route: '/criterion6',
    maxMarks: 100,
    facultyRoleTypes: [
      'Sponsored Research Project Principal Investigator (PI)',
      'Scopus / Web of Science Journal Author',
      'FDP / STTP / Workshop Participant / Organizer',
      'Patent Grantee / Intellectual Property Creator',
      'Consultancy & Corporate Training Lead',
    ],
    description:
      'Faculty scholarly outputs: indexed research publications, sponsored R&D grants, patents, consultancy revenue, and faculty development programs.',
    keySubcriteria: ['6.1 Research Publications (Journals & Conferences)', '6.2 Sponsored R&D Grants', '6.3 Consultancy & Patents', '6.4 FDP / STTP Programs'],
    requiredEvidenceTypes: ['Publication First Page Proof', 'Sanction Letter from Funding Agency', 'Patent Grant / Filing Proof', 'FDP Certificate'],
  },
  C7: {
    code: 'C7',
    title: 'Facilities & Technical Support',
    route: '/criterion6',
    maxMarks: 80,
    facultyRoleTypes: [
      'Laboratory In-Charge / Faculty Lab Head',
      'Computing Infrastructure & Network In-Charge',
      'Lab Safety & Equipment Maintenance Officer',
      'Modern Tool & Software License Custodian',
      'Equipment Procurement Committee Member',
    ],
    description:
      'Faculty stewardship of laboratory facilities, technical support staff supervision, maintenance logs, modern software tools, and safety protocols.',
    keySubcriteria: ['7.1 Laboratory Maintenance & In-Charge Oversight', '7.2 Computing Facilities & Software', '7.3 Safety Measures & Standard Operating Procedures'],
    requiredEvidenceTypes: ['Lab Incharge Order', 'Equipment Stock Register', 'Safety & Maintenance Log'],
  },
  C8: {
    code: 'C8',
    title: 'Continuous Improvement',
    route: '/criteria',
    maxMarks: 50,
    facultyRoleTypes: [
      'Internal Academic Audit Committee Member',
      'NBA Compliance & Remedial Action Lead',
      'Course Outcome Gap Action Plan Implementer',
      'Slow Learners Remedial Class In-Charge',
      'Exit Survey Action Taken Report (ATR) Lead',
    ],
    description:
      'Continuous quality enhancement through periodic academic audits, attainment gap identification, corrective actions, and OBE feedback loops.',
    keySubcriteria: ['8.1 Academic Audit & Gap Analysis', '8.2 Corrective Action Implementation', '8.3 Attainment Trend Improvement'],
    requiredEvidenceTypes: ['Academic Audit Report', 'Remedial Class Attendance & Outcome', 'Action Taken Report (ATR)'],
  },
  C9: {
    code: 'C9',
    title: 'Student Support & Governance',
    route: '/criteria',
    maxMarks: 50,
    facultyRoleTypes: [
      'Grievance Redressal Cell Member',
      'Internal Complaints / Anti-Ragging Committee Member',
      'Training & Placement Coordinator',
      'Career Guidance & Competitive Exam Mentor',
      'Institutional Governance & Accreditation Team Lead',
    ],
    description:
      'Faculty participation in statutory and welfare committees, anti-ragging measures, grievance mechanisms, career placement, and institutional governance.',
    keySubcriteria: ['9.1 Student Welfare & Grievance Redressal', '9.2 Career Guidance & Placement Support', '9.3 Institutional Committees & Governance'],
    requiredEvidenceTypes: ['Committee Constitution Order', 'Meeting Minutes & Disposals', 'Placement Support Record'],
  },
};

// ─── HELPER FUNCTIONS ───────────────────────────────────────────────

/**
 * Calculates experience in current institute in completed years and months
 */
export function calculateInstituteExperience(
  joiningDateStr: string,
  asOfDateStr?: string
): { years: number; months: number; totalYearsDecimal: number; display: string } {
  if (!joiningDateStr) {
    return { years: 0, months: 0, totalYearsDecimal: 0, display: '0 Yrs' };
  }

  const joinDate = new Date(joiningDateStr);
  if (isNaN(joinDate.getTime())) {
    return { years: 0, months: 0, totalYearsDecimal: 0, display: 'Invalid Date' };
  }

  const asOfDate = asOfDateStr ? new Date(asOfDateStr) : new Date();
  let years = asOfDate.getFullYear() - joinDate.getFullYear();
  let months = asOfDate.getMonth() - joinDate.getMonth();

  if (asOfDate.getDate() < joinDate.getDate()) {
    months--;
  }

  if (months < 0) {
    years--;
    months += 12;
  }

  years = Math.max(0, years);
  months = Math.max(0, months);

  const totalYearsDecimal = Number((years + months / 12).toFixed(1));
  const display = `${years} Yrs${months > 0 ? ` ${months} Mos` : ''}`;

  return { years, months, totalYearsDecimal, display };
}

/**
 * Masks PAN Number to protect sensitive personally identifiable information.
 * Example: 'ABCDE1234F' -> 'ABCDE••••F'
 */
export function maskPan(pan?: string): string {
  if (!pan) return '—';
  const clean = pan.trim().toUpperCase();
  if (clean.length !== 10) return clean;
  return `${clean.slice(0, 5)}••••${clean.slice(9)}`;
}

/**
 * Generates an institutional Faculty ID formatted as FAC-YYYY-NNN
 */
export function generateUniqueFacultyId(existingRecords: { faculty_id?: string; employee_id?: string }[]): string {
  const currentYear = new Date().getFullYear();
  const prefix = `FAC-${currentYear}-`;
  let maxSeq = 0;

  existingRecords.forEach((r) => {
    const fid = r.faculty_id || r.employee_id || '';
    if (fid.startsWith(prefix)) {
      const seqStr = fid.replace(prefix, '');
      const seq = parseInt(seqStr, 10);
      if (!isNaN(seq) && seq > maxSeq) {
        maxSeq = seq;
      }
    }
  });

  const nextSeq = String(maxSeq + 1).padStart(3, '0');
  return `${prefix}${nextSeq}`;
}

/**
 * Validates a faculty record for duplicate prevention and required fields
 */
export function validateFacultyMasterRecord(
  record: Partial<FacultyMasterRecord>,
  existingRecords: FacultyMasterRecord[],
  currentRecordId?: string
): { isValid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!record.name?.trim()) errors.push('Faculty Name is required.');
  if (!record.email?.trim()) errors.push('Institutional Email is required.');
  if (!record.faculty_id?.trim()) errors.push('Unique Faculty ID is required.');
  if (!record.joining_date_institute) errors.push('Date of Joining in Institution is required.');
  if (!record.highest_degree?.trim()) errors.push('Highest Academic Degree is required.');
  if (!record.university?.trim()) errors.push('University is required.');
  if (!record.present_designation?.trim()) errors.push('Present Designation is required.');

  // PAN Format validation if provided
  if (record.pan_no && record.pan_no.trim() !== '') {
    const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
    if (!panRegex.test(record.pan_no.trim().toUpperCase())) {
      errors.push('PAN Number must be in valid 10-character Indian PAN format (e.g. ABCDE1234F).');
    }
  }

  // Duplicate checks against other faculty records
  const checkList = existingRecords.filter((r) => r.id !== currentRecordId);

  // Check unique Faculty ID
  const fid = record.faculty_id?.trim().toLowerCase();
  if (fid && checkList.some((r) => (r.faculty_id || r.employee_id || '').toLowerCase() === fid)) {
    errors.push(`Duplicate Faculty ID: "${record.faculty_id}" is already assigned to another faculty member.`);
  }

  // Check unique Email
  const email = record.email?.trim().toLowerCase();
  if (email && checkList.some((r) => r.email.toLowerCase() === email)) {
    errors.push(`Duplicate Email: "${record.email}" is already registered.`);
  }

  // Check unique PAN if present
  const pan = record.pan_no?.trim().toUpperCase();
  if (pan && checkList.some((r) => r.pan_no && r.pan_no.trim().toUpperCase() === pan)) {
    errors.push(`Duplicate PAN: "${pan}" is already associated with another faculty member.`);
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Analyzes faculty records, qualifications, appointments, and documents to produce missing evidence alerts
 */
export function computeFacultyComplianceAlerts(
  facultyList: FacultyMasterRecord[],
  qualifications: FacultyQualification[],
  documents: FacultyDocument[],
  mappings: FacultyCriterionMapping[]
): MissingEvidenceAlert[] {
  const alerts: MissingEvidenceAlert[] = [];

  facultyList.forEach((fac) => {
    const facCode = fac.faculty_id || fac.employee_id || 'FAC-N/A';
    const facDocs = documents.filter((d) => d.faculty_id === fac.id);
    const facMappings = mappings.filter((m) => m.faculty_id === fac.id);

    // 1. Missing PAN check (Criterion 5)
    if (!fac.pan_no || fac.pan_no.trim().length !== 10) {
      alerts.push({
        id: `alert-pan-${fac.id}`,
        faculty_id: fac.id,
        faculty_name: fac.name,
        faculty_code: facCode,
        criterion_code: 'C5',
        severity: 'critical',
        title: 'Missing PAN Number for Table 5A',
        description: `${fac.name} does not have a verified 10-character PAN number registered. Required for NBA Table 5A compliance.`,
        action_type: 'missing_pan',
      });
    }

    // 2. Missing Highest Degree Certificate (Criterion 5)
    const hasDegreeProof = facDocs.some(
      (d) => d.document_type === 'Degree Certificate' || d.reusable_criteria.includes('C5')
    );
    if (!hasDegreeProof) {
      alerts.push({
        id: `alert-degree-${fac.id}`,
        faculty_id: fac.id,
        faculty_name: fac.name,
        faculty_code: facCode,
        criterion_code: 'C5',
        severity: 'warning',
        title: 'Missing Highest Degree Certificate Proof',
        description: `Supporting document for highest qualification (${fac.highest_degree}) is not uploaded for ${fac.name}.`,
        action_type: 'missing_degree_proof',
      });
    }

    // 3. Unlinked Criteria check
    const mappedCriteria = new Set(facMappings.map((m) => m.criterion_code));
    if (!mappedCriteria.has('C2')) {
      alerts.push({
        id: `alert-c2-${fac.id}`,
        faculty_id: fac.id,
        faculty_name: fac.name,
        faculty_code: facCode,
        criterion_code: 'C2',
        severity: 'info',
        title: 'No Teaching & Learning (C2) Course Allocation',
        description: `${fac.name} is active but has no teaching course allocation or ICT pedagogical assignment recorded under Criterion 2.`,
        action_type: 'missing_course_file',
      });
    }

    if (!mappedCriteria.has('C4')) {
      alerts.push({
        id: `alert-c4-${fac.id}`,
        faculty_id: fac.id,
        faculty_name: fac.name,
        faculty_code: facCode,
        criterion_code: 'C4',
        severity: 'info',
        title: 'No Student Mentoring / Proctoring Role (C4)',
        description: `${fac.name} is not assigned as a student mentor or capstone project advisor in Criterion 4.`,
        action_type: 'missing_mentoring',
      });
    }

    // 4. Research Faculty without C6 publication or FDP
    if (fac.present_designation.toLowerCase().includes('professor') && !mappedCriteria.has('C6')) {
      alerts.push({
        id: `alert-c6-${fac.id}`,
        faculty_id: fac.id,
        faculty_name: fac.name,
        faculty_code: facCode,
        criterion_code: 'C6',
        severity: 'warning',
        title: 'Senior Faculty Lacks C6 Research/FDP Mapping',
        description: `Senior faculty (${fac.present_designation}) ${fac.name} has no sponsored project, research publication, or FDP mapped under Criterion 6.`,
        action_type: 'missing_fdp',
      });
    }
  });

  return alerts;
}
