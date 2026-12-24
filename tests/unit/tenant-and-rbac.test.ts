// @vitest-environment node
import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { middleware } from '@/middleware';
import { ROLE_PERMISSIONS, isFacultyManagerRole, isInstitutionAdminRole, normalizeRole } from '@/lib/roles';
import { canApproveCriterion } from '@/lib/criterion-approvals';
import { addC1Record, getC1Records } from '@/lib/c1-c2-c3-data';
import { getCriterionApproval, performCriterionApprovalAction } from '@/lib/criterion-approvals';
import { maskPan } from '@/lib/faculty-types';
import { createFacultyMasterRecord, getFacultyMasterRecords } from '@/lib/faculty-service';

describe('Multi-Tenant Isolation, RBAC & Database Security', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('Scenario 1: Two institutions cannot see each other’s data', async () => {
    const facAlpha = await createFacultyMasterRecord(
      {
        faculty_id: 'FAC-ALPHA-01',
        name: 'Dr. Alpha One',
        email: 'alpha1@college-a.edu.in',
        highest_degree: 'Ph.D',
        university: 'VTU',
        specialization: 'AI',
        joining_date_institute: '2020-01-01',
        designation_joining: 'Assistant Professor',
        present_designation: 'Professor',
        nature_of_association: 'Regular',
        currently_associated: true,
        department: 'Computer Science',
        status: 'active',
        college_id: 'inst-alpha',
      },
      'Admin Alpha'
    );
    await addC1Record(
      { category: 'vision_mission', title: 'Alpha Institution Vision', status: 'verified' },
      'inst-alpha'
    );
    await performCriterionApprovalAction({
      criterionNo: 1,
      action: 'approve',
      actorName: 'Coord Alpha',
      actorRole: 'nba_coordinator',
      remarks: 'Approved for Alpha',
      scoreSnapshot: 90,
      collegeId: 'inst-alpha',
    });

    const alphaFac = await getFacultyMasterRecords({ collegeId: 'inst-alpha' });
    const betaFac = await getFacultyMasterRecords({ collegeId: 'inst-beta' });
    expect(alphaFac.some((f) => f.id === facAlpha.id)).toBe(true);
    expect(betaFac).toHaveLength(0);

    const alphaC1 = await getC1Records('inst-alpha');
    const betaC1 = await getC1Records('inst-beta');
    expect(alphaC1).toHaveLength(1);
    expect(betaC1).toHaveLength(0);

    const alphaApproval = await getCriterionApproval(1, '2025-26', 'inst-alpha');
    const betaApproval = await getCriterionApproval(1, '2025-26', 'inst-beta');
    expect(alphaApproval.status).toBe('approved');
    expect(betaApproval.status).toBe('incomplete');

    // Verify PostgreSQL RLS migration enforces college ownership across tables and storage
    const migration021 = fs.readFileSync(
      path.join(process.cwd(), 'supabase/migrations/20261203000000_021_security_tenant_hardening.sql'),
      'utf8'
    );
    expect(migration021).toContain('matches_user_college(college_id)');
    const migration022 = fs.readFileSync(
      path.join(process.cwd(), 'supabase/migrations/20261204000000_022_evidence_storage_policies.sql'),
      'utf8'
    );
    expect(migration022).toContain('(storage.foldername(name))[1] = public.get_user_college_id()::text');
  });

  it('Scenario 2: Faculty cannot access another faculty member’s private PII / records', () => {
    const migration021 = fs.readFileSync(
      path.join(process.cwd(), 'supabase/migrations/20261203000000_021_security_tenant_hardening.sql'),
      'utf8'
    );
    // Database enforces per-faculty ownership + PII isolation
    expect(migration021).toContain('can_access_faculty_record(');
    expect(migration021).toContain('can_access_faculty_pii(');
    expect(migration021).toContain('faculty_sensitive_pii');
    expect(migration021).toContain('faculty_master_safe');
    // Application-layer PAN masking obscures sensitive identifier characters
    expect(maskPan('ABCDE1234F')).toBe('ABCDE••••F');
    expect(isFacultyManagerRole(normalizeRole('faculty'))).toBe(false);
    expect(canApproveCriterion(normalizeRole('faculty'))).toBe(false);
  });

  it('Scenario 3: HOD cannot change administrator roles or escalate privileges', () => {
    const hodRole = normalizeRole('department_hod');
    expect(isInstitutionAdminRole(hodRole)).toBe(false);
    expect(ROLE_PERMISSIONS.department_hod).not.toContain('manage_users');
    expect(ROLE_PERMISSIONS.department_hod).not.toContain('manage_institution');

    // Client auth-context removed switchRole and privileged fallback profiles
    const authCtxSrc = fs.readFileSync(path.join(process.cwd(), 'lib/auth-context.tsx'), 'utf8');
    expect(authCtxSrc).not.toContain('switchRole');
    expect(authCtxSrc).not.toContain('getDevWorkspaceProfile');

    // Database trigger + RLS prevents non-admins from changing role/college_id
    const migration021 = fs.readFileSync(
      path.join(process.cwd(), 'supabase/migrations/20261203000000_021_security_tenant_hardening.sql'),
      'utf8'
    );
    expect(migration021).toContain('prevent_user_privilege_escalation');
    expect(migration021).toContain('trg_prevent_user_privilege_escalation');
  });

  it('Scenario 4: Anonymous users cannot read Faculty Master or private APIs', async () => {
    const migration021 = fs.readFileSync(
      path.join(process.cwd(), 'supabase/migrations/20261203000000_021_security_tenant_hardening.sql'),
      'utf8'
    );
    expect(migration021).toContain('REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM anon');
    expect(migration021).toContain('anon_select_%s');

    const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const prevKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://placeholder.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'placeholder-anon-key';

    // UI routes open the empty Public Preview shell (no private data leaked because anon is revoked in DB RLS)
    const facRes = await middleware(new NextRequest('http://localhost:3000/faculty'));
    expect(facRes.status).toBe(200);

    // Private API routes MUST still fail closed with 401
    const apiRes = await middleware(new NextRequest('http://localhost:3000/api/ai/sar-draft'));
    expect(apiRes.status).toBe(401);

    process.env.NEXT_PUBLIC_SUPABASE_URL = prevUrl;
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = prevKey;
  });
});
