'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import Link from 'next/link';
import {
  Award,
  BookOpenCheck,
  Briefcase,
  Plus,
  Trash2,
  ArrowRight,
  Microscope,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { isFacultyManagerRole } from '@/lib/roles';
import {
  C5FDPActivity,
  C5Innovation,
  C5ResearchPublication,
  C5ResearchProject,
  insertFDPActivity,
  insertInnovation,
  insertResearchPublication,
  insertResearchProject,
  deleteFDPActivity,
  deleteInnovation,
  deleteResearchPublication,
  deleteResearchProject,
} from '@/lib/criterion5-data';
import {
  C6ContributionScore,
  extractProjectAmountLakhs,
  isConsultancyProject,
  loadAndComputeC6ContributionScore,
} from '@/lib/c6-contributions-data';
import { CriterionApprovalPanel } from '@/components/criterion-approval-panel';
import { getCriterionMaxMarks } from '@/lib/framework/gapc-v4-tier2';

type C6EntryKind = 'fdp' | 'innovation' | 'publication' | 'patent' | 'sponsored_project' | 'consultancy';

export function Criterion6Content() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [fdps, setFdps] = useState<C5FDPActivity[]>([]);
  const [innovations, setInnovations] = useState<C5Innovation[]>([]);
  const [publications, setPublications] = useState<C5ResearchPublication[]>([]);
  const [projects, setProjects] = useState<C5ResearchProject[]>([]);
  const [score, setScore] = useState<C6ContributionScore | null>(null);

  const [entryKind, setEntryKind] = useState<C6EntryKind>('publication');
  const [facultyName, setFacultyName] = useState('');
  const [title, setTitle] = useState('');
  const [department, setDepartment] = useState('CSE');
  const [indexedIn, setIndexedIn] = useState('scopus');
  const [agencyOrJournal, setAgencyOrJournal] = useState('');
  const [amountLakhs, setAmountLakhs] = useState('5');
  const [academicYear, setAcademicYear] = useState('2025-26');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await loadAndComputeC6ContributionScore(profile?.college_id || undefined);
      setScore(res.score);
      setFdps(res.fdpActivities);
      setInnovations(res.innovations);
      setPublications(res.publications);
      setProjects(res.projects);
    } finally {
      setLoading(false);
    }
  }, [profile?.college_id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const canWrite = profile ? profile.role !== 'student' && profile.role !== 'auditor' : false;
  const canDelete = profile ? isFacultyManagerRole(profile.role) : false;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!facultyName.trim() || !title.trim() || !canWrite) return;
    setSaving(true);
    const collegeId = profile?.college_id || undefined;
    try {
      if (entryKind === 'fdp') {
        await insertFDPActivity(
          {
            faculty_name: facultyName.trim(),
            department,
            program_name: title.trim(),
            program_type: 'fdp',
            organizer: agencyOrJournal.trim() || 'IIT / AICTE ATAL',
            duration_days: 5,
            academic_year: academicYear,
          },
          collegeId
        );
      } else if (entryKind === 'innovation') {
        await insertInnovation(
          {
            faculty_name: facultyName.trim(),
            department,
            title: title.trim(),
            innovation_type: 'teaching',
            description: agencyOrJournal.trim() || 'Outcome-based pedagogical innovation',
            academic_year: academicYear,
          },
          collegeId
        );
      } else if (entryKind === 'publication' || entryKind === 'patent') {
        await insertResearchPublication(
          {
            faculty_name: facultyName.trim(),
            department,
            title: title.trim(),
            publication_type: entryKind === 'patent' ? 'patent' : 'journal',
            journal_name:
              agencyOrJournal.trim() || (entryKind === 'patent' ? 'Indian Patent Office' : 'IEEE / Elsevier'),
            indexed_in: entryKind === 'patent' ? 'sci' : indexedIn,
            academic_year: academicYear,
          },
          collegeId
        );
      } else {
        const agency =
          agencyOrJournal.trim() ||
          (entryKind === 'consultancy' ? 'Industry Consultancy Partner' : 'DST / AICTE');
        const amountRupees = Math.round(Math.max(0, Number(amountLakhs || 0)) * 100000);
        await insertResearchProject(
          {
            pi_name: facultyName.trim(),
            department,
            title: title.trim(),
            funding_agency: entryKind === 'consultancy' && !agency.toLowerCase().includes('consultancy')
              ? `${agency} (Consultancy)`
              : agency,
            amount: amountRupees,
            academic_year: academicYear,
            status: 'ongoing',
          },
          collegeId
        );
      }
      setTitle('');
      setAgencyOrJournal('');
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (
    kind: 'fdp' | 'innovation' | 'publication' | 'project',
    id: string
  ) => {
    if (!canDelete) return;
    const collegeId = profile?.college_id || undefined;
    if (kind === 'fdp') await deleteFDPActivity(id, collegeId);
    else if (kind === 'innovation') await deleteInnovation(id, collegeId);
    else if (kind === 'publication') await deleteResearchPublication(id, collegeId);
    else await deleteResearchProject(id, collegeId);
    await loadData();
  };

  const totalEarned = score?.totalEarned ?? 0;
  const c6MaxMarks = getCriterionMaxMarks('C6');

  const combinedRows = useMemo(() => {
    return [
      ...fdps.map((f) => ({
        id: f.id,
        kindKey: 'fdp' as const,
        kind: 'FDP / STTP',
        faculty: f.faculty_name || 'Faculty',
        title: f.program_name,
        meta: `${f.organizer || 'AICTE / Host'} • ${f.duration_days} days`,
      })),
      ...innovations.map((i) => ({
        id: i.id,
        kindKey: 'innovation' as const,
        kind: 'Innovation',
        faculty: i.faculty_name || 'Faculty',
        title: i.title,
        meta: `${i.innovation_type} • ${i.academic_year}`,
      })),
      ...publications.map((p) => ({
        id: p.id,
        kindKey: 'publication' as const,
        kind:
          p.publication_type === 'patent'
            ? 'Patent / IPR'
            : `Publication (${(p.indexed_in || 'none').toUpperCase()})`,
        faculty: p.faculty_name || 'Faculty',
        title: p.title,
        meta: `${p.journal_name || 'Journal'} (${p.academic_year})`,
      })),
      ...projects.map((pr) => ({
        id: pr.id,
        kindKey: 'project' as const,
        kind: isConsultancyProject(pr) ? 'Consultancy' : 'Sponsored R&D',
        faculty: pr.pi_name || 'Principal Investigator',
        title: pr.title,
        meta: `${pr.funding_agency || 'Funding Agency'} • ₹${extractProjectAmountLakhs(pr).toFixed(2)} Lakhs`,
      })),
    ];
  }, [fdps, innovations, publications, projects]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-600">
            <Microscope className="w-4 h-4" />
            NBA GAPC V4.0 • Criterion 6
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">
            Faculty Contributions ({c6MaxMarks} Marks)
          </h1>
          <p className="text-sm text-slate-500">
            FDP Participation, Pedagogical Innovations, SCI/Scopus Publications, Sponsored R&amp;D Grants, Consultancy &amp; Patents.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/criterion5"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            <Briefcase className="w-4 h-4 text-indigo-600" />
            C5 Faculty Info
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <div className="bg-indigo-50 border border-indigo-200 rounded-xl px-4 py-2 text-right">
            <div className="text-[11px] font-medium text-indigo-600">C6 Live Score</div>
            <div className="text-xl font-bold text-indigo-900">
              {totalEarned} <span className="text-xs font-normal text-indigo-600">/ {c6MaxMarks}</span>
            </div>
          </div>
        </div>
      </div>

      <CriterionApprovalPanel
        criterionNo={6}
        criterionTitle="Faculty Contributions (Research, R&D, Consultancy & FDPs)"
        currentScore={totalEarned}
        maxMarks={c6MaxMarks}
      />

      {/* Sub-Criteria Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {(score?.subScores || []).map((sub) => (
          <div key={sub.key} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <p className="text-xs font-medium text-slate-500">
              {sub.key} {sub.title.split('(')[0].trim()}
            </p>
            <p className="text-xl font-bold text-slate-900 mt-1">
              {sub.earnedMarks} <span className="text-xs font-normal text-slate-400">/ {sub.maxMarks}</span>
            </p>
            <div className="w-full h-1.5 bg-slate-100 rounded-full mt-2 overflow-hidden">
              <div
                className="h-full bg-indigo-600 rounded-full"
                style={{ width: `${Math.min(100, sub.percentage)}%` }}
              />
            </div>
            <p className="text-[11px] text-slate-500 mt-2">{sub.detail}</p>
          </div>
        ))}
      </div>

      {/* Add Faculty Contribution Record */}
      <form
        onSubmit={handleAdd}
        className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <Award className="w-4 h-4 text-indigo-600" />
            Add Faculty Contribution (Syncs Live With Faculty Research &amp; R&amp;D Store)
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <label className="space-y-1">
            <span className="font-medium text-slate-600">Contribution Type</span>
            <select
              value={entryKind}
              onChange={(e) => setEntryKind(e.target.value as C6EntryKind)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
            >
              <option value="publication">6.3 Journal / Conference Publication</option>
              <option value="sponsored_project">6.4 Sponsored R&amp;D Project (Lakhs)</option>
              <option value="consultancy">6.4 Consultancy Project (Lakhs)</option>
              <option value="patent">6.5 Patent / IPR Filing</option>
              <option value="fdp">6.1 FDP / STTP / MOOC</option>
              <option value="innovation">6.2 Pedagogical / Research Innovation</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-medium text-slate-600">Faculty / PI Name *</span>
            <input
              type="text"
              required
              value={facultyName}
              onChange={(e) => setFacultyName(e.target.value)}
              placeholder="e.g., Dr. Ramesh Kumar"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </label>

          <label className="space-y-1">
            <span className="font-medium text-slate-600">Title *</span>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Paper title / Grant title / Patent title"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </label>

          <label className="space-y-1">
            <span className="font-medium text-slate-600">Department</span>
            <input
              type="text"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </label>

          <label className="space-y-1">
            <span className="font-medium text-slate-600">
              {entryKind === 'sponsored_project' || entryKind === 'consultancy'
                ? 'Funding Agency / Client'
                : 'Journal / Organizer / Body'}
            </span>
            <input
              type="text"
              value={agencyOrJournal}
              onChange={(e) => setAgencyOrJournal(e.target.value)}
              placeholder="e.g., IEEE Access / DST-SERB / VTU"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </label>

          {entryKind === 'publication' && (
            <label className="space-y-1">
              <span className="font-medium text-slate-600">Indexing</span>
              <select
                value={indexedIn}
                onChange={(e) => setIndexedIn(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                <option value="sci">SCI / SCIE</option>
                <option value="scopus">Scopus</option>
                <option value="wos">Web of Science</option>
                <option value="ugc_care">UGC-CARE</option>
                <option value="esci">ESCI</option>
                <option value="none">Other Peer-Reviewed</option>
              </select>
            </label>
          )}

          {(entryKind === 'sponsored_project' || entryKind === 'consultancy') && (
            <label className="space-y-1">
              <span className="font-medium text-slate-600">Sanctioned Amount (₹ Lakhs)</span>
              <input
                type="number"
                step="0.1"
                min={0}
                value={amountLakhs}
                onChange={(e) => setAmountLakhs(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </label>
          )}

          <label className="space-y-1">
            <span className="font-medium text-slate-600">Academic Year</span>
            <input
              type="text"
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </label>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={!canWrite || saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            {saving ? 'Saving...' : 'Add C6 Contribution'}
          </button>
        </div>
      </form>

      {/* Combined Contributions Table */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <BookOpenCheck className="w-4 h-4 text-indigo-600" />
            Verified C6 Faculty Contributions ({combinedRows.length})
          </h2>
          <span className="text-xs text-slate-500">
            R&amp;D: ₹{score?.sponsoredLakhs ?? 0}L • Consultancy: ₹{score?.consultancyLakhs ?? 0}L • Patents:{' '}
            {score?.patentCount ?? 0}
          </span>
        </div>

        {loading ? (
          <div className="p-6 text-xs text-slate-500">Loading Criterion 6 faculty contributions...</div>
        ) : combinedRows.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No Criterion 6 faculty contributions recorded for this institution yet. Add publications, R&amp;D grants, consultancy projects, patents, or FDPs above (0 / 120 Marks).
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Type</th>
                  <th className="px-4 py-2.5 font-semibold">Faculty / PI</th>
                  <th className="px-4 py-2.5 font-semibold">Title</th>
                  <th className="px-4 py-2.5 font-semibold">Details</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {combinedRows.map((row) => (
                  <tr key={`${row.kindKey}-${row.id}`} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-medium text-indigo-700">{row.kind}</td>
                    <td className="px-4 py-2.5 font-medium text-slate-900">{row.faculty}</td>
                    <td className="px-4 py-2.5 text-slate-800">{row.title}</td>
                    <td className="px-4 py-2.5 text-slate-500">{row.meta}</td>
                    <td className="px-4 py-2.5 text-right">
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => handleDelete(row.kindKey, row.id)}
                          className="p-1 text-slate-400 hover:text-rose-600"
                          title="Delete contribution"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
