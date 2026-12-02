'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { createBrowserClient } from '@supabase/ssr';
import type { User, Session } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';

function getSupabaseClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}

// ─── Role definitions ────────────────────────────────────────────────────────
export type UserRole =
  | 'super_admin'
  | 'college_admin'
  | 'iqac_coordinator'
  | 'nba_coordinator'
  | 'department_hod'
  | 'faculty'
  | 'student'
  | 'auditor';

export const ROLE_LABELS: Record<UserRole, string> = {
  super_admin: 'Super Admin',
  college_admin: 'College Admin',
  iqac_coordinator: 'IQAC Coordinator',
  nba_coordinator: 'NBA Coordinator',
  department_hod: 'HOD',
  faculty: 'Faculty',
  student: 'Student',
  auditor: 'Auditor / Verifier',
};

// ─── User profile (joined from our users table) ───────────────────────────────
export interface UserProfile {
  id: string;
  email: string;
  role: UserRole;
  first_name: string;
  last_name: string;
  full_name: string;
  college_id: string | null;
  department_id: string | null;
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
  switchRole: (role: UserRole) => void;
}

export interface SignUpData {
  email: string;
  password: string;
  first_name: string;
  last_name: string;
  role: UserRole;
  college_id?: string;
  department_id?: string;
  designation?: string;
  employee_id?: string;
}

// ─── Permission system ───────────────────────────────────────────────────────
export type Permission =
  | 'manage_institution'
  | 'manage_departments'
  | 'manage_programs'
  | 'manage_faculty'
  | 'manage_students'
  | 'manage_courses'
  | 'manage_criteria'
  | 'manage_evidence'
  | 'verify_evidence'
  | 'view_reports'
  | 'generate_reports'
  | 'manage_feedback'
  | 'view_audit_logs'
  | 'manage_users'
  | 'view_all_departments'
  | 'manage_own_courses'
  | 'view_own_data';

const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  super_admin: [
    'manage_institution', 'manage_departments', 'manage_programs',
    'manage_faculty', 'manage_students', 'manage_courses', 'manage_criteria',
    'manage_evidence', 'verify_evidence', 'view_reports', 'generate_reports',
    'manage_feedback', 'view_audit_logs', 'manage_users', 'view_all_departments',
    'manage_own_courses', 'view_own_data',
  ],
  college_admin: [
    'manage_institution', 'manage_departments', 'manage_programs',
    'manage_faculty', 'manage_students', 'manage_courses', 'manage_criteria',
    'manage_evidence', 'verify_evidence', 'view_reports', 'generate_reports',
    'manage_feedback', 'view_audit_logs', 'manage_users', 'view_all_departments',
    'manage_own_courses', 'view_own_data',
  ],
  nba_coordinator: [
    'manage_departments', 'manage_programs', 'manage_faculty', 'manage_students',
    'manage_courses', 'manage_criteria', 'manage_evidence', 'verify_evidence',
    'view_reports', 'generate_reports', 'manage_feedback', 'view_audit_logs',
    'view_all_departments', 'manage_own_courses', 'view_own_data',
  ],
  iqac_coordinator: [
    'manage_criteria', 'manage_evidence', 'verify_evidence', 'view_reports',
    'generate_reports', 'manage_feedback', 'view_audit_logs', 'view_all_departments',
    'view_own_data',
  ],
  department_hod: [
    'manage_faculty', 'manage_students', 'manage_courses', 'manage_criteria',
    'manage_evidence', 'view_reports', 'generate_reports', 'manage_feedback',
    'manage_own_courses', 'view_own_data',
  ],
  faculty: [
    'manage_own_courses', 'manage_evidence', 'view_reports', 'view_own_data',
  ],
  student: ['view_own_data'],
  auditor: [
    'verify_evidence', 'view_reports', 'view_audit_logs', 'view_all_departments',
    'view_own_data',
  ],
};

// ─── Context ─────────────────────────────────────────────────────────────────
const AuthContext = createContext<AuthContextType | undefined>(undefined);

