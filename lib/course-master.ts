'use client';

import { supabase } from './supabase';
import {
  fetchScopedRecords,
  getStorageData,
  saveStorageData,
  getActiveInstitutionId,
  getSupabaseCollegeId,
  withCollegeId,
  isSupabaseConfigured,
} from './storage';
import { calculateNcRFCredits } from './nba-math-engine';

export interface CentralCourseRecord {
  id: string;
  college_id?: string;
  course_code: string;
  course_name: string;
  branch: string;
  semester: number;
  scheme: string;
  credits: number;
  lecture_hours: number;
  tutorial_hours: number;
  lab_hours: number;
  self_study_hours: number;
  course_type: 'core' | 'elective' | 'lab' | 'project';
  category: string;
  co_count: number;
  is_mapped: boolean;
  academic_year: string;
  created_at?: string;
}

const COURSE_TABLE = 'course_master';
const LEGACY_COURSES_KEY = 'curriculum_courses';
const SUBJECTS_KEY = 'subjects';

export async function getCourseMasterRecords(
  collegeId?: string
): Promise<CentralCourseRecord[]> {
  const scopeId = collegeId || getActiveInstitutionId();
  const [nativeRows] = await Promise.all([
    fetchScopedRecords<CentralCourseRecord>(supabase, COURSE_TABLE, COURSE_TABLE, {
      collegeId: scopeId,
    }),
  ]);

  const legacyCourses = getStorageData<any>(LEGACY_COURSES_KEY, [], scopeId);
  const byKey = new Map<string, CentralCourseRecord>();

  for (const row of nativeRows) {
    const key = `${row.course_code.toUpperCase()}::${row.branch.toLowerCase()}`;
    byKey.set(key, {
      ...row,
      course_code: row.course_code.toUpperCase(),
      branch: row.branch.toLowerCase(),
      credits: Number(row.credits || 0),
    });
  }

  for (const lc of legacyCourses) {
    const code = String(lc.code || lc.course_code || '').toUpperCase().trim();
    const branch = String(lc.branch || 'cse').toLowerCase().trim();
    if (!code) continue;
    const key = `${code}::${branch}`;
    if (!byKey.has(key)) {
      const totalHours = Number(lc.hours || 40);
      byKey.set(key, {
        id: lc.id || `crs-${code}-${branch}`,
        college_id: scopeId,
        course_code: code,
        course_name: String(lc.name || lc.course_name || code),
        branch,
        semester: Number(lc.semester || 1),
        scheme: String(lc.scheme || '2022'),
        credits: Number(lc.credits || calculateNcRFCredits(totalHours).credits),
        lecture_hours: totalHours,
        tutorial_hours: 0,
        lab_hours: lc.type === 'lab' ? totalHours : 0,
        self_study_hours: 0,
        course_type: lc.type || 'core',
        category: String(lc.category || 'PC'),
        co_count: Array.isArray(lc.outcomes) ? lc.outcomes.length : lc.coDefined ? 5 : 0,
        is_mapped: Boolean(lc.mapped),
        academic_year: String(lc.academic_year || '2025-26'),
      });
    }
  }

  return Array.from(byKey.values()).sort(
    (a, b) => a.semester - b.semester || a.course_code.localeCompare(b.course_code)
  );
}

/**
 * Syncs curriculum courses into Central Course Master AND legacy `subjects` table
 * so Curriculum, OBE, Dashboard, and Analytics consume one source of truth.
 */
export async function syncCoursesToCentralMaster(
  courses: any[],
  academicYear = '2025-26',
  collegeId?: string
): Promise<CentralCourseRecord[]> {
  const scopeId = collegeId || getActiveInstitutionId();
  const normalized: CentralCourseRecord[] = [];
  const legacySubjects: any[] = [];

  for (const c of courses) {
    const code = String(c.code || c.course_code || '').toUpperCase().trim();
    if (!code) continue;
    const branch = String(c.branch || 'cse').toLowerCase().trim();
    const totalHours = Number(c.hours || (c.credits ? Number(c.credits) * 15 : 40));
    const credits = Number(c.credits || calculateNcRFCredits(totalHours).credits);
    const coCount = Array.isArray(c.outcomes)
      ? c.outcomes.length
      : Number(c.co_count ?? (c.coDefined ? 5 : 0));

    normalized.push({
      id: c.id || `crs-${code}-${branch}`,
      college_id: getSupabaseCollegeId(scopeId) || scopeId,
      course_code: code,
      course_name: String(c.name || c.course_name || code),
      branch,
      semester: Number(c.semester || 1),
      scheme: String(c.scheme || '2022'),
      credits,
      lecture_hours: totalHours,
      tutorial_hours: 0,
      lab_hours: c.type === 'lab' ? totalHours : 0,
      self_study_hours: 0,
      course_type: c.type || 'core',
      category: String(c.category || 'PC'),
      co_count: coCount,
      is_mapped: Boolean(c.mapped ?? c.is_mapped),
      academic_year: String(c.academic_year || academicYear),
    });

    legacySubjects.push({
      id: `sub-${code}-${branch}`,
      code,
      name: String(c.name || c.course_name || code),
      branch,
      semester: Number(c.semester || 1),
      credits,
      outcomes: Array.isArray(c.outcomes) ? c.outcomes : [],
      coDefined: coCount > 0,
      mapped: Boolean(c.mapped ?? c.is_mapped),
    });
  }

  saveStorageData(COURSE_TABLE, normalized, scopeId);
  saveStorageData(SUBJECTS_KEY, legacySubjects, scopeId);

  const cid = getSupabaseCollegeId(scopeId);
  if (cid && isSupabaseConfigured() && normalized.length > 0) {
    try {
      const payloads = normalized.map((n) =>
        withCollegeId(
          {
            course_code: n.course_code,
            course_name: n.course_name,
            branch: n.branch,
            semester: n.semester,
            scheme: n.scheme,
            credits: n.credits,
            lecture_hours: n.lecture_hours,
            tutorial_hours: n.tutorial_hours,
            lab_hours: n.lab_hours,
            self_study_hours: n.self_study_hours,
            course_type: n.course_type,
            category: n.category,
            co_count: n.co_count,
            is_mapped: n.is_mapped,
            academic_year: n.academic_year,
          },
          cid
        )
      );
      await supabase
        .from(COURSE_TABLE)
        .upsert(payloads, { onConflict: 'college_id,course_code,branch' });
    } catch {}
  }

  return normalized;
}
