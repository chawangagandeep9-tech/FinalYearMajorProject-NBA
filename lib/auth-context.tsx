'use client';

import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import { createBrowserClient } from '@supabase/ssr';
import type { User, Session } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { isSupabaseConfigured, setActiveInstitutionId } from './storage';
import type { Database } from './types/database';
import {
  USER_ROLES,
  UserRole,
  ROLE_LABELS,
  ROLE_TITLES,
  Permission,
  ROLE_PERMISSIONS,
  normalizeRole,
} from './roles';

export { USER_ROLES, ROLE_LABELS, ROLE_TITLES, ROLE_PERMISSIONS, normalizeRole };
export type { UserRole, Permission };

function getSupabaseClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co',
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder-anon-key'
  );
}

// ─── User profile (joined from our users table) ───────────────────────────────
export interface UserProfile {
  id: string;
  auth_id?: string | null;
  email: string;
  role: UserRole;
  first_name: string;
  last_name: string;
  full_name: string;
  college_id: string | null;
  department_id: string | null;
  program_id?: string | null;
  designation: string | null;
  employee_id: string | null;
  student_id: string | null;
  profile_image_url: string | null;
  college_name?: string;
  department_name?: string;
}

// ─── Context type ─────────────────────────────────────────────────────────────
interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: UserProfile | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (data: SignUpData) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  forgotPassword: (email: string) => Promise<{ error: string | null }>;
  resetPassword: (password: string) => Promise<{ error: string | null }>;
  hasRole: (roles: UserRole | UserRole[]) => boolean;
  hasPermission: (permission: Permission) => boolean;
  refreshProfile: () => Promise<void>;
  redeemInvitation: (invitationCode: string) => Promise<{ error: string | null }>;
  setActiveInstitution: (collegeId: string | null, collegeName?: string) => void;
}

export interface SignUpData {
  email: string;
  password: string;
  first_name: string;
  last_name: string;
  role?: 'faculty' | 'student';
  invitation_code?: string;
  college_id?: string;
  department_id?: string;
  program_id?: string;
  designation?: string;
  employee_id?: string;
}

// ─── Context ─────────────────────────────────────────────────────────────────
const AuthContext = createContext<AuthContextType | undefined>(undefined);

