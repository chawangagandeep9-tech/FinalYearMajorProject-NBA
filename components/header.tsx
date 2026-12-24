'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Bell,
  Search,
  Moon,
  Sun,
  LogOut,
  User,
  Settings,
  Menu,
  Shield,
} from 'lucide-react';
import { useTheme } from 'next-themes';
import { useAuth, ROLE_LABELS } from '@/lib/auth-context';
import { getRoleColor } from '@/lib/auth-helpers';

import { RoleSwitcher } from '@/components/role-switcher';
import { RealtimeStatusBadge } from '@/components/realtime-status-badge';
import { DEFAULT_INSTITUTION_PROFILE } from '@/lib/institution-defaults';

interface HeaderProps {
  onMenuClick?: () => void;
}

export function Header({ onMenuClick }: HeaderProps) {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const { profile, signOut, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleSignOut = async () => {
    await signOut();
    router.push('/auth/login');
  };

  if (!mounted) return null;

  const initials = profile
    ? `${profile.first_name?.[0] ?? ''}${profile.last_name?.[0] ?? ''}`.toUpperCase()
    : 'U';

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b bg-card px-4 lg:px-6">
      {/* Mobile Menu */}
      <Button
        variant="ghost"
        size="icon"
        className="lg:hidden"
        onClick={onMenuClick}
      >
        <Menu className="h-5 w-5" />
      </Button>

      {/* Search */}
      <div className="hidden flex-1 lg:flex lg:max-w-md">
        <div className="relative w-full">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Search faculty, students, criteria, documents…"
            className="w-full bg-background pl-8"
          />
        </div>
      </div>

      {/* Institution name */}
      <div className="hidden xl:flex items-center gap-2 text-sm text-muted-foreground">
        <Shield className="h-4 w-4 text-primary shrink-0" />
        <span className="max-w-[260px] truncate font-medium">
          {profile?.college_name || DEFAULT_INSTITUTION_PROFILE.institutionName}
        </span>
      </div>

      {/* Right Side */}
      <div className="flex flex-1 items-center justify-end gap-2">
        {/* Live Database / Realtime Sync Status */}
        <RealtimeStatusBadge />

        {/* Role Switcher */}
        <RoleSwitcher />

        {/* Theme Toggle */}
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
        >
          <Sun className="h-5 w-5 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
          <Moon className="absolute h-5 w-5 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
          <span className="sr-only">Toggle theme</span>
        </Button>

        {/* Notifications */}
        <Button variant="ghost" size="icon" className="relative">
          <Bell className="h-5 w-5" />
          <Badge className="absolute -right-1 -top-1 h-5 w-5 rounded-full p-0 text-xs">
            3
          </Badge>
        </Button>

        {/* User Menu / Sign In CTAs */}
        {!loading && !profile && (
          <div className="flex items-center gap-1.5">
            <Button asChild variant="outline" size="sm" className="h-8 text-xs">
              <Link href="/auth/login">Sign In</Link>
            </Button>
            <Button asChild size="sm" className="hidden sm:inline-flex h-8 text-xs">
              <Link href="/auth/register">Register</Link>
            </Button>
          </div>
        )}
        {!loading && profile && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="relative h-9 gap-2 px-2">
                <Avatar className="h-8 w-8">
                  <AvatarImage src={profile?.profile_image_url ?? ''} alt={profile?.full_name} />
                  <AvatarFallback className="bg-primary text-primary-foreground text-xs font-semibold">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <div className="hidden flex-col items-start text-left md:flex">
                  <span className="text-sm font-medium">
                    {profile?.full_name || 'Guest Preview'}
                  </span>
                  {profile && (
                    <span className={cn(
                      'text-xs rounded px-1 py-0.5 font-medium',
                      getRoleColor(profile.role)
                    )}>
                      {ROLE_LABELS[profile.role]}
                    </span>
                  )}
                </div>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              <DropdownMenuLabel>
                <div className="flex flex-col space-y-1">
                  <p className="text-sm font-medium">{profile?.full_name}</p>
                  <p className="text-xs text-muted-foreground">{profile?.email}</p>
                  {profile?.college_name && (
                    <p className="text-xs text-muted-foreground truncate">{profile.college_name}</p>
                  )}
                  {profile?.department_name && (
                    <p className="text-xs text-muted-foreground">{profile.department_name}</p>
                  )}
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link href="/settings/profile" className="cursor-pointer">
                  <User className="mr-2 h-4 w-4" />
                  My Profile
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/settings" className="cursor-pointer">
                  <Settings className="mr-2 h-4 w-4" />
                  Settings
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="text-destructive focus:text-destructive cursor-pointer"
                onClick={handleSignOut}
              >
                <LogOut className="mr-2 h-4 w-4" />
                Sign Out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </header>
  );
}
