'use client';

import { useAuth, UserRole } from '@/lib/auth-context';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useToast } from '@/hooks/use-toast';
import { ShieldCheck, ChevronDown, Check, UserCheck, Eye, Edit3, KeyRound } from 'lucide-react';

interface RoleOption {
  role: UserRole;
  title: string;
  badge: string;
  colorClass: string;
  desc: string;
  icon: typeof ShieldCheck;
}

const NBA_ROLES: RoleOption[] = [
  {
    role: 'super_admin',
    title: 'Super Admin / Head of Institution',
    badge: 'Approver & Sign-off',
    colorClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30',
    desc: 'Institution-wide sign-off, freeze criteria, final SAR submission to NBA',
    icon: ShieldCheck,
  },
  {
    role: 'nba_coordinator',
    title: 'Program Chair / NBA Coordinator',
    badge: 'Full Aggregation',
    colorClass: 'bg-blue-500/15 text-blue-700 dark:text-blue-400 border-blue-500/30',
    desc: 'Manage departmental criteria, review faculty uploads, run compliance engine',
    icon: UserCheck,
  },
  {
    role: 'faculty',
    title: 'Course Faculty / Criterion In-Charge',
    badge: 'Data Entry & Proofs',
    colorClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30',
    desc: 'Enter CO-PO articulation matrices, student CIE/SEE marks, upload documents',
    icon: Edit3,
  },
  {
    role: 'auditor',
    title: 'External / Internal Auditor',
    badge: 'Read-only Review',
    colorClass: 'bg-purple-500/15 text-purple-700 dark:text-purple-400 border-purple-500/30',
    desc: 'Review SAR scorecards, audit evidence links, enter audit observations',
    icon: Eye,
  },
];

export function RoleSwitcher() {
  const { profile, switchRole } = useAuth();
  const { toast } = useToast();

  const currentRole = profile?.role || 'super_admin';
  const activeRoleConfig =
    NBA_ROLES.find((r) => r.role === currentRole) || NBA_ROLES[0];

  const handleSelect = (r: RoleOption) => {
    switchRole(r.role);
    toast({
      title: `Switched Role to ${r.title}`,
      description: `Active permissions updated: ${r.badge} (${r.desc})`,
    });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="h-9 gap-2 border-primary/20 bg-primary/5 hover:bg-primary/10 transition-colors"
        >
          <KeyRound className="h-4 w-4 text-primary" />
          <div className="hidden sm:flex flex-col items-start text-left leading-tight">
            <span className="text-xs font-semibold text-foreground">
              {activeRoleConfig.title.split('/')[0].trim()}
            </span>
          </div>
          <Badge
            variant="outline"
            className={`text-[10px] px-1.5 py-0 font-medium ${activeRoleConfig.colorClass}`}
          >
            {activeRoleConfig.badge}
          </Badge>
          <ChevronDown className="h-3 w-3 text-muted-foreground opacity-70" />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-80 p-2 shadow-xl">
        <DropdownMenuLabel className="px-2 py-1.5">
          <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            NBA Role-Based Access Control (RBAC)
          </div>
          <p className="text-xs text-muted-foreground font-normal mt-0.5">
            Switch your active role to simulate live permissions & workflows
          </p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator className="my-1" />

        {NBA_ROLES.map((r) => {
          const isSelected = r.role === currentRole;
          const Icon = r.icon;
          return (
            <DropdownMenuItem
              key={r.role}
              onClick={() => handleSelect(r)}
              className={`flex items-start gap-3 p-2.5 rounded-md cursor-pointer transition-colors ${
                isSelected ? 'bg-primary/10 font-medium' : 'hover:bg-muted/80'
              }`}
            >
              <div
                className={`p-1.5 rounded-md mt-0.5 ${
                  isSelected ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                }`}
              >
                <Icon className="h-4 w-4" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-semibold text-foreground truncate">
                    {r.title}
                  </span>
                  {isSelected && <Check className="h-3.5 w-3.5 text-primary shrink-0" />}
                </div>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <Badge variant="outline" className={`text-[9px] px-1 py-0 ${r.colorClass}`}>
                    {r.badge}
                  </Badge>
                </div>
                <p className="text-[11px] text-muted-foreground mt-1 line-clamp-2">
                  {r.desc}
                </p>
              </div>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
