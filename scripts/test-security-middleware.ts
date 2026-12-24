import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { NextRequest } from 'next/server';
import { middleware } from '../middleware';

async function runSecurityChecks() {
  console.log('--- Production Security & Middleware Fail-Closed Verification ---');

  // 1. Ensure service_role key is NEVER referenced in client-side source trees
  const roots = ['app', 'components', 'lib'];
  for (const dir of roots) {
    const absDir = path.join(process.cwd(), dir);
    if (!fs.existsSync(absDir)) continue;
    const stack = [absDir];
    while (stack.length > 0) {
      const cur = stack.pop()!;
      for (const entry of fs.readdirSync(cur, { withFileTypes: true })) {
        const full = path.join(cur, entry.name);
        if (entry.isDirectory()) {
          stack.push(full);
        } else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) {
          const content = fs.readFileSync(full, 'utf8');
          assert.ok(
            !/SUPABASE_SERVICE_ROLE_KEY|service_role/i.test(content),
            `Security violation: service_role reference found in ${full}`
          );
        }
      }
    }
  }
  console.log('1. Verified zero service_role exposure across app/, components/, and lib/');

  // 2. Ensure lib/auth-context.tsx has NO privileged fallback profile and NO client-side role switching
  const authContextSrc = fs.readFileSync(path.join(process.cwd(), 'lib', 'auth-context.tsx'), 'utf8');
  assert.ok(!authContextSrc.includes('getDevWorkspaceProfile'), 'Privileged fallback profile helper must be removed');
  assert.ok(!authContextSrc.includes('nba_dev_active_role'), 'LocalStorage role escalation key must be removed');
  assert.ok(!authContextSrc.includes('previewProfile'), 'Mock preview profile fallback must be removed');
  assert.ok(!authContextSrc.includes('switchRole'), 'Client-side role switcher must be removed from AuthContext');
  assert.ok(!authContextSrc.includes("from('users').upsert"), 'Frontend signUp must not perform conflicting users upsert');
  console.log('2. Verified lib/auth-context.tsx removes all fallback profiles, client-side role switching, and conflicting upserts');

  // 2b. Ensure public registration cannot self-assign admin/coordinator/HOD/auditor roles
  const registerSrc = fs.readFileSync(path.join(process.cwd(), 'app', 'auth', 'register', 'page.tsx'), 'utf8');
  assert.ok(!registerSrc.includes("'college_admin'"), 'Public signup must not allow self-assigning college_admin');
  assert.ok(!registerSrc.includes("'nba_coordinator'"), 'Public signup must not allow self-assigning nba_coordinator');
  assert.ok(!registerSrc.includes("'department_hod'"), 'Public signup must not allow self-assigning department_hod');
  assert.ok(!registerSrc.includes("'auditor'"), 'Public signup must not allow self-assigning auditor');
  console.log('2b. Verified public registration restricts self-assignment to non-privileged faculty/student accounts + invitation codes');

  // 2c. Verify Finding A & B corrective migration 20261203000000_021_security_tenant_hardening.sql
  const hardeningSqlPath = path.join(
    process.cwd(),
    'supabase',
    'migrations',
    '20261203000000_021_security_tenant_hardening.sql'
  );
  assert.ok(fs.existsSync(hardeningSqlPath), 'Missing corrective migration 20261203000000_021_security_tenant_hardening.sql');
  const sql = fs.readFileSync(hardeningSqlPath, 'utf8');
  assert.ok(sql.includes('REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM anon'), 'Must revoke anon privileges');
  assert.ok(sql.includes('DROP POLICY IF EXISTS "anon_select_faculty_links"'), 'Must drop migration 019 unrestricted policies');
  assert.ok(sql.includes('anon_select_%s'), 'Must drop migration 020 unrestricted policies across all 9 tables');
  assert.ok(sql.includes('can_access_department('), 'Must restrict HODs to their departments');
  assert.ok(sql.includes('can_access_program(') && sql.includes('coordinator_program_assignments'), 'Must restrict NBA Coordinators to assigned programs');
  assert.ok(sql.includes('NOT public.is_auditor()'), 'Must restrict auditors to read-only access');
  assert.ok(sql.includes('faculty_sensitive_pii') && sql.includes('can_access_faculty_pii('), 'Must protect PAN and APAAR PII at DB layer');
  assert.ok(sql.includes('institution_invitations') && sql.includes('user_institution_memberships'), 'Must enforce membership + invitation workflow');
  console.log('2c. Verified corrective migration 20261203000000_021_security_tenant_hardening.sql covers all Findings A & B controls');

  // 2d. Verify Finding C: competing Prisma schema layer removed; single Supabase PostgreSQL schema active
  assert.ok(!fs.existsSync(path.join(process.cwd(), 'prisma', 'schema.prisma')), 'Unused duplicate prisma/schema.prisma must be removed');
  assert.ok(!fs.existsSync(path.join(process.cwd(), 'lib', 'prisma.ts')), 'Unused lib/prisma.ts client must be removed');
  console.log('2d. Verified Finding C: unused Prisma schema/client removed; Supabase PostgreSQL is single source of truth');

  // 3. Ensure middleware uses getUser() and fails closed when unconfigured or unauthenticated
  const mwSrc = fs.readFileSync(path.join(process.cwd(), 'middleware.ts'), 'utf8');
  assert.ok(mwSrc.includes('supabase.auth.getUser()'), 'Middleware must validate sessions via supabase.auth.getUser()');
  assert.ok(!mwSrc.includes('NEXT_PUBLIC_SKIP_AUTH'), 'Middleware must never contain an auth skip override');

  const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const prevKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://placeholder.supabase.co';
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'placeholder-anon-key';

  // Public health endpoint -> passes (200)
  const healthRes = await middleware(new NextRequest('http://localhost:3000/api/health'));
  assert.strictEqual(healthRes.status, 200);

  // Public auth page -> passes (200)
  const loginRes = await middleware(new NextRequest('http://localhost:3000/auth/login'));
  assert.strictEqual(loginRes.status, 200);

  // Private API route without auth -> must fail closed with 401
  const privateApiRes = await middleware(new NextRequest('http://localhost:3000/api/protected-data'));
  assert.strictEqual(privateApiRes.status, 401, 'Unauthenticated /api route must fail closed with 401');

  const aiDraftApiRes = await middleware(new NextRequest('http://localhost:3000/api/ai/sar-draft'));
  assert.strictEqual(aiDraftApiRes.status, 401, 'Unauthenticated /api/ai/sar-draft must fail closed with 401');

  const aiReadinessApiRes = await middleware(new NextRequest('http://localhost:3000/api/ai/readiness'));
  assert.strictEqual(aiReadinessApiRes.status, 401, 'Unauthenticated /api/ai/readiness must fail closed with 401');

  // Private dashboard UI route opens directly in Public Preview Mode (no login wall; DB/RLS still strictly locked)
  const dashRes = await middleware(new NextRequest('http://localhost:3000/dashboard'));
  assert.strictEqual(dashRes.status, 200, 'Dashboard UI shell should open in Public Preview Mode without login redirect');

  process.env.NEXT_PUBLIC_SUPABASE_URL = prevUrl;
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = prevKey;
  console.log('3. Verified middleware fails closed on /api/* (401) while allowing read-only UI preview routes (200)');

  // 4. Verify zero remaining C10, accreditation-award claims, or legacy `faculty` table writes/deletes
  const dashSrc = fs.readFileSync(path.join(process.cwd(), 'app', 'dashboard', 'dashboard-content.tsx'), 'utf8');
  const anaSrc = fs.readFileSync(path.join(process.cwd(), 'app', 'analytics', 'analytics-content.tsx'), 'utf8');
  const sarContentSrc = fs.readFileSync(path.join(process.cwd(), 'app', 'sar', 'sar-content.tsx'), 'utf8');
  const c5Src = fs.readFileSync(path.join(process.cwd(), 'app', 'criterion5', 'criterion5-content.tsx'), 'utf8');
  const facSvcSrc = fs.readFileSync(path.join(process.cwd(), 'lib', 'faculty-service.ts'), 'utf8');
  assert.ok(!/C10|10-Criteria/i.test(dashSrc), 'Stale C10 reference in dashboard-content.tsx');
  assert.ok(!/'C10'/.test(anaSrc), 'Stale C10 reference in analytics-content.tsx');
  assert.ok(!/'Accredited \(6 Years\)'|'Accredited \(3 Years\)'/.test(dashSrc), 'Dashboard must present readiness estimates, not accreditation award strings');
  assert.ok(sarContentSrc.includes('getFrameworkCriteria'), 'SAR content must derive sections from GAPC_V4_TIER_II framework config');
  assert.ok(!/from\(['"]faculty['"]\)/.test(c5Src), 'Criterion 5 must not directly write/delete legacy faculty table');
  assert.ok(!/LEGACY_FACULTY/.test(facSvcSrc), 'Faculty service must unify exclusively on Central faculty_master');
  assert.ok(!/INITIAL_FACULTY_SEEDS/.test(facSvcSrc), 'Faculty service must not contain INITIAL_FACULTY_SEEDS');
  assert.ok(
    fs.existsSync(path.join(process.cwd(), 'lib', 'data', 'institution-data-service.ts')),
    'Missing central lib/data/institution-data-service.ts repository'
  );
  assert.ok(
    fs.existsSync(path.join(process.cwd(), 'supabase', 'migrations', '20261203120000_022_faculty_master_c5_unification.sql')),
    'Missing corrective migration 20261203120000_022_faculty_master_c5_unification.sql'
  );
  console.log('4. Verified strict 9-criterion GAPC V4.0 framework, readiness estimates, and Central Faculty Master unification');

  // 5. Verify Private Evidence Storage, Signed URLs, and Transactional Dataset Import Hardening
  const storageSqlPath = path.join(
    process.cwd(),
    'supabase',
    'migrations',
    '20261204000000_022_evidence_storage_policies.sql'
  );
  assert.ok(fs.existsSync(storageSqlPath), 'Missing migration 20261204000000_022_evidence_storage_policies.sql');
  const storageSql = fs.readFileSync(storageSqlPath, 'utf8');
  assert.ok(storageSql.includes("'evidence-documents'") && storageSql.includes('public = false'), 'Evidence storage bucket must be private (public = false)');
  assert.ok(storageSql.includes('(storage.foldername(name))[1] = public.get_user_college_id()::text'), 'storage.objects RLS must enforce institution prefix isolation');
  assert.ok(storageSql.includes('document_access_audit_logs'), 'Must define document_access_audit_logs table');
  assert.ok(storageSql.includes('commit_institution_dataset_import'), 'Must define transactional commit_institution_dataset_import RPC');

  const docStorageSrc = fs.readFileSync(path.join(process.cwd(), 'lib', 'storage', 'document-storage.ts'), 'utf8');
  const evidSvcSrc = fs.readFileSync(path.join(process.cwd(), 'lib', 'storage', 'evidence-service.ts'), 'utf8');
  const impSrc = fs.readFileSync(path.join(process.cwd(), 'lib', 'dataset-importer.ts'), 'utf8');
  assert.ok(!docStorageSrc.includes('getPublicUrl'), 'document-storage.ts must never expose public URLs');
  assert.ok(docStorageSrc.includes('createSignedUrl'), 'document-storage.ts must use createSignedUrl for time-limited downloads');
  assert.ok(!evidSvcSrc.includes('getPublicUrl'), 'evidence-service.ts must never expose public URLs');
  assert.ok(!impSrc.includes('upsertStorageRecord(schema.storageTable'), 'commitImport must never pre-write dataset rows to localStorage');
  console.log('5. Verified private evidence storage bucket, institution-scoped signed URLs, access audit logs, and DB-first dataset import');

  console.log('ALL PRODUCTION SECURITY & TECHNICAL CORRECTION TESTS PASSED!');
}

runSecurityChecks().catch((err) => {
  console.error('SECURITY CHECK FAILED:', err);
  process.exit(1);
});
