'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { CriterionApprovalPanel } from '@/components/criterion-approval-panel';
import * as XLSX from 'xlsx';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer,
  LineChart, Line, PieChart, Pie, Cell, AreaChart, Area, Legend,
} from 'recharts';
import {
  GraduationCap, Users, TrendingUp, Award, Briefcase, BookOpen,
  Target, AlertCircle, CheckCircle2, Clock, Upload, Download,
  Plus, Search, FileText, Trash2, Eye, ChevronRight, Building2,
  Rocket, HeartHandshake, Lightbulb, ShieldCheck, FileCheck,
  PieChart as PieIcon, BarChart3, Star, Trophy, Medal, FileSpreadsheet,
  Bookmark, Share2, ClipboardList, Network, Newspaper,
} from 'lucide-react';
import {
  C4Student, C4Placement, C4HigherStudies, C4Entrepreneurship,
  C4Achievement, C4MentorAllocation, C4MentoringSession,
  C4RemedialIntervention, C4Evidence, C4AcademicRecord,
  C4ProfessionalActivity, C4BatchMetrics, C4CalculationHistory,
  fetchStudents, fetchAcademicRecords, fetchPlacements, fetchHigherStudies,
  fetchEntrepreneurship, fetchAchievements, fetchMentorAllocations,
  fetchMentoringSessions, fetchRemedialInterventions, fetchEvidence,
  fetchProfessionalActivities, fetchBatchMetrics, fetchCalculationHistory,
  upsertBatchMetrics, deleteBatchMetrics, insertCalculationHistory,
  insertStudent, updateStudent, deleteStudent,
  insertPlacement, deletePlacement,
  insertHigherStudies, deleteHigherStudies,
  insertEntrepreneurship, deleteEntrepreneurship,
  insertAchievement, deleteAchievement,
  insertMentorAllocation, deleteMentorAllocation,
  insertMentoringSession,
  insertRemedialIntervention, deleteRemedialIntervention,
  insertEvidence, updateEvidence, deleteEvidence,
  insertProfessionalActivity, deleteProfessionalActivity,
  computeAnalytics, type C4Analytics,
  computeNBAScore, type NBAScore, type NBASubScore,
} from '@/lib/criterion4-data';

const chartConfig = {
  count: { label: 'Count', color: 'hsl(var(--primary))' },
  placed: { label: 'Placed', color: 'hsl(var(--chart-1))' },
  avgPackage: { label: 'Avg Package (LPA)', color: 'hsl(var(--chart-2))' },
} satisfies ChartConfig;

const PIE_COLORS = ['hsl(var(--chart-1))', 'hsl(var(--chart-2))', 'hsl(var(--chart-3))', 'hsl(var(--chart-4))', 'hsl(var(--chart-5))'];

const DEPARTMENTS = ['Computer Science', 'Electronics', 'Electrical', 'Mechanical', 'AI & ML', 'Cyber Security', 'Data Science'];
const ACHIEVEMENT_TYPES = ['hackathon', 'award', 'certification', 'patent', 'research_paper', 'competition'];
const INTERVENTION_TYPES = ['remedial_class', 'extra_assignment', 'counseling', 'peer_tutoring'];
const PROFESSIONAL_ACTIVITY_TYPES = ['society_chapter', 'technical_event', 'technical_magazine', 'inter_institution_competition', 'award_prize'];
const PROFESSIONAL_ACTIVITY_LEVELS = ['College', 'State', 'National', 'International'];

export function Criterion4Content() {
  const [activeTab, setActiveTab] = useState('dashboard');

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Criterion 4 - Students&apos; Performance</h1>
        <p className="text-muted-foreground">
          NBA Criterion 4: Student performance, progression, achievements, and support metrics
        </p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-auto lg:inline-flex h-auto flex-wrap gap-1">
          <TabsTrigger value="dashboard" className="text-xs sm:text-sm"><BarChart3 className="mr-1 h-4 w-4" />Dashboard</TabsTrigger>
          <TabsTrigger value="students" className="text-xs sm:text-sm"><Users className="mr-1 h-4 w-4" />Students</TabsTrigger>
          <TabsTrigger value="academic" className="text-xs sm:text-sm"><BookOpen className="mr-1 h-4 w-4" />Academic</TabsTrigger>
          <TabsTrigger value="progression" className="text-xs sm:text-sm"><Briefcase className="mr-1 h-4 w-4" />Progression</TabsTrigger>
          <TabsTrigger value="achievements" className="text-xs sm:text-sm"><Trophy className="mr-1 h-4 w-4" />Achievements</TabsTrigger>
          <TabsTrigger value="professional" className="text-xs sm:text-sm"><Network className="mr-1 h-4 w-4" />Professional</TabsTrigger>
          <TabsTrigger value="calculation" className="text-xs sm:text-sm"><ClipboardList className="mr-1 h-4 w-4" />NBA Calculation</TabsTrigger>
          <TabsTrigger value="mentoring" className="text-xs sm:text-sm"><HeartHandshake className="mr-1 h-4 w-4" />Mentoring</TabsTrigger>
          <TabsTrigger value="evidence" className="text-xs sm:text-sm"><FileCheck className="mr-1 h-4 w-4" />Evidence</TabsTrigger>
          <TabsTrigger value="reports" className="text-xs sm:text-sm"><FileText className="mr-1 h-4 w-4" />Reports</TabsTrigger>
        </TabsList>

        <TabsContent value="dashboard"><DashboardTab /></TabsContent>
        <TabsContent value="students"><StudentsTab /></TabsContent>
        <TabsContent value="academic"><AcademicTab /></TabsContent>
        <TabsContent value="progression"><ProgressionTab /></TabsContent>
        <TabsContent value="achievements"><AchievementsTab /></TabsContent>
        <TabsContent value="professional"><ProfessionalTab /></TabsContent>
        <TabsContent value="calculation"><CalculationTab /></TabsContent>
        <TabsContent value="mentoring"><MentoringTab /></TabsContent>
        <TabsContent value="evidence"><EvidenceTab /></TabsContent>
        <TabsContent value="reports"><ReportsTab /></TabsContent>
      </Tabs>
    </div>
  );
}

