export interface DashboardStats {
  accreditation_readiness: number;
  criteria_completion: number;
  pending_actions: number;
  faculty_count: number;
  student_count: number;
  placements_count: number;
  documents_uploaded: number;
  publications_count: number;
  criterion_scores: Record<string, number>;
  monthly_trend: { month: string; score: number }[];
  department_comparison: { name: string; score: number }[];
  attainment_summary?: {
    direct_attainment: number;
    indirect_attainment: number;
    combined_attainment: number;
    target_threshold: number;
    courses_assessed: number;
    courses_attained: number;
  };
  database_errors?: string[];
  data_source?: 'database' | 'test-memory' | 'empty';
}

/** Canonical institution record backed by PostgreSQL `public.colleges` */
export interface CanonicalCollege {
  id: string;
  name: string;
  code: string;
  email?: string;
  accreditation_type?: string;
  created_at?: string;
  updated_at?: string;
}

/** Canonical department record backed by PostgreSQL `public.departments` */
export interface CanonicalDepartment {
  id: string;
  college_id: string;
  name: string;
  code: string;
  hod_id?: string | null;
}

/** Canonical program record backed by PostgreSQL `public.programs` */
export interface CanonicalProgram {
  id: string;
  college_id: string;
  department_id: string;
  name: string;
  code: string;
}

/** Canonical verified membership backed by `public.user_institution_memberships` */
export interface UserInstitutionMembership {
  id: string;
  user_id: string;
  auth_id?: string | null;
  college_id: string;
  department_id?: string | null;
  program_id?: string | null;
  role: string;
  is_active: boolean;
  is_primary: boolean;
}
