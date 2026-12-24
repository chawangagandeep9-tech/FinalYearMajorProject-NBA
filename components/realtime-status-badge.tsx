'use client';

import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, CloudOff, Loader2, Wifi } from 'lucide-react';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Badge } from '@/components/ui/badge';
import {
  subscribeDatabaseStatus,
  getLastDatabaseError,
} from '@/lib/data/institution-data-service';
import {
  subscribeRealtimeConnectionState,
  type RealtimeConnectionStatus,
} from '@/lib/realtime/realtime-client';
import { cn } from '@/lib/utils';
import { useAuth } from '@/lib/auth-context';

export function RealtimeStatusBadge() {
  const { profile, loading: authLoading } = useAuth();
  const [rtStatus, setRtStatus] = useState<RealtimeConnectionStatus>('unconfigured');
  const [rtError, setRtError] = useState<string | null>(null);
  const [dbError, setDbError] = useState<string | null>(null);
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);

  useEffect(() => {
    setDbError(getLastDatabaseError());

    const rtSub = subscribeRealtimeConnectionState(({ status, error }) => {
      setRtStatus(status);
      setRtError(error);
    });

    const dbSub = subscribeDatabaseStatus((event) => {
      if (event.status === 'error') {
        setDbError(`[${event.table}] ${event.error || 'Database error'}`);
      } else {
        setDbError(null);
        setLastSyncAt(event.timestamp);
      }
    });

    return () => {
      rtSub.unsubscribe();
      dbSub.unsubscribe();
    };
  }, []);

  const isSignedOutPreview = !authLoading && !profile && rtStatus !== 'unconfigured';
  const hasError = !isSignedOutPreview && Boolean(dbError || rtError || rtStatus === 'error');

  const meta = hasError
    ? {
        label: 'Sync Issue',
        icon: AlertTriangle,
        className: 'border-rose-300 bg-rose-50 text-rose-800 dark:bg-rose-950/40 dark:text-rose-200',
      }
    : isSignedOutPreview
    ? {
        label: 'Preview Mode',
        icon: Wifi,
        className: 'border-blue-200 bg-blue-50 text-blue-800 dark:bg-blue-950/40 dark:text-blue-200',
      }
    : rtStatus === 'connected'
    ? {
        label: 'Live DB',
        icon: CheckCircle2,
        className: 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200',
      }
    : rtStatus === 'connecting'
    ? {
        label: 'Connecting',
        icon: Loader2,
        className: 'border-blue-300 bg-blue-50 text-blue-800 dark:bg-blue-950/40 dark:text-blue-200',
      }
    : rtStatus === 'offline'
    ? {
        label: 'Offline',
        icon: CloudOff,
        className: 'border-amber-300 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200',
      }
    : {
        label: 'DB Setup',
        icon: Wifi,
        className: 'border-slate-300 bg-slate-50 text-slate-700 dark:bg-slate-900 dark:text-slate-300',
      };

  const Icon = meta.icon;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="hidden sm:inline-flex items-center focus:outline-none"
          aria-label="Database and real-time sync status"
        >
          <Badge
            variant="outline"
            className={cn('gap-1.5 px-2 py-0.5 text-[11px] font-medium cursor-pointer', meta.className)}
          >
            <Icon
              className={cn(
                'h-3 w-3',
                rtStatus === 'connecting' && !hasError && !isSignedOutPreview && 'animate-spin'
              )}
            />
            {meta.label}
          </Badge>
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 text-xs space-y-2">
        <div className="font-semibold text-sm">Database &amp; Realtime Status</div>
        <div className="flex items-center justify-between text-muted-foreground">
          <span>Session</span>
          <span className="font-medium text-foreground">
            {profile ? 'Authenticated' : 'Public Preview'}
          </span>
        </div>
        <div className="flex items-center justify-between text-muted-foreground">
          <span>Realtime channel</span>
          <span className="font-medium capitalize text-foreground">{isSignedOutPreview ? 'standby' : rtStatus}</span>
        </div>
        {lastSyncAt && !isSignedOutPreview && (
          <div className="flex items-center justify-between text-muted-foreground">
            <span>Last DB op</span>
            <span className="font-medium text-foreground">
              {new Date(lastSyncAt).toLocaleTimeString()}
            </span>
          </div>
        )}
        {isSignedOutPreview && (
          <p className="text-muted-foreground">
            Supabase database is configured. Sign in to load and sync your institution&apos;s live records in real time.
          </p>
        )}
        {!isSignedOutPreview && dbError && (
          <div className="rounded-md border border-rose-200 bg-rose-50 dark:bg-rose-950/40 p-2 text-rose-800 dark:text-rose-200">
            <strong>DB Error:</strong> {dbError}
          </div>
        )}
        {!isSignedOutPreview && rtError && (
          <div className="rounded-md border border-amber-200 bg-amber-50 dark:bg-amber-950/40 p-2 text-amber-800 dark:text-amber-200">
            <strong>Realtime:</strong> {rtError}
          </div>
        )}
        {!dbError && !rtError && rtStatus === 'unconfigured' && (
          <p className="text-muted-foreground">
            Configure <code>NEXT_PUBLIC_SUPABASE_URL</code> and{' '}
            <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to enable live PostgreSQL sync.
          </p>
        )}
      </PopoverContent>
    </Popover>
  );
}
