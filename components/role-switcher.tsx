'use client';

import { useAuth } from '@/lib/auth-context';
import {
  ROLE_LABELS,
  ROLE_DESCRIPTIONS,
  type UserRole,
} from '@/lib/roles';
import { Badge } from '@/components/ui/badge';
import {
  ShieldCheck,
  UserCheck,
  Eye,
  Edit3,
  KeyRound,
  Building2,
  ClipboardCheck,
  GraduationCap,
  Users,
} from 'lucide-react';

const ROLE_META: Record<UserRole, { badge: string; colorClass: string; icon: typeof ShieldCheck }> = {
  super_admin: {
    badge: 'Sign-off',
    colorClass: 'bg-purple-500/15 text-purple-700 dark:text-purple-400 border-purple-500/30',
    icon: ShieldCheck,
  },
  college_admin: {
    badge: 'Institution',
    colorClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30',
    icon: Building2,
  },
  nba_coordinator: {
    badge: 'Coordinator',
    colorClass: 'bg-blue-500/15 text-blue-700 dark:text-blue-400 border-blue-500/30',
    icon: UserCheck,
  },
  iqac_coordinator: {
    badge: 'IQAC Audit',
    colorClass: 'bg-teal-500/15 text-teal-700 dark:text-teal-400 border-teal-500/30',
    icon: ClipboardCheck,
  },
  department_hod: {
    badge: 'Dept HOD',
    colorClass: 'bg-orange-500/15 text-orange-700 dark:text-orange-400 border-orange-500/30',
    icon: Users,
  },
  faculty: {
    badge: 'Faculty',
    colorClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30',
    icon: Edit3,
  },
  auditor: {
    badge: 'Read-only',
    colorClass: 'bg-rose-500/15 text-rose-700 dark:text-rose-400 border-rose-500/30',
    icon: Eye,
  },
  student: {
    badge: 'Student',
    colorClass: 'bg-slate-500/15 text-slate-700 dark:text-slate-400 border-slate-500/30',
    icon: GraduationCap,
  },
};

export function RoleSwitcher() {
  const { profile } = useAuth();

  if (!profile) return null;

  const currentRole = profile.role;
  const meta = ROLE_META[currentRole] || ROLE_META.faculty;

  // Database-verified role indicator only — client-side role switching is disabled
  return (
    <div
      className="flex items-center gap-1.5 rounded-md border border-primary/20 bg-primary/5 px-2.5 py-1.5 h-9"
      title={ROLE_DESCRIPTIONS[currentRole]}
    >
      <KeyRound className="h-3.5 w-3.5 text-primary" />
      <span className="hidden sm:inline text-xs font-semibold text-foreground">
        {ROLE_LABELS[currentRole]}
      </span>
      <Badge variant="outline" className={`text-[10px] px-1.5 py-0 font-medium ${meta.colorClass}`}>
        {meta.badge}
      </Badge>
    </div>
  );
}
