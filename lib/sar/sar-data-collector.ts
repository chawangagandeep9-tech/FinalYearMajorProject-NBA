/**
 * Single Verified SAR Data Collector
 * Consolidates live GAPC V4.0 Tier-II criterion scores, PostgreSQL `colleges` institution metadata,
 * Central Faculty Master Table 5A metrics, approvals, and unified evidence into one canonical dataset.
 */

import { supabase } from '../supabase';
import { getActiveInstitutionId, getSupabaseCollegeId, isSupabaseConfigured } from '../storage';
import { compileLiveSARSnapshot, type LiveSARSnapshot } from '../sar-reporting-engine';
import { getFacultyMasterRecords, isVerifiedFacultyEvidenceRecord } from '../faculty-service';
import type { FacultyMasterRecord } from '../faculty-types';
import { fetchLaboratories, fetchEvidence as fetchC7Evidence } from '../criterion6-data';
import { fetchBatchMetrics, fetchPlacements } from '../criterion4-data';

export interface SARFacultySummary {
  totalFaculty: number;
  activeFaculty: number;
  professors: number;
  associateProfessors: number;
  assistantProfessors: number;
  professorsOfPractice: number;
  phdHolders: number;
  hodVerifiedCount: number;
  approvedProfileCount: number;
  verifiedEvidenceEligibleCount: number;
}

export interface VerifiedSARDataset extends LiveSARSnapshot {
  collegeUuid: string | null;
  dataOrigin: 'postgresql' | 'scoped_session';
  facultyRecords: FacultyMasterRecord[];
  facultySummary: SARFacultySummary;
  laboratoriesCount: number;
  c7EvidenceCount: number;
  batchMetricsCount: number;
  placementsCount: number;
}

export async function collectVerifiedSARData(options?: {
  collegeId?: string;
  programName?: string;
  departmentName?: string;
  academicYear?: string;
}): Promise<VerifiedSARDataset> {
  const scopeId = options?.collegeId || getActiveInstitutionId();
  const collegeUuid = getSupabaseCollegeId(scopeId);

  const [baseSnapshot, facultyRecords, labs, c7Evidence, batchMetrics, placements] = await Promise.all([
    compileLiveSARSnapshot({
      collegeId: scopeId,
      programName: options?.programName,
      departmentName: options?.departmentName,
      academicYear: options?.academicYear,
    }),
    getFacultyMasterRecords({ collegeId: scopeId }),
    fetchLaboratories(scopeId).catch(() => []),
    fetchC7Evidence(scopeId).catch(() => []),
    fetchBatchMetrics(scopeId).catch(() => []),
    fetchPlacements(scopeId).catch(() => []),
  ]);

  let dbCollege: Record<string, any> | null = null;
  if (isSupabaseConfigured() && collegeUuid) {
    const { data, error } = await supabase
      .from('colleges')
      .select('id, name, code, city, state, website, aicte_id, affiliated_university, principal_name, email, phone, address')
      .eq('id', collegeUuid)
      .maybeSingle();
    if (!error && data) {
      dbCollege = data;
    }
  }

  const activeFaculty = facultyRecords.filter((f) => f.currently_associated !== false && f.status !== 'archived' && f.status !== 'left');
  const getDesig = (f: FacultyMasterRecord) => String(f.present_designation || '');

  const facultySummary: SARFacultySummary = {
    totalFaculty: facultyRecords.length,
    activeFaculty: activeFaculty.length,
    professors: activeFaculty.filter((f) => /professor/i.test(getDesig(f)) && !/associate|assistant|practice/i.test(getDesig(f))).length,
    associateProfessors: activeFaculty.filter((f) => /associate/i.test(getDesig(f))).length,
    assistantProfessors: activeFaculty.filter((f) => /assistant/i.test(getDesig(f))).length,
    professorsOfPractice: activeFaculty.filter((f) => /practice/i.test(getDesig(f))).length,
    phdHolders: activeFaculty.filter((f) => /ph.?d/i.test(String(f.highest_degree || ''))).length,
    hodVerifiedCount: activeFaculty.filter((f) => Boolean(f.hod_verified)).length,
    approvedProfileCount: activeFaculty.filter((f) => f.profile_approval_status === 'approved').length,
    verifiedEvidenceEligibleCount: activeFaculty.filter((f) => isVerifiedFacultyEvidenceRecord(f, [], [])).length,
  };

  return {
    ...baseSnapshot,
    institutionName: dbCollege?.name || baseSnapshot.institutionName,
    institutionCode: dbCollege?.code || baseSnapshot.institutionCode,
    affiliatedUniversity: dbCollege?.affiliated_university || baseSnapshot.affiliatedUniversity,
    principalName: dbCollege?.principal_name || baseSnapshot.principalName,
    email: dbCollege?.email || baseSnapshot.email,
    phone: dbCollege?.phone || baseSnapshot.phone,
    address: dbCollege?.address || baseSnapshot.address,
    collegeUuid,
    dataOrigin: isSupabaseConfigured() && collegeUuid ? 'postgresql' : 'scoped_session',
    facultyRecords,
    facultySummary,
    laboratoriesCount: labs.length,
    c7EvidenceCount: c7Evidence.length,
    batchMetricsCount: batchMetrics.length,
    placementsCount: placements.length,
  };
}
