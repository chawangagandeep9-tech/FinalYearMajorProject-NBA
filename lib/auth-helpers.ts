import type { UserProfile } from './auth-context';
import {
  USER_ROLES,
  ROLE_HIERARCHY,
  ROLE_LABELS,
  ROLE_DESCRIPTIONS,
  normalizeRole,
  type UserRole,
  type Permission,
} from './roles';
import { getActiveInstitutionId } from './storage';

export { USER_ROLES, ROLE_HIERARCHY, ROLE_LABELS, ROLE_DESCRIPTIONS, normalizeRole };
export type { UserRole, Permission, UserProfile };

export function getRoleLevel(role: UserRole): number {
  return ROLE_HIERARCHY[normalizeRole(role)] ?? 0;
}

export function isRoleAtLeast(userRole: UserRole, minimumRole: UserRole): boolean {
  return getRoleLevel(userRole) >= getRoleLevel(minimumRole);
}

// ─── Route access control ────────────────────────────────────────────────────
type RouteAccess = {
  allowedRoles?: UserRole[];
  minRole?: UserRole;
};

export const PROTECTED_ROUTES: Record<string, RouteAccess> = {
  '/dashboard': { minRole: 'student' },
  '/criteria': { minRole: 'auditor' },
  '/naac': { minRole: 'auditor' },
  '/central-data': { minRole: 'auditor' },
  '/courses': { minRole: 'faculty' },
  '/faculty': {
    allowedRoles: ['super_admin', 'college_admin', 'nba_coordinator', 'iqac_coordinator', 'department_hod', 'faculty', 'auditor'],
  },
  '/students': { minRole: 'faculty' },
  '/obe': { minRole: 'faculty' },
  '/criterion1': { minRole: 'auditor' },
  '/criterion2': { minRole: 'auditor' },
  '/criterion3': { minRole: 'auditor' },
  '/criterion4': { minRole: 'auditor' },
  '/criterion5': { minRole: 'auditor' },
  '/criterion6': { minRole: 'auditor' },
  '/criterion7': { minRole: 'auditor' },
  '/criterion8': { minRole: 'auditor' },
  '/criterion9': { minRole: 'auditor' },
  '/documents': { minRole: 'student' },
  '/sar': {
    allowedRoles: ['super_admin', 'college_admin', 'nba_coordinator', 'iqac_coordinator', 'department_hod', 'auditor'],
  },
  '/analytics': { minRole: 'auditor' },
  '/audit': {
    allowedRoles: ['super_admin', 'college_admin', 'nba_coordinator', 'iqac_coordinator', 'auditor'],
  },
  '/import': {
    allowedRoles: ['super_admin', 'college_admin', 'nba_coordinator', 'iqac_coordinator', 'department_hod'],
  },
  '/onboarding': {
    allowedRoles: ['super_admin', 'college_admin', 'nba_coordinator', 'iqac_coordinator', 'department_hod'],
  },
  '/settings': {
    allowedRoles: ['super_admin', 'college_admin', 'nba_coordinator'],
  },
  '/tenants': {
    allowedRoles: ['super_admin', 'college_admin'],
  },
  '/notifications': { minRole: 'student' },
  '/ai': { minRole: 'faculty' },
};

export function canAccessRoute(profile: UserProfile | null, pathname: string): boolean {
  if (!profile) return false;

  const routeConfig = Object.entries(PROTECTED_ROUTES).find(([route]) =>
    pathname.startsWith(route)
  );

  if (!routeConfig) return true;

  const [, access] = routeConfig;
  const canonicalRole = normalizeRole(profile.role);

  if (access.allowedRoles) {
    return access.allowedRoles.includes(canonicalRole);
  }

  if (access.minRole) {
    return isRoleAtLeast(canonicalRole, access.minRole);
  }

  return true;
}

// ─── Data isolation helpers ──────────────────────────────────────────────────
/**
 * Returns the college_id filter that should be applied to all queries.
 * Super admins may query across colleges unless an active college is selected.
 */
export function getCollegeFilter(profile: UserProfile | null): string | null {
  if (!profile) return getActiveInstitutionId();
  if (profile.role === 'super_admin' && !profile.college_id) return null;
  return profile.college_id || getActiveInstitutionId();
}

export const getInstitutionFilter = getCollegeFilter;

/**
 * Returns the department_id filter for department-scoped queries.
 */
export function getDepartmentFilter(profile: UserProfile | null): string | null {
  if (!profile) return null;
  if (['super_admin', 'college_admin', 'nba_coordinator', 'iqac_coordinator', 'auditor'].includes(profile.role)) {
    return null;
  }
  return profile.department_id;
}

// ─── Display helpers ─────────────────────────────────────────────────────────
export function getRoleColor(role: UserRole): string {
  const canonical = normalizeRole(role);
  const colors: Record<UserRole, string> = {
    super_admin: 'bg-purple-100 text-purple-800 dark:bg-purple-900/20 dark:text-purple-400',
    college_admin: 'bg-blue-100 text-blue-800 dark:bg-blue-900/20 dark:text-blue-400',
    nba_coordinator: 'bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-400',
    iqac_coordinator: 'bg-teal-100 text-teal-800 dark:bg-teal-900/20 dark:text-teal-400',
    department_hod: 'bg-orange-100 text-orange-800 dark:bg-orange-900/20 dark:text-orange-400',
    faculty: 'bg-sky-100 text-sky-800 dark:bg-sky-900/20 dark:text-sky-400',
    student: 'bg-gray-100 text-gray-800 dark:bg-gray-900/20 dark:text-gray-400',
    auditor: 'bg-red-100 text-red-800 dark:bg-red-900/20 dark:text-red-400',
  };
  return colors[canonical] ?? 'bg-gray-100 text-gray-800';
}
