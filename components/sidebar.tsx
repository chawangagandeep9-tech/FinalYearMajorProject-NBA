'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import {
  LayoutDashboard,
  FileCheck,
  Users,
  GraduationCap,
  BookOpen,
  FolderOpen,
  FileText,
  ClipboardCheck,
  BarChart3,
  Bell,
  Settings,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Building2,
  Target,
  Brain,
  Shield,
  ClipboardList,
  FlaskConical,
  TrendingUp,
  HeartHandshake,
  Upload,
  Layers,
} from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';

type NavItem = {
  title: string;
  href: string;
  icon: typeof LayoutDashboard;
  badge?: string | number;
  badgeColor?: string;
  children?: {
    title: string;
    href: string;
    icon: typeof LayoutDashboard;
    badge?: string;
    badgeColor?: string;
  }[];
};

const mainNavItems: NavItem[] = [
  {
    title: 'Dashboard',
    href: '/dashboard',
    icon: LayoutDashboard,
  },
  {
    title: 'Dataset Import',
    href: '/import',
    icon: Upload,
    badge: 'Real Data',
    badgeColor: 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30',
  },
  {
    title: 'Setup & Onboarding',
    href: '/onboarding',
    icon: Layers,
  },
  {
    title: 'NBA Criteria (1000 Pts)',
    href: '/criteria',
    icon: FileCheck,
    children: [
      { title: 'Overview & Matrix', href: '/criteria', icon: FileCheck },
      { title: 'C1: Curriculum & PEOs (120)', href: '/criteria#c1', icon: BookOpen },
      { title: 'C2: Outcomes Attainment (100)', href: '/obe', icon: Target },
      { title: 'C3: Teaching-Learning (120)', href: '/courses', icon: BookOpen },
      { title: 'C4: Student Performance (120)', href: '/criterion4', icon: GraduationCap },
      { title: 'C5: Faculty & Retention (100)', href: '/criterion5', icon: Users },
      { title: 'C6: Facilities & Labs (120)', href: '/criterion6', icon: FlaskConical },
      { title: 'C7: Continuous Imprv (80)', href: '/criteria#c7', icon: TrendingUp },
      { title: 'C8: First Year Academics (50)', href: '/criteria#c8', icon: ClipboardList },
      { title: 'C9: Student Support (120)', href: '/criteria#c9', icon: HeartHandshake },
      { title: 'C10: Governance & Budget (70)', href: '/criteria#c10', icon: Building2 },
    ],
  },
  {
    title: 'Faculty',
    href: '/faculty',
    icon: Users,
    children: [
      { title: 'Faculty Directory', href: '/faculty', icon: Users },
      { title: 'Criterion 5 - Faculty', href: '/criterion5', icon: ClipboardList },
    ],
  },
  {
    title: 'Students',
    href: '/students',
    icon: GraduationCap,
    children: [
      { title: 'Student Directory', href: '/students', icon: Users },
      { title: 'Criterion 4 - Performance', href: '/criterion4', icon: ClipboardList },
    ],
  },
  {
    title: 'Facilities',
    href: '/criterion6',
    icon: FlaskConical,
  },
  {
    title: 'OBE Management',
    href: '/obe',
    icon: Target,
  },
  {
    title: 'Courses',
    href: '/courses',
    icon: BookOpen,
  },
  {
    title: 'Documents',
    href: '/documents',
    icon: FolderOpen,
  },
  {
    title: 'SAR Automation',
    href: '/sar',
    icon: FileText,
  },
  {
    title: 'Audit & Compliance',
    href: '/audit',
    icon: Shield,
  },
  {
    title: 'Analytics',
    href: '/analytics',
    icon: BarChart3,
  },
  {
    title: 'AI Assistant',
    href: '/ai',
    icon: Brain,
  },
];

const bottomNavItems = [
  {
    title: 'Notifications',
    href: '/notifications',
    icon: Bell,
    badge: 3,
  },
  {
    title: 'Settings',
    href: '/settings',
    icon: Settings,
  },
];

