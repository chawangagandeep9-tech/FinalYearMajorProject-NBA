'use client';

import { useState } from 'react';
import Link from 'next/link';
import { getStorageData, saveStorageData, getStorageObject, saveStorageObject } from '@/lib/storage';
import { useAuth } from '@/lib/auth-context';
import { useToast } from '@/hooks/use-toast';
import { calculateNcRFCredits, calculateArticulationAverage } from '@/lib/nba-math-engine';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { ProofAttachmentModal } from '@/components/proof-attachment-modal';
import {
  Save,
  RotateCcw,
  BookOpen,
  Calculator,
  CheckCircle2,
  HelpCircle,
  FileSpreadsheet,
  Upload,
} from 'lucide-react';

interface COArticulationRow {
  coCode: string;
  statement: string;
  targetPercent: number;
  po1: number;
  po2: number;
  po3: number;
  po4: number;
  po5: number;
  po6: number;
  po7: number;
  po8: number;
  po9: number;
  po10: number;
  po11: number;
  po12: number;
  pso1: number;
  pso2: number;
  pso3: number;
}

interface CourseConfig {
  code: string;
  name: string;
  semester: number;
  lectureCI: number;
  tutorialTW: number;
  labLI: number;
  selfStudySL: number;
  rows: COArticulationRow[];
}

const DEFAULT_COURSES: CourseConfig[] = [
  {
    code: '21CS32',
    name: 'Data Structures and Applications',
    semester: 3,
    lectureCI: 45,
    tutorialTW: 0,
    labLI: 30,
    selfStudySL: 15,
    rows: [
      { coCode: 'CO1', statement: 'Understand the fundamentals of data structures and abstract data types', targetPercent: 75, po1: 3, po2: 2, po3: 0, po4: 0, po5: 0, po6: 0, po7: 0, po8: 0, po9: 0, po10: 0, po11: 0, po12: 1, pso1: 3, pso2: 1, pso3: 0 },
      { coCode: 'CO2', statement: 'Implement linear data structures including stacks, queues, and linked lists', targetPercent: 70, po1: 3, po2: 3, po3: 2, po4: 1, po5: 2, po6: 0, po7: 0, po8: 0, po9: 1, po10: 0, po11: 0, po12: 2, pso1: 3, pso2: 2, pso3: 1 },
      { coCode: 'CO3', statement: 'Apply non-linear structures like trees and graphs for real-world modeling', targetPercent: 68, po1: 3, po2: 3, po3: 3, po4: 2, po5: 2, po6: 0, po7: 0, po8: 0, po9: 1, po10: 0, po11: 0, po12: 2, pso1: 3, pso2: 2, pso3: 1 },
      { coCode: 'CO4', statement: 'Analyze searching, sorting, and hashing techniques with time complexity', targetPercent: 72, po1: 3, po2: 3, po3: 2, po4: 2, po5: 1, po6: 0, po7: 0, po8: 0, po9: 0, po10: 0, po11: 0, po12: 2, pso1: 2, pso2: 2, pso3: 0 },
      { coCode: 'CO5', statement: 'Design memory-efficient data structures for systems programming applications', targetPercent: 65, po1: 3, po2: 3, po3: 3, po4: 3, po5: 2, po6: 1, po7: 0, po8: 1, po9: 2, po10: 1, po11: 1, po12: 2, pso1: 3, pso2: 3, pso3: 2 },
    ],
  },
  {
    code: '21CS33',
    name: 'Analog and Digital Electronics',
    semester: 3,
    lectureCI: 40,
    tutorialTW: 10,
    labLI: 30,
    selfStudySL: 10,
    rows: [
      { coCode: 'CO1', statement: 'Understand operation of analog circuits and operational amplifiers', targetPercent: 70, po1: 3, po2: 2, po3: 1, po4: 0, po5: 1, po6: 0, po7: 0, po8: 0, po9: 0, po10: 0, po11: 0, po12: 1, pso1: 2, pso2: 1, pso3: 0 },
      { coCode: 'CO2', statement: 'Simplify Boolean expressions using Karnaugh maps and Quine-McCluskey method', targetPercent: 75, po1: 3, po2: 3, po3: 2, po4: 0, po5: 0, po6: 0, po7: 0, po8: 0, po9: 0, po10: 0, po11: 0, po12: 1, pso1: 2, pso2: 1, pso3: 0 },
      { coCode: 'CO3', statement: 'Design combinational logic circuits for arithmetic operations', targetPercent: 65, po1: 3, po2: 3, po3: 3, po4: 1, po5: 2, po6: 0, po7: 0, po8: 0, po9: 1, po10: 0, po11: 0, po12: 1, pso1: 3, pso2: 2, pso3: 0 },
      { coCode: 'CO4', statement: 'Construct synchronous and asynchronous sequential state machines', targetPercent: 65, po1: 3, po2: 3, po3: 3, po4: 2, po5: 2, po6: 0, po7: 0, po8: 0, po9: 1, po10: 0, po11: 0, po12: 2, pso1: 3, pso2: 2, pso3: 1 },
    ],
  },
];

