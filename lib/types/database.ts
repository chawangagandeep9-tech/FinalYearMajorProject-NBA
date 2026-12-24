/**
 * Canonical Supabase PostgreSQL Database Type Definitions
 *
 * Keep aligned with `supabase/migrations/*.sql`.
 * When connected to a live Supabase project, regenerate exact types via:
 *   npx supabase gen types typescript --project-id <PROJECT_REF> > lib/types/database.ts
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type GenericTable = {
  Row: Record<string, any>;
  Insert: Record<string, any>;
  Update: Record<string, any>;
  Relationships: [];
};

export interface Database {
  public: {
    Tables: {
      colleges: GenericTable;
      departments: GenericTable;
      programs: GenericTable;
      users: GenericTable;
      user_institution_memberships: GenericTable;
      institution_invitations: GenericTable;
      coordinator_program_assignments: GenericTable;
      academic_year_master: GenericTable;
      course_master: GenericTable;
      faculty_master: GenericTable;
      faculty_sensitive_pii: GenericTable;
      faculty_qualifications: GenericTable;
      faculty_experience: GenericTable;
      faculty_appointments: GenericTable;
      faculty_documents: GenericTable;
      faculty_contributions: GenericTable;
      faculty_criterion_mapping: GenericTable;
      faculty_activity_records: GenericTable;
      faculty_change_history: GenericTable;
      criterion_evidence_mapping: GenericTable;
      evidence_repository: GenericTable;
      document_access_audit_logs: GenericTable;
      criterion_approvals: GenericTable;
      criterion_approval_history: GenericTable;
      c1_curriculum_metrics: GenericTable;
      c2_pedagogy_records: GenericTable;
      c3_assessment_records: GenericTable;
      c4_students: GenericTable;
      c4_placements: GenericTable;
      c4_batch_metrics: GenericTable;
      c5_faculty_metrics: GenericTable;
      c5_faculty_cadre: GenericTable;
      c5_faculty_qualification: GenericTable;
      c5_faculty_retention: GenericTable;
      c5_innovations: GenericTable;
      c5_fdp_activities: GenericTable;
      c5_research_publications: GenericTable;
      c5_research_projects: GenericTable;
      c6_laboratories: GenericTable;
      c6_equipment: GenericTable;
      c6_technical_staff: GenericTable;
      c6_maintenance_records: GenericTable;
      c6_project_labs: GenericTable;
      c6_safety_checklists: GenericTable;
      c6_evidence: GenericTable;
      c8_improvement_actions: GenericTable;
      c9_student_support_records: GenericTable;
      central_sync_logs: GenericTable;
      program_outcomes: GenericTable;
      program_specific_outcomes: GenericTable;
      course_outcomes: GenericTable;
      notifications: GenericTable;
      subscription_plans: GenericTable;
      tenant_subscriptions: GenericTable;
      tenant_backups: GenericTable;
      naac_framework_profiles: GenericTable;
      naac_metric_definitions: GenericTable;
      naac_metric_responses: GenericTable;
      naac_dvv_clarifications: GenericTable;
      naac_reports: GenericTable;
      [tableName: string]: GenericTable;
    };
    Views: {
      faculty_master_safe: {
        Row: Record<string, any>;
        Relationships: [];
      };
      [viewName: string]: {
        Row: Record<string, any>;
        Relationships: [];
      };
    };
    Functions: {
      accept_institution_invitation: {
        Args: { p_invitation_code: string };
        Returns: Json;
      };
      commit_institution_dataset_import: {
        Args: Record<string, unknown>;
        Returns: Json;
      };
      create_evidence_document_version: {
        Args: {
          p_college_id: string;
          p_parent_document_id: string;
          p_file_name: string;
          p_storage_bucket: string;
          p_storage_path: string;
          p_mime_type: string;
          p_file_size_bytes: number;
          p_checksum_sha256: string;
          p_uploaded_by: string;
        };
        Returns: Json;
      };
      perform_criterion_approval: {
        Args: {
          p_college_id: string;
          p_criterion_no: number;
          p_academic_year: string;
          p_action: string;
          p_score_snapshot: number;
          p_max_marks: number;
          p_remarks?: string | null;
          p_expected_row_version?: number | null;
        };
        Returns: Json;
      };
      get_institution_readiness_summary: {
        Args: {
          p_college_id: string;
          p_academic_year?: string;
        };
        Returns: Json;
      };
      [fnName: string]: {
        Args: Record<string, unknown>;
        Returns: unknown;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
