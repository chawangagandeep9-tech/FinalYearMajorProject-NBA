'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  FileText,
  Download,
  FileSpreadsheet,
  AlertCircle,
  ShieldCheck,
  CheckCircle2,
  ClipboardCheck,
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import {
  aggregateNBAScore,
  NBA_TOTAL_MAX_MARKS,
} from '@/lib/nba-math-engine';
import { GAPC_V4_TIER_II_CONFIG, getFrameworkCriteria } from '@/lib/framework/gapc-v4-tier2';
import { useAuth } from '@/lib/auth-context';
import { collectVerifiedSARData, type VerifiedSARDataset } from '@/lib/sar/sar-data-collector';
import { validateSARDataset, type SARValidationReport } from '@/lib/sar/sar-validation';
import { buildSAREvidenceIndex, type SAREvidenceIndex } from '@/lib/sar/sar-evidence-index';
import {
  downloadSARDocx,
  downloadSARPdf,
  downloadSARConsolidatedExcel,
  downloadSAREvidenceIndexExcel,
  downloadSARValidationExcel,
} from '@/lib/sar/sar-document-builder';

interface NBASARDocumentProps {
  programName?: string;
  departmentName?: string;
  academicYear?: string;
}

export function NBASARDocument({
  programName,
  departmentName,
  academicYear,
}: NBASARDocumentProps) {
  const { toast } = useToast();
  const { profile } = useAuth();
  const [dataset, setDataset] = useState<VerifiedSARDataset | null>(null);
  const [validation, setValidation] = useState<SARValidationReport | null>(null);
  const [evidenceIndex, setEvidenceIndex] = useState<SAREvidenceIndex | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    collectVerifiedSARData({
      collegeId: profile?.college_id || undefined,
      programName,
      departmentName,
      academicYear,
    })
      .then((verified) => {
        if (!active) return;
        setDataset(verified);
        setValidation(validateSARDataset(verified));
        setEvidenceIndex(buildSAREvidenceIndex(verified));
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [profile?.college_id, programName, departmentName, academicYear]);

  const instName = dataset?.institutionName || 'Institution Profile Pending';
  const instCode = dataset?.institutionCode || 'PENDING';
  const affUniv = dataset?.affiliatedUniversity || 'Affiliating University Pending';
  const hod = dataset?.hodName || 'Head of Department';
  const coord = dataset?.nbaCoordinator || 'NBA Program Coordinator';
  const principal = dataset?.principalName || 'Principal & Head of Institution';
  const campusAddress = dataset?.address || 'Campus Address Pending';
  const email = dataset?.email || '-';
  const phone = dataset?.phone || '-';
  const resolvedDept = departmentName || dataset?.departmentName || 'Program Department';
  const resolvedProg = programName || dataset?.programName || 'B.E. / B.Tech Program';
  const resolvedYear = academicYear || dataset?.academicYear || '2025-26';

  const faculty = dataset?.facultyRecords || [];
  const facSummary = dataset?.facultySummary;

  const scoreSummary = dataset?.aggregate || aggregateNBAScore({
    c1_curriculum: 0,
    c2_teaching_learning: 0,
    c3_assessment_attainment: 0,
    c4_student_performance: 0,
    c5_faculty_information: 0,
    c6_faculty_contributions: 0,
    c7_facilities_support: 0,
    c8_continuous_improvement: 0,
    c9_support_governance: 0,
  });

  const hasRealData = Boolean(
    dataset &&
      (dataset.facultySummary.totalFaculty > 0 ||
        dataset.centralOverview.studentCount > 0 ||
        dataset.centralOverview.courseCount > 0 ||
        dataset.evidenceItems.length > 0)
  );

  const profCount = facSummary?.professors ?? 0;
  const assocCount = facSummary?.associateProfessors ?? 0;
  const asstCount = facSummary?.assistantProfessors ?? 0;
  const popCount = facSummary?.professorsOfPractice ?? 0;
  const phdCount = facSummary?.phdHolders ?? 0;
  const totalStudents = dataset?.centralOverview.studentCount ?? 0;
  const placedStudents = dataset?.centralOverview.placedStudentsCount ?? 0;
  const sfrRatio =
    facSummary && facSummary.activeFaculty > 0 && totalStudents > 0
      ? `${(totalStudents / facSummary.activeFaculty).toFixed(1)} : 1`
      : '--';

  const ensureReady = async () => {
    if (dataset && validation && evidenceIndex) {
      return { dataset, validation, evidenceIndex };
    }
    const verified = await collectVerifiedSARData({
      collegeId: profile?.college_id || undefined,
      programName,
      departmentName,
      academicYear,
    });
    return {
      dataset: verified,
      validation: validateSARDataset(verified),
      evidenceIndex: buildSAREvidenceIndex(verified),
    };
  };

  const handleExportPdf = async () => {
    const bundle = await ensureReady();
    downloadSARPdf(bundle.dataset, bundle.validation, bundle.evidenceIndex);
    toast({
      title: 'Official SAR PDF Downloaded',
      description: `Generated binary PDF for ${bundle.dataset.institutionName} (${bundle.dataset.aggregate.totalEarned}/1000).`,
    });
  };

  const handleExportDocx = async () => {
    const bundle = await ensureReady();
    downloadSARDocx(bundle.dataset, bundle.validation, bundle.evidenceIndex);
    toast({
      title: 'Official SAR DOCX Downloaded',
      description: `Generated Word .docx for ${bundle.dataset.institutionName} (${bundle.dataset.aggregate.totalEarned}/1000).`,
    });
  };

  const handleExportExcelBundle = async () => {
    const bundle = await ensureReady();
    downloadSARConsolidatedExcel(bundle.dataset, bundle.validation, bundle.evidenceIndex);
    toast({
      title: 'Consolidated SAR Excel Bundle Downloaded',
      description: `Exported multi-sheet workbook with C1-C9, Validation & Evidence Index.`,
    });
  };

  const handleExportValidation = async () => {
    const bundle = await ensureReady();
    downloadSARValidationExcel(bundle.validation);
    toast({ title: 'Validation Report Downloaded' });
  };

  const handleExportEvidenceIndex = async () => {
    const bundle = await ensureReady();
    downloadSAREvidenceIndexExcel(bundle.evidenceIndex);
    toast({ title: 'Evidence Annexure Index Downloaded' });
  };

  return (
    <div className="space-y-8">
      {/* Action Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl border bg-card/60 print:hidden">
        <div>
          <h2 className="text-lg font-bold text-foreground">
            Official NBA Self-Assessment Report (SAR)
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {loading
              ? 'Loading verified GAPC V4.0 institutional dataset...'
              : `Single Verified Dataset (${dataset?.dataOrigin === 'postgresql' ? 'PostgreSQL' : 'Scoped Session'}) • Tier-II GAPC V4.0 (1000-Point Model)`}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Button variant="outline" size="sm" onClick={handleExportDocx} className="h-9 gap-1.5 text-xs">
            <FileText className="h-4 w-4 text-blue-600" />
            Complete SAR (.docx)
          </Button>

          <Button size="sm" onClick={handleExportPdf} className="h-9 gap-1.5 text-xs">
            <Download className="h-4 w-4" />
            Download PDF (.pdf)
          </Button>

          <Button variant="outline" size="sm" onClick={handleExportExcelBundle} className="h-9 gap-1.5 text-xs">
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            Excel Bundle (.xlsx)
          </Button>

          <Button variant="outline" size="sm" onClick={handleExportEvidenceIndex} className="h-9 gap-1.5 text-xs">
            <ShieldCheck className="h-4 w-4 text-indigo-600" />
            Evidence Index
          </Button>

          <Button variant="outline" size="sm" onClick={handleExportValidation} className="h-9 gap-1.5 text-xs">
            <ClipboardCheck className="h-4 w-4 text-amber-600" />
            Validation Report
          </Button>
        </div>
      </div>

      {validation && (
        <div className="p-3.5 rounded-lg border bg-muted/40 flex flex-wrap items-center justify-between gap-2 text-xs print:hidden">
          <div className="flex items-center gap-2">
            {validation.overallValid ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            ) : (
              <AlertCircle className="h-4 w-4 text-amber-600" />
            )}
            <span className="font-semibold">Validation Gate: {validation.readinessGate}</span>
            <span className="text-muted-foreground">
              ({validation.errorCount} error(s), {validation.warningCount} warning(s), {evidenceIndex?.verifiedCount || 0}/{evidenceIndex?.totalItems || 0} verified annexures)
            </span>
          </div>
          <Badge variant="outline">Score: {scoreSummary.totalEarned} / {NBA_TOTAL_MAX_MARKS}</Badge>
        </div>
      )}

      {!hasRealData && !loading && (
        <div className="p-4 rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/20 text-amber-900 dark:text-amber-200 text-sm flex items-center gap-3 print:hidden">
          <AlertCircle className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
          <div>
            <p className="font-semibold">Notice: Verified Institutional Datasets Required</p>
            <p className="text-xs opacity-90 mt-0.5">
              This report reflects only verified institutional records. Missing datasets result in zero claimed marks.
            </p>
          </div>
        </div>
      )}

      {/* Official Formatted Document Layout */}
      <div className="rounded-xl border bg-white text-slate-900 p-8 shadow-md space-y-8 print:border-none print:shadow-none print:p-0">
        {/* Document Header Banner */}
        <div className="text-center border-b pb-6 space-y-2">
          <div className="text-xs font-bold tracking-widest text-slate-500 uppercase">
            NATIONAL BOARD OF ACCREDITATION (NBA), NEW DELHI, INDIA
          </div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 uppercase">
            SELF ASSESSMENT REPORT (SAR) - TIER II (UG ENGINEERING)
          </h1>
          <p className="text-sm font-semibold text-slate-700">
            For Accreditation of Undergraduate Engineering Programs (Version 4.0 - 1000-Point Model)
          </p>
          <div className="flex items-center justify-center flex-wrap gap-3 pt-2">
            <span className="px-2.5 py-1 rounded bg-slate-100 text-xs font-bold text-slate-800">
              Program: {resolvedProg}
            </span>
            <span className="px-2.5 py-1 rounded bg-slate-100 text-xs font-bold text-slate-800">
              Department: {resolvedDept}
            </span>
            <span className="px-2.5 py-1 rounded bg-slate-100 text-xs font-bold text-slate-800">
              Academic Year: {resolvedYear}
            </span>
          </div>
        </div>

        {/* Master Scorecard Table */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wider">
              Summary of Marks Claimed - {NBA_TOTAL_MAX_MARKS}-Point Model (Tier-II)
            </h3>
            <Badge variant="outline" className="text-xs font-semibold">
              Readiness: {scoreSummary.readinessEstimate}
            </Badge>
          </div>

          <div className="border rounded-md overflow-hidden text-xs">
            <Table>
              <TableHeader className="bg-slate-100">
                <TableRow>
                  <TableHead className="w-24 font-bold text-slate-900">Criterion</TableHead>
                  <TableHead className="font-bold text-slate-900">Criterion Name &amp; Scope</TableHead>
                  <TableHead className="w-24 text-center font-bold text-slate-900">Max Marks</TableHead>
                  <TableHead className="w-28 text-center font-bold text-slate-900">Marks Claimed</TableHead>
                  <TableHead className="w-24 text-center font-bold text-slate-900">% Scored</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {getFrameworkCriteria(GAPC_V4_TIER_II_CONFIG).map((def) => {
                  const earned = scoreSummary.breakdown[def.scoreKey] || 0;
                  const pct = def.maxMarks > 0 ? ((earned / def.maxMarks) * 100).toFixed(1) : '0.0';
                  return (
                    <TableRow key={def.code}>
                      <TableCell className="font-bold">Criterion {def.number}</TableCell>
                      <TableCell>{def.title} ({def.shortTitle})</TableCell>
                      <TableCell className="text-center">{def.maxMarks}</TableCell>
                      <TableCell className="text-center font-bold">{earned}</TableCell>
                      <TableCell className="text-center">{pct}%</TableCell>
                    </TableRow>
                  );
                })}
                <TableRow className="bg-slate-100 font-bold border-t-2">
                  <TableCell colSpan={2} className="text-right uppercase tracking-wider py-2">
                    Total Marks Claimed (Out of {NBA_TOTAL_MAX_MARKS}):
                  </TableCell>
                  <TableCell className="text-center">{NBA_TOTAL_MAX_MARKS}</TableCell>
                  <TableCell className="text-center text-emerald-700 text-sm">{scoreSummary.totalEarned}</TableCell>
                  <TableCell className="text-center text-emerald-700 text-sm">{scoreSummary.percentage}%</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
        </section>

        {/* Part A: Institutional Details */}
        <section className="space-y-3">
          <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wider border-b pb-2">
            Part A: Institutional Profile & Identification
          </h3>
          <div className="grid grid-cols-2 gap-4 text-xs">
            <div className="p-3 rounded border bg-slate-50 space-y-1">
              <div><span className="font-bold">Institution Name:</span> {instName}</div>
              <div><span className="font-bold">Institution Code:</span> {instCode}</div>
              <div><span className="font-bold">Affiliating University:</span> {affUniv}</div>
              <div><span className="font-bold">Type of Institution:</span> Affiliated, Technical Institution</div>
              <div><span className="font-bold">Campus Address:</span> {campusAddress}</div>
            </div>
            <div className="p-3 rounded border bg-slate-50 space-y-1">
              <div><span className="font-bold">Head of Institution:</span> {principal}</div>
              <div><span className="font-bold">Head of Department:</span> {hod}</div>
              <div><span className="font-bold">NBA Program Coordinator:</span> {coord}</div>
              <div><span className="font-bold">Department:</span> {resolvedDept}</div>
              <div><span className="font-bold">Email / Phone:</span> {email} | {phone}</div>
            </div>
          </div>
        </section>

        {/* Verified Summary Statistics Replacing Local Reads */}
        <section className="space-y-3">
          <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wider border-b pb-2">
            Table 4.1.1 &amp; 4.4.1: Verified Student Admission &amp; Placement Snapshot
          </h3>
          <div className="border rounded-md overflow-hidden text-xs">
            <Table>
              <TableHeader className="bg-slate-100">
                <TableRow>
                  <TableHead className="font-bold text-slate-900">Verified Institutional Metric</TableHead>
                  <TableHead className="text-center font-bold text-slate-900">Observed Value</TableHead>
                  <TableHead className="text-center font-bold text-slate-900">Data Source</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell className="font-medium">Batch Intake &amp; Graduation Metrics Recorded</TableCell>
                  <TableCell className="text-center font-semibold">{dataset?.batchMetricsCount ?? 0} batch sheets</TableCell>
                  <TableCell className="text-center text-muted-foreground">Criterion 4 Batch Metrics</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium">Enrolled Students Registered (FS)</TableCell>
                  <TableCell className="text-center font-semibold">{totalStudents}</TableCell>
                  <TableCell className="text-center text-muted-foreground">Central Student Master</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium">Students Placed / Higher Studies Recorded</TableCell>
                  <TableCell className="text-center font-semibold">{placedStudents} ({dataset?.placementsCount ?? 0} placements)</TableCell>
                  <TableCell className="text-center text-muted-foreground">Criterion 4 Placements</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium">Curriculum Courses Mapped</TableCell>
                  <TableCell className="text-center font-semibold">{dataset?.centralOverview.courseCount ?? 0}</TableCell>
                  <TableCell className="text-center text-muted-foreground">Central Course Master</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
        </section>

        {/* Official Table 5.1.1: Student-Faculty Ratio & Cadre */}
        <section className="space-y-3">
          <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wider border-b pb-2">
            Table 5.1.1: Central Faculty Master Cadre &amp; Student-Faculty Ratio (Criterion 5)
          </h3>
          <div className="border rounded-md overflow-hidden text-xs">
            <Table>
              <TableHeader className="bg-slate-100">
                <TableRow>
                  <TableHead className="font-bold text-slate-900">Faculty Cadre</TableHead>
                  <TableHead className="text-center font-bold text-slate-900">Required Benchmark</TableHead>
                  <TableHead className="text-center font-bold text-slate-900">Active Count</TableHead>
                  <TableHead className="text-center font-bold text-slate-900">HOD Verified</TableHead>
                  <TableHead className="text-center font-bold text-slate-900">Ph.D. Holders</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell className="font-medium">Professors (Cadre AF1)</TableCell>
                  <TableCell className="text-center">1 : 2 : 6 Ratio</TableCell>
                  <TableCell className="text-center font-bold">{profCount}</TableCell>
                  <TableCell className="text-center">{faculty.filter((f) => /professor/i.test(f.present_designation) && !/associate|assistant|practice/i.test(f.present_designation) && f.hod_verified).length}</TableCell>
                  <TableCell className="text-center">{faculty.filter((f) => /professor/i.test(f.present_designation) && !/associate|assistant|practice/i.test(f.present_designation) && /ph.?d/i.test(f.highest_degree)).length}</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium">Associate Professors (Cadre AF2)</TableCell>
                  <TableCell className="text-center">1 : 2 : 6 Ratio</TableCell>
                  <TableCell className="text-center font-bold">{assocCount}</TableCell>
                  <TableCell className="text-center">{faculty.filter((f) => /associate/i.test(f.present_designation) && f.hod_verified).length}</TableCell>
                  <TableCell className="text-center">{faculty.filter((f) => /associate/i.test(f.present_designation) && /ph.?d/i.test(f.highest_degree)).length}</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium">Assistant Professors (Cadre AF3)</TableCell>
                  <TableCell className="text-center">1 : 2 : 6 Ratio</TableCell>
                  <TableCell className="text-center font-bold">{asstCount}</TableCell>
                  <TableCell className="text-center">{faculty.filter((f) => /assistant/i.test(f.present_designation) && f.hod_verified).length}</TableCell>
                  <TableCell className="text-center">{faculty.filter((f) => /assistant/i.test(f.present_designation) && /ph.?d/i.test(f.highest_degree)).length}</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium">Professors of Practice (PoP)</TableCell>
                  <TableCell className="text-center">Capped at 20%</TableCell>
                  <TableCell className="text-center font-bold">{popCount}</TableCell>
                  <TableCell className="text-center">{faculty.filter((f) => /practice/i.test(f.present_designation) && f.hod_verified).length}</TableCell>
                  <TableCell className="text-center">-</TableCell>
                </TableRow>
                <TableRow className="bg-slate-100 font-bold border-t">
                  <TableCell colSpan={2} className="text-right">
                    Active Faculty (TF): {facSummary?.activeFaculty ?? 0} • Students: {totalStudents} • SFR: {sfrRatio}
                  </TableCell>
                  <TableCell colSpan={3} className="text-center text-emerald-700">
                    Ph.D. Qualified: {phdCount} • HOD-Verified &amp; Approved: {facSummary?.verifiedEvidenceEligibleCount ?? 0}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
        </section>

        {/* Declaration and Sign-off */}
        <section className="pt-8 border-t space-y-8 text-xs text-slate-800">
          <div className="italic leading-relaxed">
            I hereby declare that the information provided in this Self Assessment Report (SAR) is true,
            verified, and factual to the best of my knowledge and complies with the Tier-II Guidelines of the
            National Board of Accreditation.
          </div>

          <div className="grid grid-cols-3 gap-8 pt-8 text-center font-semibold">
            <div className="space-y-1">
              <div className="border-b border-slate-400 pb-12"></div>
              <div>{coord}</div>
              <div className="text-[11px] text-slate-500 font-normal">Program Chair / NBA Coordinator</div>
            </div>

            <div className="space-y-1">
              <div className="border-b border-slate-400 pb-12"></div>
              <div>{hod}</div>
              <div className="text-[11px] text-slate-500 font-normal">Head of Department</div>
            </div>

            <div className="space-y-1">
              <div className="border-b border-slate-400 pb-12"></div>
              <div>{principal}</div>
              <div className="text-[11px] text-slate-500 font-normal">Principal & Head of Institution</div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
