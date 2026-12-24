/**
 * Server-Side Supabase Client & Verified Session Helpers
 * Strictly uses `@supabase/ssr` with the public anon key + user session cookies
 * so PostgreSQL Row-Level Security (RLS) is ALWAYS enforced.
 * Never uses or references elevated server-admin database keys.
 */

import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';
import type { Database } from '../types/database';
import { isSupabaseConfigured } from '../storage';
import { normalizeRole, type UserRole } from '../roles';

export interface VerifiedServerContext {
  userId: string;
  email: string;
  collegeId: string | null;
  role: UserRole;
  supabase: ReturnType<typeof createServerClient<Database>>;
}

export function createSupabaseServerClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey || !isSupabaseConfigured()) {
    return null;
  }

  const cookieStore = cookies();
  return createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Route handlers/Server Components may reject cookie mutation on read-only responses.
        }
      },
    },
  });
}

/**
 * Validates the authenticated Supabase user and loads their institution membership scope.
 * Returns null if unconfigured or unauthenticated.
 */
export async function getVerifiedServerContext(): Promise<VerifiedServerContext | null> {
  const supabase = createSupabaseServerClient();
  if (!supabase) return null;

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  let collegeId: string | null = null;
  let role: UserRole = 'faculty';

  const { data: userRow } = await supabase
    .from('users')
    .select('college_id, role')
    .eq('auth_id', user.id)
    .limit(1)
    .maybeSingle();

  if (userRow) {
    collegeId = userRow.college_id ?? null;
    role = normalizeRole(userRow.role, 'faculty');
  }

  try {
    const { data: membership } = await supabase
      .from('user_institution_memberships')
      .select('college_id, role')
      .eq('auth_id', user.id)
      .eq('is_active', true)
      .order('is_primary', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (membership) {
      collegeId = membership.college_id ?? collegeId;
      role = normalizeRole(membership.role, role);
    }
  } catch {
    // Fallback to public.users scope if migration 021 membership table is not applied yet
  }

  return {
    userId: user.id,
    email: user.email || '',
    collegeId,
    role,
    supabase,
  };
}

/**
 * Fetches authoritative database counts for server-side cross-checking of AI prompts.
 */
export async function loadServerInstitutionSnapshot(
  ctx: VerifiedServerContext,
  academicYear: string
): Promise<{
  facultyCount: number;
  activeFacultyCount: number;
  evidenceCount: number;
  verifiedEvidenceCount: number;
  approvedCriteriaCount: number;
} | null> {
  if (!ctx.collegeId) return null;

  const [facRes, evidRes, appRes] = await Promise.all([
    ctx.supabase
      .from('faculty_master')
      .select('id, currently_associated', { count: 'exact' })
      .eq('college_id', ctx.collegeId),
    ctx.supabase
      .from('evidence_repository')
      .select('id, verification_status', { count: 'exact' })
      .eq('college_id', ctx.collegeId)
      .eq('is_latest_version', true),
    ctx.supabase
      .from('criterion_approvals')
      .select('criterion_no, status')
      .eq('college_id', ctx.collegeId)
      .eq('academic_year', academicYear),
  ]);

  if (facRes.error && evidRes.error && appRes.error) {
    return null;
  }

  const facRows = facRes.data || [];
  const evidRows = evidRes.data || [];
  const appRows = appRes.data || [];

  return {
    facultyCount: facRes.count ?? facRows.length,
    activeFacultyCount: facRows.filter((f: any) => f.currently_associated !== false).length,
    evidenceCount: evidRes.count ?? evidRows.length,
    verifiedEvidenceCount: evidRows.filter((e: any) => e.verification_status === 'verified').length,
    approvedCriteriaCount: appRows.filter((a: any) => a.status === 'approved').length,
  };
}
