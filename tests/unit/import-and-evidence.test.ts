// @vitest-environment node
import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  IMPORT_SCHEMAS,
  validateDataset,
  commitImport,
} from '@/lib/dataset-importer';
import { supabase } from '@/lib/supabase';
import { isVerifiedFacultyEvidenceRecord } from '@/lib/faculty-service';
import type { FacultyMasterRecord } from '@/lib/faculty-types';
import { buildSAREvidenceIndex } from '@/lib/sar/sar-evidence-index';
import { collectVerifiedSARData } from '@/lib/sar/sar-data-collector';
import { validateSARDataset } from '@/lib/sar/sar-validation';
import { registerCentralEvidence } from '@/lib/evidence-repository';

describe('Dataset Import Handling & Unverified Evidence Exclusion', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('Scenario 8: Duplicate imports are detected both in-file and against existing database rows', () => {
    const schema = IMPORT_SCHEMAS.faculty;
    const mapping = {
      name: 'name',
      email: 'email',
      highest_degree: 'highest_degree',
      present_designation: 'present_designation',
      department: 'department',
    };

    const existingDbRows = [
      { email: 'existing.prof@college.edu.in', name: 'Dr. Existing' },
    ];

    const rows = [
      {
        name: 'Dr. New One',
        email: 'new1@college.edu.in',
        highest_degree: 'Ph.D',
        present_designation: 'Professor',
        department: 'CSE',
      },
      {
        // In-file duplicate
        name: 'Dr. New Duplicate',
        email: 'new1@college.edu.in',
        highest_degree: 'Ph.D',
        present_designation: 'Professor',
        department: 'CSE',
      },
      {
        // Existing DB duplicate
        name: 'Dr. Existing Updated',
        email: 'existing.prof@college.edu.in',
        highest_degree: 'Ph.D',
        present_designation: 'Professor',
        department: 'CSE',
      },
    ];

    const result = validateDataset(rows, mapping, schema, existingDbRows);
    expect(result.duplicateCount).toBe(1);
    expect(result.invalidRows).toHaveLength(1);
    expect(result.invalidRows[0].isDuplicateInFile).toBe(true);
    expect(result.validRows.some((r) => r.isDuplicateInDb)).toBe(true);

    // Rejects invalid C10 criterion codes in evidence imports
    const evRes = validateDataset(
      [{ name: 'Legacy_C10_Proof.pdf', criterion: 'C10' }],
      { name: 'name', criterion: 'criterion' },
      IMPORT_SCHEMAS.evidence
    );
    expect(evRes.validRows).toHaveLength(0);
    expect(evRes.invalidRows).toHaveLength(1);
  });

  it('Scenario 9: Failed database writes fail visibly and are never reported as successful', async () => {
    const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const prevKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://unit-test-project.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.unit-test';

    const rpcSpy = vi.spyOn(supabase, 'rpc').mockResolvedValueOnce({
      data: null,
      error: {
        message: 'new row violates row-level security policy for table faculty_master',
        code: '42501',
        details: '',
        hint: '',
        name: 'PostgrestError',
      },
      count: null,
      status: 403,
      statusText: 'Forbidden',
    } as any);

    const validated = validateDataset(
      [
        {
          name: 'Dr. Test Failure',
          email: 'fail@college.edu.in',
          highest_degree: 'Ph.D',
          present_designation: 'Professor',
          department: 'CSE',
        },
      ],
      {
        name: 'name',
        email: 'email',
        highest_degree: 'highest_degree',
        present_designation: 'present_designation',
        department: 'department',
      },
      IMPORT_SCHEMAS.faculty
    );

    const receipt = await commitImport(
      validated.validRows,
      IMPORT_SCHEMAS.faculty,
      'skip',
      {
        fileName: 'faculty_fail.xlsx',
        fileFormat: 'xlsx',
        importedBy: 'Test Coordinator',
        collegeId: '11111111-1111-4111-8111-111111111111',
      }
    );

    expect(rpcSpy).toHaveBeenCalledTimes(1);
    expect(receipt.status).toBe('failed');
    expect(receipt.databaseConfirmed).toBe(false);
    expect(receipt.importedRows).toBe(0);
    expect(receipt.errorDetails?.some((e) => e.message.includes('row-level security'))).toBe(true);

    rpcSpy.mockRestore();
    process.env.NEXT_PUBLIC_SUPABASE_URL = prevUrl;
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = prevKey;
  });

  it('Scenario 10: Unverified evidence is excluded from verified faculty & approved SAR reporting', async () => {
    const unverifiedFac: FacultyMasterRecord = {
      id: 'fac-unv-1',
      faculty_id: 'FAC-UNV-01',
      name: 'Prof. Unverified',
      email: 'unv@college.edu.in',
      highest_degree: 'Ph.D',
      university: 'VTU',
      specialization: 'AI',
      joining_date_institute: '2021-01-01',
      designation_joining: 'Assistant Professor',
      present_designation: 'Assistant Professor',
      nature_of_association: 'Regular',
      currently_associated: true,
      department: 'CSE',
      status: 'active',
      hod_verified: false,
      profile_approval_status: 'pending',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    expect(isVerifiedFacultyEvidenceRecord(unverifiedFac, [], [])).toBe(false);

    // Register pending evidence in scoped college
    await registerCentralEvidence(
      {
        title: 'Pending Lab Proof',
        file_name: 'pending_lab.pdf',
        source_module: 'facility',
        academic_year: '2025-26',
        criteria_tags: ['C7'],
        verification_status: 'pending',
        uploaded_by: 'Faculty',
      },
      'inst-unverified-check'
    );

    const dataset = await collectVerifiedSARData({ collegeId: 'inst-unverified-check' });
    const c7Readiness = dataset.criteriaReadiness.find((c) => c.code === 'C7');
    expect(c7Readiness?.evidenceCount).toBe(1);
    expect(c7Readiness?.verifiedEvidenceCount).toBe(0);

    const evIndex = buildSAREvidenceIndex(dataset);
    expect(evIndex.totalItems).toBe(1);
    expect(evIndex.verifiedCount).toBe(0);

    const val = validateSARDataset(dataset);
    expect(val.issues.some((i) => i.id === 'val-unverev-C7')).toBe(true);
  });
});
