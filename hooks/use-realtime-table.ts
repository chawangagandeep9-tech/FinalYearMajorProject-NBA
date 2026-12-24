'use client';

import { useEffect, useRef, useState } from 'react';
import {
  joinInstitutionPresence,
  subscribeToTableChanges,
  type RealtimeChangePayload,
  type RealtimeConnectionStatus,
  type RealtimeEventType,
  type RealtimePresenceMember,
} from '@/lib/realtime/realtime-client';

/**
 * Subscribes a client component to live tenant-scoped row changes on one or more tables.
 * Uses debouncing so rapid bulk imports trigger a single clean UI refresh.
 */
export function useRealtimeTable<T = Record<string, any>>(params: {
  tables: string | string[];
  collegeId?: string;
  event?: RealtimeEventType;
  enabled?: boolean;
  debounceMs?: number;
  onChange: (payload: RealtimeChangePayload<T>) => void;
}): { status: RealtimeConnectionStatus; error: string | null } {
  const {
    tables,
    collegeId,
    event = '*',
    enabled = true,
    debounceMs = 150,
    onChange,
  } = params;

  const [status, setStatus] = useState<RealtimeConnectionStatus>('unconfigured');
  const [error, setError] = useState<string | null>(null);
  const onChangeRef = useRef(onChange);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tablesKey = Array.isArray(tables) ? tables.join(',') : tables;

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    if (!enabled || !tablesKey) return;

    const tableList = tablesKey
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const subs = tableList.map((table) =>
      subscribeToTableChanges<T>({
        table,
        collegeId,
        event,
        onChange: (payload) => {
          if (debounceMs <= 0) {
            onChangeRef.current(payload);
            return;
          }
          if (timerRef.current) clearTimeout(timerRef.current);
          timerRef.current = setTimeout(() => {
            onChangeRef.current(payload);
          }, debounceMs);
        },
        onStatusChange: (nextStatus, nextError) => {
          setStatus(nextStatus);
          setError(nextError ?? null);
        },
      })
    );

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      subs.forEach((s) => s.unsubscribe());
    };
  }, [tablesKey, collegeId, event, enabled, debounceMs]);

  return { status, error };
}

/**
 * Tracks active collaborators viewing or editing the same NBA criterion/page in real time.
 */
export function useCriterionPresence(params: {
  roomKey: string;
  userId?: string;
  name?: string;
  role?: string;
  collegeId?: string;
  enabled?: boolean;
}): RealtimePresenceMember[] {
  const { roomKey, userId, name, role, collegeId, enabled = true } = params;
  const [members, setMembers] = useState<RealtimePresenceMember[]>([]);

  useEffect(() => {
    if (!enabled || !userId || !name || !collegeId) {
      setMembers([]);
      return;
    }

    const sub = joinInstitutionPresence({
      roomKey,
      collegeId,
      member: {
        userId,
        name,
        role: role || 'faculty',
        location: roomKey,
      },
      onSync: setMembers,
    });

    return () => {
      sub.unsubscribe();
    };
  }, [roomKey, userId, name, role, collegeId, enabled]);

  return members;
}