function NavItemRenderer({
  item,
  pathname,
  collapsed,
}: {
  item: NavItem;
  pathname: string;
  collapsed: boolean;
}) {
  const isActive = pathname.startsWith(item.href);
  const hasChildren = item.children && item.children.length > 0;
  const childActive = hasChildren && item.children!.some((c) => pathname.startsWith(c.href));
  const [expanded, setExpanded] = useState(childActive || isActive);

  return (
    <div>
      <Tooltip key={item.href}>
        <TooltipTrigger asChild>
          {hasChildren ? (
            <button
              onClick={() => setExpanded(!expanded)}
              className={cn(
                'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                childActive
                  ? 'bg-primary/10 text-primary'
                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
              )}
            >
              <item.icon className="h-5 w-5 shrink-0" />
              {!collapsed && <span className="flex-1 text-left">{item.title}</span>}
              {!collapsed && (
                <ChevronDown className={cn('h-4 w-4 transition-transform', expanded && 'rotate-180')} />
              )}
            </button>
          ) : (
            <Link
              href={item.href}
              className={cn(
                'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
              )}
            >
              <item.icon className="h-5 w-5 shrink-0" />
              {!collapsed && <span>{item.title}</span>}
            </Link>
          )}
        </TooltipTrigger>
        {collapsed && (
          <TooltipContent side="right">{item.title}</TooltipContent>
        )}
      </Tooltip>

      {hasChildren && expanded && !collapsed && (
        <div className="ml-4 mt-1 space-y-1 border-l pl-3">
          {item.children!.map((child) => {
            const childIsActive = pathname.startsWith(child.href);
            return (
              <Link
                key={child.href}
                href={child.href}
                className={cn(
                  'flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm transition-colors',
                  childIsActive
                    ? 'bg-primary/10 font-medium text-primary'
                    : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                )}
              >
                <child.icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{child.title}</span>
                {child.badge && (
                  <Badge
                    variant="outline"
                    className={cn(
                      'ml-auto text-[9px] px-1 py-0 font-medium shrink-0',
                      child.badgeColor
                    )}
                  >
                    {child.badge}
                  </Badge>
                )}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function Sidebar() {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);

  return (
    <TooltipProvider delayDuration={0}>
      <aside
        className={cn(
          'fixed left-0 top-0 z-40 h-screen border-r bg-card transition-all duration-300',
          collapsed ? 'w-16' : 'w-64'
        )}
      >
        <div className="flex h-full flex-col">
          {/* Logo */}
          <div className="flex h-16 items-center border-b px-4">
            <Link href="/dashboard" className="flex items-center gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary">
                <Building2 className="h-6 w-6 text-primary-foreground" />
              </div>
              {!collapsed && (
                <div className="flex flex-col">
                  <span className="text-sm font-bold text-foreground">NBA AMS</span>
                  <span className="text-xs text-muted-foreground">Accreditation</span>
                </div>
              )}
            </Link>
          </div>

          {/* Navigation */}
          <nav className="flex-1 space-y-1 overflow-y-auto p-2">
            {mainNavItems.map((item) => (
              <NavItemRenderer
                key={item.href}
                item={item}
                pathname={pathname}
                collapsed={collapsed}
              />
            ))}
          </nav>

          {/* Bottom Navigation */}
          <div className="border-t p-2">
            {bottomNavItems.map((item) => (
              <Tooltip key={item.href}>
                <TooltipTrigger asChild>
                  <Link
                    href={item.href}
                    className={cn(
                      'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                      pathname.startsWith(item.href)
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                    )}
                  >
                    <div className="relative">
                      <item.icon className="h-5 w-5 shrink-0" />
                      {item.badge && !collapsed && (
                        <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-destructive text-[10px] text-destructive-foreground">
                          {item.badge}
                        </span>
                      )}
                    </div>
                    {!collapsed && <span>{item.title}</span>}
                  </Link>
                </TooltipTrigger>
                {collapsed && (
                  <TooltipContent side="right">{item.title}</TooltipContent>
                )}
              </Tooltip>
            ))}

            {/* Collapse Button */}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setCollapsed(!collapsed)}
              className="mt-2 w-full justify-center"
            >
              {collapsed ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <ChevronLeft className="h-4 w-4" />
              )}
            </Button>
          </div>
        </div>
      </aside>
    </TooltipProvider>
  );
}
