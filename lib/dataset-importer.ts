// @ts-nocheck
/**
 * Authentic Institutional Dataset Import Engine for AccrediSaaS NBA Portal
 * Supports CSV, XLS, XLSX, and JSON files with header inspection, column mapping,
 * schema validation, duplicate detection, row-level errors, conflict resolution,
 * and audit trail logging.
 */

import * as XLSX from 'xlsx';
import {
  getStorageData,
  saveStorageData,
  saveImportAuditLog,
  getActiveInstitutionId,
  getSupabaseCollegeId,
  isSupabaseConfigured,
  type ImportAuditLog,
} from './storage';
import { supabase } from './supabase';
import { isValidNBACriterionCode } from './framework/gapc-v4-tier2';
import { fetchInstitutionRecords, recordDatabaseOperation } from './data/institution-data-service';
import { runAutomaticDataMapping } from './central-integration-engine';

export interface FieldDefinition {
  key: string;
  label: string;
  type: 'string' | 'number' | 'email' | 'date' | 'boolean' | 'enum';
  required: boolean;
  enumValues?: string[];
  description: string;
  aliases: string[];
}

export interface EntityImportSchema {
  id: string;
  title: string;
  storageTable: string;
  supabaseTable: string;
  conflictKey: string | string[];
  description: string;
  fields: FieldDefinition[];
  sampleData: Record<string, any>[];
}

