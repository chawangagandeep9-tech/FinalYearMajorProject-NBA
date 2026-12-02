'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ShieldOff, ArrowLeft, Home } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth-context';
import { ROLE_LABELS } from '@/lib/auth-context';

export default function UnauthorizedPage() {
  const router = useRouter();
  const { profile } = useAuth();

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-red-950/20 to-slate-900 flex items-center justify-center p-6">
      <div className="text-center max-w-md">
        <div className="mx-auto mb-6 flex h-24 w-24 items-center justify-center rounded-full border border-red-500/30 bg-red-500/10">
          <ShieldOff className="h-12 w-12 text-red-400" />
        </div>

        <h1 className="text-4xl font-bold text-white mb-2">Access Denied</h1>
        <p className="text-slate-400 mb-2">
          You don&apos;t have permission to access this page.
        </p>
        {profile && (
          <p className="text-slate-500 text-sm mb-8">
            Your current role is{' '}
            <span className="font-medium text-slate-300">
              {ROLE_LABELS[profile.role]}
            </span>
            . Contact your College Admin or NBA Coordinator to request access.
          </p>
        )}

        <div className="flex items-center justify-center gap-3">
          <Button
            variant="outline"
            onClick={() => router.back()}
            className="border-white/10 text-white hover:bg-white/5"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Go Back
          </Button>
          <Button
            asChild
            className="bg-blue-600 hover:bg-blue-500 text-white"
          >
            <Link href="/dashboard">
              <Home className="mr-2 h-4 w-4" />
              Dashboard
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
