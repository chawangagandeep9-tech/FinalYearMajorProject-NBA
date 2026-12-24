/**
 * Database-Agnostic Real-Time Subscription & Presence Client
 *
 * Isolates live change subscriptions and collaborative presence behind a clean adapter
 * so components and domain engines stay decoupled from Supabase-specific channel APIs.
 */

import { supabase } from '../supabase';
import { getActiveInstitutionId, getSupabaseCollegeId, isSupabaseConfigured } from '../storage';

export type RealtimeConnectionStatus =
  | 'unconfigured'
  | 'connecting'
  | 'connected'
  | 'offline'
  | 'error';

export type RealtimeEventType = 'INSERT' | 'UPDATE' | 'DELETE' | '*';

export interface RealtimeChangePayload<T = Record<string, any>> {
  table: string;
  eventType: 'INSERT' | 'UPDATE' | 'DELETE';
  newRecord: T | null;
  oldRecord: Partial<T> | null;
  commitTimestamp?: string;
}

export interface RealtimePresenceMember {
  userId: string;
  name: string;
  role: string;
  location: string;
  onlineAt: string;
}

export interface TableSubscriptionOptions<T = Record<string, any>> {
  table: string;
  collegeId?: string;
  event?: RealtimeEventType;
  onChange: (payload: RealtimeChangePayload<T>) => void;
  onStatusChange?: (status: RealtimeConnectionStatus, error?: string | null) => void;
}

export interface Unsubscribable {
  unsubscribe: () => void;
}

type StatusListener = (state: { status: RealtimeConnectionStatus; error: string | null }) => void;

const statusListeners = new Set<StatusListener>();
let currentStatus: RealtimeConnectionStatus = isSupabaseConfigured() ? 'connecting' : 'unconfigured';
let currentError: string | null = null;
const activeChannels = new Set<string>();

function broadcastStatus(status: RealtimeConnectionStatus, error: string | null = null): void {
  currentStatus = status;
  currentError = error;
  statusListeners.forEach((listener) => {
    try {
      listener({ status, error });
    } catch {
      // Ignore failing listeners
    }
  });
}

export function getRealtimeConnectionState(): {
  status: RealtimeConnectionStatus;
  error: string | null;
  activeSubscriptions: number;
} {
  return {
    status: isSupabaseConfigured() ? currentStatus : 'unconfigured',
    error: currentError,
    activeSubscriptions: activeChannels.size,
  };
}

export function subscribeRealtimeConnectionState(listener: StatusListener): Unsubscribable {
  statusListeners.add(listener);
  listener({
    status: isSupabaseConfigured() ? currentStatus : 'unconfigured',
    error: currentError,
  });
  return {
    unsubscribe: () => {
      statusListeners.delete(listener);
    },
  };
}

/**
 * Subscribes to live row changes (`INSERT`/`UPDATE`/`DELETE`) on a tenant-scoped table.
 * Safely returns a no-op unsubscriber when Supabase is unconfigured or in headless tests.
 */
export function subscribeToTableChanges<T = Record<string, any>>(
  options: TableSubscriptionOptions<T>
): Unsubscribable {
  if (typeof window === 'undefined' || !isSupabaseConfigured()) {
    options.onStatusChange?.('unconfigured', null);
    return { unsubscribe: () => {} };
  }

  const collegeUuid = getSupabaseCollegeId(options.collegeId || getActiveInstitutionId());
  if (!collegeUuid) {
    options.onStatusChange?.('offline', 'Waiting for authenticated institution scope.');
    return { unsubscribe: () => {} };
  }

  const event = options.event || '*';
  const channelName = `rt:${options.table}:${collegeUuid}:${event}:${Math.random().toString(36).slice(2, 8)}`;
  activeChannels.add(channelName);
  broadcastStatus('connecting');

  const channel = supabase
    .channel(channelName)
    .on(
      'postgres_changes' as any,
      {
        event,
        schema: 'public',
        table: options.table,
        filter: `college_id=eq.${collegeUuid}`,
      },
      (raw: any) => {
        const evt = String(raw?.eventType || '').toUpperCase();
        if (evt !== 'INSERT' && evt !== 'UPDATE' && evt !== 'DELETE') return;
        options.onChange({
          table: options.table,
          eventType: evt,
          newRecord: (raw?.new && Object.keys(raw.new).length > 0 ? raw.new : null) as T | null,
          oldRecord: (raw?.old && Object.keys(raw.old).length > 0 ? raw.old : null) as Partial<T> | null,
          commitTimestamp: raw?.commit_timestamp,
        });
      }
    )
    .subscribe((status: string, err?: Error) => {
      if (status === 'SUBSCRIBED') {
        broadcastStatus('connected', null);
        options.onStatusChange?.('connected', null);
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        const msg = err?.message || `Realtime channel ${status.toLowerCase()} on ${options.table}`;
        broadcastStatus('error', msg);
        options.onStatusChange?.('error', msg);
      } else if (status === 'CLOSED') {
        broadcastStatus('offline', null);
        options.onStatusChange?.('offline', null);
      }
    });

  return {
    unsubscribe: () => {
      activeChannels.delete(channelName);
      supabase.removeChannel(channel).catch(() => {});
      if (activeChannels.size === 0 && isSupabaseConfigured()) {
        broadcastStatus('connected', null);
      }
    },
  };
}

/**
 * Joins a shared presence room (e.g. `criterion:C5`) scoped to the active institution
 * so coordinators and HODs can see who else is viewing/editing concurrently.
 */
export function joinInstitutionPresence(params: {
  roomKey: string;
  member: Omit<RealtimePresenceMember, 'onlineAt'>;
  collegeId?: string;
  onSync: (members: RealtimePresenceMember[]) => void;
}): Unsubscribable {
  if (typeof window === 'undefined' || !isSupabaseConfigured()) {
    return { unsubscribe: () => {} };
  }

  const collegeUuid = getSupabaseCollegeId(params.collegeId || getActiveInstitutionId());
  if (!collegeUuid) {
    return { unsubscribe: () => {} };
  }

  const channelName = `presence:${collegeUuid}:${params.roomKey}`;
  const channel = supabase.channel(channelName, {
    config: { presence: { key: params.member.userId } },
  });

  channel
    .on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState() as Record<string, RealtimePresenceMember[]>;
      const list: RealtimePresenceMember[] = [];
      Object.values(state).forEach((entries) => {
        if (Array.isArray(entries) && entries.length > 0) {
          list.push(entries[0]);
        }
      });
      params.onSync(list);
    })
    .subscribe(async (status: string) => {
      if (status === 'SUBSCRIBED') {
        await channel.track({
          ...params.member,
          onlineAt: new Date().toISOString(),
        });
      }
    });

  return {
    unsubscribe: () => {
      supabase.removeChannel(channel).catch(() => {});
    },
  };
}