const PO_KEYS = ['po1', 'po2', 'po3', 'po4', 'po5', 'po6', 'po7', 'po8', 'po9', 'po10', 'po11', 'po12'] as const;
const PSO_KEYS = ['pso1', 'pso2', 'pso3'] as const;

export function CourseArticulationMatrix() {
  const { profile, hasRole } = useAuth();
  const { toast } = useToast();

  const [courses, setCourses] = useState<CourseConfig[]>(() => {
    return getStorageObject('nba_articulation_courses', []);
  });

  const [selectedCode, setSelectedCode] = useState<string>(courses[0]?.code || '');
  const activeCourse = courses.find((c) => c.code === selectedCode) || courses[0];

  if (!activeCourse || courses.length === 0) {
    return (
      <Card className="border-dashed">
        <CardContent className="flex flex-col items-center justify-center py-16 text-center text-muted-foreground">
          <BookOpen className="h-12 w-12 mb-3 text-muted-foreground/40" />
          <h3 className="text-base font-semibold text-foreground mb-1">No Course Articulation Matrix Configured</h3>
          <p className="text-sm max-w-md mb-5 text-muted-foreground">
            No courses available to articulate against POs/PSOs. Import your institutional course catalog or load the syllabus matrix to begin.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button variant="default" asChild>
              <Link href="/import?type=courses">
                <Upload className="mr-2 h-4 w-4" />
                Import Course Catalog
              </Link>
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setCourses(DEFAULT_COURSES);
                saveStorageObject('nba_articulation_courses', DEFAULT_COURSES);
                setSelectedCode(DEFAULT_COURSES[0].code);
                toast({
                  title: 'Template Loaded',
                  description: 'Loaded NBA Tier-II course matrix structure. Customize correlations as needed.',
                });
              }}
            >
              <RotateCcw className="mr-2 h-4 w-4" />
              Load Standard Template
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  // NcRF Credits
  const ncrf = calculateNcRFCredits(
    activeCourse.lectureCI,
    activeCourse.tutorialTW,
    activeCourse.labLI,
    activeCourse.selfStudySL
  );

  const canEdit =
    profile?.role === 'super_admin' ||
    profile?.role === 'college_admin' ||
    profile?.role === 'nba_coordinator' ||
    profile?.role === 'department_hod' ||
    profile?.role === 'faculty';

  // Toggle correlation level on cell click: 0 -> 1 -> 2 -> 3 -> 0
  const handleCellClick = (rowIndex: number, key: string) => {
    if (!canEdit) {
      toast({
        title: 'Read-Only Mode',
        description: 'Auditors have read-only access to the articulation matrix.',
      });
      return;
    }

    const updatedCourses = courses.map((course) => {
      if (course.code !== activeCourse.code) return course;
      const updatedRows = [...course.rows];
      const currentRow = { ...updatedRows[rowIndex] };
      const currentVal = (currentRow as any)[key] || 0;
      const nextVal = (currentVal + 1) % 4; // 0, 1, 2, 3, 0
      (currentRow as any)[key] = nextVal;
      updatedRows[rowIndex] = currentRow;
      return { ...course, rows: updatedRows };
    });

    setCourses(updatedCourses);
  };

  const handleSave = () => {
    saveStorageObject('nba_articulation_courses', courses);
    toast({
      title: 'Matrix Saved Successfully',
      description: `Course Articulation Matrix (Table 1.4.2.1) updated for ${activeCourse.code}.`,
    });
  };

  const handleReset = () => {
    setCourses(DEFAULT_COURSES);
    saveStorageObject('nba_articulation_courses', DEFAULT_COURSES);
    toast({
      title: 'Reset Completed',
      description: 'Reset matrix to NBA Tier-II template defaults.',
    });
  };

  // Calculate Column Averages for Active Course
  const calculateColAvg = (key: string): string => {
    const vals = activeCourse.rows.map((r) => (r as any)[key] as number);
    const result = calculateArticulationAverage(vals);
    return result.average > 0 ? result.average.toFixed(2) : '-';
  };

  return (
    <div className="space-y-6">
      {/* Top Controls Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl border bg-card/60 backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-primary/10 text-primary">
            <FileSpreadsheet className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-semibold text-foreground text-base">
                Table 1.4.2.1: Course Articulation Matrix
              </h3>
              <Badge variant="outline" className="text-xs bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20">
                Tier-II GAPC V4.0
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Correlation Levels: <span className="font-mono text-muted-foreground">- (0)</span> |{' '}
              <span className="font-mono text-blue-600 font-semibold">1 (Low)</span> |{' '}
              <span className="font-mono text-amber-600 font-semibold">2 (Medium)</span> |{' '}
              <span className="font-mono text-emerald-600 font-semibold">3 (High)</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Select value={selectedCode} onValueChange={setSelectedCode}>
            <SelectTrigger className="w-56 h-9 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {courses.map((c) => (
                <SelectItem key={c.code} value={c.code}>
                  {c.code} - {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <ProofAttachmentModal
            referenceId={`course_${activeCourse.code}`}
            criterionNo={1}
            tableReference="Table 1.4.2.1"
            recordTitle={`${activeCourse.code}: ${activeCourse.name}`}
          />

          {canEdit && (
            <Button size="sm" onClick={handleSave} className="h-9 gap-1.5 text-xs">
              <Save className="h-3.5 w-3.5" />
              Save Matrix
            </Button>
          )}

          <Button variant="ghost" size="sm" onClick={handleReset} className="h-9 text-xs">
            <RotateCcw className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* NcRF National Credit Framework Calculator Banner */}
      <Card className="border-primary/20 bg-primary/5">
        <CardContent className="p-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-md bg-primary text-primary-foreground">
                <Calculator className="h-4 w-4" />
              </div>
              <div>
                <span className="text-xs font-semibold text-primary uppercase tracking-wider">
                  National Credit Framework (NcRF) Compliance
                </span>
                <div className="text-sm font-medium text-foreground">
                  {activeCourse.code} • Semester {activeCourse.semester} • Credits = Total Hours / 30
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center text-xs">
              <div className="p-2 rounded bg-card border">
                <div className="text-muted-foreground text-[10px]">CI (Lecture)</div>
                <div className="font-bold text-foreground mt-0.5">{activeCourse.lectureCI}h</div>
              </div>
              <div className="p-2 rounded bg-card border">
                <div className="text-muted-foreground text-[10px]">TW (Tutorial)</div>
                <div className="font-bold text-foreground mt-0.5">{activeCourse.tutorialTW}h</div>
              </div>
              <div className="p-2 rounded bg-card border">
                <div className="text-muted-foreground text-[10px]">LI (Lab)</div>
                <div className="font-bold text-foreground mt-0.5">{activeCourse.labLI}h</div>
              </div>
              <div className="p-2 rounded bg-card border">
                <div className="text-muted-foreground text-[10px]">SL (Self-Study)</div>
                <div className="font-bold text-foreground mt-0.5">{activeCourse.selfStudySL}h</div>
              </div>
              <div className="p-2 rounded bg-primary/10 border border-primary/30 col-span-2 sm:col-span-1">
                <div className="text-primary text-[10px] font-semibold">NcRF Credits</div>
                <div className="font-extrabold text-primary text-sm mt-0.5">{ncrf.credits} Credits</div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Interactive Matrix Grid */}
      <div className="rounded-xl border overflow-hidden shadow-sm bg-card">
        <div className="overflow-x-auto">
          <Table className="text-xs">
            <TableHeader className="bg-muted/60">
              <TableRow>
                <TableHead className="w-16 font-bold">CO</TableHead>
                <TableHead className="min-w-[260px] font-bold">Course Outcome Statement</TableHead>
                <TableHead className="w-20 text-center font-bold">Target %</TableHead>
                {PO_KEYS.map((k, idx) => (
                  <TableHead key={k} className="w-11 text-center font-bold px-1">
                    PO{idx + 1}
                  </TableHead>
                ))}
                {PSO_KEYS.map((k, idx) => (
                  <TableHead key={k} className="w-12 text-center font-bold px-1 bg-primary/5">
                    PSO{idx + 1}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>

            <TableBody>
              {activeCourse.rows.map((row, rIdx) => (
                <TableRow key={row.coCode} className="hover:bg-muted/40 transition-colors">
                  <TableCell className="font-bold text-primary">{row.coCode}</TableCell>
                  <TableCell className="text-muted-foreground pr-4 leading-relaxed">
                    {row.statement}
                  </TableCell>
                  <TableCell className="text-center font-medium">
                    <Badge variant="outline" className="text-[10px]">
                      {row.targetPercent}%
                    </Badge>
                  </TableCell>

                  {/* PO 1..12 Cells */}
                  {PO_KEYS.map((k) => {
                    const val = (row as any)[k] as number;
                    return (
                      <TableCell
                        key={k}
                        onClick={() => handleCellClick(rIdx, k)}
                        className={`text-center font-semibold cursor-pointer select-none px-1 transition-all hover:bg-primary/20 ${
                          val === 3
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                            : val === 2
                            ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                            : val === 1
                            ? 'bg-blue-500/15 text-blue-700 dark:text-blue-400'
                            : 'text-muted-foreground/40'
                        }`}
                        title="Click to cycle correlation (0 -> 1 -> 2 -> 3 -> 0)"
                      >
                        {val > 0 ? val : '-'}
                      </TableCell>
                    );
                  })}

                  {/* PSO 1..3 Cells */}
                  {PSO_KEYS.map((k) => {
                    const val = (row as any)[k] as number;
                    return (
                      <TableCell
                        key={k}
                        onClick={() => handleCellClick(rIdx, k)}
                        className={`text-center font-semibold cursor-pointer select-none px-1 transition-all hover:bg-primary/20 ${
                          val === 3
                            ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-400'
                            : val === 2
                            ? 'bg-amber-500/20 text-amber-700 dark:text-amber-400'
                            : val === 1
                            ? 'bg-blue-500/20 text-blue-700 dark:text-blue-400'
                            : 'text-muted-foreground/40'
                        }`}
                        title="Click to cycle correlation (0 -> 1 -> 2 -> 3 -> 0)"
                      >
                        {val > 0 ? val : '-'}
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))}

              {/* Average Summary Row */}
              <TableRow className="bg-muted/80 font-bold border-t-2">
                <TableCell colSpan={3} className="text-right text-xs uppercase tracking-wider py-3">
                  Average Correlation Index (Table 1.4.2.1 Summary):
                </TableCell>
                {PO_KEYS.map((k) => (
                  <TableCell key={k} className="text-center text-primary font-bold px-1">
                    {calculateColAvg(k)}
                  </TableCell>
                ))}
                {PSO_KEYS.map((k) => (
                  <TableCell key={k} className="text-center text-primary font-bold px-1 bg-primary/10">
                    {calculateColAvg(k)}
                  </TableCell>
                ))}
              </TableRow>
            </TableBody>
          </Table>
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <div className="flex items-center gap-1.5">
          <HelpCircle className="h-3.5 w-3.5" />
          <span>Click any cell to cycle correlation strength: 0 (No correlation) → 1 (Low) → 2 (Medium) → 3 (High).</span>
        </div>
        <div>
          <span>National Credit Framework 2024 • NBA SAR Tier-II Template</span>
        </div>
      </div>
    </div>
  );
}
