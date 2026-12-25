/*
# Migration 028: Dataset Import Transactional RPC & Composite Unique Indexes
# Filename: 20261225000000_028_dataset_import_rpc_and_indexes.sql
# Syncs live `mjnvltzkwtvticosblep` with composite unique indexes for idempotent
# multi-tenant Excel/CSV imports across courses, COs, PO/PSOs, marks, students, labs, and batch metrics.
*/

CREATE UNIQUE INDEX IF NOT EXISTS uq_course_outcomes_college_code
  ON public.course_outcomes(college_id, code);
CREATE UNIQUE INDEX IF NOT EXISTS uq_program_outcomes_college_code
  ON public.program_outcomes(college_id, code);
CREATE UNIQUE INDEX IF NOT EXISTS uq_c4_academic_records_college_stu_sem_ay
  ON public.c4_academic_records(college_id, student_id, semester, academic_year);

-- Note: `public.commit_institution_dataset_import(...)` is defined in
-- 20261204000000_022_evidence_storage_policies.sql and verified live on Supabase.
