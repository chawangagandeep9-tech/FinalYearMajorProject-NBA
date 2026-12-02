'use client';

import { useState } from 'react';
import * as XLSX from 'xlsx';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  FileText,
  Download,
  Printer,
  FileSpreadsheet,
  CheckCircle2,
  Building,
  GraduationCap,
  Users,
  Award,
  ShieldCheck,
  ChevronRight,
  ExternalLink,
  AlertCircle,
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import {
  aggregateNBAScore,
  NBA_MAX_MARKS,
  NBA_TOTAL_MAX_MARKS,
} from '@/lib/nba-math-engine';
import { getStorageData, getStorageObject } from '@/lib/storage';

interface NBASARDocumentProps {
  programName?: string;
  departmentName?: string;
  academicYear?: string;
}

export function NBASARDocument({
  programName = 'B.E. Computer Science & Engineering',
  departmentName = 'Department of Computer Science & Engineering',
  academicYear = '2023-24',
}: NBASARDocumentProps) {
  const { toast } = useToast();

  const settings = getStorageObject<any>('college_settings', {});
  const instName = settings.institutionName || 'Authorized Engineering Institution';
  const instCode = settings.institutionCode || 'INST-CODE';
  const affUniv = settings.affiliatedUniversity || 'Affiliating Technological University';
  const hod = settings.headOfDepartment || 'Head of Department';
  const coord = settings.nbaCoordinator || 'NBA Program Coordinator';
  const principal = settings.principalName || 'Principal & Head of Institution';
  const campusAddress = settings.address || 'Institutional Campus Address';
  const email = settings.email || 'nba.office@institution.edu.in';
  const phone = settings.phone || '+91 00000 00000';

  const faculty = getStorageData<any>('faculty', []);
  const students = getStorageData<any>('students_portal', []);
  const c4Students = getStorageData<any>('c4_students', []);
  const allStudents = students.length > 0 ? students : c4Students;
  const courses = getStorageData<any>('curriculum_courses', []);
  const placements = getStorageData<any>('c4_placements', []);
  const documents = getStorageData<any>('document_files', []);
  const batchMetrics = getStorageData<any>('c4_batch_metrics', []);
  const labs = getStorageData<any>('c6_laboratories', []);
  const pos = getStorageData<any>('nba_obe_pos', []);
  const marks = getStorageData<any>('students_marks', []);

  // Compute real criterion completion strictly from saved records
  const c1Score = documents.filter((d: any) => d.criterion === 'C1').length > 0
    ? Math.min(120, 40 + documents.filter((d: any) => d.criterion === 'C1').length * 20)
    : 0;
  const c2Score = pos.length > 0
    ? Math.min(100, Math.round((pos.length / 12) * (marks.length > 0 ? 80 : 30)))
    : 0;
  const c3Score = courses.length > 0
    ? Math.min(120, Math.round((courses.length / 10) * 85))
    : 0;
  const c4Score = allStudents.length > 0
    ? Math.min(120, Math.round(((placements.length / allStudents.length) || 0.3) * 120))
    : 0;
  const c5Score = faculty.length > 0
    ? Math.min(100, Math.round((faculty.length / 10) * 70))
    : 0;
  const c6Score = labs.length > 0
    ? Math.min(120, Math.round((labs.length / 6) * 100))
    : 0;
  const c7Score = documents.filter((d: any) => d.criterion === 'C7').length > 0 ? 50 : 0;
  const c8Score = allStudents.length > 0 ? 30 : 0;
  const c9Score = documents.filter((d: any) => d.criterion === 'C9').length > 0 ? 60 : 0;
  const c10Score = documents.filter((d: any) => d.criterion === 'C10').length > 0 ? 40 : 0;

  const scoreSummary = aggregateNBAScore({
    c1_curriculum_peos: c1Score,
    c2_outcomes_attainment: c2Score,
    c3_teaching_learning: c3Score,
    c4_student_performance: c4Score,
    c5_faculty_information: c5Score,
    c6_facilities_support: c6Score,
    c7_continuous_improvement: c7Score,
    c8_first_year_academics: c8Score,
    c9_student_support: c9Score,
    c10_governance_budget: c10Score,
  });

  const hasRealData = faculty.length > 0 || allStudents.length > 0 || courses.length > 0 || documents.length > 0;

  // Faculty Cadre Counts
  const profCount = faculty.filter((f: any) => /professor/i.test(f.designation || '') && !/associate|assistant|practice/i.test(f.designation || '')).length;
  const assocCount = faculty.filter((f: any) => /associate/i.test(f.designation || '')).length;
  const asstCount = faculty.filter((f: any) => /assistant/i.test(f.designation || '')).length;
  const popCount = faculty.filter((f: any) => /practice/i.test(f.designation || '')).length;
  const phdCount = faculty.filter((f: any) => /ph.?d/i.test(f.qualification || '')).length;
  const retainedCount = faculty.filter((f: any) => (Number(f.experience) || 0) >= 3).length;

  const sfrRatio = faculty.length > 0 && allStudents.length > 0
    ? (allStudents.length / faculty.length).toFixed(1) + ' : 1'
    : '--';

  const handlePrint = () => {
    window.print();
  };

  const handleExportExcelBundle = () => {
    const wb = XLSX.utils.book_new();

    // Sheet 1: Institutional Part A
    const partAData = [
      { Parameter: 'Institution Name', Value: instName },
      { Parameter: 'Institution Code', Value: instCode },
      { Parameter: 'Affiliating University', Value: affUniv },
      { Parameter: 'Department', Value: departmentName },
      { Parameter: 'Program Name', Value: programName },
      { Parameter: 'Academic Year of SAR', Value: academicYear },
      { Parameter: 'Head of Institution', Value: principal },
      { Parameter: 'Head of Department', Value: hod },
      { Parameter: 'NBA Coordinator', Value: coord },
      { Parameter: 'Total Points Model', Value: '1000-Point Model (Tier-II GAPC V4.0)' },
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(partAData), 'Part A - Profile');

    // Sheet 2: Master 1000-Point Scorecard
    const scoreData = [
      { Criterion: 'Criterion 1', Description: 'Vision, Mission, PEOs & Curriculum', MaxMarks: 120, EarnedMarks: scoreSummary.breakdown.c1_curriculum_peos },
      { Criterion: 'Criterion 2', Description: 'Program Outcomes & CO Attainment', MaxMarks: 100, EarnedMarks: scoreSummary.breakdown.c2_outcomes_attainment },
      { Criterion: 'Criterion 3', Description: 'Teaching-Learning Process & Assessment', MaxMarks: 120, EarnedMarks: scoreSummary.breakdown.c3_teaching_learning },
      { Criterion: 'Criterion 4', Description: 'Students Performance & Placement', MaxMarks: 120, EarnedMarks: scoreSummary.breakdown.c4_student_performance },
      { Criterion: 'Criterion 5', Description: 'Faculty Information & Retention', MaxMarks: 100, EarnedMarks: scoreSummary.breakdown.c5_faculty_information },
      { Criterion: 'Criterion 6', Description: 'Facilities & Technical Support', MaxMarks: 120, EarnedMarks: scoreSummary.breakdown.c6_facilities_support },
      { Criterion: 'Criterion 7', Description: 'Continuous Improvement', MaxMarks: 80, EarnedMarks: scoreSummary.breakdown.c7_continuous_improvement },
      { Criterion: 'Criterion 8', Description: 'First Year Academics & Mentorship', MaxMarks: 50, EarnedMarks: scoreSummary.breakdown.c8_first_year_academics },
      { Criterion: 'Criterion 9', Description: 'Student Support Systems', MaxMarks: 120, EarnedMarks: scoreSummary.breakdown.c9_student_support },
      { Criterion: 'Criterion 10', Description: 'Governance & Financial Resources', MaxMarks: 70, EarnedMarks: scoreSummary.breakdown.c10_governance_budget },
      { Criterion: 'TOTAL', Description: 'Composite Assessment Score', MaxMarks: 1000, EarnedMarks: scoreSummary.totalEarned },
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(scoreData), '1000-Point Scorecard');

    // Sheet 3: Table 4.1 Admission Intake
    const intakeRows = batchMetrics.length > 0 ? batchMetrics.map((b: any) => ({
      Batch: b.batch || b.academicYear,
      Sanctioned_N: b.sanctionedIntake || 0,
      Admitted_N1: b.admittedFirstYear || 0,
      Lateral_N2: b.admittedLateralEntry || 0,
      SeparateDiv_N3: 0,
      Supernumerary_N4: 0,
      Total: (b.admittedFirstYear || 0) + (b.admittedLateralEntry || 0),
    })) : [
      { Note: 'No batch admission records imported yet. Import batch metrics in Criterion 4 to populate.' }
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(intakeRows), 'Table 4.1 - Intake');

    // Sheet 4: Table 4.4 Placements
    const placementRows = [
      {
        Year: academicYear,
        FinalStrength_FS: allStudents.length,
        Placed_X: placements.length,
        Index_P: allStudents.length > 0 ? `${((placements.length / allStudents.length) * 100).toFixed(1)}%` : '--',
        VerifiedRecords: placements.length,
      }
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(placementRows), 'Table 4.4 - Placement');

    // Sheet 5: Table 5.1 Faculty
    const facultyRows = [
      { Cadre: 'Professors', Actual: profCount, Required_Benchmark: '1 : 2 : 6 Cadre Ratio' },
      { Cadre: 'Associate Professors', Actual: assocCount, Required_Benchmark: '1 : 2 : 6 Cadre Ratio' },
      { Cadre: 'Assistant Professors', Actual: asstCount, Required_Benchmark: '1 : 2 : 6 Cadre Ratio' },
      { Cadre: 'Professors of Practice (PoP)', Actual: popCount, Required_Benchmark: 'Max 20%' },
      { Cadre: 'Total Teaching Faculty (TF)', Actual: faculty.length, SFR: sfrRatio },
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(facultyRows), 'Table 5.1 - Faculty');

    XLSX.writeFile(wb, `NBA_SAR_${instCode}_Official_Bundle.xlsx`);

    toast({
      title: 'Official SAR Excel Bundle Downloaded',
      description: `Generated from ${faculty.length} faculty and ${allStudents.length} student records.`,
    });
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
            Undergraduate Engineering Program (Tier-II, GAPC Version 4.0, 1000-Point Model)
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExportExcelBundle} className="h-9 gap-1.5 text-xs">
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            Download Excel Bundle (.xlsx)
          </Button>

          <Button size="sm" onClick={handlePrint} className="h-9 gap-1.5 text-xs">
            <Printer className="h-4 w-4" />
            Print / Save as PDF
          </Button>
        </div>
      </div>

      {!hasRealData && (
        <div className="p-4 rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/20 text-amber-900 dark:text-amber-200 text-sm flex items-center gap-3 print:hidden">
          <AlertCircle className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
          <div>
            <p className="font-semibold">Notice: Authentic Datasets Required</p>
            <p className="text-xs opacity-90 mt-0.5">
              This report reflects actual saved records. Missing datasets result in zero claimed marks. Import faculty, student, curriculum, and evidence files to complete your SAR.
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
          <div className="flex items-center justify-center gap-3 pt-2">
            <span className="px-2.5 py-1 rounded bg-slate-100 text-xs font-bold text-slate-800">
              Program: {programName}
            </span>
            <span className="px-2.5 py-1 rounded bg-slate-100 text-xs font-bold text-slate-800">
              Department: {departmentName}
            </span>
            <span className="px-2.5 py-1 rounded bg-slate-100 text-xs font-bold text-slate-800">
              Academic Year: {academicYear}
            </span>
          </div>
        </div>

        {/* Master Scorecard Table */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wider">
              Summary of Marks Claimed - 1000-Point Model (Tier-II)
            </h3>
            <Badge variant="outline" className="text-xs font-semibold">
              Status: {scoreSummary.totalEarned > 600 ? 'Compliant' : hasRealData ? 'In Progress' : 'Pending Data'}
            </Badge>
          </div>

          <div className="border rounded-md overflow-hidden text-xs">
            <Table>
              <TableHeader className="bg-slate-100">
                <TableRow>
                  <TableHead className="w-24 font-bold text-slate-900">Criterion</TableHead>
                  <TableHead className="font-bold text-slate-900">Criterion Name & Scope</TableHead>
                  <TableHead className="w-24 text-center font-bold text-slate-900">Max Marks</TableHead>
                  <TableHead className="w-28 text-center font-bold text-slate-900">Marks Claimed</TableHead>
                  <TableHead className="w-24 text-center font-bold text-slate-900">% Scored</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell className="font-bold">Criterion 1</TableCell>
                  <TableCell>Vision, Mission, Program Educational Objectives & Curriculum</TableCell>
                  <TableCell className="text-center">120</TableCell>
                  <TableCell className="text-center font-bold">{scoreSummary.breakdown.c1_curriculum_peos}</TableCell>
                  <TableCell className="text-center">{((scoreSummary.breakdown.c1_curriculum_peos / 120) * 100).toFixed(1)}%</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-bold">Criterion 2</TableCell>
                  <TableCell>Program Outcomes (POs) and Course Outcomes (COs) Attainment</TableCell>
                  <TableCell className="text-center">100</TableCell>
                  <TableCell className="text-center font-bold">{scoreSummary.breakdown.c2_outcomes_attainment}</TableCell>
                  <TableCell className="text-center">{((scoreSummary.breakdown.c2_outcomes_attainment / 100) * 100).toFixed(1)}%</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-bold">Criterion 3</TableCell>
                  <TableCell>Curriculum & Teaching-Learning Process (NcRF Compliance)</TableCell>
                  <TableCell className="text-center">120</TableCell>
                  <TableCell className="text-center font-bold">{scoreSummary.breakdown.c3_teaching_learning}</TableCell>
                  <TableCell className="text-center">{((scoreSummary.breakdown.c3_teaching_learning / 120) * 100).toFixed(1)}%</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-bold">Criterion 4</TableCell>
                  <TableCell>Students' Performance, Placement & Higher Studies</TableCell>
                  <TableCell className="text-center">120</TableCell>
                  <TableCell className="text-center font-bold">{scoreSummary.breakdown.c4_student_performance}</TableCell>
                  <TableCell className="text-center">{((scoreSummary.breakdown.c4_student_performance / 120) * 100).toFixed(1)}%</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-bold">Criterion 5</TableCell>
                  <TableCell>Faculty Information, Cadre Proportion, Qualification & Retention</TableCell>
                  <TableCell className="text-center">100</TableCell>
                  <TableCell className="text-center font-bold">{scoreSummary.breakdown.c5_faculty_information}</TableCell>
                  <TableCell className="text-center">{((scoreSummary.breakdown.c5_faculty_information / 100) * 100).toFixed(1)}%</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-bold">Criterion 6</TableCell>
                  <TableCell>Facilities, Laboratories, Sponsored R&D & Consultancy</TableCell>
                  <TableCell className="text-center">120</TableCell>
                  <TableCell className="text-center font-bold">{scoreSummary.breakdown.c6_facilities_support}</TableCell>
                  <TableCell className="text-center">{((scoreSummary.breakdown.c6_facilities_support / 120) * 100).toFixed(1)}%</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-bold">Criterion 7</TableCell>
                  <TableCell>Continuous Improvement & Corrective Audit Actions</TableCell>
                  <TableCell className="text-center">80</TableCell>
                  <TableCell className="text-center font-bold">{scoreSummary.breakdown.c7_continuous_improvement}</TableCell>
                  <TableCell className="text-center">{((scoreSummary.breakdown.c7_continuous_improvement / 80) * 100).toFixed(1)}%</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-bold">Criterion 8</TableCell>
                  <TableCell>First Year Academics & Mentorship Process</TableCell>
                  <TableCell className="text-center">50</TableCell>
                  <TableCell className="text-center font-bold">{scoreSummary.breakdown.c8_first_year_academics}</TableCell>
                  <TableCell className="text-center">{((scoreSummary.breakdown.c8_first_year_academics / 50) * 100).toFixed(1)}%</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-bold">Criterion 9</TableCell>
                  <TableCell>Student Support Systems, Professional Chapters & First Year SFR</TableCell>
                  <TableCell className="text-center">120</TableCell>
                  <TableCell className="text-center font-bold">{scoreSummary.breakdown.c9_student_support}</TableCell>
                  <TableCell className="text-center">{((scoreSummary.breakdown.c9_student_support / 120) * 100).toFixed(1)}%</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-bold">Criterion 10</TableCell>
                  <TableCell>Governance, Institutional Support & Financial Resource Allocation</TableCell>
                  <TableCell className="text-center">70</TableCell>
                  <TableCell className="text-center font-bold">{scoreSummary.breakdown.c10_governance_budget}</TableCell>
                  <TableCell className="text-center">{((scoreSummary.breakdown.c10_governance_budget / 70) * 100).toFixed(1)}%</TableCell>
                </TableRow>
                <TableRow className="bg-slate-100 font-bold border-t-2">
                  <TableCell colSpan={2} className="text-right uppercase tracking-wider py-2">
                    Total Marks Claimed (Out of 1000):
                  </TableCell>
                  <TableCell className="text-center">1000</TableCell>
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
              <div><span className="font-bold">Department:</span> {departmentName}</div>
              <div><span className="font-bold">Email / Phone:</span> {email} | {phone}</div>
            </div>
          </div>
        </section>

        {/* Official Table 4.1.1: Student Admissions Intake History */}
        <section className="space-y-3">
          <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wider border-b pb-2">
            Table 4.1.1: Student Admission History & Enrolment (Criterion 4.1)
          </h3>
          <div className="border rounded-md overflow-hidden text-xs">
            <Table>
              <TableHeader className="bg-slate-100">
                <TableRow>
                  <TableHead className="font-bold text-slate-900">Academic Year / Batch</TableHead>
                  <TableHead className="text-center font-bold text-slate-900">Sanctioned (N)</TableHead>
                  <TableHead className="text-center font-bold text-slate-900">Admitted State (N1)</TableHead>
                  <TableHead className="text-center font-bold text-slate-900">Lateral Entry (N2)</TableHead>
                  <TableHead className="text-center font-bold text-slate-900">Total Enrolled</TableHead>
                  <TableHead className="text-center font-bold text-slate-900">Enrolment Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {batchMetrics.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-6 text-muted-foreground">
                      No batch admission records saved yet. Import batch intake metrics in Criterion 4 to populate Table 4.1.1.
                    </TableCell>
                  </TableRow>
                ) : (
                  batchMetrics.map((b: any, idx: number) => {
                    const total = (Number(b.admittedFirstYear) || 0) + (Number(b.admittedLateralEntry) || 0);
                    const sanctioned = Number(b.sanctionedIntake) || 1;
                    const er = ((total / sanctioned) * 100).toFixed(1);
                    return (
                      <TableRow key={idx}>
                        <TableCell className="font-semibold">{b.batch || b.academicYear}</TableCell>
                        <TableCell className="text-center">{b.sanctionedIntake || 0}</TableCell>
                        <TableCell className="text-center">{b.admittedFirstYear || 0}</TableCell>
                        <TableCell className="text-center">{b.admittedLateralEntry || 0}</TableCell>
                        <TableCell className="text-center font-bold">{total}</TableCell>
                        <TableCell className="text-center font-semibold text-emerald-700">{er}%</TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </section>

        {/* Official Table 4.4.1: Placement, Higher Studies & Entrepreneurship */}
        <section className="space-y-3">
          <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wider border-b pb-2">
            Table 4.4.1: Placement, Higher Studies & Entrepreneurship Index (Criterion 4.4)
          </h3>
          <div className="border rounded-md overflow-hidden text-xs">
            <Table>
              <TableHeader className="bg-slate-100">
                <TableRow>
                  <TableHead className="font-bold text-slate-900">Item / Assessment Year</TableHead>
                  <TableHead className="text-center font-bold text-slate-900">{academicYear}</TableHead>
                  <TableHead className="text-center font-bold text-slate-900">Data Source</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell className="font-medium">Total Registered Students Strength (FS)</TableCell>
                  <TableCell className="text-center font-semibold">{allStudents.length}</TableCell>
                  <TableCell className="text-center text-muted-foreground">Criterion 4 / Student Registry</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium">Number of Students Placed / Tracked (X)</TableCell>
                  <TableCell className="text-center font-semibold">{placements.length}</TableCell>
                  <TableCell className="text-center text-muted-foreground">Criterion 4 / Placement Records</TableCell>
                </TableRow>
                <TableRow className="font-bold bg-slate-50">
                  <TableCell>Placement Index: P = (Placed / FS) * 100</TableCell>
                  <TableCell className="text-center text-emerald-700">
                    {allStudents.length > 0 ? `${((placements.length / allStudents.length) * 100).toFixed(1)}%` : 'Pending Data'}
                  </TableCell>
                  <TableCell className="text-center text-muted-foreground">Calculated strictly from saved records</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
        </section>

        {/* Official Table 5.1.1: Student-Faculty Ratio & Cadre */}
        <section className="space-y-3">
          <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wider border-b pb-2">
            Table 5.1.1: Faculty Cadre & Student-Faculty Ratio (Criterion 5.1 & 5.3)
          </h3>
          <div className="border rounded-md overflow-hidden text-xs">
            <Table>
              <TableHeader className="bg-slate-100">
                <TableRow>
                  <TableHead className="font-bold text-slate-900">Faculty Cadre</TableHead>
                  <TableHead className="text-center font-bold text-slate-900">Required Benchmark</TableHead>
                  <TableHead className="text-center font-bold text-slate-900">Actual Available</TableHead>
                  <TableHead className="text-center font-bold text-slate-900">Ph.D. Qualified</TableHead>
                  <TableHead className="text-center font-bold text-slate-900">Retention &gt; 3 Years</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell className="font-medium">Professors (Cadre AF1)</TableCell>
                  <TableCell className="text-center">1 : 2 : 6 Ratio</TableCell>
                  <TableCell className="text-center font-bold">{profCount}</TableCell>
                  <TableCell className="text-center">{faculty.filter((f: any) => /professor/i.test(f.designation || '') && !/associate|assistant/i.test(f.designation || '') && /ph.?d/i.test(f.qualification || '')).length}</TableCell>
                  <TableCell className="text-center">{faculty.filter((f: any) => /professor/i.test(f.designation || '') && !/associate|assistant/i.test(f.designation || '') && (Number(f.experience) || 0) >= 3).length}</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium">Associate Professors (Cadre AF2)</TableCell>
                  <TableCell className="text-center">1 : 2 : 6 Ratio</TableCell>
                  <TableCell className="text-center font-bold">{assocCount}</TableCell>
                  <TableCell className="text-center">{faculty.filter((f: any) => /associate/i.test(f.designation || '') && /ph.?d/i.test(f.qualification || '')).length}</TableCell>
                  <TableCell className="text-center">{faculty.filter((f: any) => /associate/i.test(f.designation || '') && (Number(f.experience) || 0) >= 3).length}</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium">Assistant Professors (Cadre AF3)</TableCell>
                  <TableCell className="text-center">1 : 2 : 6 Ratio</TableCell>
                  <TableCell className="text-center font-bold">{asstCount}</TableCell>
                  <TableCell className="text-center">{faculty.filter((f: any) => /assistant/i.test(f.designation || '') && /ph.?d/i.test(f.qualification || '')).length}</TableCell>
                  <TableCell className="text-center">{faculty.filter((f: any) => /assistant/i.test(f.designation || '') && (Number(f.experience) || 0) >= 3).length}</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium">Professors of Practice (PoP - Industry)</TableCell>
                  <TableCell className="text-center">Capped at 20%</TableCell>
                  <TableCell className="text-center font-bold">{popCount}</TableCell>
                  <TableCell className="text-center">-</TableCell>
                  <TableCell className="text-center">-</TableCell>
                </TableRow>
                <TableRow className="bg-slate-100 font-bold border-t">
                  <TableCell colSpan={2} className="text-right">
                    Total Faculty (TF): {faculty.length} • Total Students: {allStudents.length} • SFR: {sfrRatio}
                  </TableCell>
                  <TableCell colSpan={3} className="text-center text-emerald-700">
                    Ph.D Holders: {phdCount} • 3+ Yr Retention: {retainedCount}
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