// ─── Provider ────────────────────────────────────────────────────────────────
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  // Memoize client instance so auth listeners and callbacks do not churn on every render
  const supabase = useMemo(() => getSupabaseClient(), []);
  const router = useRouter();

  const fetchProfile = useCallback(async (userId: string) => {
    try {
      // Canonical lookup via auth_id (matching handle_new_auth_user trigger)
      let { data, error } = await supabase
        .from('users')
        .select(`
          id, auth_id, email, role, first_name, last_name,
          college_id, department_id, designation,
          employee_id, student_id, profile_image_url,
          colleges(name),
          departments(name)
        `)
        .eq('auth_id', userId)
        .limit(1)
        .maybeSingle();

      // Legacy fallback for pre-017 rows whose id matched auth.uid() before auth_id backfill
      if (!data && !error) {
        const legacyRes = await supabase
          .from('users')
          .select(`
            id, auth_id, email, role, first_name, last_name,
            college_id, department_id, designation,
            employee_id, student_id, profile_image_url,
            colleges(name),
            departments(name)
          `)
          .eq('id', userId)
          .limit(1)
          .maybeSingle();
        data = legacyRes.data;
        error = legacyRes.error;
      }

      if (error || !data) return null;

      // Read canonical verified institution membership if present (gracefully ignored if migration 021 not yet applied)
      let membershipRole: string | null = null;
      let membershipCollegeId: string | null = null;
      let membershipDepartmentId: string | null = null;
      let membershipProgramId: string | null = null;
      try {
        const { data: membership } = await supabase
          .from('user_institution_memberships')
          .select('role, college_id, department_id, program_id')
          .eq('auth_id', userId)
          .eq('is_active', true)
          .order('is_primary', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (membership) {
          membershipRole = membership.role;
          membershipCollegeId = membership.college_id;
          membershipDepartmentId = membership.department_id;
          membershipProgramId = membership.program_id;
        }
      } catch {
        // Pre-migration fallback to public.users fields
      }

      const canonicalRole = normalizeRole(membershipRole || data.role, 'faculty');
      const resolvedCollegeId = membershipCollegeId ?? data.college_id;
      const resolvedDeptId = membershipDepartmentId ?? data.department_id;

      const profileData: UserProfile = {
        id: data.id,
        auth_id: data.auth_id,
        email: data.email,
        role: canonicalRole,
        first_name: data.first_name,
        last_name: data.last_name,
        full_name: `${data.first_name} ${data.last_name}`.trim(),
        college_id: resolvedCollegeId,
        department_id: resolvedDeptId,
        program_id: membershipProgramId ?? (data as any).program_id ?? null,
        designation: data.designation,
        employee_id: data.employee_id,
        student_id: data.student_id,
        profile_image_url: data.profile_image_url,
        college_name: (data as any).colleges?.name,
        department_name: (data as any).departments?.name,
      };

      setActiveInstitutionId(profileData.college_id);
      return profileData;
    } catch {
      return null;
    }
  }, [supabase]);

  const refreshProfile = useCallback(async () => {
    if (!user) return;
    const profileData = await fetchProfile(user.id);
    if (profileData) setProfile(profileData);
  }, [user, fetchProfile]);

  useEffect(() => {
    let mounted = true;

    async function initAuth() {
      if (!isSupabaseConfigured()) {
        if (mounted) setLoading(false);
        return;
      }

      const { data: { session: initialSession } } = await supabase.auth.getSession();

      if (!mounted) return;

      if (initialSession?.user) {
        setSession(initialSession);
        setUser(initialSession.user);
        const profileData = await fetchProfile(initialSession.user.id);
        if (mounted && profileData) setProfile(profileData);
      }
      if (mounted) setLoading(false);
    }

    initAuth();

    if (!isSupabaseConfigured()) {
      return () => {
        mounted = false;
      };
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, newSession) => {
        if (!mounted) return;

        setSession(newSession);
        setUser(newSession?.user ?? null);

        if (newSession?.user) {
          const profileData = await fetchProfile(newSession.user.id);
          if (mounted && profileData) setProfile(profileData);
        } else {
          setProfile(null);
          setActiveInstitutionId(null);
        }

        if (event === 'SIGNED_OUT') {
          router.push('/auth/login');
        }
      }
    );

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [supabase, fetchProfile, router]);

  const signIn = async (email: string, password: string): Promise<{ error: string | null }> => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { error: error.message };
    return { error: null };
  };

  const signUp = async (data: SignUpData): Promise<{ error: string | null }> => {
    // Public self-registration only permits faculty/student; elevated roles require an admin invitation validated in DB trigger
    const publicRole: 'faculty' | 'student' = data.role === 'student' ? 'student' : 'faculty';

    const { data: authData, error: authError } = await supabase.auth.signUp({
      email: data.email,
      password: data.password,
      options: {
        data: {
          first_name: data.first_name,
          last_name: data.last_name,
          role: publicRole,
          invitation_code: data.invitation_code?.trim() || null,
          designation: data.designation || null,
          employee_id: data.employee_id || null,
        },
      },
    });

    if (authError) return { error: authError.message };
    if (!authData.user) return { error: 'Failed to create account' };

    // Profile row in `public.users` & `user_institution_memberships` is created atomically by `handle_new_auth_user()` trigger
    if (authData.session) {
      const createdProfile = await fetchProfile(authData.user.id);
      if (createdProfile) setProfile(createdProfile);
    }

    return { error: null };
  };

  const signOut = async () => {
    setActiveInstitutionId(null);
    await supabase.auth.signOut();
  };

  const forgotPassword = async (email: string): Promise<{ error: string | null }> => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/reset-password`,
    });
    return { error: error?.message ?? null };
  };

  const resetPassword = async (password: string): Promise<{ error: string | null }> => {
    const { error } = await supabase.auth.updateUser({ password });
    return { error: error?.message ?? null };
  };

  // Database-verified authenticated profile only — never fall back to a mock or elevated profile
  const activeProfile = profile;

  const redeemInvitation = useCallback(async (invitationCode: string): Promise<{ error: string | null }> => {
    const { error } = await supabase.rpc('accept_institution_invitation', {
      p_invitation_code: invitationCode.trim(),
    });
    if (error) return { error: error.message };
    if (user) {
      const updated = await fetchProfile(user.id);
      if (updated) setProfile(updated);
    }
    return { error: null };
  }, [supabase, user, fetchProfile]);

  const setActiveInstitution = useCallback((collegeId: string | null, collegeName?: string) => {
    setProfile((prev) => {
      if (!prev || prev.role !== 'super_admin') return prev;
      setActiveInstitutionId(collegeId);
      return {
        ...prev,
        college_id: collegeId,
        college_name: collegeName || prev.college_name,
      };
    });
  }, []);

  const hasRole = (roles: UserRole | UserRole[]): boolean => {
    if (!activeProfile) return false;
    const roleArray = (Array.isArray(roles) ? roles : [roles]).map((r) => normalizeRole(r));
    return roleArray.includes(activeProfile.role);
  };

  const hasPermission = (permission: Permission): boolean => {
    if (!activeProfile) return false;
    return ROLE_PERMISSIONS[activeProfile.role]?.includes(permission) ?? false;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile: activeProfile,
        loading,
        signIn,
        signUp,
        signOut,
        forgotPassword,
        resetPassword,
        hasRole,
        hasPermission,
        refreshProfile,
        redeemInvitation,
        setActiveInstitution,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