// ─── Provider ────────────────────────────────────────────────────────────────
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const supabase = getSupabaseClient();
  const router = useRouter();

  const fetchProfile = useCallback(async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('users')
        .select(`
          id, email, role, first_name, last_name,
          college_id, department_id, designation,
          employee_id, student_id, profile_image_url,
          colleges(name),
          departments(name)
        `)
        .eq('id', userId)
        .single();

      if (error || !data) return null;

      const profileData: UserProfile = {
        id: data.id,
        email: data.email,
        role: data.role as UserRole,
        first_name: data.first_name,
        last_name: data.last_name,
        full_name: `${data.first_name} ${data.last_name}`,
        college_id: data.college_id,
        department_id: data.department_id,
        designation: data.designation,
        employee_id: data.employee_id,
        student_id: data.student_id,
        profile_image_url: data.profile_image_url,
        college_name: (data as any).colleges?.name,
        department_name: (data as any).departments?.name,
      };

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
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email: data.email,
      password: data.password,
      options: {
        data: {
          first_name: data.first_name,
          last_name: data.last_name,
          role: data.role,
        },
      },
    });

    if (authError) return { error: authError.message };
    if (!authData.user) return { error: 'Failed to create account' };

    // Create user profile in our users table
    const { error: profileError } = await supabase.from('users').insert({
      id: authData.user.id,
      email: data.email,
      role: data.role,
      first_name: data.first_name,
      last_name: data.last_name,
      college_id: data.college_id || null,
      department_id: data.department_id || null,
      designation: data.designation || null,
      employee_id: data.employee_id || null,
      password_hash: 'managed_by_supabase_auth',
    });

    if (profileError) {
      console.error('Profile creation error:', profileError);
      // Auth user created but profile failed — still allow login
    }

    return { error: null };
  };

  const signOut = async () => {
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

  const getFallbackProfile = (): UserProfile => {
    let savedSettings: any = {};
    if (typeof window !== 'undefined') {
      try {
        savedSettings = JSON.parse(localStorage.getItem('college_settings') || '{}');
      } catch {}
    }
    return {
      id: 'inst-admin-1',
      email: savedSettings.email || 'admin@institution.edu',
      role: 'super_admin',
      first_name: savedSettings.headOfDepartment ? savedSettings.headOfDepartment.split(' ')[0] : 'Institutional',
      last_name: savedSettings.headOfDepartment ? savedSettings.headOfDepartment.split(' ').slice(1).join(' ') : 'Administrator',
      full_name: savedSettings.headOfDepartment || 'Institutional Administrator',
      college_id: savedSettings.institutionCode || null,
      department_id: null,
      designation: 'Head of Institution / NBA Coordinator',
      employee_id: null,
      student_id: null,
      profile_image_url: null,
      college_name: savedSettings.institutionName || 'Institutional Workspace',
      department_name: savedSettings.department || 'Academic Department',
    };
  };

  const activeProfile = profile || getFallbackProfile();

  const switchRole = useCallback((newRole: UserRole) => {
    setProfile((prev) => {
      const base = prev || getFallbackProfile();
      const roleTitles: Record<UserRole, string> = {
        super_admin: 'Head of Institution',
        college_admin: 'Institution Administrator',
        nba_coordinator: 'NBA Program Coordinator',
        iqac_coordinator: 'IQAC Director',
        department_hod: 'Head of Department',
        faculty: 'Faculty Member',
        student: 'Registered Student',
        auditor: 'Accreditation Auditor',
      };
      return {
        ...base,
        role: newRole,
        designation: roleTitles[newRole] || base.designation,
      };
    });
  }, []);

  const hasRole = (roles: UserRole | UserRole[]): boolean => {
    const roleArray = Array.isArray(roles) ? roles : [roles];
    return roleArray.includes(activeProfile.role);
  };

  const hasPermission = (permission: Permission): boolean => {
    return ROLE_PERMISSIONS[activeProfile.role]?.includes(permission) ?? false;
  };

  return (
    <AuthContext.Provider
      value={{
        user, session, profile: activeProfile, loading,
        signIn, signUp, signOut,
        forgotPassword, resetPassword,
        hasRole, hasPermission, refreshProfile, switchRole,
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
