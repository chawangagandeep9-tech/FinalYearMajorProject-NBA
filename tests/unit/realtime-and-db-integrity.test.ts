// @vitest-environment node
import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeEach } from 'vitest';
import {
  clearDatabaseOperationLogs,
  getDatabaseOperationLogs,
  getLastDatabaseError,
  recordDatabaseOperation,
  subscribeDatabaseStatus,
} from '@/lib/data/institution-data-service';
import {
  getRealtimeConnectionState,
  subscribeToTableChanges,
} from '@/lib/realtime/realtime-client';
import {
  getCriterionApproval,
  performCriterionApprovalAction,
} from '@/lib/criterion-approvals';
import { checkRateLimit, resetRateLimitBuckets } from '@/lib/server/rate-limit';
import {
  createFacultyMasterRecord,
  addFacultyContribution,
  getFacultyContributions,
  addFacultyActivityRecord,
  getFacultyActivityRecords,
  addFacultyCriterionMapping,
  getFacultyCriterionMappings,
} from '@/lib/faculty-service';

describe('Real-Time Readiness, Error Surfacing & DB Integrity', () => {
  beforeEach(() => {
    clearDatabaseOperationLogs();
    resetRateLimitBuckets();
  });

  it('broadcasts database operation successes and errors live to subscribers', () => {
    const events: Array<{ status: string; table: string; error?: string }> = [];
    const sub = subscribeDatabaseStatus((entry) => {
      events.push({ status: entry.status, table: entry.table, error: entry.error });
    });

    recordDatabaseOperation({
      operation: 'insert',
      table: 'criterion_approvals',
      collegeId: 'inst-1',
      recordCount: 0,
      status: 'error',
      error: 'permission denied for table criterion_approvals',
    });

    expect(getLastDatabaseError()).toContain('criterion_approvals');
    expect(events[0]?.status).toBe('error');

    recordDatabaseOperation({
      operation: 'select',
      table: 'faculty_master',
      collegeId: 'inst-1',
      recordCount: 3,
      status: 'success',
    });

    expect(getLastDatabaseError()).toBeNull();
    expect(getDatabaseOperationLogs().length).toBeGreaterThanOrEqual(2);
    sub.unsubscribe();
  });

  it('realtime client safely reports unconfigured state in headless runtime without crashing', () => {
    let observedStatus = '';
    const sub = subscribeToTableChanges({
      table: 'criterion_approvals',
      collegeId: 'inst-1',
      onChange: () => {},
      onStatusChange: (status) => {
        observedStatus = status;
      },
    });
    expect(observedStatus).toBe('unconfigured');
    expect(getRealtimeConnectionState().status).toBe('unconfigured');
    sub.unsubscribe();
  });

  it('enforces multi-tenant isolation across refactored faculty mappings, contributions, and activities', async () => {
    const fac = await createFacultyMasterRecord(
      {
        faculty_id: 'FAC-RT-01',
        name: 'Dr. Real Time',
        email: 'rt1@alpha.edu.in',
        highest_degree: 'Ph.D',
        university: 'VTU',
        specialization: 'Distributed Systems',
        joining_date_institute: '2019-06-01',
        designation_joining: 'Assistant Professor',
        present_designation: 'Associate Professor',
        nature_of_association: 'Regular',
        currently_associated: true,
        department: 'Computer Science',
        status: 'active',
        college_id: 'inst-rt-alpha',
      },
      'Admin Alpha'
    );

    await addFacultyCriterionMapping(
      {
        faculty_id: fac.id,
        criterion_code: 'C6',
        sub_criterion: '6.1',
        academic_year: '2025-26',
        role_title: 'R&D Coordinator',
        responsibility_scope: 'Lead',
        mapping_type: 'manual',
        status: 'active',
      },
      'Admin Alpha',
      'inst-rt-alpha'
    );

    await addFacultyContribution(
      {
        faculty_id: fac.id,
        academic_year: '2025-26',
        category: 'Journal (SCI/Scopus)',
        title: 'Realtime Sync Paper',
        status: 'Approved',
      },
      'inst-rt-alpha'
    );

    await addFacultyActivityRecord(
      {
        faculty_id: fac.id,
        criterion_code: 'C3',
        academic_year: '2025-26',
        activity_type: 'CO Assessment',
        activity_title: 'NBA Attainment Audit',
        date_conducted: '2025-11-10',
      },
      'inst-rt-alpha'
    );

    expect((await getFacultyCriterionMappings(fac.id, 'C6', 'inst-rt-alpha')).length).toBeGreaterThanOrEqual(1);
    expect(await getFacultyCriterionMappings(fac.id, 'C6', 'inst-rt-beta')).toHaveLength(0);

    expect(await getFacultyContributions(fac.id, 'inst-rt-alpha')).toHaveLength(1);
    expect(await getFacultyContributions(fac.id, 'inst-rt-beta')).toHaveLength(0);

    expect(await getFacultyActivityRecords(fac.id, 'C3', 'inst-rt-alpha')).toHaveLength(1);
    expect(await getFacultyActivityRecords(fac.id, 'C3', 'inst-rt-beta')).toHaveLength(0);
  });

  it('criterion approval preserves RBAC and returns visible results without swallowing errors', async () => {
    const denied = await performCriterionApprovalAction({
      criterionNo: 5,
      action: 'approve',
      actorName: 'Student User',
      actorRole: 'student',
      scoreSnapshot: 80,
      collegeId: 'inst-rt-approval',
    });
    expect(denied.success).toBe(false);
    expect(denied.error).toContain('cannot approve');

    const ok = await performCriterionApprovalAction({
      criterionNo: 5,
      action: 'approve',
      actorName: 'NBA Coord',
      actorRole: 'nba_coordinator',
      remarks: 'Verified Table 5A evidence',
      scoreSnapshot: 88,
      collegeId: 'inst-rt-approval',
    });
    expect(ok.success).toBe(true);
    const saved = await getCriterionApproval(5, '2025-26', 'inst-rt-approval');
    expect(saved.status).toBe('approved');
    expect(saved.score_snapshot).toBe(88);
  });

  it('rate limiter enforces max requests per window and returns retryAfterSeconds', () => {
    const r1 = checkRateLimit('user-1', { windowMs: 10_000, maxRequests: 2 });
    const r2 = checkRateLimit('user-1', { windowMs: 10_000, maxRequests: 2 });
    const r3 = checkRateLimit('user-1', { windowMs: 10_000, maxRequests: 2 });
    expect(r1.allowed).toBe(true);
    expect(r2.allowed).toBe(true);
    expect(r3.allowed).toBe(false);
    expect(r3.retryAfterSeconds).toBeGreaterThanOrEqual(1);
  });

  it('migration 026 defines realtime publication, optimistic concurrency triggers, and atomic RPCs', () => {
    const sqlPath = path.join(
      process.cwd(),
      'supabase',
      'migrations',
      '20261222000000_026_realtime_concurrency_and_rpcs.sql'
    );
    expect(fs.existsSync(sqlPath)).toBe(true);
    const sql = fs.readFileSync(sqlPath, 'utf8');
    expect(sql).toContain('ALTER PUBLICATION supabase_realtime ADD TABLE');
    expect(sql).toContain('REPLICA IDENTITY FULL');
    expect(sql).toContain('bump_row_version_and_timestamp');
    expect(sql).toContain('create_evidence_document_version');
    expect(sql).toContain('perform_criterion_approval');
    expect(sql).toContain('get_institution_readiness_summary');
    expect(sql).toContain('REVOKE ALL ON FUNCTION');
  });

  it('removes unused Prisma and deprecated auth-helpers packages from package.json', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf8'));
    expect(pkg.dependencies.prisma).toBeUndefined();
    expect(pkg.dependencies['@prisma/client']).toBeUndefined();
    expect(pkg.dependencies['@supabase/auth-helpers-nextjs']).toBeUndefined();
    expect(pkg.dependencies['@supabase/auth-helpers-shared']).toBeUndefined();
  });
});
