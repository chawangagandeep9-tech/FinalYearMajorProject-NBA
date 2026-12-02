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
}
