/**
 * Canonical Role-Based Access Control (RBAC) Definitions
 * Single source of truth aligned with PostgreSQL `user_role` enum and Prisma `UserRole`.
 */

export const USER_ROLES = [
  'super_admin',
  'college_admin',
  'nba_coordinator',
  'iqac_coordinator',
  'department_hod',
  'faculty',
  'auditor',
  'student',
] as const;

export type UserRole = (typeof USER_ROLES)[number];

export const ROLE_LABELS: Record<UserRole, string> = {
  super_admin: 'Super Admin',
  college_admin: 'College Admin',
  nba_coordinator: 'NBA Coordinator',
  iqac_coordinator: 'IQAC Coordinator',
  department_hod: 'Department HOD',
  faculty: 'Faculty',
  auditor: 'Auditor / Verifier',
  student: 'Student',
};

export const ROLE_TITLES: Record<UserRole, string> = {
  super_admin: 'Super Admin / Head of Institution',
  college_admin: 'Institution Administrator',
  nba_coordinator: 'Program Chair / NBA Coordinator',
  iqac_coordinator: 'IQAC Coordinator',
  department_hod: 'Head of Department (HOD)',
  faculty: 'Course Faculty / Criterion In-Charge',
  auditor: 'External / Internal Auditor',
  student: 'Registered Student',
};

export const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  super_admin: 'Institution-wide sign-off, manage colleges, freeze criteria, final SAR submission',
  college_admin: 'Manage institution profile, departments, users, and accreditation settings',
  nba_coordinator: 'Coordinate all C1–C9 criteria, verify faculty & evidence, generate SAR reports',
  iqac_coordinator: 'Manage quality assurance audits, verify evidence, oversee continuous improvement',
  department_hod: 'Manage department faculty, students, courses, and criteria C1–C9 data',
  faculty: 'Manage assigned courses, CO-PO mappings, CIE/SEE marks, and upload supporting proofs',
  auditor: 'Read-only review of scorecards, audit logs, and evidence verification',
  student: 'View personal academic records, attendance, and submit exit surveys',
};

export const ROLE_HIERARCHY: Record<UserRole, number> = {
  super_admin: 100,
  college_admin: 90,
  nba_coordinator: 80,
  iqac_coordinator: 75,
  department_hod: 70,
  faculty: 50,
  auditor: 40,
  student: 10,
};

export type Permission =
  | 'manage_institution'
  | 'manage_departments'
  | 'manage_programs'
  | 'manage_faculty'
  | 'manage_students'
  | 'manage_courses'
  | 'manage_criteria'
  | 'manage_evidence'
  | 'verify_evidence'
  | 'view_reports'
  | 'generate_reports'
  | 'manage_feedback'
  | 'view_audit_logs'
  | 'manage_users'
  | 'view_all_departments'
  | 'manage_own_courses'
  | 'view_own_data'
  | 'view_sensitive_pii';

export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  super_admin: [
    'manage_institution', 'manage_departments', 'manage_programs',
    'manage_faculty', 'manage_students', 'manage_courses', 'manage_criteria',
    'manage_evidence', 'verify_evidence', 'view_reports', 'generate_reports',
    'manage_feedback', 'view_audit_logs', 'manage_users', 'view_all_departments',
    'manage_own_courses', 'view_own_data', 'view_sensitive_pii',
  ],
  college_admin: [
    'manage_institution', 'manage_departments', 'manage_programs',
    'manage_faculty', 'manage_students', 'manage_courses', 'manage_criteria',
    'manage_evidence', 'verify_evidence', 'view_reports', 'generate_reports',
    'manage_feedback', 'view_audit_logs', 'manage_users', 'view_all_departments',
    'manage_own_courses', 'view_own_data', 'view_sensitive_pii',
  ],
  nba_coordinator: [
    'manage_departments', 'manage_programs', 'manage_faculty', 'manage_students',
    'manage_courses', 'manage_criteria', 'manage_evidence', 'verify_evidence',
    'view_reports', 'generate_reports', 'manage_feedback', 'view_audit_logs',
    'view_all_departments', 'manage_own_courses', 'view_own_data', 'view_sensitive_pii',
  ],
  iqac_coordinator: [
    'manage_criteria', 'manage_evidence', 'verify_evidence', 'view_reports',
    'generate_reports', 'manage_feedback', 'view_audit_logs', 'view_all_departments',
    'view_own_data',
  ],
  department_hod: [
    'manage_faculty', 'manage_students', 'manage_courses', 'manage_criteria',
    'manage_evidence', 'view_reports', 'generate_reports', 'manage_feedback',
    'manage_own_courses', 'view_own_data', 'view_sensitive_pii',
  ],
  faculty: [
    'manage_own_courses', 'manage_evidence', 'view_reports', 'view_own_data',
  ],
  auditor: [
    'verify_evidence', 'view_reports', 'view_audit_logs', 'view_all_departments',
    'view_own_data',
  ],
  student: ['view_own_data'],
};

const LEGACY_ROLE_MAP: Record<string, UserRole> = {
  super_admin: 'super_admin',
  superadmin: 'super_admin',
  principal: 'super_admin',
  college_admin: 'college_admin',
  collegeadmin: 'college_admin',
  admin: 'college_admin',
  nba_coordinator: 'nba_coordinator',
  nbacoordinator: 'nba_coordinator',
  coordinator: 'nba_coordinator',
  iqac_coordinator: 'iqac_coordinator',
  iqaccoordinator: 'iqac_coordinator',
  department_hod: 'department_hod',
  hod: 'department_hod',
  faculty: 'faculty',
  teacher: 'faculty',
  auditor: 'auditor',
  student: 'student',
};

/**
 * Normalizes any legacy or uppercase role identifier to a canonical `UserRole`.
 */
export function normalizeRole(input?: string | null, fallback: UserRole = 'faculty'): UserRole {
  if (!input) return fallback;
  const key = input.trim().toLowerCase().replace(/[\s-]+/g, '_');
  return LEGACY_ROLE_MAP[key] || fallback;
}

export function isValidUserRole(input: string): input is UserRole {
  return (USER_ROLES as readonly string[]).includes(input);
}

export function isInstitutionAdminRole(role?: UserRole | null): boolean {
  return !!role && ['super_admin', 'college_admin', 'nba_coordinator'].includes(role);
}

export function isFacultyManagerRole(role?: UserRole | null): boolean {
  return !!role && ['super_admin', 'college_admin', 'nba_coordinator', 'department_hod'].includes(role);
}
