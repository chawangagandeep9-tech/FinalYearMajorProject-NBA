# Supabase Database & Migrations Guide

## Migration Naming & Replay Notes

Migrations execute strictly in lexicographical timestamp order (`YYYYMMDDHHMMSS_*.sql`).

Historical migrations in this repository contain a few non-uniform suffixes/labels that were preserved so already-deployed databases stay in sync:
- Legacy `001`–`016` files carry a `.sql.sql` suffix (still valid for Supabase CLI).
- Human-readable labels `021` and `022` were reused across distinct timestamps (`20261202000000`, `20261203000000`, `20261202120000`, `20261203120000`, `20261204000000`). **Do not rename** migrations that have already been applied to a live project—create new forward-only migrations instead (e.g., `20261222000000_026_realtime_concurrency_and_rpcs.sql`).

## Enabling Real-Time & Type Generation

1. Push all migrations to your Supabase project:
   ```bash
   npx supabase db push
   ```
   (Or run a clean local reset via `npx supabase db reset` to verify sequential replay.)
2. Migration `026` enables `supabase_realtime` publication and `REPLICA IDENTITY FULL` on:
   - `criterion_approvals`, `criterion_approval_history`
   - `faculty_master`, `faculty_qualifications`, `faculty_documents`, `faculty_criterion_mapping`
   - `evidence_repository`, `criterion_evidence_mapping`
   - `c4_students`, `c5_faculty_metrics`, `central_sync_logs`, `notifications`
3. Regenerate strict TypeScript database types from your live schema:
   ```bash
   npx supabase gen types typescript --project-id <PROJECT_REF> > lib/types/database.ts
   ```
4. Configure `.env.local` with `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (never expose `service_role` in frontend code).
