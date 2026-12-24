'use client';

import { ReactNode, useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Sidebar } from '@/components/sidebar';
import { Header } from '@/components/header';
import { cn } from '@/lib/utils';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { useAuth } from '@/lib/auth-context';
import { canAccessRoute } from '@/lib/auth-helpers';
import Link from 'next/link';

interface AppShellProps {
  children: ReactNode;
  allowPublicPreview?: boolean;
}

export function AppShell({ children, allowPublicPreview = true }: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { profile, loading } = useAuth();

  const isLocalDevPreview =
    process.env.NODE_ENV === 'development' &&
    process.env.NEXT_PUBLIC_DEV_PREVIEW === 'true';
  const showUnauthPreview = allowPublicPreview || isLocalDevPreview;

  useEffect(() => {
    if (loading) return;
    if (!profile) {
      if (!showUnauthPreview) {
        router.replace(`/auth/login?redirectTo=${encodeURIComponent(pathname || '/dashboard')}`);
      }
      return;
    }
    if (!canAccessRoute(profile, pathname)) {
      router.replace('/unauthorized');
    }
  }, [loading, profile, pathname, router, showUnauthPreview]);

  return (
    <div className="min-h-screen bg-background">
      {/* Desktop Sidebar */}
      <div className="hidden lg:block">
        <Sidebar />
      </div>

      {/* Mobile Sidebar */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-64 p-0">
          <Sidebar />
        </SheetContent>
      </Sheet>

      {/* Main Content */}
      <div className={cn('lg:pl-64', 'transition-all duration-300')}>
        <Header onMenuClick={() => setMobileOpen(!mobileOpen)} />
        {showUnauthPreview && !loading && !profile && (
          <div className="mx-4 mt-4 lg:mx-6 rounded-lg border border-blue-200 bg-blue-50 dark:border-blue-900 dark:bg-blue-950/40 px-4 py-2.5 text-xs text-blue-900 dark:text-blue-200 flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong>Public Preview Mode:</strong> Exploring the live NBA GAPC V4.0 dashboard UI without signing in. Private institution records and real-time database edits require authentication.
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <Link
                href="/auth/login"
                className="inline-flex items-center rounded-md bg-primary px-3 py-1 text-[11px] font-semibold text-primary-foreground hover:opacity-90"
              >
                Sign In
              </Link>
              <Link
                href="/auth/register"
                className="inline-flex items-center rounded-md border border-blue-300 dark:border-blue-700 bg-background px-3 py-1 text-[11px] font-semibold text-foreground hover:bg-accent"
              >
                Create Account
              </Link>
            </div>
          </div>
        )}
        <main className="p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
