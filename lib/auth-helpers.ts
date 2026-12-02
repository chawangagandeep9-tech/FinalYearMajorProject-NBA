import type { UserRole, Permission, UserProfile } from './auth-context';

// Re-export for convenience
export type { UserRole, Permission, UserProfile };

// ─── Role hierarchy ──────────────────────────────────────────────────────────
const ROLE_HIERARCHY: Record<UserRole, number> = {
  super_admin: 100,
  college_admin: 90,
  nba_coordinator: 80,
  iqac_coordinator: 75,
  department_hod: 70,
  faculty: 50,
  auditor: 40,
  student: 10,
};

export function getRoleLevel(role: UserRole): number {
  return ROLE_HIERARCHY[role] ?? 0;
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
  '/criteria': { minRole: 'faculty' },
  '/courses': { minRole: 'faculty' },
  '/faculty': { minRole: 'department_hod' },
  '/students': { minRole: 'faculty' },
  '/obe': { minRole: 'faculty' },
  '/criterion4': { minRole: 'faculty' },
  '/criterion5': { minRole: 'department_hod' },
  '/criterion6': { minRole: 'faculty' },
  '/documents': { minRole: 'student' },
  '/sar': { minRole: 'nba_coordinator' },
  '/analytics': { minRole: 'department_hod' },
  '/settings': { minRole: 'college_admin' },
  '/notifications': { minRole: 'student' },
  '/ai': { minRole: 'faculty' },
};

export function canAccessRoute(profile: UserProfile | null, pathname: string): boolean {
  if (!profile) return false;

  // Find matching route config
  const routeConfig = Object.entries(PROTECTED_ROUTES).find(([route]) =>
    pathname.startsWith(route)
  );

  if (!routeConfig) return true; // Not in the list → allow by default

  const [, access] = routeConfig;

  if (access.allowedRoles) {
    return access.allowedRoles.includes(profile.role);
  }

  if (access.minRole) {
    return isRoleAtLeast(profile.role, access.minRole);
  }

  return true;
}

// ─── Data isolation helpers ──────────────────────────────────────────────────
/**
 * Returns the college_id filter that should be applied to all queries.
 * Super admins can optionally access all colleges.
 */
export function getCollegeFilter(profile: UserProfile | null): string | null {
  if (!profile) return null;
  if (profile.role === 'super_admin') return null; // Super admin sees all
  return profile.college_id;
}

/**
 * Returns the department_id filter for HOD-scoped queries.
 */
export function getDepartmentFilter(profile: UserProfile | null): string | null {
  if (!profile) return null;
  if (['super_admin', 'college_admin', 'nba_coordinator', 'iqac_coordinator'].includes(profile.role)) {
    return null; // Institution-wide access
  }
  return profile.department_id;
}

// ─── Display helpers ─────────────────────────────────────────────────────────
export function getRoleColor(role: UserRole): string {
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
  return colors[role] ?? 'bg-gray-100 text-gray-800';
}