export const IMPORT_SCHEMAS: Record<string, EntityImportSchema> = {
  faculty: {
    id: 'faculty',
    title: 'Faculty Master (NBA Table 5A)',
    storageTable: 'faculty',
    supabaseTable: 'faculty_master',
    conflictKey: 'email',
    description: 'Central Faculty Master records conforming to NBA Table No. 5A: Faculty Details.',
    fields: [
      { key: 'name', label: 'Faculty Name', type: 'string', required: true, description: 'Full name of the faculty member', aliases: ['name', 'faculty_name', 'full_name', 'name_of_the_faculty', 'professor_name'] },
      { key: 'email', label: 'Email Address', type: 'email', required: true, description: 'Official institutional email', aliases: ['email', 'faculty_email', 'mail', 'email_id', 'email_address'] },
      { key: 'pan_no', label: 'PAN No.', type: 'string', required: false, description: 'Permanent Account Number (stored securely)', aliases: ['pan_no', 'pan', 'pan_number', 'pan_card'] },
      { key: 'apaar_id', label: 'APAAR Faculty ID', type: 'string', required: false, description: 'Optional APAAR ID', aliases: ['apaar_id', 'apaar', 'apaar_faculty_id', 'faculty_id'] },
      { key: 'highest_degree', label: 'Highest Degree', type: 'string', required: true, description: 'Ph.D., M.Tech., M.E., etc.', aliases: ['highest_degree', 'qualification', 'degree'] },
      { key: 'university', label: 'University', type: 'string', required: false, description: 'University where highest degree was earned', aliases: ['university', 'univ', 'awarding_university', 'institution_degree'] },
      { key: 'specialization', label: 'Area of Specialization', type: 'string', required: false, description: 'Research domain / primary subject', aliases: ['specialization', 'domain', 'area_of_specialization', 'research_area'] },
      { key: 'joining_date_institute', label: 'Date of Joining in this Institution', type: 'date', required: false, description: 'YYYY-MM-DD or institutional date', aliases: ['joining_date_institute', 'joining_date', 'date_of_joining_in_this_institution', 'doj_institute', 'date_of_joining', 'doj'] },
      { key: 'joining_date_department', label: 'Date of Joining in the Department', type: 'date', required: false, description: 'Optional date for transfers', aliases: ['joining_date_department', 'doj_dept', 'date_of_joining_in_the_department'] },
      { key: 'designation_joining', label: 'Designation at Time of Joining', type: 'string', required: false, description: 'Lecturer, Assistant Professor, etc.', aliases: ['designation_joining', 'designation_at_time_of_joining', 'joining_designation'] },
      { key: 'present_designation', label: 'Present Designation', type: 'string', required: true, description: 'Professor, Associate Professor, Assistant Professor, HOD', aliases: ['present_designation', 'designation', 'role', 'post', 'current_designation', 'title'] },
      { key: 'date_designated_prof', label: 'Date Designated as Professor/Associate Professor', type: 'date', required: false, description: 'Promotion date', aliases: ['date_designated_prof', 'date_designated_as_professor_associate_professor', 'promotion_date'] },
      { key: 'nature_of_association', label: 'Nature of Association', type: 'string', required: false, description: 'Regular, Contract or Ad Hoc', aliases: ['nature_of_association', 'association_nature', 'association_type', 'nature'] },
      { key: 'contract_type', label: 'Contractual Employment Type', type: 'string', required: false, description: 'Full-time, part-time or hourly', aliases: ['contract_type', 'contractual_employment_type', 'contractual_type'] },
      { key: 'currently_associated', label: 'Currently Associated (Yes/No)', type: 'string', required: false, description: 'Yes or No', aliases: ['currently_associated', 'is_active', 'active', 'currently_working'] },
      { key: 'date_of_leaving', label: 'Date of Leaving', type: 'date', required: false, description: 'Required if no longer associated', aliases: ['date_of_leaving', 'leaving_date', 'relieving_date', 'dol'] },
      { key: 'department', label: 'Department', type: 'string', required: true, description: 'Department (e.g. Computer Science)', aliases: ['department', 'dept', 'branch'] },
      { key: 'employee_id', label: 'Employee ID', type: 'string', required: false, description: 'Unique staff identifier', aliases: ['employee_id', 'emp_id', 'staff_id', 'id'] },
      { key: 'phone', label: 'Phone Number', type: 'string', required: false, description: 'Contact phone number', aliases: ['phone', 'mobile', 'contact', 'phone_number'] },
      { key: 'publications', label: 'Publication Count', type: 'number', required: false, description: 'Total journal and conference papers', aliases: ['publications', 'papers', 'research_papers', 'pub_count'] },
      { key: 'patents', label: 'Patents Count', type: 'number', required: false, description: 'Granted or published patents', aliases: ['patents', 'patent_count'] },
      { key: 'projects', label: 'Funded Projects Count', type: 'number', required: false, description: 'Sponsored research projects', aliases: ['projects', 'funded_projects', 'research_projects'] },
    ],
    sampleData: [
      { name: 'Dr. Ramesh Kumar', email: 'ramesh.kumar@institution.edu.in', pan_no: 'ABCDE1234F', highest_degree: 'Ph.D in Computer Science', university: 'Visvesvaraya Technological University', specialization: 'Artificial Intelligence', joining_date_institute: '2016-08-01', designation_joining: 'Assistant Professor', present_designation: 'Professor', nature_of_association: 'Regular', currently_associated: 'Yes', department: 'Computer Science', employee_id: 'EMP-101' },
      { name: 'Prof. Ananya Sen', email: 'ananya.sen@institution.edu.in', pan_no: 'FGHIJ5678K', highest_degree: 'M.Tech in CSE', university: 'NIT Trichy', specialization: 'Data Engineering', joining_date_institute: '2020-09-15', designation_joining: 'Assistant Professor', present_designation: 'Assistant Professor', nature_of_association: 'Regular', currently_associated: 'Yes', department: 'Computer Science', employee_id: 'EMP-102' },
    ],
  },

  students: {
    id: 'students',
    title: 'Student Records',
    storageTable: 'students_portal',
    supabaseTable: 'c4_students',
    conflictKey: 'usn',
    description: 'Enrolled students, USNs, current semester, section, and academic performance.',
    fields: [
      { key: 'usn', label: 'USN / Registration Number', type: 'string', required: true, description: 'Unique Student Number', aliases: ['usn', 'roll_no', 'reg_no', 'student_id', 'admission_number'] },
      { key: 'name', label: 'Student Full Name', type: 'string', required: true, description: 'Official student name', aliases: ['name', 'student_name', 'full_name'] },
      { key: 'email', label: 'Email Address', type: 'email', required: false, description: 'Student email address', aliases: ['email', 'student_email', 'mail'] },
      { key: 'department', label: 'Department / Branch', type: 'string', required: true, description: 'e.g. Computer Science, Electronics', aliases: ['department', 'branch', 'dept'] },
      { key: 'batch_year', label: 'Admission Batch Year', type: 'number', required: true, description: 'Year of admission (e.g. 2021)', aliases: ['batch_year', 'batch', 'admission_year', 'year_of_admission'] },
      { key: 'semester', label: 'Current Semester', type: 'number', required: true, description: 'Semester number (1-8)', aliases: ['semester', 'sem', 'current_semester'] },
      { key: 'section', label: 'Section', type: 'string', required: false, description: 'Section A, B, C', aliases: ['section', 'sec'] },
      { key: 'gender', label: 'Gender', type: 'string', required: false, description: 'M, F, Other', aliases: ['gender', 'sex'] },
      { key: 'cgpa', label: 'Current CGPA', type: 'number', required: false, description: 'Cumulative GPA out of 10.0', aliases: ['cgpa', 'cpi', 'gpa'] },
      { key: 'sgpa', label: 'Latest SGPA', type: 'number', required: false, description: 'Semester GPA out of 10.0', aliases: ['sgpa', 'spi'] },
      { key: 'backlogs', label: 'Active Backlogs', type: 'number', required: false, description: 'Number of uncleared backlogs', aliases: ['backlogs', 'standing_arrears', 'arrears'] },
      { key: 'attendance', label: 'Attendance (%)', type: 'number', required: false, description: 'Average percentage', aliases: ['attendance', 'att_pct', 'attendance_percentage'] },
      { key: 'status', label: 'Enrolment Status', type: 'string', required: false, description: 'active, completed, detained, discontinued', aliases: ['status', 'enrolment_status'] },
    ],
    sampleData: [
      { usn: '1MS21CS001', name: 'Aarav Patel', email: 'aarav.p@institution.edu.in', department: 'Computer Science', batch_year: 2021, semester: 7, section: 'A', gender: 'M', cgpa: 8.75, sgpa: 8.9, backlogs: 0, attendance: 92, status: 'active' },
      { usn: '1MS21CS002', name: 'Divya Iyer', email: 'divya.i@institution.edu.in', department: 'Computer Science', batch_year: 2021, semester: 7, section: 'A', gender: 'F', cgpa: 9.15, sgpa: 9.3, backlogs: 0, attendance: 96, status: 'active' },
    ],
  },

  courses: {
    id: 'courses',
    title: 'Course Catalogue (Curriculum)',
    storageTable: 'curriculum_courses',
    supabaseTable: 'subjects',
    conflictKey: 'code',
    description: 'Curriculum courses, course codes, credits, hours, category, and semester mapping.',
    fields: [
      { key: 'code', label: 'Course Code', type: 'string', required: true, description: 'Official syllabus code (e.g. 21CS51)', aliases: ['code', 'course_code', 'subject_code', 'sub_code'] },
      { key: 'name', label: 'Course Title', type: 'string', required: true, description: 'Official course title', aliases: ['name', 'course_title', 'subject_name', 'title'] },
      { key: 'credits', label: 'Credits', type: 'number', required: true, description: 'Academic credits', aliases: ['credits', 'credit'] },
      { key: 'hours', label: 'Total Contact Hours', type: 'number', required: false, description: 'Semester teaching hours', aliases: ['hours', 'total_hours', 'contact_hours'] },
      { key: 'type', label: 'Course Type', type: 'string', required: false, description: 'core, elective, lab, project', aliases: ['type', 'course_type', 'subject_type'] },
      { key: 'category', label: 'NBA Category', type: 'string', required: false, description: 'BS, ES, HS, PC, PE, OE', aliases: ['category', 'nba_category', 'cat'] },
      { key: 'semester', label: 'Semester', type: 'number', required: true, description: 'Semester (1 to 8)', aliases: ['semester', 'sem'] },
      { key: 'branch', label: 'Department / Branch Code', type: 'string', required: true, description: 'cse, ece, me, eee, ai', aliases: ['branch', 'department', 'dept'] },
    ],
    sampleData: [
      { code: '21CS51', name: 'Software Engineering & Project Management', credits: 3, hours: 40, type: 'core', category: 'PC', semester: 5, branch: 'cse' },
      { code: '21CS52', name: 'Computer Networks', credits: 4, hours: 50, type: 'core', category: 'PC', semester: 5, branch: 'cse' },
    ],
  },

  marks: {
    id: 'marks',
    title: 'Student Marks & Assessment Results',
    storageTable: 'students_marks',
    supabaseTable: 'c4_academic_records',
    conflictKey: ['usn', 'subject_code', 'academicYear'],
    description: 'Internal (CIE) and Semester-End (SEE) marks for course outcome attainment calculation.',
    fields: [
      { key: 'usn', label: 'Student USN', type: 'string', required: true, description: 'Registered student USN', aliases: ['usn', 'roll_no', 'student_id'] },
      { key: 'name', label: 'Student Name', type: 'string', required: false, description: 'Student full name', aliases: ['name', 'student_name'] },
      { key: 'subject_code', label: 'Course Code', type: 'string', required: true, description: 'Course code assessed', aliases: ['subject_code', 'course_code', 'sub_code', 'code'] },
      { key: 'cie_marks', label: 'CIE Marks (Internal)', type: 'number', required: true, description: 'Continuous Internal Evaluation marks', aliases: ['cie_marks', 'cie', 'internal_marks', 'ia_marks'] },
      { key: 'see_marks', label: 'SEE Marks (External)', type: 'number', required: false, description: 'Semester End Examination marks', aliases: ['see_marks', 'see', 'external_marks', 'university_marks'] },
      { key: 'total_marks', label: 'Total Marks', type: 'number', required: false, description: 'Total combined marks', aliases: ['total_marks', 'total', 'tm'] },
      { key: 'semester', label: 'Semester', type: 'number', required: true, description: 'Semester number', aliases: ['semester', 'sem'] },
      { key: 'academicYear', label: 'Academic Year', type: 'string', required: true, description: 'e.g. 2023-24', aliases: ['academic_year', 'academicYear', 'ay'] },
      { key: 'grade', label: 'Grade Awarded', type: 'string', required: false, description: 'O, A+, A, B+, B, C, F', aliases: ['grade', 'letter_grade'] },
      { key: 'result', label: 'Result (P/F)', type: 'string', required: false, description: 'P (Pass) or F (Fail)', aliases: ['result', 'status'] },
    ],
    sampleData: [
      { usn: '1MS21CS001', name: 'Aarav Patel', subject_code: '21CS51', cie_marks: 46, see_marks: 82, total_marks: 128, semester: 5, academicYear: '2023-24', grade: 'A+', result: 'P' },
      { usn: '1MS21CS002', name: 'Divya Iyer', subject_code: '21CS51', cie_marks: 48, see_marks: 88, total_marks: 136, semester: 5, academicYear: '2023-24', grade: 'O', result: 'P' },
    ],
  },

  course_outcomes: {
    id: 'course_outcomes',
    title: 'Course Outcomes (CO Definitions)',
    storageTable: 'nba_obe_cos',
    supabaseTable: 'course_outcomes',
    conflictKey: 'code',
    description: 'Course Outcome definitions, Bloom levels, and target attainment thresholds.',
    fields: [
      { key: 'code', label: 'CO Code / Identifier', type: 'string', required: true, description: 'e.g. 21CS51-CO1', aliases: ['code', 'co_code', 'id'] },
      { key: 'course_code', label: 'Course Code', type: 'string', required: true, description: 'Associated course code', aliases: ['course_code', 'sub_code', 'subject'] },
      { key: 'number', label: 'CO Number', type: 'string', required: true, description: 'CO1, CO2, CO3, etc.', aliases: ['number', 'co_number', 'co'] },
      { key: 'description', label: 'CO Statement / Description', type: 'string', required: true, description: 'Clear action statement', aliases: ['description', 'statement', 'co_statement'] },
      { key: 'bloomsLevel', label: "Bloom's Taxonomy Level", type: 'string', required: false, description: 'Remember, Understand, Apply, Analyze, Evaluate, Create', aliases: ['bloomsLevel', 'blooms_level', 'level'] },
      { key: 'bloomsVerb', label: "Action Verb", type: 'string', required: false, description: 'e.g. Analyze, Design, Implement', aliases: ['bloomsVerb', 'action_verb', 'verb'] },
      { key: 'targetAttainment', label: 'Target Attainment (%)', type: 'number', required: false, description: 'Threshold percentage (default 70)', aliases: ['targetAttainment', 'target_attainment', 'target'] },
    ],
    sampleData: [
      { code: '21CS51-CO1', course_code: '21CS51', number: 'CO1', description: 'Understand software development life cycle methodologies and project requirements', bloomsLevel: 'Understand', bloomsVerb: 'Explain', targetAttainment: 70 },
      { code: '21CS51-CO2', course_code: '21CS51', number: 'CO2', description: 'Design modular software architecture using standard modeling diagrams', bloomsLevel: 'Create', bloomsVerb: 'Design', targetAttainment: 70 },
    ],
  },

  po_pso: {
    id: 'po_pso',
    title: 'PO & PSO Definitions',
    storageTable: 'nba_obe_pos',
    supabaseTable: 'program_outcomes',
    conflictKey: 'code',
    description: 'Program Outcomes (PO1 to PO12) and Program Specific Outcomes (PSO1 to PSO3).',
    fields: [
      { key: 'code', label: 'Outcome Code', type: 'string', required: true, description: 'PO1 to PO12 or PSO1 to PSO3', aliases: ['code', 'po_code', 'pso_code', 'number'] },
      { key: 'title', label: 'Outcome Title', type: 'string', required: true, description: 'Brief outcome title', aliases: ['title', 'name'] },
      { key: 'description', label: 'Outcome Description', type: 'string', required: true, description: 'Full NBA graduate attribute description', aliases: ['description', 'statement'] },
      { key: 'targetAttainment', label: 'Target Attainment (%)', type: 'number', required: false, description: 'Benchmark percentage (usually 70%)', aliases: ['targetAttainment', 'target'] },
      { key: 'bloomsLevel', label: "Bloom's Level", type: 'string', required: false, description: 'Apply, Analyze, Create, etc.', aliases: ['bloomsLevel', 'blooms_level'] },
    ],
    sampleData: [
      { code: 'PO1', title: 'Engineering Knowledge', description: 'Apply the knowledge of mathematics, science, engineering fundamentals, and an engineering specialization for the solution of complex engineering problems', targetAttainment: 70, bloomsLevel: 'Apply' },
      { code: 'PSO1', title: 'Software Systems', description: 'Design and implement robust enterprise software applications using modern architectural paradigms', targetAttainment: 75, bloomsLevel: 'Create' },
    ],
  },

  batch_metrics: {
    id: 'batch_metrics',
    title: 'Batch Enrolment & Graduation Metrics (Criterion 4)',
    storageTable: 'c4_batch_metrics',
    supabaseTable: 'c4_batch_metrics',
    conflictKey: ['academic_year', 'batch_year'],
    description: 'Official admission, lateral entry, graduation without backlogs, and placement numbers for NBA SAR.',
    fields: [
      { key: 'academic_year', label: 'Academic Assessment Year', type: 'string', required: true, description: 'CAY, CAYm1, CAYm2 (e.g. 2023-24)', aliases: ['academic_year', 'ay', 'assessment_year'] },
      { key: 'batch_year', label: 'Batch Entry Year', type: 'number', required: true, description: 'Admission year (e.g. 2020)', aliases: ['batch_year', 'admission_year', 'batch'] },
      { key: 'sanctioned_seats', label: 'Sanctioned Intake (N)', type: 'number', required: true, description: 'Approved AICTE intake', aliases: ['sanctioned_seats', 'sanctioned_intake', 'n'] },
      { key: 'admitted_students', label: 'Admitted First Year (N1)', type: 'number', required: true, description: 'Regular admissions', aliases: ['admitted_students', 'admitted_n1', 'n1'] },
      { key: 'lateral_entry', label: 'Lateral Entry Second Year (N2)', type: 'number', required: false, description: 'Diploma lateral admissions', aliases: ['lateral_entry', 'lateral_n2', 'n2'] },
      { key: 'graduated_without_backlog', label: 'Graduated in 4 Years without Backlogs', type: 'number', required: true, description: 'Students completing with no backlogs', aliases: ['graduated_without_backlog', 'grad_no_backlog'] },
      { key: 'graduated_within_duration', label: 'Graduated in 4 Years with Backlogs Cleared', type: 'number', required: true, description: 'Students graduating within stipulated period', aliases: ['graduated_within_duration', 'grad_with_backlog'] },
      { key: 'students_placed', label: 'Students Placed', type: 'number', required: false, description: 'Campus & off-campus placement count', aliases: ['students_placed', 'placed_count'] },
      { key: 'students_higher_studies', label: 'Students in Higher Studies', type: 'number', required: false, description: 'Admitted to M.Tech, MS, MBA', aliases: ['students_higher_studies', 'higher_studies'] },
      { key: 'students_entrepreneur', label: 'Graduates Turned Entrepreneurs', type: 'number', required: false, description: 'Registered ventures', aliases: ['students_entrepreneur', 'entrepreneurs'] },
    ],
    sampleData: [
      { academic_year: '2023-24', batch_year: 2020, sanctioned_seats: 120, admitted_students: 118, lateral_entry: 6, graduated_without_backlog: 98, graduated_within_duration: 112, students_placed: 92, students_higher_studies: 12, students_entrepreneur: 3 },
    ],
  },

  laboratories: {
    id: 'laboratories',
    title: 'Laboratories & Equipment Records (Criterion 7)',
    storageTable: 'c6_laboratories',
    supabaseTable: 'c6_laboratories',
    conflictKey: 'lab_name',
    description: 'Laboratory facilities, floor area, major equipment, investment, and safety compliance.',
    fields: [
      { key: 'lab_name', label: 'Laboratory Name', type: 'string', required: true, description: 'Official laboratory name', aliases: ['lab_name', 'name', 'laboratory_name'] },
      { key: 'lab_code', label: 'Lab Room / Code', type: 'string', required: false, description: 'Room number or lab identifier', aliases: ['lab_code', 'room_no', 'room_number'] },
      { key: 'department', label: 'Department', type: 'string', required: true, description: 'Owning academic department', aliases: ['department', 'dept', 'branch'] },
      { key: 'floor_area_sqm', label: 'Floor Area (Sq. Meters)', type: 'number', required: false, description: 'Area in square meters', aliases: ['floor_area_sqm', 'area_sqm', 'carpet_area'] },
      { key: 'capacity', label: 'Student Working Capacity', type: 'number', required: true, description: 'Number of student workstations', aliases: ['capacity', 'student_capacity', 'workstations'] },
      { key: 'lab_in_charge', label: 'Faculty Lab In-Charge', type: 'string', required: false, description: 'Name of responsible faculty member', aliases: ['lab_in_charge', 'faculty_in_charge', 'incharge'] },
      { key: 'academic_year', label: 'Academic Year', type: 'string', required: false, description: 'e.g. 2023-24', aliases: ['academic_year', 'ay'] },
    ],
    sampleData: [
      { lab_name: 'Advanced Computing & Cloud Lab', lab_code: 'CS-LAB-301', department: 'Computer Science', floor_area_sqm: 110, capacity: 40, lab_in_charge: 'Dr. Anand V. Kulkarni', academic_year: '2023-24' },
      { lab_name: 'Data Systems & AI Laboratory', lab_code: 'CS-LAB-302', department: 'Computer Science', floor_area_sqm: 95, capacity: 35, lab_in_charge: 'Dr. Meenakshi Sundaram', academic_year: '2023-24' },
    ],
  },

  evidence: {
    id: 'evidence',
    title: 'Evidence Metadata & Documents',
    storageTable: 'document_files',
    supabaseTable: 'evidence_repository',
    conflictKey: 'name',
    description: 'Metadata for genuine uploaded institutional evidence documents supporting NBA criteria.',
    fields: [
      { key: 'name', label: 'File / Document Name', type: 'string', required: true, description: 'File name (e.g. BoS_Minutes_2023.pdf)', aliases: ['name', 'file_name', 'document_name', 'title'] },
      { key: 'criterion', label: 'NBA Criterion Code', type: 'string', required: true, description: 'C1, C2, C3, C4, C5, C6, C7, C8, C9', aliases: ['criterion', 'criterion_code', 'criterion_section'] },
      { key: 'category', label: 'Evidence Category', type: 'string', required: false, description: 'Policy, Minutes, SyllabusCopy, ResultSheet, Certificate, LabPhoto', aliases: ['category', 'document_type', 'type'] },
      { key: 'uploadedBy', label: 'Uploaded By / In-Charge', type: 'string', required: false, description: 'Authorized faculty or coordinator name', aliases: ['uploadedBy', 'uploaded_by', 'author'] },
      { key: 'modified', label: 'Document Date', type: 'date', required: false, description: 'Date of document (YYYY-MM-DD)', aliases: ['modified', 'date', 'document_date'] },
      { key: 'status', label: 'Verification Status', type: 'string', required: false, description: 'verified, pending, rejected', aliases: ['status', 'verification_status'] },
    ],
    sampleData: [
      { name: 'Board_of_Studies_Minutes_2023.pdf', criterion: 'C1', category: 'Minutes', uploadedBy: 'NBA Program Coordinator', modified: '2023-08-10', status: 'verified' },
      { name: 'Consolidated_CIE_Marksheet_Sem5.xlsx', criterion: 'C4', category: 'ResultSheet', uploadedBy: 'HOD CSE', modified: '2024-01-15', status: 'verified' },
    ],
  },
};

