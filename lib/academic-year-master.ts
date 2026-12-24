'use client';

import { supabase } from './supabase';
import {
  fetchScopedRecords,
  insertScopedRecord,
  deleteScopedRecord,
  getStorageData,
  saveStorageData,
  getActiveInstitutionId,
  getSupabaseCollegeId,
  withCollegeId,
  isSupabaseConfigured,
} from './storage';

export type NBAYearLabel = 'CAY' | 'CAYm1' | 'CAYm2' | 'LYG' | 'LYGm1' | 'LYGm2' | 'Other';

export interface AcademicYearRecord {
  id: string;
  college_id?: string;
  academic_year: string;
  nba_label: NBAYearLabel;
  start_date?: string;
  end_date?: string;
  is_active: boolean;
  is_locked: boolean;
  created_at?: string;
}

const AY_TABLE = 'academic_year_master';
const AY_ACTIVE_KEY = 'active_academic_year';

export const DEFAULT_ACTIVE_ACADEMIC_YEAR = '2025-26';

export async function getAcademicYears(collegeId?: string): Promise<AcademicYearRecord[]> {
  const rows = await fetchScopedRecords<AcademicYearRecord>(supabase, AY_TABLE, AY_TABLE, {
    collegeId: collegeId || getActiveInstitutionId(),
  });
  return rows.sort((a, b) => b.academic_year.localeCompare(a.academic_year));
}

export async function getActiveAcademicYear(collegeId?: string): Promise<string> {
  const scopeId = collegeId || getActiveInstitutionId();
  const years = await getAcademicYears(scopeId);
  const active = years.find((y) => y.is_active);
  if (active) return active.academic_year;

  const stored = getStorageData<{ academic_year: string }>(AY_ACTIVE_KEY, [], scopeId);
  if (stored.length > 0 && stored[0]?.academic_year) {
    return stored[0].academic_year;
  }
  return years[0]?.academic_year || DEFAULT_ACTIVE_ACADEMIC_YEAR;
}

export async function upsertAcademicYear(
  input: Omit<AcademicYearRecord, 'id' | 'created_at'>,
  collegeId?: string
): Promise<AcademicYearRecord> {
  const scopeId = collegeId || getActiveInstitutionId();
  const existing = getStorageData<AcademicYearRecord>(AY_TABLE, [], scopeId);

  let updatedList: AcademicYearRecord[];
  if (input.is_active) {
    updatedList = existing.map((item) => ({ ...item, is_active: false }));
    saveStorageData(AY_ACTIVE_KEY, [{ academic_year: input.academic_year }], scopeId);
  } else {
    updatedList = [...existing];
  }

  const idx = updatedList.findIndex(
    (item) => item.academic_year.toLowerCase() === input.academic_year.trim().toLowerCase()
  );

  const now = new Date().toISOString();
  let savedRecord: AcademicYearRecord;

  if (idx >= 0) {
    savedRecord = {
      ...updatedList[idx],
      ...input,
      academic_year: input.academic_year.trim(),
      college_id: getSupabaseCollegeId(scopeId) || scopeId,
    };
    updatedList[idx] = savedRecord;
    saveStorageData(AY_TABLE, updatedList, scopeId);
  } else {
    savedRecord = await insertScopedRecord<AcademicYearRecord>(
      supabase,
      AY_TABLE,
      AY_TABLE,
      {
        ...input,
        academic_year: input.academic_year.trim(),
        created_at: now,
      },
      scopeId
    );
    if (input.is_active) {
      const refreshed = getStorageData<AcademicYearRecord>(AY_TABLE, [], scopeId).map((r) => ({
        ...r,
        is_active: r.academic_year === savedRecord.academic_year,
      }));
      saveStorageData(AY_TABLE, refreshed, scopeId);
    }
  }

  const cid = getSupabaseCollegeId(scopeId);
  if (cid && isSupabaseConfigured()) {
    try {
      if (input.is_active) {
        await supabase
          .from(AY_TABLE)
          .update({ is_active: false })
          .eq('college_id', cid)
          .neq('academic_year', input.academic_year.trim());
      }
      await supabase
        .from(AY_TABLE)
        .upsert(
          [
            withCollegeId(
              {
                academic_year: input.academic_year.trim(),
                nba_label: input.nba_label,
                start_date: input.start_date || null,
                end_date: input.end_date || null,
                is_active: input.is_active,
                is_locked: input.is_locked,
              },
              cid
            ),
          ],
          { onConflict: 'college_id,academic_year' }
        );
    } catch {
      // Local institution-scoped persistence remains authoritative if table isn't migrated yet.
    }
  }

  return savedRecord;
}

export async function setActiveAcademicYear(
  academicYear: string,
  collegeId?: string
): Promise<AcademicYearRecord[]> {
  const scopeId = collegeId || getActiveInstitutionId();
  const existing = await getAcademicYears(scopeId);
  const found = existing.find((y) => y.academic_year === academicYear);

  if (!found) {
    await upsertAcademicYear(
      {
        academic_year: academicYear,
        nba_label: 'CAY',
        is_active: true,
        is_locked: false,
      },
      scopeId
    );
  } else {
    const next = existing.map((y) => ({
      ...y,
      is_active: y.academic_year === academicYear,
    }));
    saveStorageData(AY_TABLE, next, scopeId);
    saveStorageData(AY_ACTIVE_KEY, [{ academic_year: academicYear }], scopeId);

    const cid = getSupabaseCollegeId(scopeId);
    if (cid && isSupabaseConfigured()) {
      try {
        await supabase.from(AY_TABLE).update({ is_active: false }).eq('college_id', cid);
        await supabase
          .from(AY_TABLE)
          .update({ is_active: true })
          .eq('college_id', cid)
          .eq('academic_year', academicYear);
      } catch {}
    }
  }

  return getAcademicYears(scopeId);
}

export async function deleteAcademicYear(id: string, collegeId?: string): Promise<void> {
  await deleteScopedRecord(supabase, AY_TABLE, AY_TABLE, id, collegeId);
}

export function resolveNBAWindowFromYears(years: AcademicYearRecord[]): {
  cay: string;
  caym1: string;
  caym2: string;
  lyg: string;
} {
  const byLabel = (label: NBAYearLabel) =>
    years.find((y) => y.nba_label === label)?.academic_year;
  const active = years.find((y) => y.is_active)?.academic_year || DEFAULT_ACTIVE_ACADEMIC_YEAR;

  return {
    cay: byLabel('CAY') || active,
    caym1: byLabel('CAYm1') || years[1]?.academic_year || '2024-25',
    caym2: byLabel('CAYm2') || years[2]?.academic_year || '2023-24',
    lyg: byLabel('LYG') || years.find((y) => y.nba_label === 'LYG')?.academic_year || '2024-25',
  };
}