// ===================== DASHBOARD TAB =====================
function DashboardTab() {
  const [analytics, setAnalytics] = useState<C4Analytics | null>(null);
  const [nbaScore, setNbaScore] = useState<NBAScore | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const [students, placements, higherStudies, entrepreneurship, achievements, mentors, remedial, evidence, profActivities, batchMetrics] = await Promise.all([
          fetchStudents(), fetchPlacements(), fetchHigherStudies(), fetchEntrepreneurship(),
          fetchAchievements(), fetchMentorAllocations(), fetchRemedialInterventions(), fetchEvidence(),
          fetchProfessionalActivities(), fetchBatchMetrics(),
        ]);
        setAnalytics(computeAnalytics(students, placements, higherStudies, entrepreneurship, achievements, mentors, remedial, evidence));
        setNbaScore(computeNBAScore(students, placements, higherStudies, entrepreneurship, [], profActivities, batchMetrics));
      } catch (err) {
        console.error('Failed to load analytics:', err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) return <div className="flex items-center justify-center py-20 text-muted-foreground">Loading NBA evaluation...</div>;
  if (!analytics || !nbaScore) return <div className="text-center py-20 text-muted-foreground">Failed to load data</div>;

  const statusColors: Record<string, string> = {
    complete: 'text-success', partial: 'text-warning', incomplete: 'text-destructive',
  };
  const statusBadge: Record<string, 'success' | 'warning' | 'secondary'> = {
    complete: 'success', partial: 'warning', incomplete: 'secondary',
  };

  return (
    <div className="space-y-6">
      <CriterionApprovalPanel
        criterionNo={4}
        criterionTitle="Students' Performance"
        currentScore={nbaScore.totalEarned}
        maxMarks={120}
      />
      {/* NBA Evaluation Scorecard Header */}
      <Card className="border-2 border-primary/20">
        <CardHeader>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-xl flex items-center gap-2"><ClipboardList className="h-5 w-5 text-primary" />NBA Criterion 4 Evaluation</CardTitle>
              <CardDescription>Students&apos; Performance - Total Marks: {nbaScore.totalEarned.toFixed(1)} / {nbaScore.totalMax}</CardDescription>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm"><Download className="mr-1 h-4 w-4" />Download</Button>
              <Button variant="outline" size="sm"><Bookmark className="mr-1 h-4 w-4" />Save</Button>
              <Button variant="outline" size="sm"><Share2 className="mr-1 h-4 w-4" />Share</Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-6">
            <div className="flex-shrink-0">
              <div className="relative h-28 w-28">
                <svg className="h-full w-full -rotate-90" viewBox="0 0 100 100">
                  <circle cx="50" cy="50" r="42" fill="none" stroke="hsl(var(--muted))" strokeWidth="8" />
                  <circle cx="50" cy="50" r="42" fill="none" stroke="hsl(var(--primary))" strokeWidth="8"
                    strokeDasharray={`${(nbaScore.overallPercentage / 100) * 264} 264`}
                    strokeLinecap="round" className="transition-all duration-1000" />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-2xl font-bold text-primary">{nbaScore.totalEarned.toFixed(0)}</span>
                  <span className="text-xs text-muted-foreground">/ {nbaScore.totalMax}</span>
                </div>
              </div>
            </div>
            <div className="flex-1">
              <div className="mb-2 flex items-baseline gap-2">
                <span className="text-3xl font-bold">{nbaScore.overallPercentage.toFixed(1)}%</span>
                <span className="text-sm text-muted-foreground">Overall Score</span>
              </div>
              <Progress value={nbaScore.overallPercentage} className="h-3" />
              <div className="mt-3 grid grid-cols-3 gap-4 text-sm">
                <div>
                  <span className="text-muted-foreground">Complete: </span>
                  <span className="font-semibold text-success">{nbaScore.subScores.filter((s) => s.status === 'complete').length}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Partial: </span>
                  <span className="font-semibold text-warning">{nbaScore.subScores.filter((s) => s.status === 'partial').length}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Incomplete: </span>
                  <span className="font-semibold text-destructive">{nbaScore.subScores.filter((s) => s.status === 'incomplete').length}</span>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Sub-Criteria Score Table */}
      <Card>
        <CardHeader>
          <CardTitle>Criterion 4 - Sub-Criteria Marks</CardTitle>
          <CardDescription>NBA evaluation breakdown for Students&apos; Performance</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">Key</TableHead>
                  <TableHead>Sub-Criteria</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead className="text-center">Max</TableHead>
                  <TableHead className="text-center">Earned</TableHead>
                  <TableHead className="text-center">%</TableHead>
                  <TableHead className="text-center">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {nbaScore.subScores.map((s) => (
                  <TableRow key={s.key} className="hover:bg-muted/50">
                    <TableCell className="font-bold text-primary">{s.key}</TableCell>
                    <TableCell className="font-medium">{s.title}</TableCell>
                    <TableCell className="text-sm text-muted-foreground max-w-xs">{s.description}</TableCell>
                    <TableCell className="text-center font-semibold">{s.maxMarks}</TableCell>
                    <TableCell className={`text-center font-bold ${statusColors[s.status]}`}>{s.earnedMarks.toFixed(1)}</TableCell>
                    <TableCell className="text-center">{s.percentage.toFixed(0)}%</TableCell>
                    <TableCell className="text-center">
                      <Badge variant={statusBadge[s.status]} className="capitalize">{s.status}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
                <TableRow className="border-t-2 font-bold">
                  <TableCell colSpan={3} className="text-right">Total</TableCell>
                  <TableCell className="text-center">{nbaScore.totalMax}</TableCell>
                  <TableCell className="text-center text-primary">{nbaScore.totalEarned.toFixed(1)}</TableCell>
                  <TableCell className="text-center">{nbaScore.overallPercentage.toFixed(0)}%</TableCell>
                  <TableCell></TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Sub-Criteria Detail Cards */}
      <div className="grid gap-4 lg:grid-cols-2">
        {nbaScore.subScores.map((s) => (
          <Card key={s.key} className="hover:shadow-md transition-shadow">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-sm font-bold text-primary">{s.key}</span>
                  <CardTitle className="text-base">{s.title}</CardTitle>
                </div>
                <div className="text-right">
                  <div className={`text-lg font-bold ${statusColors[s.status]}`}>{s.earnedMarks.toFixed(1)}</div>
                  <div className="text-xs text-muted-foreground">/ {s.maxMarks} marks</div>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <Progress value={s.percentage} className="h-2 mb-3" />
              <div className="space-y-1.5">
                {s.dataPoints.map((dp, i) => (
                  <div key={i} className="flex justify-between text-sm">
                    <span className="text-muted-foreground">{dp.label}</span>
                    <span className="font-medium">{dp.value}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Warnings */}
      {nbaScore.warnings.length > 0 && (
        <Card className="border-warning/40">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2"><AlertCircle className="h-4 w-4 text-warning" />Data Warnings &amp; Missing Information</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-1.5">
              {nbaScore.warnings.map((w, i) => (
                <li key={i} className="text-sm text-muted-foreground flex items-start gap-2">
                  <AlertCircle className="h-3.5 w-3.5 text-warning mt-0.5 flex-shrink-0" />
                  <span>{w}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Sub-Criteria Marks Bar Chart */}
      <Card>
        <CardHeader>
          <CardTitle>Sub-Criteria Marks Distribution</CardTitle>
          <CardDescription>Earned vs maximum marks per sub-criterion</CardDescription>
        </CardHeader>
        <CardContent>
          <ChartContainer config={chartConfig} className="h-64">
            <BarChart data={nbaScore.subScores.map((s) => ({ key: s.key, Earned: s.earnedMarks, Maximum: s.maxMarks }))}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis dataKey="key" className="text-xs" />
              <YAxis className="text-xs" />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Legend />
              <Bar dataKey="Maximum" fill="hsl(var(--muted))" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Earned" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ChartContainer>
        </CardContent>
      </Card>

      {/* CGPA Distribution */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>CGPA Distribution</CardTitle>
            <CardDescription>Student distribution by CGPA range</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={chartConfig} className="h-64">
              <BarChart data={analytics.cgpaDistribution}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="range" className="text-xs" />
                <YAxis className="text-xs" />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="count" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Department Distribution</CardTitle>
            <CardDescription>Students by department</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={chartConfig} className="h-64">
              <PieChart>
                <Pie
                  data={analytics.departmentDistribution}
                  dataKey="count"
                  nameKey="department"
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  label={(entry: { department: string; count: number }) => `${entry.department}: ${entry.count}`}
                >
                  {analytics.departmentDistribution.map((_, i) => (
                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <ChartTooltip content={<ChartTooltipContent />} />
              </PieChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>

      {/* Quick Stats Summary */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Total Students</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold text-primary">{analytics.totalStudents}</div></CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Pass %</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold text-success">{analytics.passPercentage.toFixed(1)}%</div></CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Avg CGPA</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold">{analytics.averageCGPA.toFixed(2)}</div></CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Achievements</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold text-chart-2">{analytics.totalAchievements}</div></CardContent></Card>
      </div>
    </div>
  );
}

// ===================== STUDENTS TAB =====================
function StudentsTab() {
  const [students, setStudents] = useState<C4Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');
  const [batchFilter, setBatchFilter] = useState('all');
  const [addOpen, setAddOpen] = useState(false);
  const [viewStudent, setViewStudent] = useState<C4Student | null>(null);
  const [newStudent, setNewStudent] = useState({
    usn: '', name: '', email: '', phone: '', gender: 'M',
    department: 'Computer Science', batch_year: '2022', current_semester: '1',
    section: 'A', category: 'General', admission_number: '',
    cgpa: '', sgpa: '', backlogs: '0', attendance_percentage: '',
  });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const load = useCallback(async () => {
    try {
      const data = await fetchStudents();
      setStudents(data);
    } catch (err) {
      console.error(err);
      toast({ title: 'Error', description: 'Failed to load students', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  const filtered = students.filter((s) => {
    const matchesSearch = s.name.toLowerCase().includes(search.toLowerCase()) || s.usn.toLowerCase().includes(search.toLowerCase());
    const matchesDept = deptFilter === 'all' || s.department === deptFilter;
    const matchesBatch = batchFilter === 'all' || String(s.batch_year) === batchFilter;
    return matchesSearch && matchesDept && matchesBatch;
  });

  const batches = Array.from(new Set(students.map((s) => s.batch_year))).sort((a, b) => b - a);

  const handleAdd = async () => {
    if (!newStudent.usn || !newStudent.name) {
      toast({ title: 'Validation Error', description: 'USN and Name are required', variant: 'destructive' });
      return;
    }
    try {
      await insertStudent({
        usn: newStudent.usn,
        name: newStudent.name,
        email: newStudent.email || null,
        phone: newStudent.phone || null,
        gender: newStudent.gender,
        department: newStudent.department,
        batch_year: parseInt(newStudent.batch_year),
        current_semester: parseInt(newStudent.current_semester),
        section: newStudent.section,
        category: newStudent.category,
        admission_number: newStudent.admission_number || null,
        cgpa: newStudent.cgpa ? parseFloat(newStudent.cgpa) : null,
        sgpa: newStudent.sgpa ? parseFloat(newStudent.sgpa) : null,
        backlogs: parseInt(newStudent.backlogs) || 0,
        attendance_percentage: newStudent.attendance_percentage ? parseFloat(newStudent.attendance_percentage) : null,
      });
      toast({ title: 'Student added', description: `${newStudent.name} added successfully` });
      setAddOpen(false);
      setNewStudent({ usn: '', name: '', email: '', phone: '', gender: 'M', department: 'Computer Science', batch_year: '2022', current_semester: '1', section: 'A', category: 'General', admission_number: '', cgpa: '', sgpa: '', backlogs: '0', attendance_percentage: '' });
      load();
    } catch (err) {
      toast({ title: 'Error', description: err instanceof Error ? err.message : 'Failed to add student', variant: 'destructive' });
    }
  };

  const handleDelete = async (id: string, name: string) => {
    try {
      await deleteStudent(id);
      toast({ title: 'Student deleted', description: `${name} removed` });
      load();
    } catch (err) {
      toast({ title: 'Error', description: 'Failed to delete student', variant: 'destructive' });
    }
  };

  const handleExport = () => {
    const data = filtered.map((s) => ({
      USN: s.usn, Name: s.name, Email: s.email, Phone: s.phone,
      Department: s.department, Batch: s.batch_year, Semester: s.current_semester,
      Section: s.section, Category: s.category, CGPA: s.cgpa, SGPA: s.sgpa,
      Backlogs: s.backlogs, Attendance: s.attendance_percentage, Status: s.status,
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Students');
    XLSX.writeFile(wb, 'criterion4_students.xlsx');
    toast({ title: 'Export successful', description: `${filtered.length} students exported` });
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const data = new Uint8Array(evt.target?.result as ArrayBuffer);
        const wb = XLSX.read(data, { type: 'array' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws);
        let count = 0;
        for (const row of rows) {
          if (!row.USN && !row.usn) continue;
          await insertStudent({
            usn: String(row.USN ?? row.usn),
            name: String(row.Name ?? row.name ?? ''),
            email: String(row.Email ?? row.email ?? ''),
            phone: String(row.Phone ?? row.phone ?? ''),
            gender: String(row.Gender ?? row.gender ?? 'M'),
            department: String(row.Department ?? row.department ?? 'Computer Science'),
            batch_year: Number(row.Batch ?? row.batch_year ?? 2022),
            current_semester: Number(row.Semester ?? row.current_semester ?? 1),
            section: String(row.Section ?? row.section ?? 'A'),
            category: String(row.Category ?? row.category ?? 'General'),
            cgpa: row.CGPA ? Number(row.CGPA) : null,
            sgpa: row.SGPA ? Number(row.SGPA) : null,
            backlogs: Number(row.Backlogs ?? row.backlogs ?? 0),
            attendance_percentage: row.Attendance ? Number(row.Attendance) : null,
          });
          count++;
        }
        toast({ title: 'Import successful', description: `${count} students imported` });
        load();
      } catch {
        toast({ title: 'Import failed', description: 'Check file format', variant: 'destructive' });
      }
    };
    reader.readAsArrayBuffer(file);
    e.target.value = '';
  };

  if (loading) return <div className="flex items-center justify-center py-20 text-muted-foreground">Loading students...</div>;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="Search by name or USN..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
          </div>
          <Select value={deptFilter} onValueChange={setDeptFilter}>
            <SelectTrigger className="w-full sm:w-48"><SelectValue placeholder="Department" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Departments</SelectItem>
              {DEPARTMENTS.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={batchFilter} onValueChange={setBatchFilter}>
            <SelectTrigger className="w-full sm:w-32"><SelectValue placeholder="Batch" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Batches</SelectItem>
              {batches.map((b) => <SelectItem key={b} value={String(b)}>{b}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="flex gap-2">
          <input ref={fileInputRef} type="file" accept=".xlsx,.csv" className="hidden" onChange={handleImport} />
          <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}><Upload className="mr-1 h-4 w-4" />Import</Button>
          <Button variant="outline" size="sm" onClick={handleExport}><Download className="mr-1 h-4 w-4" />Export</Button>
          <Button size="sm" onClick={() => setAddOpen(true)}><Plus className="mr-1 h-4 w-4" />Add Student</Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>USN</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Batch</TableHead>
                  <TableHead>Sem</TableHead>
                  <TableHead>CGPA</TableHead>
                  <TableHead>Backlogs</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((s) => (
                  <TableRow key={s.id} className="hover:bg-muted/50">
                    <TableCell className="font-mono text-xs">{s.usn}</TableCell>
                    <TableCell className="font-medium">{s.name}</TableCell>
                    <TableCell>{s.department}</TableCell>
                    <TableCell>{s.batch_year}</TableCell>
                    <TableCell>{s.current_semester}</TableCell>
                    <TableCell className="font-semibold">{s.cgpa?.toFixed(2) ?? '-'}</TableCell>
                    <TableCell>
                      {s.backlogs > 0 ? <Badge variant="destructive">{s.backlogs}</Badge> : <Badge variant="success">0</Badge>}
                    </TableCell>
                    <TableCell>
                      <Badge variant={s.status === 'active' ? 'default' : s.status === 'completed' ? 'success' : 'secondary'}>
                        {s.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="sm" onClick={() => setViewStudent(s)}><Eye className="h-4 w-4" /></Button>
                        <Button variant="ghost" size="sm" onClick={() => handleDelete(s.id, s.name)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {filtered.length === 0 && <div className="py-10 text-center text-muted-foreground">No students found</div>}
        </CardContent>
      </Card>

      <div className="text-sm text-muted-foreground">{filtered.length} of {students.length} students</div>

      {/* Add Student Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add New Student</DialogTitle>
            <DialogDescription>Enter student details to add to the database</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4 py-4">
            <div className="space-y-1"><Label>USN *</Label><Input value={newStudent.usn} onChange={(e) => setNewStudent({ ...newStudent, usn: e.target.value })} placeholder="1RV22CS001" /></div>
            <div className="space-y-1"><Label>Name *</Label><Input value={newStudent.name} onChange={(e) => setNewStudent({ ...newStudent, name: e.target.value })} placeholder="John Doe" /></div>
            <div className="space-y-1"><Label>Email</Label><Input value={newStudent.email} onChange={(e) => setNewStudent({ ...newStudent, email: e.target.value })} placeholder="john@edu.in" /></div>
            <div className="space-y-1"><Label>Phone</Label><Input value={newStudent.phone} onChange={(e) => setNewStudent({ ...newStudent, phone: e.target.value })} placeholder="9876543210" /></div>
            <div className="space-y-1"><Label>Gender</Label><Select value={newStudent.gender} onValueChange={(v) => setNewStudent({ ...newStudent, gender: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="M">Male</SelectItem><SelectItem value="F">Female</SelectItem><SelectItem value="Other">Other</SelectItem></SelectContent></Select></div>
            <div className="space-y-1"><Label>Department</Label><Select value={newStudent.department} onValueChange={(v) => setNewStudent({ ...newStudent, department: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{DEPARTMENTS.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-1"><Label>Batch Year</Label><Input type="number" value={newStudent.batch_year} onChange={(e) => setNewStudent({ ...newStudent, batch_year: e.target.value })} /></div>
            <div className="space-y-1"><Label>Current Semester</Label><Input type="number" value={newStudent.current_semester} onChange={(e) => setNewStudent({ ...newStudent, current_semester: e.target.value })} /></div>
            <div className="space-y-1"><Label>Section</Label><Input value={newStudent.section} onChange={(e) => setNewStudent({ ...newStudent, section: e.target.value })} /></div>
            <div className="space-y-1"><Label>Category</Label><Select value={newStudent.category} onValueChange={(v) => setNewStudent({ ...newStudent, category: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="General">General</SelectItem><SelectItem value="OBC">OBC</SelectItem><SelectItem value="SC">SC</SelectItem><SelectItem value="ST">ST</SelectItem><SelectItem value="EWS">EWS</SelectItem></SelectContent></Select></div>
            <div className="space-y-1"><Label>CGPA</Label><Input type="number" step="0.01" value={newStudent.cgpa} onChange={(e) => setNewStudent({ ...newStudent, cgpa: e.target.value })} /></div>
            <div className="space-y-1"><Label>SGPA</Label><Input type="number" step="0.01" value={newStudent.sgpa} onChange={(e) => setNewStudent({ ...newStudent, sgpa: e.target.value })} /></div>
            <div className="space-y-1"><Label>Backlogs</Label><Input type="number" value={newStudent.backlogs} onChange={(e) => setNewStudent({ ...newStudent, backlogs: e.target.value })} /></div>
            <div className="space-y-1"><Label>Attendance %</Label><Input type="number" step="0.01" value={newStudent.attendance_percentage} onChange={(e) => setNewStudent({ ...newStudent, attendance_percentage: e.target.value })} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button onClick={handleAdd}>Add Student</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View Student Dialog */}
      <Dialog open={!!viewStudent} onOpenChange={(open) => !open && setViewStudent(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Student Details</DialogTitle></DialogHeader>
          {viewStudent && (
            <div className="space-y-3 py-2">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div><span className="text-muted-foreground">USN:</span> <span className="font-mono font-semibold">{viewStudent.usn}</span></div>
                <div><span className="text-muted-foreground">Name:</span> <span className="font-semibold">{viewStudent.name}</span></div>
                <div><span className="text-muted-foreground">Email:</span> {viewStudent.email || '-'}</div>
                <div><span className="text-muted-foreground">Phone:</span> {viewStudent.phone || '-'}</div>
                <div><span className="text-muted-foreground">Department:</span> {viewStudent.department}</div>
                <div><span className="text-muted-foreground">Batch:</span> {viewStudent.batch_year}</div>
                <div><span className="text-muted-foreground">Semester:</span> {viewStudent.current_semester}</div>
                <div><span className="text-muted-foreground">Section:</span> {viewStudent.section || '-'}</div>
                <div><span className="text-muted-foreground">Category:</span> {viewStudent.category || '-'}</div>
                <div><span className="text-muted-foreground">CGPA:</span> <span className="font-semibold">{viewStudent.cgpa?.toFixed(2) ?? '-'}</span></div>
                <div><span className="text-muted-foreground">SGPA:</span> {viewStudent.sgpa?.toFixed(2) ?? '-'}</div>
                <div><span className="text-muted-foreground">Backlogs:</span> {viewStudent.backlogs}</div>
                <div><span className="text-muted-foreground">Attendance:</span> {viewStudent.attendance_percentage?.toFixed(1) ?? '-'}%</div>
                <div><span className="text-muted-foreground">Status:</span> <Badge variant={viewStudent.status === 'active' ? 'default' : 'success'}>{viewStudent.status}</Badge></div>
              </div>
            </div>
          )}
          <DialogFooter><Button variant="outline" onClick={() => setViewStudent(null)}>Close</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ===================== ACADEMIC TAB =====================
function AcademicTab() {
  const [students, setStudents] = useState<C4Student[]>([]);
  const [records, setRecords] = useState<C4AcademicRecord[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    async function load() {
      try {
        const [s, r] = await Promise.all([fetchStudents(), fetchAcademicRecords()]);
        setStudents(s);
        setRecords(r);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) return <div className="flex items-center justify-center py-20 text-muted-foreground">Loading academic data...</div>;

  const studentMap = new Map(students.map((s) => [s.id, s]));
  const filteredRecords = selectedStudent === 'all' ? records : records.filter((r) => r.student_id === selectedStudent);

  // Aggregate stats
  const totalRecords = filteredRecords.length;
  const passRecords = filteredRecords.filter((r) => r.result === 'P').length;
  const failRecords = filteredRecords.filter((r) => r.result === 'F').length;
  const avgSGPA = filteredRecords.length > 0
    ? filteredRecords.reduce((sum, r) => sum + (r.sgpa || 0), 0) / filteredRecords.length
    : 0;
  const totalBacklogs = filteredRecords.reduce((sum, r) => sum + r.backlogs, 0);

  // Trend data: average SGPA by semester
  const semMap = new Map<number, { total: number; count: number }>();
  filteredRecords.forEach((r) => {
    const existing = semMap.get(r.semester) || { total: 0, count: 0 };
    existing.total += r.sgpa || 0;
    existing.count += 1;
    semMap.set(r.semester, existing);
  });
  const trendData = Array.from(semMap.entries())
    .map(([sem, val]) => ({ semester: `Sem ${sem}`, avgSGPA: val.count > 0 ? val.total / val.count : 0 }))
    .sort((a, b) => a.semester.localeCompare(b.semester));

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Select value={selectedStudent} onValueChange={setSelectedStudent}>
          <SelectTrigger className="w-full sm:w-72"><SelectValue placeholder="Select student" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Students</SelectItem>
            {students.map((s) => <SelectItem key={s.id} value={s.id}>{s.usn} - {s.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Total Records</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold">{totalRecords}</div></CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Pass Rate</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold text-success">{totalRecords > 0 ? ((passRecords / totalRecords) * 100).toFixed(1) : 0}%</div></CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Average SGPA</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold text-primary">{avgSGPA.toFixed(2)}</div></CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Total Backlogs</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold text-warning">{totalBacklogs}</div></CardContent></Card>
      </div>

      {trendData.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Semester-wise Performance Trend</CardTitle>
            <CardDescription>Average SGPA across semesters</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={chartConfig} className="h-64">
              <LineChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="semester" className="text-xs" />
                <YAxis domain={[0, 10]} className="text-xs" />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Line type="monotone" dataKey="avgSGPA" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ fill: 'hsl(var(--primary))', r: 4 }} />
              </LineChart>
            </ChartContainer>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle>Academic Records</CardTitle></CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>USN</TableHead>
                  <TableHead>Sem</TableHead>
                  <TableHead>Academic Year</TableHead>
                  <TableHead>SGPA</TableHead>
                  <TableHead>CGPA</TableHead>
                  <TableHead>Credits</TableHead>
                  <TableHead>Backlogs</TableHead>
                  <TableHead>Result</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredRecords.map((r) => {
                  const student = studentMap.get(r.student_id || '');
                  return (
                    <TableRow key={r.id} className="hover:bg-muted/50">
                      <TableCell className="font-medium">{student?.name ?? '-'}</TableCell>
                      <TableCell className="font-mono text-xs">{student?.usn ?? '-'}</TableCell>
                      <TableCell>{r.semester}</TableCell>
                      <TableCell>{r.academic_year ?? '-'}</TableCell>
                      <TableCell className="font-semibold">{r.sgpa?.toFixed(2) ?? '-'}</TableCell>
                      <TableCell className="font-semibold">{r.cgpa?.toFixed(2) ?? '-'}</TableCell>
                      <TableCell>{r.earned_credits ?? '-'}/{r.total_credits ?? '-'}</TableCell>
                      <TableCell>{r.backlogs > 0 ? <Badge variant="destructive">{r.backlogs}</Badge> : <Badge variant="success">0</Badge>}</TableCell>
                      <TableCell><Badge variant={r.result === 'P' ? 'success' : 'destructive'}>{r.result ?? '-'}</Badge></TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
          {filteredRecords.length === 0 && <div className="py-10 text-center text-muted-foreground">No academic records found</div>}
        </CardContent>
      </Card>
    </div>
  );
}

// ===================== PROGRESSION TAB =====================
function ProgressionTab() {
  const [students, setStudents] = useState<C4Student[]>([]);
  const [placements, setPlacements] = useState<(C4Placement & { student?: C4Student })[]>([]);
  const [higherStudies, setHigherStudies] = useState<(C4HigherStudies & { student?: C4Student })[]>([]);
  const [entrepreneurship, setEntrepreneurship] = useState<(C4Entrepreneurship & { student?: C4Student })[]>([]);
  const [subTab, setSubTab] = useState('placements');
  const [addOpen, setAddOpen] = useState(false);
  const [newPlacement, setNewPlacement] = useState({ student_id: '', company_name: '', company_type: 'MNC', designation: '', package_lpa: '', placement_type: 'On-Campus', academic_year: '2024-25' });
  const [newHigher, setNewHigher] = useState({ student_id: '', institution_name: '', country: 'India', program_name: '', degree: 'MS', entrance_exam: 'GATE', exam_score: '', academic_year: '2024-25' });
  const [newEntrep, setNewEntrep] = useState({ student_id: '', venture_name: '', description: '', sector: 'Technology', funding_amount: '', funding_source: '', status: 'ideation', academic_year: '2024-25' });
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const load = useCallback(async () => {
    try {
      const [s, p, h, e] = await Promise.all([fetchStudents(), fetchPlacements(), fetchHigherStudies(), fetchEntrepreneurship()]);
      setStudents(s); setPlacements(p); setHigherStudies(h); setEntrepreneurship(e);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) return <div className="flex items-center justify-center py-20 text-muted-foreground">Loading progression data...</div>;

  const handleAddPlacement = async () => {
    if (!newPlacement.student_id || !newPlacement.company_name) {
      toast({ title: 'Error', description: 'Student and company are required', variant: 'destructive' });
      return;
    }
    try {
      await insertPlacement({
        student_id: newPlacement.student_id,
        company_name: newPlacement.company_name,
        company_type: newPlacement.company_type,
        designation: newPlacement.designation || null,
        package_lpa: newPlacement.package_lpa ? parseFloat(newPlacement.package_lpa) : null,
        placement_type: newPlacement.placement_type,
        academic_year: newPlacement.academic_year,
      });
      toast({ title: 'Placement added', description: `${newPlacement.company_name} added` });
      setAddOpen(false);
      setNewPlacement({ student_id: '', company_name: '', company_type: 'MNC', designation: '', package_lpa: '', placement_type: 'On-Campus', academic_year: '2024-25' });
      load();
    } catch (err) {
      toast({ title: 'Error', description: 'Failed to add placement', variant: 'destructive' });
    }
  };

  const handleAddHigher = async () => {
    if (!newHigher.student_id || !newHigher.institution_name) {
      toast({ title: 'Error', description: 'Student and institution are required', variant: 'destructive' });
      return;
    }
    try {
      await insertHigherStudies({
        student_id: newHigher.student_id,
        institution_name: newHigher.institution_name,
        country: newHigher.country,
        program_name: newHigher.program_name || null,
        degree: newHigher.degree,
        entrance_exam: newHigher.entrance_exam,
        exam_score: newHigher.exam_score ? parseFloat(newHigher.exam_score) : null,
        academic_year: newHigher.academic_year,
      });
      toast({ title: 'Higher studies record added' });
      setAddOpen(false);
      setNewHigher({ student_id: '', institution_name: '', country: 'India', program_name: '', degree: 'MS', entrance_exam: 'GATE', exam_score: '', academic_year: '2024-25' });
      load();
    } catch (err) {
      toast({ title: 'Error', description: 'Failed to add record', variant: 'destructive' });
    }
  };

  const handleAddEntrep = async () => {
    if (!newEntrep.student_id || !newEntrep.venture_name) {
      toast({ title: 'Error', description: 'Student and venture name are required', variant: 'destructive' });
      return;
    }
    try {
      await insertEntrepreneurship({
        student_id: newEntrep.student_id,
        venture_name: newEntrep.venture_name,
        description: newEntrep.description || null,
        sector: newEntrep.sector,
        funding_amount: newEntrep.funding_amount ? parseFloat(newEntrep.funding_amount) : null,
        funding_source: newEntrep.funding_source || null,
        status: newEntrep.status,
        academic_year: newEntrep.academic_year,
      });
      toast({ title: 'Entrepreneurship record added' });
      setAddOpen(false);
      setNewEntrep({ student_id: '', venture_name: '', description: '', sector: 'Technology', funding_amount: '', funding_source: '', status: 'ideation', academic_year: '2024-25' });
      load();
    } catch (err) {
      toast({ title: 'Error', description: 'Failed to add record', variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-4">
      <Tabs value={subTab} onValueChange={setSubTab}>
        <TabsList>
          <TabsTrigger value="placements"><Briefcase className="mr-1 h-4 w-4" />Placements ({placements.length})</TabsTrigger>
          <TabsTrigger value="higher"><GraduationCap className="mr-1 h-4 w-4" />Higher Studies ({higherStudies.length})</TabsTrigger>
          <TabsTrigger value="entrepreneurship"><Rocket className="mr-1 h-4 w-4" />Entrepreneurship ({entrepreneurship.length})</TabsTrigger>
        </TabsList>

        {/* Placements */}
        <TabsContent value="placements" className="space-y-4">
          <div className="flex justify-end"><Button size="sm" onClick={() => { setSubTab('placements'); setAddOpen(true); }}><Plus className="mr-1 h-4 w-4" />Add Placement</Button></div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Total Placed</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold text-success">{placements.length}</div></CardContent></Card>
            <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Avg Package</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold">{placements.length > 0 ? (placements.reduce((s, p) => s + (p.package_lpa || 0), 0) / placements.length).toFixed(1) : 0} LPA</div></CardContent></Card>
            <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Max Package</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold text-primary">{placements.length > 0 ? Math.max(...placements.map((p) => p.package_lpa || 0)).toFixed(1) : 0} LPA</div></CardContent></Card>
          </div>
          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader><TableRow><TableHead>Student</TableHead><TableHead>USN</TableHead><TableHead>Company</TableHead><TableHead>Designation</TableHead><TableHead>Package (LPA)</TableHead><TableHead>Type</TableHead><TableHead>Year</TableHead><TableHead>Status</TableHead><TableHead></TableHead></TableRow></TableHeader>
                  <TableBody>
                    {placements.map((p) => (
                      <TableRow key={p.id} className="hover:bg-muted/50">
                        <TableCell className="font-medium">{p.student?.name ?? '-'}</TableCell>
                        <TableCell className="font-mono text-xs">{p.student?.usn ?? '-'}</TableCell>
                        <TableCell>{p.company_name}</TableCell>
                        <TableCell>{p.designation ?? '-'}</TableCell>
                        <TableCell className="font-semibold">{p.package_lpa?.toFixed(1) ?? '-'}</TableCell>
                        <TableCell>{p.placement_type ?? '-'}</TableCell>
                        <TableCell>{p.academic_year ?? '-'}</TableCell>
                        <TableCell><Badge variant="success">{p.status}</Badge></TableCell>
                        <TableCell><Button variant="ghost" size="sm" onClick={() => { deletePlacement(p.id).then(load); toast({ title: 'Placement deleted' }); }}><Trash2 className="h-4 w-4 text-destructive" /></Button></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              {placements.length === 0 && <div className="py-10 text-center text-muted-foreground">No placement records</div>}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Higher Studies */}
        <TabsContent value="higher" className="space-y-4">
          <div className="flex justify-end"><Button size="sm" onClick={() => { setSubTab('higher'); setAddOpen(true); }}><Plus className="mr-1 h-4 w-4" />Add Higher Studies</Button></div>
          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader><TableRow><TableHead>Student</TableHead><TableHead>USN</TableHead><TableHead>Institution</TableHead><TableHead>Country</TableHead><TableHead>Program</TableHead><TableHead>Exam</TableHead><TableHead>Score</TableHead><TableHead>Year</TableHead><TableHead></TableHead></TableRow></TableHeader>
                  <TableBody>
                    {higherStudies.map((h) => (
                      <TableRow key={h.id} className="hover:bg-muted/50">
                        <TableCell className="font-medium">{h.student?.name ?? '-'}</TableCell>
                        <TableCell className="font-mono text-xs">{h.student?.usn ?? '-'}</TableCell>
                        <TableCell>{h.institution_name}</TableCell>
                        <TableCell>{h.country ?? '-'}</TableCell>
                        <TableCell>{h.program_name ?? '-'}</TableCell>
                        <TableCell>{h.entrance_exam ?? '-'}</TableCell>
                        <TableCell className="font-semibold">{h.exam_score?.toFixed(1) ?? '-'}</TableCell>
                        <TableCell>{h.academic_year ?? '-'}</TableCell>
                        <TableCell><Button variant="ghost" size="sm" onClick={() => { deleteHigherStudies(h.id).then(load); toast({ title: 'Record deleted' }); }}><Trash2 className="h-4 w-4 text-destructive" /></Button></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              {higherStudies.length === 0 && <div className="py-10 text-center text-muted-foreground">No higher studies records</div>}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Entrepreneurship */}
        <TabsContent value="entrepreneurship" className="space-y-4">
          <div className="flex justify-end"><Button size="sm" onClick={() => { setSubTab('entrepreneurship'); setAddOpen(true); }}><Plus className="mr-1 h-4 w-4" />Add Venture</Button></div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {entrepreneurship.map((e) => (
              <Card key={e.id} className="hover:shadow-md transition-shadow">
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div><CardTitle className="text-lg">{e.venture_name}</CardTitle><CardDescription>{e.student?.name} ({e.student?.usn})</CardDescription></div>
                    <Badge variant={e.status === 'operational' ? 'success' : e.status === 'scaled' ? 'default' : 'secondary'}>{e.status}</Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground mb-3">{e.description ?? '-'}</p>
                  <div className="space-y-1 text-sm">
                    <div><span className="text-muted-foreground">Sector:</span> {e.sector ?? '-'}</div>
                    <div><span className="text-muted-foreground">Funding:</span> {e.funding_amount ? `Rs. ${(e.funding_amount / 100000).toFixed(1)}L` : '-'}</div>
                    <div><span className="text-muted-foreground">Source:</span> {e.funding_source ?? '-'}</div>
                  </div>
                  <Button variant="ghost" size="sm" className="mt-3 text-destructive" onClick={() => { deleteEntrepreneurship(e.id).then(load); toast({ title: 'Venture deleted' }); }}><Trash2 className="mr-1 h-4 w-4" />Delete</Button>
                </CardContent>
              </Card>
            ))}
          </div>
          {entrepreneurship.length === 0 && <div className="py-10 text-center text-muted-foreground">No entrepreneurship records</div>}
        </TabsContent>
      </Tabs>

      {/* Add Dialog - dynamic based on subTab */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {subTab === 'placements' ? 'Add Placement' : subTab === 'higher' ? 'Add Higher Studies' : 'Add Venture'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-4">
            <div className="space-y-1">
              <Label>Student *</Label>
              <Select value={subTab === 'placements' ? newPlacement.student_id : subTab === 'higher' ? newHigher.student_id : newEntrep.student_id}
                onValueChange={(v) => {
                  if (subTab === 'placements') setNewPlacement({ ...newPlacement, student_id: v });
                  else if (subTab === 'higher') setNewHigher({ ...newHigher, student_id: v });
                  else setNewEntrep({ ...newEntrep, student_id: v });
                }}>
                <SelectTrigger><SelectValue placeholder="Select student" /></SelectTrigger>
                <SelectContent>{students.map((s) => <SelectItem key={s.id} value={s.id}>{s.usn} - {s.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            {subTab === 'placements' && (
              <>
                <div className="space-y-1"><Label>Company *</Label><Input value={newPlacement.company_name} onChange={(e) => setNewPlacement({ ...newPlacement, company_name: e.target.value })} /></div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1"><Label>Designation</Label><Input value={newPlacement.designation} onChange={(e) => setNewPlacement({ ...newPlacement, designation: e.target.value })} /></div>
                  <div className="space-y-1"><Label>Package (LPA)</Label><Input type="number" step="0.1" value={newPlacement.package_lpa} onChange={(e) => setNewPlacement({ ...newPlacement, package_lpa: e.target.value })} /></div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1"><Label>Type</Label><Select value={newPlacement.placement_type} onValueChange={(v) => setNewPlacement({ ...newPlacement, placement_type: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="On-Campus">On-Campus</SelectItem><SelectItem value="Off-Campus">Off-Campus</SelectItem><SelectItem value="PPO">PPO</SelectItem></SelectContent></Select></div>
                  <div className="space-y-1"><Label>Company Type</Label><Select value={newPlacement.company_type} onValueChange={(v) => setNewPlacement({ ...newPlacement, company_type: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="MNC">MNC</SelectItem><SelectItem value="Startup">Startup</SelectItem><SelectItem value="SME">SME</SelectItem><SelectItem value="Government">Government</SelectItem></SelectContent></Select></div>
                </div>
              </>
            )}
            {subTab === 'higher' && (
              <>
                <div className="space-y-1"><Label>Institution *</Label><Input value={newHigher.institution_name} onChange={(e) => setNewHigher({ ...newHigher, institution_name: e.target.value })} /></div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1"><Label>Country</Label><Input value={newHigher.country} onChange={(e) => setNewHigher({ ...newHigher, country: e.target.value })} /></div>
                  <div className="space-y-1"><Label>Program</Label><Input value={newHigher.program_name} onChange={(e) => setNewHigher({ ...newHigher, program_name: e.target.value })} /></div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1"><Label>Exam</Label><Select value={newHigher.entrance_exam} onValueChange={(v) => setNewHigher({ ...newHigher, entrance_exam: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="GATE">GATE</SelectItem><SelectItem value="GRE">GRE</SelectItem><SelectItem value="GMAT">GMAT</SelectItem><SelectItem value="CAT">CAT</SelectItem><SelectItem value="TOEFL">TOEFL</SelectItem><SelectItem value="IELTS">IELTS</SelectItem></SelectContent></Select></div>
                  <div className="space-y-1"><Label>Score</Label><Input type="number" value={newHigher.exam_score} onChange={(e) => setNewHigher({ ...newHigher, exam_score: e.target.value })} /></div>
                </div>
              </>
            )}
            {subTab === 'entrepreneurship' && (
              <>
                <div className="space-y-1"><Label>Venture Name *</Label><Input value={newEntrep.venture_name} onChange={(e) => setNewEntrep({ ...newEntrep, venture_name: e.target.value })} /></div>
                <div className="space-y-1"><Label>Description</Label><Textarea value={newEntrep.description} onChange={(e) => setNewEntrep({ ...newEntrep, description: e.target.value })} /></div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1"><Label>Sector</Label><Input value={newEntrep.sector} onChange={(e) => setNewEntrep({ ...newEntrep, sector: e.target.value })} /></div>
                  <div className="space-y-1"><Label>Funding Amount</Label><Input type="number" value={newEntrep.funding_amount} onChange={(e) => setNewEntrep({ ...newEntrep, funding_amount: e.target.value })} /></div>
                </div>
                <div className="space-y-1"><Label>Status</Label><Select value={newEntrep.status} onValueChange={(v) => setNewEntrep({ ...newEntrep, status: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="ideation">Ideation</SelectItem><SelectItem value="registered">Registered</SelectItem><SelectItem value="operational">Operational</SelectItem><SelectItem value="scaled">Scaled</SelectItem></SelectContent></Select></div>
              </>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button onClick={() => {
              if (subTab === 'placements') handleAddPlacement();
              else if (subTab === 'higher') handleAddHigher();
              else handleAddEntrep();
            }}>Add</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ===================== ACHIEVEMENTS TAB =====================
function AchievementsTab() {
  const [achievements, setAchievements] = useState<(C4Achievement & { student?: C4Student })[]>([]);
  const [students, setStudents] = useState<C4Student[]>([]);
  const [typeFilter, setTypeFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [newAch, setNewAch] = useState({ student_id: '', achievement_type: 'hackathon', title: '', description: '', organization: '', level: 'college', outcome: 'winner', academic_year: '2024-25' });
  const { toast } = useToast();

  const load = useCallback(async () => {
    try {
      const [a, s] = await Promise.all([fetchAchievements(), fetchStudents()]);
      setAchievements(a); setStudents(s);
    } catch (err) { console.error(err); } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) return <div className="flex items-center justify-center py-20 text-muted-foreground">Loading achievements...</div>;

  const filtered = typeFilter === 'all' ? achievements : achievements.filter((a) => a.achievement_type === typeFilter);

  const typeIcons: Record<string, typeof Trophy> = {
    hackathon: Rocket, award: Award, certification: ShieldCheck, patent: Lightbulb,
    research_paper: FileText, competition: Trophy,
  };

  const handleAdd = async () => {
    if (!newAch.student_id || !newAch.title) {
      toast({ title: 'Error', description: 'Student and title are required', variant: 'destructive' });
      return;
    }
    try {
      await insertAchievement({
        student_id: newAch.student_id,
        achievement_type: newAch.achievement_type,
        title: newAch.title,
        description: newAch.description || null,
        organization: newAch.organization || null,
        level: newAch.level,
        outcome: newAch.outcome,
        academic_year: newAch.academic_year,
      });
      toast({ title: 'Achievement added' });
      setAddOpen(false);
      setNewAch({ student_id: '', achievement_type: 'hackathon', title: '', description: '', organization: '', level: 'college', outcome: 'winner', academic_year: '2024-25' });
      load();
    } catch (err) {
      toast({ title: 'Error', description: 'Failed to add achievement', variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-full sm:w-48"><SelectValue placeholder="Type" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            {ACHIEVEMENT_TYPES.map((t) => <SelectItem key={t} value={t} className="capitalize">{t.replace('_', ' ')}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button size="sm" onClick={() => setAddOpen(true)}><Plus className="mr-1 h-4 w-4" />Add Achievement</Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((a) => {
          const Icon = typeIcons[a.achievement_type] || Star;
          return (
            <Card key={a.id} className="hover:shadow-md transition-shadow">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                      <Icon className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <CardTitle className="text-base">{a.title}</CardTitle>
                      <CardDescription className="text-xs">{a.student?.name} ({a.student?.usn})</CardDescription>
                    </div>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => { deleteAchievement(a.id).then(load); toast({ title: 'Achievement deleted' }); }}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-3">{a.description ?? '-'}</p>
                <div className="flex flex-wrap gap-2">
                  <Badge variant="secondary" className="capitalize">{a.achievement_type.replace('_', ' ')}</Badge>
                  <Badge variant="outline" className="capitalize">{a.level}</Badge>
                  <Badge variant={a.outcome === 'winner' ? 'success' : a.outcome === 'published' || a.outcome === 'granted' ? 'default' : 'secondary'} className="capitalize">{a.outcome}</Badge>
                </div>
                {a.organization && <p className="text-xs text-muted-foreground mt-2">{a.organization}</p>}
              </CardContent>
            </Card>
          );
        })}
      </div>
      {filtered.length === 0 && <div className="py-10 text-center text-muted-foreground">No achievements found</div>}

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Add Achievement</DialogTitle></DialogHeader>
          <div className="space-y-3 py-4">
            <div className="space-y-1"><Label>Student *</Label><Select value={newAch.student_id} onValueChange={(v) => setNewAch({ ...newAch, student_id: v })}><SelectTrigger><SelectValue placeholder="Select student" /></SelectTrigger><SelectContent>{students.map((s) => <SelectItem key={s.id} value={s.id}>{s.usn} - {s.name}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-1"><Label>Title *</Label><Input value={newAch.title} onChange={(e) => setNewAch({ ...newAch, title: e.target.value })} /></div>
            <div className="space-y-1"><Label>Description</Label><Textarea value={newAch.description} onChange={(e) => setNewAch({ ...newAch, description: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label>Type</Label><Select value={newAch.achievement_type} onValueChange={(v) => setNewAch({ ...newAch, achievement_type: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{ACHIEVEMENT_TYPES.map((t) => <SelectItem key={t} value={t} className="capitalize">{t.replace('_', ' ')}</SelectItem>)}</SelectContent></Select></div>
              <div className="space-y-1"><Label>Level</Label><Select value={newAch.level} onValueChange={(v) => setNewAch({ ...newAch, level: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="college">College</SelectItem><SelectItem value="state">State</SelectItem><SelectItem value="national">National</SelectItem><SelectItem value="international">International</SelectItem></SelectContent></Select></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label>Organization</Label><Input value={newAch.organization} onChange={(e) => setNewAch({ ...newAch, organization: e.target.value })} /></div>
              <div className="space-y-1"><Label>Outcome</Label><Select value={newAch.outcome} onValueChange={(v) => setNewAch({ ...newAch, outcome: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="winner">Winner</SelectItem><SelectItem value="runner-up">Runner-up</SelectItem><SelectItem value="participation">Participation</SelectItem><SelectItem value="certified">Certified</SelectItem><SelectItem value="published">Published</SelectItem><SelectItem value="granted">Granted</SelectItem></SelectContent></Select></div>
            </div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button><Button onClick={handleAdd}>Add</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ===================== PROFESSIONAL ACTIVITIES TAB =====================
function ProfessionalTab() {
  const [activities, setActivities] = useState<C4ProfessionalActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [typeFilter, setTypeFilter] = useState('all');
  const [newActivity, setNewActivity] = useState({
    activity_type: 'society_chapter', sub_category: 'society', scope: 'within_state', title: '', description: '', organization: '',
    level: 'College', student_count: '0', prize_count: '0', academic_year: '2024-25',
  });
  const { toast } = useToast();

  const load = useCallback(async () => {
    try {
      const data = await fetchProfessionalActivities();
      setActivities(data);
    } catch (err) { console.error(err); } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) return <div className="flex items-center justify-center py-20 text-muted-foreground">Loading professional activities...</div>;

  const filtered = typeFilter === 'all' ? activities : activities.filter((a) => a.activity_type === typeFilter);

  const typeIcons: Record<string, typeof Network> = {
    society_chapter: Network, technical_event: Trophy, technical_magazine: Newspaper,
    inter_institution_competition: Trophy, award_prize: Medal,
  };

  const handleAdd = async () => {
    if (!newActivity.title) {
      toast({ title: 'Error', description: 'Title is required', variant: 'destructive' });
      return;
    }
    try {
      await insertProfessionalActivity({
        activity_type: newActivity.activity_type,
        sub_category: newActivity.sub_category,
        scope: newActivity.scope,
        title: newActivity.title,
        description: newActivity.description || null,
        organization: newActivity.organization || null,
        level: newActivity.level,
        student_count: parseInt(newActivity.student_count) || 0,
        prize_count: parseInt(newActivity.prize_count) || 0,
        academic_year: newActivity.academic_year,
      });
      toast({ title: 'Professional activity added' });
      setAddOpen(false);
      setNewActivity({ activity_type: 'society_chapter', sub_category: 'society', scope: 'within_state', title: '', description: '', organization: '', level: 'College', student_count: '0', prize_count: '0', academic_year: '2024-25' });
      load();
    } catch (err) {
      toast({ title: 'Error', description: 'Failed to add activity', variant: 'destructive' });
    }
  };

  const societies = activities.filter((a) => a.activity_type === 'society_chapter').length;
  const events = activities.filter((a) => a.activity_type === 'technical_event').length;
  const magazines = activities.filter((a) => a.activity_type === 'technical_magazine').length;
  const competitions = activities.filter((a) => a.activity_type === 'inter_institution_competition').length;
  const prizes = activities.filter((a) => a.activity_type === 'award_prize').length;

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-1"><Network className="h-4 w-4 text-primary" />Societies</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold text-primary">{societies}</div></CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-1"><Trophy className="h-4 w-4 text-chart-1" />Events</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold">{events}</div></CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-1"><Newspaper className="h-4 w-4 text-chart-2" />Magazines</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold">{magazines}</div></CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-1"><Trophy className="h-4 w-4 text-chart-3" />Competitions</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold">{competitions}</div></CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-1"><Medal className="h-4 w-4 text-success" />Prizes</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold text-success">{prizes}</div></CardContent></Card>
      </div>

      <div className="flex items-center justify-between">
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-full sm:w-56"><SelectValue placeholder="Filter by type" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Activities</SelectItem>
            {PROFESSIONAL_ACTIVITY_TYPES.map((t) => <SelectItem key={t} value={t} className="capitalize">{t.replace(/_/g, ' ')}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button size="sm" onClick={() => setAddOpen(true)}><Plus className="mr-1 h-4 w-4" />Add Activity</Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((a) => {
          const Icon = typeIcons[a.activity_type] || Network;
          return (
            <Card key={a.id} className="hover:shadow-md transition-shadow">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                      <Icon className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <CardTitle className="text-base">{a.title}</CardTitle>
                      <CardDescription className="text-xs capitalize">{a.activity_type.replace(/_/g, ' ')}</CardDescription>
                    </div>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => { deleteProfessionalActivity(a.id).then(load); toast({ title: 'Activity deleted' }); }}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-3">{a.description ?? '-'}</p>
                <div className="flex flex-wrap gap-2">
                  {a.level && <Badge variant="outline" className="capitalize">{a.level}</Badge>}
                  {a.organization && <Badge variant="secondary">{a.organization}</Badge>}
                  {a.student_count > 0 && <Badge variant="secondary">{a.student_count} students</Badge>}
                  {a.prize_count > 0 && <Badge variant="success">{a.prize_count} prizes</Badge>}
                </div>
                {a.academic_year && <p className="text-xs text-muted-foreground mt-2">Year: {a.academic_year}</p>}
              </CardContent>
            </Card>
          );
        })}
      </div>
      {filtered.length === 0 && <div className="py-10 text-center text-muted-foreground">No professional activities found</div>}

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Add Professional Activity</DialogTitle><DialogDescription>For NBA Criterion 4.6 - Professional Activities</DialogDescription></DialogHeader>
          <div className="space-y-3 py-4">
            <div className="space-y-1"><Label>Title *</Label><Input value={newActivity.title} onChange={(e) => setNewActivity({ ...newActivity, title: e.target.value })} /></div>
            <div className="space-y-1"><Label>Description</Label><Textarea value={newActivity.description} onChange={(e) => setNewActivity({ ...newActivity, description: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label>Type</Label><Select value={newActivity.activity_type} onValueChange={(v) => setNewActivity({ ...newActivity, activity_type: v, sub_category: v === 'society_chapter' ? 'society' : v === 'technical_event' ? 'engineering_event' : v === 'technical_magazine' ? 'magazine' : v === 'inter_institution_competition' ? 'within_state' : 'prize' })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{PROFESSIONAL_ACTIVITY_TYPES.map((t) => <SelectItem key={t} value={t} className="capitalize">{t.replace(/_/g, ' ')}</SelectItem>)}</SelectContent></Select></div>
              <div className="space-y-1"><Label>Level</Label><Select value={newActivity.level} onValueChange={(v) => setNewActivity({ ...newActivity, level: v, scope: v === 'National' || v === 'International' ? 'outside_state' : 'within_state' })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{PROFESSIONAL_ACTIVITY_LEVELS.map((l) => <SelectItem key={l} value={l}>{l}</SelectItem>)}</SelectContent></Select></div>
            </div>
            <div className="space-y-1"><Label>NBA Activity Category</Label><Select value={newActivity.sub_category} onValueChange={(v) => setNewActivity({ ...newActivity, sub_category: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>
              <SelectItem value="society">Society / Chapter</SelectItem><SelectItem value="engineering_event">Engineering Event</SelectItem><SelectItem value="magazine">Technical Publication / Magazine</SelectItem><SelectItem value="within_state">Inter-institute: Within State</SelectItem><SelectItem value="outside_state">Inter-institute: Outside State</SelectItem><SelectItem value="prize">Prize / Award</SelectItem>
            </SelectContent></Select></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label>Organization</Label><Input value={newActivity.organization} onChange={(e) => setNewActivity({ ...newActivity, organization: e.target.value })} /></div>
              <div className="space-y-1"><Label>Academic Year</Label><Input value={newActivity.academic_year} onChange={(e) => setNewActivity({ ...newActivity, academic_year: e.target.value })} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label>Student Count</Label><Input type="number" value={newActivity.student_count} onChange={(e) => setNewActivity({ ...newActivity, student_count: e.target.value })} /></div>
              <div className="space-y-1"><Label>Prize Count</Label><Input type="number" value={newActivity.prize_count} onChange={(e) => setNewActivity({ ...newActivity, prize_count: e.target.value })} /></div>
            </div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button><Button onClick={handleAdd}>Add</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ===================== NBA CALCULATION TAB =====================
function CalculationTab() {
  const [batchMetrics, setBatchMetrics] = useState<C4BatchMetrics[]>([]);
  const [profActivities, setProfActivities] = useState<C4ProfessionalActivity[]>([]);
  const [history, setHistory] = useState<C4CalculationHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [editMetrics, setEditMetrics] = useState<C4BatchMetrics | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const { toast } = useToast();

  const emptyForm = {
    academic_year: '2024-25', batch_year: '2022', sanctioned_seats: '120',
    admitted_students: '0', lateral_entry: '0',
    graduated_without_backlog: '0', graduated_within_duration: '0',
    third_year_gpa_sum: '0', third_year_students_appeared: '0', third_year_students_successful: '0',
    second_year_gpa_sum: '0', second_year_students_appeared: '0', second_year_students_successful: '0',
    final_year_total: '0', students_placed: '0', students_higher_studies: '0', students_entrepreneur: '0',
  };
  const [form, setForm] = useState(emptyForm);

  const load = useCallback(async () => {
    try {
      const [bm, pa, hist] = await Promise.all([fetchBatchMetrics(), fetchProfessionalActivities(), fetchCalculationHistory()]);
      setBatchMetrics(bm); setProfActivities(pa); setHistory(hist);
    } catch (err) { console.error(err); } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) return <div className="flex items-center justify-center py-20 text-muted-foreground">Loading calculation data...</div>;

  const nbaScore = computeNBAScore([], [], [], [], [], profActivities, batchMetrics);

  const handleSave = async () => {
    try {
      await upsertBatchMetrics({
        academic_year: form.academic_year,
        batch_year: parseInt(form.batch_year),
        sanctioned_seats: parseInt(form.sanctioned_seats) || 0,
        admitted_students: parseInt(form.admitted_students) || 0,
        lateral_entry: parseInt(form.lateral_entry) || 0,
        graduated_without_backlog: parseInt(form.graduated_without_backlog) || 0,
        graduated_within_duration: parseInt(form.graduated_within_duration) || 0,
        third_year_gpa_sum: parseFloat(form.third_year_gpa_sum) || 0,
        third_year_students_appeared: parseInt(form.third_year_students_appeared) || 0,
        third_year_students_successful: parseInt(form.third_year_students_successful) || 0,
        second_year_gpa_sum: parseFloat(form.second_year_gpa_sum) || 0,
        second_year_students_appeared: parseInt(form.second_year_students_appeared) || 0,
        second_year_students_successful: parseInt(form.second_year_students_successful) || 0,
        final_year_total: parseInt(form.final_year_total) || 0,
        students_placed: parseInt(form.students_placed) || 0,
        students_higher_studies: parseInt(form.students_higher_studies) || 0,
        students_entrepreneur: parseInt(form.students_entrepreneur) || 0,
      });
      toast({ title: 'Batch metrics saved' });
      setAddOpen(false); setForm(emptyForm);
      load();
    } catch (err) {
      toast({ title: 'Error', description: 'Failed to save batch metrics', variant: 'destructive' });
    }
  };

  const handleEdit = (m: C4BatchMetrics) => {
    setEditMetrics(m);
    setForm({
      academic_year: m.academic_year, batch_year: String(m.batch_year),
      sanctioned_seats: String(m.sanctioned_seats), admitted_students: String(m.admitted_students),
      lateral_entry: String(m.lateral_entry), graduated_without_backlog: String(m.graduated_without_backlog),
      graduated_within_duration: String(m.graduated_within_duration),
      third_year_gpa_sum: String(m.third_year_gpa_sum), third_year_students_appeared: String(m.third_year_students_appeared),
      third_year_students_successful: String(m.third_year_students_successful),
      second_year_gpa_sum: String(m.second_year_gpa_sum), second_year_students_appeared: String(m.second_year_students_appeared),
      second_year_students_successful: String(m.second_year_students_successful),
      final_year_total: String(m.final_year_total), students_placed: String(m.students_placed),
      students_higher_studies: String(m.students_higher_studies), students_entrepreneur: String(m.students_entrepreneur),
    });
    setAddOpen(true);
  };

  const handleSaveCalculation = async () => {
    try {
      await insertCalculationHistory({
        criterion_key: '4',
        total_earned: nbaScore.totalEarned,
        total_max: nbaScore.totalMax,
        sub_scores: nbaScore.subScores as unknown as Record<string, unknown>,
        calculated_by: 'NBA Coordinator',
        notes: `Overall: ${nbaScore.overallPercentage.toFixed(1)}%`,
      });
      toast({ title: 'Calculation saved to audit trail' });
      load();
    } catch (err) {
      toast({ title: 'Error', description: 'Failed to save calculation', variant: 'destructive' });
    }
  };

  const numField = (key: keyof typeof form, label: string) => (
    <div className="space-y-1">
      <Label className="text-xs">{label}</Label>
      <Input type="number" value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} className="h-8 text-sm" />
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Live Score Preview */}
      <Card className="border-2 border-primary/20">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2"><ClipboardList className="h-5 w-5 text-primary" />Live NBA Score Preview</CardTitle>
              <CardDescription>Auto-calculated from batch metrics using official NBA formulas</CardDescription>
            </div>
            <Button size="sm" onClick={handleSaveCalculation}><Bookmark className="mr-1 h-4 w-4" />Save to Audit Trail</Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="mb-4 flex items-center gap-4">
            <div className="text-3xl font-bold text-primary">{nbaScore.totalEarned.toFixed(1)}</div>
            <div className="text-muted-foreground">/ {nbaScore.totalMax} marks ({nbaScore.overallPercentage.toFixed(1)}%)</div>
            <Progress value={nbaScore.overallPercentage} className="flex-1 h-3" />
          </div>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Key</TableHead><TableHead>Sub-Criteria</TableHead>
                  <TableHead className="text-center">Max</TableHead><TableHead className="text-center">Earned</TableHead>
                  <TableHead className="text-center">Formula Result</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {nbaScore.subScores.map((s) => (
                  <TableRow key={s.key}>
                    <TableCell className="font-bold text-primary">{s.key}</TableCell>
                    <TableCell className="font-medium">{s.title}</TableCell>
                    <TableCell className="text-center">{s.maxMarks}</TableCell>
                    <TableCell className="text-center font-bold">{s.earnedMarks.toFixed(1)}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {s.dataPoints.map((dp, i) => <span key={i} className="mr-2">{dp.label}: {dp.value}</span>)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {nbaScore.warnings.length > 0 && (
            <div className="mt-4 rounded-lg border border-warning/40 bg-warning/5 p-3">
              <p className="text-sm font-medium text-warning mb-1">Warnings</p>
              <ul className="space-y-0.5">
                {nbaScore.warnings.map((w, i) => <li key={i} className="text-xs text-muted-foreground">{w}</li>)}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Batch Metrics Table */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Batch Metrics Data Entry</h2>
          <p className="text-sm text-muted-foreground">Enter per-batch data for NBA formula calculations (4.1 - 4.5)</p>
        </div>
        <Button size="sm" onClick={() => { setForm(emptyForm); setEditMetrics(null); setAddOpen(true); }}><Plus className="mr-1 h-4 w-4" />Add Batch</Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Academic Year</TableHead><TableHead>Batch</TableHead>
                  <TableHead className="text-center">Sanctioned</TableHead><TableHead className="text-center">Admitted</TableHead>
                  <TableHead className="text-center">Lateral</TableHead><TableHead className="text-center">Grad (No Backlog)</TableHead>
                  <TableHead className="text-center">Grad (In Duration)</TableHead><TableHead className="text-center">3rd Yr GPA Sum</TableHead>
                  <TableHead className="text-center">3rd Yr Appeared</TableHead><TableHead className="text-center">3rd Yr Success</TableHead>
                  <TableHead className="text-center">2nd Yr GPA Sum</TableHead><TableHead className="text-center">2nd Yr Appeared</TableHead>
                  <TableHead className="text-center">2nd Yr Success</TableHead>
                  <TableHead className="text-center">Final Yr Total</TableHead><TableHead className="text-center">Placed</TableHead>
                  <TableHead className="text-center">Higher Studies</TableHead><TableHead className="text-center">Entrepreneur</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {batchMetrics.map((m) => (
                  <TableRow key={m.id} className="hover:bg-muted/50">
                    <TableCell className="font-medium">{m.academic_year}</TableCell>
                    <TableCell>{m.batch_year}</TableCell>
                    <TableCell className="text-center">{m.sanctioned_seats}</TableCell>
                    <TableCell className="text-center">{m.admitted_students}</TableCell>
                    <TableCell className="text-center">{m.lateral_entry}</TableCell>
                    <TableCell className="text-center">{m.graduated_without_backlog}</TableCell>
                    <TableCell className="text-center">{m.graduated_within_duration}</TableCell>
                    <TableCell className="text-center">{m.third_year_gpa_sum.toFixed(1)}</TableCell>
                    <TableCell className="text-center">{m.third_year_students_appeared}</TableCell>
                    <TableCell className="text-center">{m.third_year_students_successful}</TableCell>
                    <TableCell className="text-center">{m.second_year_gpa_sum != null ? m.second_year_gpa_sum.toFixed(1) : '-'}</TableCell>
                    <TableCell className="text-center">{m.second_year_students_appeared ?? '-'}</TableCell>
                    <TableCell className="text-center">{m.second_year_students_successful ?? '-'}</TableCell>
                    <TableCell className="text-center">{m.final_year_total ?? '-'}</TableCell>
                    <TableCell className="text-center">{m.students_placed ?? '-'}</TableCell>
                    <TableCell className="text-center">{m.students_higher_studies ?? '-'}</TableCell>
                    <TableCell className="text-center">{m.students_entrepreneur ?? '-'}</TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="sm" onClick={() => handleEdit(m)}><Eye className="h-4 w-4" /></Button>
                        <Button variant="ghost" size="sm" onClick={() => { deleteBatchMetrics(m.id).then(load); toast({ title: 'Batch metrics deleted' }); }}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {batchMetrics.length === 0 && <div className="py-10 text-center text-muted-foreground">No batch metrics. Add batch data to calculate NBA scores.</div>}
        </CardContent>
      </Card>

      {/* Calculation History / Audit Trail */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Clock className="h-5 w-5 text-primary" />Calculation History (Audit Trail)</CardTitle>
          <CardDescription>Saved NBA score calculations with timestamps</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead><TableHead>Criterion</TableHead>
                  <TableHead className="text-center">Earned</TableHead><TableHead className="text-center">Max</TableHead>
                  <TableHead className="text-center">%</TableHead><TableHead>By</TableHead><TableHead>Notes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history.map((h) => (
                  <TableRow key={h.id}>
                    <TableCell className="text-xs">{new Date(h.created_at).toLocaleString()}</TableCell>
                    <TableCell className="font-medium">Criterion {h.criterion_key}</TableCell>
                    <TableCell className="text-center font-bold text-primary">{Number(h.total_earned).toFixed(1)}</TableCell>
                    <TableCell className="text-center">{h.total_max}</TableCell>
                    <TableCell className="text-center">{((Number(h.total_earned) / h.total_max) * 100).toFixed(1)}%</TableCell>
                    <TableCell className="text-sm">{h.calculated_by ?? '-'}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{h.notes ?? '-'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {history.length === 0 && <div className="py-10 text-center text-muted-foreground">No saved calculations yet. Click &quot;Save to Audit Trail&quot; to record a calculation.</div>}
        </CardContent>
      </Card>

      {/* Add/Edit Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editMetrics ? 'Edit Batch Metrics' : 'Add Batch Metrics'}</DialogTitle>
            <DialogDescription>Enter data for one academic year/batch. Used for 4.1-4.5 calculations.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label>Academic Year *</Label><Input value={form.academic_year} onChange={(e) => setForm({ ...form, academic_year: e.target.value })} placeholder="2024-25" /></div>
              <div className="space-y-1"><Label>Batch Year *</Label><Input type="number" value={form.batch_year} onChange={(e) => setForm({ ...form, batch_year: e.target.value })} /></div>
            </div>

            <div className="rounded-lg border p-3 space-y-3">
              <p className="text-sm font-medium">4.1 Enrolment Ratio</p>
              <div className="grid grid-cols-3 gap-3">
                {numField('sanctioned_seats', 'Sanctioned Seats')}
                {numField('admitted_students', 'Admitted Students')}
                {numField('lateral_entry', 'Lateral Entry')}
              </div>
            </div>

            <div className="rounded-lg border p-3 space-y-3">
              <p className="text-sm font-medium">4.2 Success Rate</p>
              <div className="grid grid-cols-2 gap-3">
                {numField('graduated_without_backlog', 'Graduated Without Backlog')}
                {numField('graduated_within_duration', 'Graduated Within Duration')}
              </div>
            </div>

            <div className="rounded-lg border p-3 space-y-3">
              <p className="text-sm font-medium">4.3 Third Year Academic Performance</p>
              <div className="grid grid-cols-3 gap-3">
                {numField('third_year_gpa_sum', 'GPA Sum (all students)')}
                {numField('third_year_students_appeared', 'Students Appeared')}
                {numField('third_year_students_successful', 'Students Successful')}
              </div>
            </div>

            <div className="rounded-lg border p-3 space-y-3">
              <p className="text-sm font-medium">4.4 Second Year Academic Performance</p>
              <div className="grid grid-cols-3 gap-3">
                {numField('second_year_gpa_sum', 'GPA Sum (all students)')}
                {numField('second_year_students_appeared', 'Students Appeared')}
                {numField('second_year_students_successful', 'Students Successful')}
              </div>
            </div>

            <div className="rounded-lg border p-3 space-y-3">
              <p className="text-sm font-medium">4.5 Placement, Higher Studies &amp; Entrepreneurship</p>
              <div className="grid grid-cols-4 gap-3">
                {numField('final_year_total', 'Final Year Total (N)')}
                {numField('students_placed', 'Placed (x)')}
                {numField('students_higher_studies', 'Higher Studies (y)')}
                {numField('students_entrepreneur', 'Entrepreneurs (z)')}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button onClick={handleSave}>{editMetrics ? 'Update' : 'Add'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ===================== MENTORING TAB =====================
function MentoringTab() {
  const [allocations, setAllocations] = useState<(C4MentorAllocation & { mentee?: C4Student })[]>([]);
  const [students, setStudents] = useState<C4Student[]>([]);
  const [sessions, setSessions] = useState<C4MentoringSession[]>([]);
  const [remedial, setRemedial] = useState<(C4RemedialIntervention & { student?: C4Student })[]>([]);
  const [loading, setLoading] = useState(true);
  const [subTab, setSubTab] = useState('allocations');
  const [addAllocOpen, setAddAllocOpen] = useState(false);
  const [addRemedialOpen, setAddRemedialOpen] = useState(false);
  const [newAlloc, setNewAlloc] = useState({ mentor_name: '', mentor_email: '', mentee_id: '', academic_year: '2024-25' });
  const [newRemedial, setNewRemedial] = useState({ student_id: '', intervention_type: 'remedial_class', subject: '', reason: '', outcome: 'ongoing', notes: '', academic_year: '2024-25' });
  const { toast } = useToast();

  const load = useCallback(async () => {
    try {
      const [a, s, ses, r] = await Promise.all([fetchMentorAllocations(), fetchStudents(), fetchMentoringSessions(), fetchRemedialInterventions()]);
      setAllocations(a); setStudents(s); setSessions(ses); setRemedial(r);
    } catch (err) { console.error(err); } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) return <div className="flex items-center justify-center py-20 text-muted-foreground">Loading mentoring data...</div>;

  const weakStudents = students.filter((s) =>
    s.backlogs > 0 || (s.cgpa !== null && s.cgpa < 7.0) || (s.attendance_percentage !== null && s.attendance_percentage < 75)
  );

  const handleAddAlloc = async () => {
    if (!newAlloc.mentor_name || !newAlloc.mentee_id) {
      toast({ title: 'Error', description: 'Mentor name and mentee are required', variant: 'destructive' });
      return;
    }
    try {
      await insertMentorAllocation({
        mentor_name: newAlloc.mentor_name,
        mentor_email: newAlloc.mentor_email || null,
        mentee_id: newAlloc.mentee_id,
        academic_year: newAlloc.academic_year,
        allocated_date: new Date().toISOString().split('T')[0],
      });
      toast({ title: 'Mentor allocation added' });
      setAddAllocOpen(false);
      setNewAlloc({ mentor_name: '', mentor_email: '', mentee_id: '', academic_year: '2024-25' });
      load();
    } catch (err) {
      toast({ title: 'Error', description: 'Failed to add allocation', variant: 'destructive' });
    }
  };

  const handleAddRemedial = async () => {
    if (!newRemedial.student_id) {
      toast({ title: 'Error', description: 'Student is required', variant: 'destructive' });
      return;
    }
    try {
      await insertRemedialIntervention({
        student_id: newRemedial.student_id,
        intervention_type: newRemedial.intervention_type,
        subject: newRemedial.subject || null,
        reason: newRemedial.reason || null,
        start_date: new Date().toISOString().split('T')[0],
        outcome: newRemedial.outcome,
        notes: newRemedial.notes || null,
        academic_year: newRemedial.academic_year,
      });
      toast({ title: 'Remedial intervention added' });
      setAddRemedialOpen(false);
      setNewRemedial({ student_id: '', intervention_type: 'remedial_class', subject: '', reason: '', outcome: 'ongoing', notes: '', academic_year: '2024-25' });
      load();
    } catch (err) {
      toast({ title: 'Error', description: 'Failed to add intervention', variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Active Mentorships</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold text-primary">{allocations.filter((a) => a.status === 'active').length}</div></CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Mentoring Sessions</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold">{sessions.length}</div></CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Weak Students</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold text-warning">{weakStudents.length}</div></CardContent></Card>
      </div>

      <Tabs value={subTab} onValueChange={setSubTab}>
        <TabsList>
          <TabsTrigger value="allocations"><HeartHandshake className="mr-1 h-4 w-4" />Allocations</TabsTrigger>
          <TabsTrigger value="weak"><AlertCircle className="mr-1 h-4 w-4" />Weak Students</TabsTrigger>
          <TabsTrigger value="remedial"><Lightbulb className="mr-1 h-4 w-4" />Remedial</TabsTrigger>
        </TabsList>

        <TabsContent value="allocations" className="space-y-4">
          <div className="flex justify-end"><Button size="sm" onClick={() => setAddAllocOpen(true)}><Plus className="mr-1 h-4 w-4" />Add Allocation</Button></div>
          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader><TableRow><TableHead>Mentor</TableHead><TableHead>Mentee</TableHead><TableHead>USN</TableHead><TableHead>Academic Year</TableHead><TableHead>Status</TableHead><TableHead></TableHead></TableRow></TableHeader>
                  <TableBody>
                    {allocations.map((a) => (
                      <TableRow key={a.id} className="hover:bg-muted/50">
                        <TableCell><div className="font-medium">{a.mentor_name}</div><div className="text-xs text-muted-foreground">{a.mentor_email}</div></TableCell>
                        <TableCell className="font-medium">{a.mentee?.name ?? '-'}</TableCell>
                        <TableCell className="font-mono text-xs">{a.mentee?.usn ?? '-'}</TableCell>
                        <TableCell>{a.academic_year ?? '-'}</TableCell>
                        <TableCell><Badge variant={a.status === 'active' ? 'success' : 'secondary'}>{a.status}</Badge></TableCell>
                        <TableCell><Button variant="ghost" size="sm" onClick={() => { deleteMentorAllocation(a.id).then(load); toast({ title: 'Allocation deleted' }); }}><Trash2 className="h-4 w-4 text-destructive" /></Button></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              {allocations.length === 0 && <div className="py-10 text-center text-muted-foreground">No mentor allocations</div>}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="weak" className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Identified Weak Students</CardTitle><CardDescription>Students with backlogs, low CGPA, or low attendance</CardDescription></CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader><TableRow><TableHead>USN</TableHead><TableHead>Name</TableHead><TableHead>CGPA</TableHead><TableHead>Backlogs</TableHead><TableHead>Attendance</TableHead><TableHead>Reason</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {weakStudents.map((s) => (
                      <TableRow key={s.id} className="hover:bg-muted/50">
                        <TableCell className="font-mono text-xs">{s.usn}</TableCell>
                        <TableCell className="font-medium">{s.name}</TableCell>
                        <TableCell className="font-semibold">{s.cgpa?.toFixed(2) ?? '-'}</TableCell>
                        <TableCell>{s.backlogs > 0 ? <Badge variant="destructive">{s.backlogs}</Badge> : '-'}</TableCell>
                        <TableCell>{s.attendance_percentage?.toFixed(1) ?? '-'}%</TableCell>
                        <TableCell className="text-xs">
                          {s.backlogs > 0 && <Badge variant="destructive" className="mr-1">Backlogs</Badge>}
                          {s.cgpa !== null && s.cgpa < 7.0 && <Badge variant="warning" className="mr-1">Low CGPA</Badge>}
                          {s.attendance_percentage !== null && s.attendance_percentage < 75 && <Badge variant="warning">Low Attendance</Badge>}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              {weakStudents.length === 0 && <div className="py-10 text-center text-muted-foreground">No weak students identified</div>}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="remedial" className="space-y-4">
          <div className="flex justify-end"><Button size="sm" onClick={() => setAddRemedialOpen(true)}><Plus className="mr-1 h-4 w-4" />Add Intervention</Button></div>
          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader><TableRow><TableHead>Student</TableHead><TableHead>Type</TableHead><TableHead>Subject</TableHead><TableHead>Reason</TableHead><TableHead>Outcome</TableHead><TableHead>Notes</TableHead><TableHead></TableHead></TableRow></TableHeader>
                  <TableBody>
                    {remedial.map((r) => (
                      <TableRow key={r.id} className="hover:bg-muted/50">
                        <TableCell className="font-medium">{r.student?.name ?? '-'}</TableCell>
                        <TableCell><Badge variant="secondary" className="capitalize">{(r.intervention_type || '').replace('_', ' ')}</Badge></TableCell>
                        <TableCell>{r.subject ?? '-'}</TableCell>
                        <TableCell className="text-sm">{r.reason ?? '-'}</TableCell>
                        <TableCell><Badge variant={r.outcome === 'improved' ? 'success' : r.outcome === 'ongoing' ? 'warning' : 'secondary'} className="capitalize">{r.outcome}</Badge></TableCell>
                        <TableCell className="text-xs text-muted-foreground max-w-xs">{r.notes ?? '-'}</TableCell>
                        <TableCell><Button variant="ghost" size="sm" onClick={() => { deleteRemedialIntervention(r.id).then(load); toast({ title: 'Intervention deleted' }); }}><Trash2 className="h-4 w-4 text-destructive" /></Button></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              {remedial.length === 0 && <div className="py-10 text-center text-muted-foreground">No remedial interventions</div>}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Add Allocation Dialog */}
      <Dialog open={addAllocOpen} onOpenChange={setAddAllocOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Add Mentor Allocation</DialogTitle></DialogHeader>
          <div className="space-y-3 py-4">
            <div className="space-y-1"><Label>Mentor Name *</Label><Input value={newAlloc.mentor_name} onChange={(e) => setNewAlloc({ ...newAlloc, mentor_name: e.target.value })} /></div>
            <div className="space-y-1"><Label>Mentor Email</Label><Input value={newAlloc.mentor_email} onChange={(e) => setNewAlloc({ ...newAlloc, mentor_email: e.target.value })} /></div>
            <div className="space-y-1"><Label>Mentee *</Label><Select value={newAlloc.mentee_id} onValueChange={(v) => setNewAlloc({ ...newAlloc, mentee_id: v })}><SelectTrigger><SelectValue placeholder="Select student" /></SelectTrigger><SelectContent>{students.map((s) => <SelectItem key={s.id} value={s.id}>{s.usn} - {s.name}</SelectItem>)}</SelectContent></Select></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setAddAllocOpen(false)}>Cancel</Button><Button onClick={handleAddAlloc}>Add</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Remedial Dialog */}
      <Dialog open={addRemedialOpen} onOpenChange={setAddRemedialOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Add Remedial Intervention</DialogTitle></DialogHeader>
          <div className="space-y-3 py-4">
            <div className="space-y-1"><Label>Student *</Label><Select value={newRemedial.student_id} onValueChange={(v) => setNewRemedial({ ...newRemedial, student_id: v })}><SelectTrigger><SelectValue placeholder="Select student" /></SelectTrigger><SelectContent>{students.map((s) => <SelectItem key={s.id} value={s.id}>{s.usn} - {s.name}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-1"><Label>Intervention Type</Label><Select value={newRemedial.intervention_type} onValueChange={(v) => setNewRemedial({ ...newRemedial, intervention_type: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{INTERVENTION_TYPES.map((t) => <SelectItem key={t} value={t} className="capitalize">{t.replace('_', ' ')}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-1"><Label>Subject</Label><Input value={newRemedial.subject} onChange={(e) => setNewRemedial({ ...newRemedial, subject: e.target.value })} /></div>
            <div className="space-y-1"><Label>Reason</Label><Textarea value={newRemedial.reason} onChange={(e) => setNewRemedial({ ...newRemedial, reason: e.target.value })} /></div>
            <div className="space-y-1"><Label>Notes</Label><Textarea value={newRemedial.notes} onChange={(e) => setNewRemedial({ ...newRemedial, notes: e.target.value })} /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setAddRemedialOpen(false)}>Cancel</Button><Button onClick={handleAddRemedial}>Add</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ===================== EVIDENCE TAB =====================
function EvidenceTab() {
  const [evidence, setEvidence] = useState<C4Evidence[]>([]);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [newEvidence, setNewEvidence] = useState({ title: '', description: '', evidence_type: 'PDF', file_name: '', criterion_section: '4.2 Academic Performance', academic_year: '2024-25' });
  const { toast } = useToast();

  const load = useCallback(async () => {
    try {
      const data = await fetchEvidence();
      setEvidence(data);
    } catch (err) { console.error(err); } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) return <div className="flex items-center justify-center py-20 text-muted-foreground">Loading evidence...</div>;

  const pending = evidence.filter((e) => e.verification_status === 'pending');
  const verified = evidence.filter((e) => e.verification_status === 'verified');
  const rejected = evidence.filter((e) => e.verification_status === 'rejected');

  const handleAdd = async () => {
    if (!newEvidence.title) {
      toast({ title: 'Error', description: 'Title is required', variant: 'destructive' });
      return;
    }
    try {
      await insertEvidence({
        title: newEvidence.title,
        description: newEvidence.description || null,
        evidence_type: newEvidence.evidence_type,
        file_name: newEvidence.file_name || null,
        criterion_section: newEvidence.criterion_section,
        academic_year: newEvidence.academic_year,
        verification_status: 'pending',
      });
      toast({ title: 'Evidence added' });
      setAddOpen(false);
      setNewEvidence({ title: '', description: '', evidence_type: 'PDF', file_name: '', criterion_section: '4.2 Academic Performance', academic_year: '2024-25' });
      load();
    } catch (err) {
      toast({ title: 'Error', description: 'Failed to add evidence', variant: 'destructive' });
    }
  };

  const handleVerify = async (id: string, status: 'verified' | 'rejected') => {
    try {
      await updateEvidence(id, { verification_status: status, verified_at: new Date().toISOString(), verified_by: 'Admin' });
      toast({ title: `Evidence ${status}` });
      load();
    } catch (err) {
      toast({ title: 'Error', description: 'Failed to update evidence', variant: 'destructive' });
    }
  };

  const typeIcons: Record<string, typeof FileText> = { PDF: FileText, Excel: FileSpreadsheet, Word: FileText, Image: FileText };

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-1"><Clock className="h-4 w-4 text-warning" />Pending</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold text-warning">{pending.length}</div></CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-1"><CheckCircle2 className="h-4 w-4 text-success" />Verified</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold text-success">{verified.length}</div></CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-1"><AlertCircle className="h-4 w-4 text-destructive" />Rejected</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold text-destructive">{rejected.length}</div></CardContent></Card>
      </div>

      <div className="flex justify-end"><Button size="sm" onClick={() => setAddOpen(true)}><Plus className="mr-1 h-4 w-4" />Add Evidence</Button></div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {evidence.map((e) => {
          const Icon = typeIcons[e.evidence_type || 'PDF'] || FileText;
          return (
            <Card key={e.id} className="hover:shadow-md transition-shadow">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                      <Icon className="h-5 w-5 text-primary" />
                    </div>
                    <div><CardTitle className="text-base">{e.title}</CardTitle><CardDescription className="text-xs">{e.criterion_section}</CardDescription></div>
                  </div>
                  <Badge variant={e.verification_status === 'verified' ? 'success' : e.verification_status === 'rejected' ? 'destructive' : 'warning'} className="capitalize">{e.verification_status}</Badge>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-3">{e.description ?? '-'}</p>
                <div className="space-y-1 text-xs text-muted-foreground">
                  <div>Type: {e.evidence_type} | File: {e.file_name ?? '-'}</div>
                  <div>Academic Year: {e.academic_year ?? '-'}</div>
                  {e.verified_by && <div>Verified by: {e.verified_by}</div>}
                </div>
                {e.verification_status === 'pending' && (
                  <div className="flex gap-2 mt-3">
                    <Button size="sm" variant="default" onClick={() => handleVerify(e.id, 'verified')}><CheckCircle2 className="mr-1 h-3 w-3" />Verify</Button>
                    <Button size="sm" variant="destructive" onClick={() => handleVerify(e.id, 'rejected')}><AlertCircle className="mr-1 h-3 w-3" />Reject</Button>
                  </div>
                )}
                <Button variant="ghost" size="sm" className="mt-2 text-destructive" onClick={() => { deleteEvidence(e.id).then(load); toast({ title: 'Evidence deleted' }); }}><Trash2 className="mr-1 h-3 w-3" />Delete</Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
      {evidence.length === 0 && <div className="py-10 text-center text-muted-foreground">No evidence documents</div>}

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Add Evidence</DialogTitle></DialogHeader>
          <div className="space-y-3 py-4">
            <div className="space-y-1"><Label>Title *</Label><Input value={newEvidence.title} onChange={(e) => setNewEvidence({ ...newEvidence, title: e.target.value })} /></div>
            <div className="space-y-1"><Label>Description</Label><Textarea value={newEvidence.description} onChange={(e) => setNewEvidence({ ...newEvidence, description: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label>Type</Label><Select value={newEvidence.evidence_type} onValueChange={(v) => setNewEvidence({ ...newEvidence, evidence_type: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="PDF">PDF</SelectItem><SelectItem value="Excel">Excel</SelectItem><SelectItem value="Word">Word</SelectItem><SelectItem value="Image">Image</SelectItem></SelectContent></Select></div>
              <div className="space-y-1"><Label>File Name</Label><Input value={newEvidence.file_name} onChange={(e) => setNewEvidence({ ...newEvidence, file_name: e.target.value })} /></div>
            </div>
            <div className="space-y-1"><Label>Criterion Section</Label><Select value={newEvidence.criterion_section} onValueChange={(v) => setNewEvidence({ ...newEvidence, criterion_section: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>
              <SelectItem value="4.1 Student Strength">4.1 Student Strength</SelectItem>
              <SelectItem value="4.2 Academic Performance">4.2 Academic Performance</SelectItem>
              <SelectItem value="4.3 Placement">4.3 Placement</SelectItem>
              <SelectItem value="4.3 Higher Studies">4.3 Higher Studies</SelectItem>
              <SelectItem value="4.4 Achievements">4.4 Achievements</SelectItem>
              <SelectItem value="4.5 Mentoring">4.5 Mentoring</SelectItem>
            </SelectContent></Select></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button><Button onClick={handleAdd}>Add</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ===================== REPORTS TAB =====================
function ReportsTab() {
  const [analytics, setAnalytics] = useState<C4Analytics | null>(null);
  const [students, setStudents] = useState<C4Student[]>([]);
  const [placements, setPlacements] = useState<(C4Placement & { student?: C4Student })[]>([]);
  const [achievements, setAchievements] = useState<(C4Achievement & { student?: C4Student })[]>([]);
  const [nbaScore, setNbaScore] = useState<NBAScore | null>(null);
  const [batchMetrics, setBatchMetrics] = useState<C4BatchMetrics[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    async function load() {
      try {
        const [s, p, h, e, a, m, r, ev, pa, bm] = await Promise.all([
          fetchStudents(), fetchPlacements(), fetchHigherStudies(), fetchEntrepreneurship(),
          fetchAchievements(), fetchMentorAllocations(), fetchRemedialInterventions(), fetchEvidence(),
          fetchProfessionalActivities(), fetchBatchMetrics(),
        ]);
        setStudents(s); setPlacements(p); setAchievements(a); setBatchMetrics(bm);
        setAnalytics(computeAnalytics(s, p, h, e, a, m, r, ev));
        setNbaScore(computeNBAScore(s, p, h, e, [], pa, bm));
      } catch (err) { console.error(err); } finally { setLoading(false); }
    }
    load();
  }, []);

  if (loading) return <div className="flex items-center justify-center py-20 text-muted-foreground">Loading report data...</div>;
  if (!analytics || !nbaScore) return <div className="text-center py-20 text-muted-foreground">Failed to load data</div>;

  const handleExportExcel = () => {
    const wb = XLSX.utils.book_new();

    // Summary sheet
    const summary = [
      { Metric: 'Total Students', Value: analytics.totalStudents },
      { Metric: 'Active Students', Value: analytics.activeStudents },
      { Metric: 'Completed Students', Value: analytics.completedStudents },
      { Metric: 'Pass Percentage', Value: `${analytics.passPercentage.toFixed(1)}%` },
      { Metric: 'Average CGPA', Value: analytics.averageCGPA.toFixed(2) },
      { Metric: 'Backlog Percentage', Value: `${analytics.backlogPercentage.toFixed(1)}%` },
      { Metric: 'Placement Percentage', Value: `${analytics.placementPercentage.toFixed(1)}%` },
      { Metric: 'Higher Studies Percentage', Value: `${analytics.higherStudiesPercentage.toFixed(1)}%` },
      { Metric: 'Total Placements', Value: analytics.totalPlacements },
      { Metric: 'Total Higher Studies', Value: analytics.totalHigherStudies },
      { Metric: 'Total Entrepreneurship', Value: analytics.totalEntrepreneurship },
      { Metric: 'Total Achievements', Value: analytics.totalAchievements },
      { Metric: 'Weak Students', Value: analytics.weakStudentsCount },
      { Metric: 'Active Mentorships', Value: analytics.mentoringActiveCount },
      { Metric: 'Evidence Pending', Value: analytics.evidencePending },
      { Metric: 'Evidence Verified', Value: analytics.evidenceVerified },
      { Metric: 'NBA Criterion 4 Score', Value: `${nbaScore.totalEarned.toFixed(1)} / ${nbaScore.totalMax}` },
      { Metric: 'NBA Progress', Value: `${nbaScore.overallPercentage.toFixed(1)}%` },
      ...nbaScore.subScores.map((s) => ({ Metric: `${s.key} ${s.title}`, Value: `${s.earnedMarks.toFixed(1)} / ${s.maxMarks}` })),
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summary), 'NBA Scorecard');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(batchMetrics), 'Batch Metrics');

    // Students sheet
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(students.map((s) => ({
      USN: s.usn, Name: s.name, Department: s.department, Batch: s.batch_year,
      Semester: s.current_semester, CGPA: s.cgpa, Backlogs: s.backlogs, Status: s.status,
    }))), 'Students');

    // Placements sheet
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(placements.map((p) => ({
      Student: p.student?.name, USN: p.student?.usn, Company: p.company_name,
      Designation: p.designation, Package: p.package_lpa, Type: p.placement_type,
      Year: p.academic_year, Status: p.status,
    }))), 'Placements');

    // Achievements sheet
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(achievements.map((a) => ({
      Student: a.student?.name, USN: a.student?.usn, Type: a.achievement_type,
      Title: a.title, Level: a.level, Outcome: a.outcome, Year: a.academic_year,
    }))), 'Achievements');

    XLSX.writeFile(wb, 'criterion4_report.xlsx');
    toast({ title: 'Report exported', description: 'Excel report downloaded successfully' });
  };

  const reportSections = nbaScore.subScores.map((s) => ({
    key: s.key,
    title: s.title,
    desc: s.description,
    status: s.status === 'complete' ? 'Complete' : s.status === 'partial' ? 'Partial' : 'Incomplete',
  }));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold">NBA Criterion 4 Report</h2>
          <p className="text-sm text-muted-foreground">Auto-generated report with all sub-criteria data</p>
        </div>
        <Button onClick={handleExportExcel}><Download className="mr-2 h-4 w-4" />Export Excel Report</Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>NBA Criterion 4 Scorecard</CardTitle>
          <CardDescription>Official Students&apos; Performance evaluation: {nbaScore.totalEarned.toFixed(1)} / {nbaScore.totalMax} marks</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'Total Score', value: `${nbaScore.totalEarned.toFixed(1)} / ${nbaScore.totalMax}` },
              { label: 'Progress', value: `${nbaScore.overallPercentage.toFixed(1)}%` },
              ...nbaScore.subScores.slice(0, 2).map((s) => ({ label: `${s.key} ${s.title}`, value: `${s.earnedMarks.toFixed(1)} / ${s.maxMarks}` })),
              ...nbaScore.subScores.slice(2, 4).map((s) => ({ label: `${s.key} ${s.title}`, value: `${s.earnedMarks.toFixed(1)} / ${s.maxMarks}` })),
              ...nbaScore.subScores.slice(4).map((s) => ({ label: `${s.key} ${s.title}`, value: `${s.earnedMarks.toFixed(1)} / ${s.maxMarks}` })),
            ].map((m, i) => (
              <div key={i} className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">{m.label}</p>
                <p className="text-2xl font-bold mt-1">{m.value}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Report Sections</CardTitle></CardHeader>
        <CardContent className="p-0">
          <div className="divide-y">
            {reportSections.map((s) => (
              <div key={s.key} className="flex items-center justify-between p-4 hover:bg-muted/50">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                    <FileText className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <div className="font-medium">{s.key} {s.title}</div>
                    <div className="text-sm text-muted-foreground">{s.desc}</div>
                  </div>
                </div>
                <Badge variant={s.status === 'Complete' ? 'success' : s.status === 'Partial' ? 'warning' : 'secondary'}>{s.status}</Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>NBA Criterion 4 Tables Preview</CardTitle><CardDescription>Tables ready for inclusion in the Self-Assessment Report</CardDescription></CardHeader>
        <CardContent className="space-y-6">
          {/* Table 1: Student Strength */}
          <div>
            <h4 className="font-semibold mb-2">Table 4.1: Student Strength by Batch</h4>
            <Table>
              <TableHeader><TableRow><TableHead>Batch</TableHead><TableHead>Number of Students</TableHead></TableRow></TableHeader>
              <TableBody>
                {analytics.batchDistribution.map((b) => (
                  <TableRow key={b.batch}><TableCell>{b.batch}</TableCell><TableCell>{b.count}</TableCell></TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Table 2: Placement Trend */}
          <div>
            <h4 className="font-semibold mb-2">Table 4.3: Placement Trends (3-Year)</h4>
            <Table>
              <TableHeader><TableRow><TableHead>Academic Year</TableHead><TableHead>Students Placed</TableHead><TableHead>Avg Package (LPA)</TableHead></TableRow></TableHeader>
              <TableBody>
                {analytics.placementTrend.map((p) => (
                  <TableRow key={p.year}><TableCell>{p.year}</TableCell><TableCell>{p.placed}</TableCell><TableCell>{p.avgPackage.toFixed(1)}</TableCell></TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Table 3: CGPA Distribution */}
          <div>
            <h4 className="font-semibold mb-2">Table 4.2: CGPA Distribution</h4>
            <Table>
              <TableHeader><TableRow><TableHead>CGPA Range</TableHead><TableHead>Number of Students</TableHead></TableRow></TableHeader>
              <TableBody>
                {analytics.cgpaDistribution.map((c) => (
                  <TableRow key={c.range}><TableCell>{c.range}</TableCell><TableCell>{c.count}</TableCell></TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Table 4: Achievement Summary */}
          <div>
            <h4 className="font-semibold mb-2">Table 4.4: Achievements Summary</h4>
            <Table>
              <TableHeader><TableRow><TableHead>Achievement Type</TableHead><TableHead>Count</TableHead></TableRow></TableHeader>
              <TableBody>
                {analytics.achievementByType.map((a) => (
                  <TableRow key={a.type}><TableCell className="capitalize">{a.type.replace('_', ' ')}</TableCell><TableCell>{a.count}</TableCell></TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