/**
 * Parses raw uploaded file buffer into structured rows
 */
export async function parseUploadedFile(file: File): Promise<{
  headers: string[];
  rows: Record<string, any>[];
  fileName: string;
  fileFormat: string;
}> {
  const extension = file.name.split('.').pop()?.toLowerCase() || '';

  if (extension === 'json') {
    const text = await file.text();
    const parsed = JSON.parse(text);
    const rows = Array.isArray(parsed) ? parsed : [parsed];
    const headers = rows.length > 0 ? Object.keys(rows[0]) : [];
    return { headers, rows, fileName: file.name, fileFormat: 'json' };
  }

  // Parse Excel (.xlsx, .xls) and CSV using SheetJS
  const arrayBuffer = await file.arrayBuffer();
  const workbook = XLSX.read(arrayBuffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[firstSheetName];

  // Convert to JSON with raw header row
  const rawJson: any[] = XLSX.utils.sheet_to_json(worksheet, { defval: '' });
  const headers: string[] = rawJson.length > 0 ? Object.keys(rawJson[0]) : [];

  return {
    headers,
    rows: rawJson,
    fileName: file.name,
    fileFormat: extension || 'xlsx',
  };
}

/**
 * Suggests default column mapping based on field aliases
 */
export function suggestColumnMapping(
  headers: string[],
  schema: EntityImportSchema
): Record<string, string> {
  const mapping: Record<string, string> = {};

  for (const field of schema.fields) {
    // 1. Exact match on field.key
    let matchedHeader = headers.find((h) => h.toLowerCase().trim() === field.key.toLowerCase());

    // 2. Exact match on aliases
    if (!matchedHeader) {
      matchedHeader = headers.find((h) => {
        const cleanH = h.toLowerCase().trim().replace(/[^a-z0-9]/g, '');
        return field.aliases.some((alias) => {
          const cleanAlias = alias.toLowerCase().replace(/[^a-z0-9]/g, '');
          return cleanH === cleanAlias;
        });
      });
    }

    // 3. Partial substring match
    if (!matchedHeader) {
      matchedHeader = headers.find((h) => {
        const cleanH = h.toLowerCase().trim();
        return field.aliases.some((alias) => cleanH.includes(alias.toLowerCase()));
      });
    }

    if (matchedHeader) {
      mapping[field.key] = matchedHeader;
    }
  }

  return mapping;
}

export interface ValidationError {
  row: number;
  field: string;
  value: any;
  message: string;
}

export interface ValidatedRow {
  rowNumber: number;
  data: Record<string, any>;
  isValid: boolean;
  errors: ValidationError[];
  isDuplicateInFile: boolean;
  isDuplicateInDb: boolean;
}

export interface ValidationResult {
  totalRows: number;
  validRows: ValidatedRow[];
  invalidRows: ValidatedRow[];
  duplicateCount: number;
  errorCount: number;
  fieldErrorSummary: Record<string, number>;
}

export interface ImportDraftState {
  entityId: string;
  fileName: string;
  columnMapping: Record<string, string>;
  conflictResolution: 'skip' | 'update';
  updatedAt: string;
}

export function saveImportDraft(draft: Omit<ImportDraftState, 'updatedAt'>, collegeId?: string): void {
  saveStorageData<ImportDraftState>(
    `import_draft_${draft.entityId}`,
    [{ ...draft, updatedAt: new Date().toISOString() }],
    collegeId
  );
}

export function loadImportDraft(entityId: string, collegeId?: string): ImportDraftState | null {
  const rows = getStorageData<ImportDraftState>(`import_draft_${entityId}`, [], collegeId);
  return rows[0] || null;
}

export function clearImportDraft(entityId: string, collegeId?: string): void {
  saveStorageData<ImportDraftState>(`import_draft_${entityId}`, [], collegeId);
}

/**
 * Validates uploaded rows against schema, detects duplicates, and inspects data types.
 */
export function validateDataset(
  rows: Record<string, any>[],
  columnMapping: Record<string, string>,
  schema: EntityImportSchema,
  existingRecordsOverride?: Record<string, any>[]
): ValidationResult {
  const existingRecords = Array.isArray(existingRecordsOverride)
    ? existingRecordsOverride
    : [];
  const seenFileKeys = new Set<string>();

  const validRows: ValidatedRow[] = [];
  const invalidRows: ValidatedRow[] = [];
  let duplicateCount = 0;
  let totalErrors = 0;
  const fieldErrorSummary: Record<string, number> = {};

  rows.forEach((rawRow, index) => {
    const rowNumber = index + 1;
    const mappedData: Record<string, any> = {};
    const errors: ValidationError[] = [];

    // Map each schema field
    for (const field of schema.fields) {
      let header = columnMapping[field.key];
      if (header === undefined) {
        // Fallback: check if columnMapping mapped an alias of this field
        for (const alias of field.aliases) {
          if (columnMapping[alias] !== undefined) {
            header = columnMapping[alias];
            break;
          }
        }
      }
      const rawVal = header !== undefined ? rawRow[header] : undefined;

      // Mandatory check
      if (field.required) {
        if (rawVal === undefined || rawVal === null || String(rawVal).trim() === '') {
          errors.push({
            row: rowNumber,
            field: field.key,
            value: rawVal,
            message: `${field.label} is required and cannot be empty.`,
          });
          fieldErrorSummary[field.key] = (fieldErrorSummary[field.key] || 0) + 1;
          continue;
        }
      }

      if (rawVal !== undefined && rawVal !== null && String(rawVal).trim() !== '') {
        const strVal = String(rawVal).trim();

        // Data type validation
        if (field.type === 'number') {
          const num = Number(strVal);
          if (isNaN(num)) {
            errors.push({
              row: rowNumber,
              field: field.key,
              value: strVal,
              message: `${field.label} must be a valid number.`,
            });
            fieldErrorSummary[field.key] = (fieldErrorSummary[field.key] || 0) + 1;
          } else {
            mappedData[field.key] = num;
          }
        } else if (field.type === 'email') {
          const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
          if (!emailRegex.test(strVal)) {
            errors.push({
              row: rowNumber,
              field: field.key,
              value: strVal,
              message: `${field.label} must be a valid email address.`,
            });
            fieldErrorSummary[field.key] = (fieldErrorSummary[field.key] || 0) + 1;
          } else {
            mappedData[field.key] = strVal;
          }
        } else if (
          field.key === 'criterion' &&
          schema.id === 'evidence' &&
          !isValidNBACriterionCode(strVal)
        ) {
          errors.push({
            row: rowNumber,
            field: field.key,
            value: strVal,
            message: `${field.label} must be a valid criterion code between C1 and C9 (received "${strVal}").`,
          });
          fieldErrorSummary[field.key] = (fieldErrorSummary[field.key] || 0) + 1;
        } else {
          mappedData[field.key] = strVal;
        }
      } else {
        mappedData[field.key] = null;
      }
    }

    // Duplicate detection in file
    let conflictValue = '';
    const conflictKeys = Array.isArray(schema.conflictKey) ? schema.conflictKey : [schema.conflictKey];
    conflictValue = conflictKeys.map((k) => String(mappedData[k] || '')).join('::').toLowerCase();

    let isDuplicateInFile = false;
    if (conflictValue && seenFileKeys.has(conflictValue)) {
      isDuplicateInFile = true;
      duplicateCount++;
      errors.push({
        row: rowNumber,
        field: conflictKeys.join(', '),
        value: conflictValue,
        message: `Duplicate record within uploaded file for key (${conflictKeys.join(', ')}).`,
      });
    } else if (conflictValue) {
      seenFileKeys.add(conflictValue);
    }

    // Duplicate detection in existing PostgreSQL records
    const conflictTargetKeys =
      schema.id === 'evidence'
        ? conflictKeys.map((k) => (k === 'name' ? 'file_name' : k))
        : conflictKeys;

    const isDuplicateInDb = existingRecords.some((rec) => {
      return conflictTargetKeys.some((_, idx) => {
        const mappedKey = conflictKeys[idx];
        const dbKey = conflictTargetKeys[idx];
        return (
          String(rec[dbKey] ?? rec[mappedKey] ?? '').toLowerCase() !== '' &&
          String(rec[dbKey] ?? rec[mappedKey] ?? '').toLowerCase() ===
            String(mappedData[mappedKey] || '').toLowerCase()
        );
      });
    });

    const isValid = errors.length === 0;
    const validatedRow: ValidatedRow = {
      rowNumber,
      data: mappedData,
      isValid,
      errors,
      isDuplicateInFile,
      isDuplicateInDb,
    };

    if (isValid) {
      validRows.push(validatedRow);
    } else {
      invalidRows.push(validatedRow);
      totalErrors += errors.length;
    }
  });

  return {
    totalRows: rows.length,
    validRows,
    invalidRows,
    duplicateCount,
    errorCount: totalErrors,
    fieldErrorSummary,
  };
}

/**
 * Validates uploaded rows against schema AND queries live PostgreSQL institutional records
 * for authoritative duplicate/conflict detection prior to user confirmation.
 */
export async function validateDatasetAgainstDatabase(
  rows: Record<string, any>[],
  columnMapping: Record<string, string>,
  schema: EntityImportSchema,
  collegeId?: string
): Promise<ValidationResult & { dbLookupWarning?: string }> {
  const scopeId = collegeId || getActiveInstitutionId();
  let existingRecords: Record<string, any>[] = [];
  let dbLookupWarning: string | undefined;

  if (isSupabaseConfigured()) {
    const res = await fetchInstitutionRecords<Record<string, any>>(schema.supabaseTable, {
      collegeId: scopeId,
      limit: 5000,
    });
    if (res.error) {
      dbLookupWarning = `Duplicate check warning (${schema.supabaseTable}): ${res.error}`;
    } else {
      // Map SQL column names back to import schema field keys for accurate duplicate preview
      existingRecords = res.data.map((r) => ({
        ...r,
        ...(schema.id === 'courses' && r.subject_code ? { code: r.subject_code, name: r.subject_name } : {}),
        ...(schema.id === 'students' && r.current_semester !== undefined ? { semester: r.current_semester } : {}),
        ...(schema.id === 'marks' && r.academic_year ? { academicYear: r.academic_year } : {}),
      }));
    }
  }

  const base = validateDataset(rows, columnMapping, schema, existingRecords);
  return { ...base, dbLookupWarning };
}

export interface CommitImportReceipt extends ImportAuditLog {
  databaseConfirmed: boolean;
  refreshedCriteria?: string[];
  syncWarning?: string;
}

/**
 * Exact composite unique index conflict columns matching live PostgreSQL constraints.
 */
const POSTGRES_CONFLICT_COLUMNS: Record<string, string | undefined> = {
  faculty: 'college_id,email',
  students: 'college_id,usn',
  courses: 'college_id,subject_code',
  marks: 'college_id,student_id,semester,academic_year',
  course_outcomes: 'college_id,code',
  po_pso: 'college_id,code',
  batch_metrics: 'college_id,academic_year,batch_year',
  laboratories: 'college_id,lab_name,academic_year',
  evidence: undefined,
};

function toInt(val: unknown, fallback = 0): number {
  const n = Number(val);
  return Number.isFinite(n) ? Math.round(n) : fallback;
}

function toNum(val: unknown, fallback: number | null = 0): number | null {
  if (val === undefined || val === null || val === '') return fallback;
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function normalizeRowForPostgres(
  rowData: Record<string, any>,
  schema: EntityImportSchema,
  collegeUuid: string,
  lookups?: {
    studentIdByUsn?: Map<string, string>;
    subjectIdByCode?: Map<string, string>;
  }
): { payload: Record<string, any> | null; error?: string } {
  if (schema.id === 'faculty') {
    const email = String(rowData.email || '').trim().toLowerCase();
    const facCode =
      String(rowData.faculty_id || rowData.employee_id || '').trim() ||
      `FAC-${Date.now().toString().slice(-4)}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const rawAssoc = String(rowData.currently_associated ?? 'Yes').trim().toLowerCase();
    const currentlyAssociated = !['no', 'false', '0'].includes(rawAssoc);

    return {
      payload: {
        id: rowData.id || `fac-${facCode.toLowerCase().replace(/[^a-z0-9-]/g, '')}-${Date.now().toString().slice(-4)}`,
        faculty_id: facCode,
        name: String(rowData.name || '').trim(),
        email,
        phone: rowData.phone || null,
        pan_no: rowData.pan_no || null,
        apaar_id: rowData.apaar_id || null,
        highest_degree: rowData.highest_degree || 'M.Tech',
        university: rowData.university || 'Recognized University',
        specialization: rowData.specialization || rowData.department || 'Engineering',
        joining_date_institute: rowData.joining_date_institute || new Date().toISOString().split('T')[0],
        joining_date_department: rowData.joining_date_department || null,
        designation_joining: rowData.designation_joining || rowData.present_designation || 'Assistant Professor',
        present_designation: rowData.present_designation || 'Assistant Professor',
        date_designated_prof: rowData.date_designated_prof || null,
        nature_of_association: rowData.nature_of_association || 'Regular',
        contract_type: rowData.contract_type || 'Full-time',
        currently_associated: currentlyAssociated,
        date_of_leaving: rowData.date_of_leaving || null,
        department: rowData.department || 'Computer Science',
        college_id: collegeUuid,
        institution_id: collegeUuid,
        status: 'active',
        publications_count: toInt(rowData.publications, 0),
        patents_count: toInt(rowData.patents, 0),
        projects_count: toInt(rowData.projects, 0),
      },
    };
  }

  if (schema.id === 'students') {
    const usn = String(rowData.usn || '').trim().toUpperCase();
    const statusRaw = String(rowData.status || 'active').trim().toLowerCase();
    const status = ['active', 'completed', 'detained', 'discontinued', 'graduated'].includes(statusRaw)
      ? statusRaw
      : 'active';

    return {
      payload: {
        college_id: collegeUuid,
        usn,
        name: String(rowData.name || '').trim(),
        email: rowData.email ? String(rowData.email).trim().toLowerCase() : null,
        phone: rowData.phone ? String(rowData.phone).trim() : null,
        gender: rowData.gender ? String(rowData.gender).trim() : null,
        department: String(rowData.department || 'Computer Science').trim(),
        batch_year: toInt(rowData.batch_year, new Date().getFullYear()),
        current_semester: Math.min(8, Math.max(1, toInt(rowData.semester ?? rowData.current_semester, 1))),
        section: rowData.section ? String(rowData.section).trim() : null,
        category: rowData.category ? String(rowData.category).trim() : null,
        admission_number: rowData.admission_number ? String(rowData.admission_number).trim() : null,
        status,
        cgpa: toNum(rowData.cgpa, null),
        sgpa: toNum(rowData.sgpa, null),
        backlogs: Math.max(0, toInt(rowData.backlogs, 0)),
        attendance_percentage: toNum(rowData.attendance ?? rowData.attendance_percentage, null),
      },
    };
  }

  if (schema.id === 'courses') {
    const subjectCode = String(rowData.code ?? rowData.subject_code ?? '').trim().toUpperCase();
    return {
      payload: {
        college_id: collegeUuid,
        subject_code: subjectCode,
        subject_name: String(rowData.name ?? rowData.subject_name ?? subjectCode).trim(),
        semester: Math.min(8, Math.max(1, toInt(rowData.semester, 1))),
        credits: Math.max(0, toInt(rowData.credits, 3)),
        total_hours: rowData.hours !== undefined && rowData.hours !== '' ? toInt(rowData.hours, 0) : toInt(rowData.total_hours, 40),
        subject_type: String(rowData.type ?? rowData.subject_type ?? 'core').trim(),
        elective_type: rowData.category ? String(rowData.category).trim() : null,
        is_nba_assessed: true,
        status: 'active',
      },
    };
  }

  if (schema.id === 'marks') {
    const usn = String(rowData.usn || '').trim().toUpperCase();
    const studentId = lookups?.studentIdByUsn?.get(usn);
    if (!studentId) {
      return {
        payload: null,
        error: `Student USN "${usn}" was not found in c4_students. Import Student Records before importing marks.`,
      };
    }
    const cie = toNum(rowData.cie_marks, 0) ?? 0;
    const see = toNum(rowData.see_marks, 0) ?? 0;
    const total = toNum(rowData.total_marks, cie + see) ?? cie + see;
    const derivedGpa = total > 0 ? Number(Math.min(10, Math.max(0, total / (total > 100 ? 15 : 10))).toFixed(2)) : null;

    return {
      payload: {
        college_id: collegeUuid,
        student_id: studentId,
        semester: Math.min(8, Math.max(1, toInt(rowData.semester, 1))),
        academic_year: String(rowData.academicYear ?? rowData.academic_year ?? '2025-26').trim(),
        sgpa: toNum(rowData.sgpa, derivedGpa),
        cgpa: toNum(rowData.cgpa, derivedGpa),
        result: String(rowData.result || (total >= 40 ? 'P' : 'F')).trim().toUpperCase(),
        attendance_percentage: toNum(rowData.attendance ?? rowData.attendance_percentage, null),
      },
    };
  }

  if (schema.id === 'course_outcomes') {
    const code = String(rowData.code || '').trim().toUpperCase();
    const courseCode = String(rowData.course_code ?? rowData.subject_code ?? '').trim().toUpperCase();
    const subjectId = courseCode ? lookups?.subjectIdByCode?.get(courseCode) || null : null;
    const coNumber = String(rowData.number ?? rowData.co_number ?? code.split('-').pop() ?? 'CO1').trim().toUpperCase();

    return {
      payload: {
        college_id: collegeUuid,
        subject_id: subjectId,
        co_number: coNumber,
        code,
        description: String(rowData.description || '').trim(),
        blooms_level: String(rowData.bloomsLevel ?? rowData.blooms_level ?? 'Understand').trim(),
        blooms_verb: rowData.bloomsVerb ?? rowData.blooms_verb ?? null,
        target_attainment: toNum(rowData.targetAttainment ?? rowData.target_attainment, 70),
        status: 'active',
      },
    };
  }

  if (schema.id === 'po_pso') {
    const code = String(rowData.code || '').trim().toUpperCase();
    return {
      payload: {
        college_id: collegeUuid,
        po_number: code,
        code,
        title: String(rowData.title || code).trim(),
        description: String(rowData.description || '').trim(),
        blooms_level: rowData.bloomsLevel ?? rowData.blooms_level ?? null,
        target_attainment: toNum(rowData.targetAttainment ?? rowData.target_attainment, 70),
        status: 'active',
      },
    };
  }

  if (schema.id === 'batch_metrics') {
    return {
      payload: {
        college_id: collegeUuid,
        academic_year: String(rowData.academic_year || '2025-26').trim(),
        batch_year: toInt(rowData.batch_year, new Date().getFullYear()),
        sanctioned_seats: toInt(rowData.sanctioned_seats, 0),
        admitted_students: toInt(rowData.admitted_students, 0),
        lateral_entry: toInt(rowData.lateral_entry, 0),
        graduated_without_backlog: toInt(rowData.graduated_without_backlog, 0),
        graduated_within_duration: toInt(rowData.graduated_within_duration, 0),
        students_placed: toInt(rowData.students_placed, 0),
        students_higher_studies: toInt(rowData.students_higher_studies, 0),
        students_entrepreneur: toInt(rowData.students_entrepreneur, 0),
      },
    };
  }

  if (schema.id === 'laboratories') {
    return {
      payload: {
        college_id: collegeUuid,
        lab_name: String(rowData.lab_name || '').trim(),
        lab_code: rowData.lab_code ? String(rowData.lab_code).trim() : null,
        department: String(rowData.department || 'Computer Science').trim(),
        academic_year: String(rowData.academic_year || '2025-26').trim(),
        floor_area_sqm: toNum(rowData.floor_area_sqm, 0),
        capacity: toNum(rowData.capacity, 0),
        lab_in_charge: rowData.lab_in_charge ? String(rowData.lab_in_charge).trim() : null,
      },
    };
  }

  if (schema.id === 'evidence') {
    const criterion = String(rowData.criterion || 'C1').trim().toUpperCase();
    return {
      payload: {
        college_id: collegeUuid,
        title: String(rowData.name || 'Evidence Record').trim(),
        file_name: String(rowData.name || 'evidence.pdf').trim(),
        source_module: 'repository',
        academic_year: rowData.academic_year || '2025-26',
        criteria_tags: [isValidNBACriterionCode(criterion) ? criterion : 'C1'],
        document_category: rowData.category || 'General',
        verification_status: 'pending',
        uploaded_by: rowData.uploadedBy || 'Dataset Importer',
      },
    };
  }

  return {
    payload: {
      ...rowData,
      college_id: collegeUuid,
    },
  };
}

/**
 * Commits verified records directly to PostgreSQL under institution scope,
 * writes the persistent import audit log, checks every returned DB error,
 * and triggers central dashboard & criterion recalculation on success.
 */
export async function commitImport(
  validatedRows: ValidatedRow[],
  schema: EntityImportSchema,
  conflictResolution: 'skip' | 'update',
  metadata: {
    fileName: string;
    fileFormat: string;
    importedBy: string;
    importedByUserId?: string;
    collegeId?: string;
    institutionName?: string;
  }
): Promise<CommitImportReceipt> {
  const validRows = validatedRows.filter((r) => r.isValid);
  const errorDetails: Array<{ row: number; field: string; message: string; rawData?: any }> = [];

  for (const row of validatedRows) {
    if (!row.isValid) {
      errorDetails.push({
        row: row.rowNumber,
        field: row.errors.map((e) => e.field).join(', '),
        message: row.errors.map((e) => e.message).join(' | '),
        rawData: row.data,
      });
    }
  }

  let importedCount = 0;
  let skippedCount = 0;
  let refreshedCriteria: string[] = [];
  let syncWarning: string | undefined;
  let databaseConfirmed = false;

  const collegeUuid = getSupabaseCollegeId(metadata.collegeId || getActiveInstitutionId());

  if (!isSupabaseConfigured()) {
    errorDetails.push({
      row: 0,
      field: 'database',
      message: 'Supabase PostgreSQL is not configured. Connect institutional database before committing imports.',
    });
  } else if (!collegeUuid) {
    errorDetails.push({
      row: 0,
      field: 'college_id',
      message: 'Valid authenticated institution college_id UUID is required for multi-tenant dataset commits.',
    });
  } else if (validRows.length > 0) {
    const useRpc = schema.id === 'faculty' || schema.id === 'evidence';
    let handledViaRpc = false;

    if (useRpc) {
      const rpcPayloadRows = validRows.map((r) => r.data);
      const { data: rpcData, error: rpcError } = await supabase.rpc('commit_institution_dataset_import', {
        p_college_id: collegeUuid,
        p_entity_type: schema.id,
        p_rows: rpcPayloadRows,
        p_conflict_resolution: conflictResolution,
        p_file_name: metadata.fileName,
        p_file_format: metadata.fileFormat,
        p_total_rows: validatedRows.length,
      });

      if (!rpcError && rpcData) {
        importedCount = Number(rpcData.imported_rows || 0);
        skippedCount = Number(rpcData.skipped_rows || 0);
        databaseConfirmed = true;
        handledViaRpc = true;
      } else if (rpcError) {
        const rpcMissing =
          rpcError.code === 'PGRST202' ||
          /commit_institution_dataset_import.*does not exist/i.test(rpcError.message || '');
        if (!rpcMissing) {
          errorDetails.push({
            row: 0,
            field: 'database_rpc',
            message: `Transactional database import failed: ${rpcError.message}`,
          });
          handledViaRpc = true;
        }
      }
    }

    if (!handledViaRpc) {
      const onConflictExpr = POSTGRES_CONFLICT_COLUMNS[schema.id];

      // Preload FK lookup maps for marks -> c4_students(id) and course_outcomes -> subjects(id)
      const studentIdByUsn = new Map<string, string>();
      const subjectIdByCode = new Map<string, string>();
      if (schema.id === 'marks') {
        const { data: stuRows } = await supabase
          .from('c4_students')
          .select('id, usn')
          .eq('college_id', collegeUuid);
        (stuRows || []).forEach((s: any) => {
          if (s.usn && s.id) studentIdByUsn.set(String(s.usn).trim().toUpperCase(), s.id);
        });
      } else if (schema.id === 'course_outcomes') {
        const { data: subRows } = await supabase
          .from('subjects')
          .select('id, subject_code')
          .eq('college_id', collegeUuid);
        (subRows || []).forEach((s: any) => {
          if (s.subject_code && s.id) subjectIdByCode.set(String(s.subject_code).trim().toUpperCase(), s.id);
        });
      }

      const rowsToCommit: Array<{ rowNumber: number; payload: Record<string, any> }> = [];
      for (const row of validRows) {
        if (row.isDuplicateInDb && conflictResolution === 'skip') {
          skippedCount++;
          continue;
        }
        const normalized = normalizeRowForPostgres(row.data, schema, collegeUuid, {
          studentIdByUsn,
          subjectIdByCode,
        });
        if (!normalized.payload) {
          errorDetails.push({
            row: row.rowNumber,
            field: schema.id === 'marks' ? 'usn' : 'row',
            message: normalized.error || 'Row could not be mapped to database schema.',
            rawData: row.data,
          });
          continue;
        }
        rowsToCommit.push({
          rowNumber: row.rowNumber,
          payload: normalized.payload,
        });
      }

      if (rowsToCommit.length > 0) {
        // Deduplicate within batch on conflict columns so Postgres ON CONFLICT never hits duplicate-row error
        let batchPayloads = rowsToCommit.map((r) => r.payload);
        if (onConflictExpr) {
          const cols = onConflictExpr.split(',');
          const deduped = new Map<string, Record<string, any>>();
          for (const p of batchPayloads) {
            const k = cols.map((c) => String(p[c] ?? '').toLowerCase()).join('::');
            deduped.set(k, p);
          }
          batchPayloads = Array.from(deduped.values());
        }

        const query = onConflictExpr
          ? supabase.from(schema.supabaseTable).upsert(batchPayloads, {
              onConflict: onConflictExpr,
              ignoreDuplicates: conflictResolution === 'skip',
            })
          : supabase.from(schema.supabaseTable).insert(batchPayloads);

        const { error: dbError } = await query;
        if (dbError) {
          errorDetails.push({
            row: 0,
            field: 'database',
            message: `PostgreSQL commit error on ${schema.supabaseTable}: ${dbError.message}`,
          });
        } else {
          importedCount = batchPayloads.length;
          databaseConfirmed = true;
        }
      } else if (skippedCount > 0 && errorDetails.length === 0) {
        databaseConfirmed = true;
      }

      const { error: logErr } = await supabase.from('dataset_import_logs').insert({
        college_id: collegeUuid,
        entity_type: schema.id,
        file_name: metadata.fileName,
        file_format: metadata.fileFormat,
        total_rows: validatedRows.length,
        imported_rows: importedCount,
        skipped_rows: skippedCount,
        error_count: errorDetails.length,
        error_details: errorDetails.length > 0 ? errorDetails : null,
        conflict_resolution: conflictResolution,
        imported_by: metadata.importedByUserId || null,
      });

      if (logErr) {
        errorDetails.push({
          row: 0,
          field: 'audit_log',
          message: `Dataset audit log write warning: ${logErr.message}`,
        });
      }
    }

    if (databaseConfirmed && importedCount > 0) {
      recordDatabaseOperation({
        table: schema.supabaseTable,
        action: 'upsert',
        collegeId: collegeUuid,
        recordCount: importedCount,
        message: `Imported ${importedCount} ${schema.id} record(s) from ${metadata.fileName}`,
      });

      try {
        const syncRes = await runAutomaticDataMapping(
          `dataset_import_${schema.id}`,
          undefined,
          collegeUuid
        );
        refreshedCriteria = syncRes.criteria_updated || [];
        clearImportDraft(schema.id, collegeUuid);
      } catch (syncErr: any) {
        syncWarning = syncErr?.message || 'Dataset persisted to database, but automatic score refresh reported a warning.';
      }
    }
  }

  const finalStatus: ImportAuditLog['status'] = !databaseConfirmed
    ? 'failed'
    : errorDetails.length > 0
    ? importedCount > 0
      ? 'partial'
      : 'failed'
    : 'success';

  const auditLog = saveImportAuditLog({
    entityType: schema.id,
    fileName: metadata.fileName,
    fileFormat: metadata.fileFormat,
    totalRows: validatedRows.length,
    importedRows: importedCount,
    skippedRows: skippedCount,
    errorCount: errorDetails.length,
    errorDetails: errorDetails.length > 0 ? errorDetails : undefined,
    importedBy: metadata.importedBy || 'Authorized Administrator',
    institutionName: metadata.institutionName,
    status: finalStatus,
  });

  return {
    ...auditLog,
    databaseConfirmed,
    refreshedCriteria,
    syncWarning,
  };
}

/**
 * Generates downloadable CSV / Excel template for an entity schema
 */
export function generateTemplateFile(schema: EntityImportSchema, format: 'csv' | 'xlsx'): Blob {
  const headers = schema.fields.map((f) => f.key);
  const sampleRows = schema.sampleData;

  const worksheet = XLSX.utils.json_to_sheet(sampleRows, { header: headers });

  // Add column descriptions as comment or header styling where feasible
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, schema.id.substring(0, 31));

  if (format === 'csv') {
    const csvContent = XLSX.utils.sheet_to_csv(worksheet);
    return new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  } else {
    const wbout = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    return new Blob([wbout], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
}
