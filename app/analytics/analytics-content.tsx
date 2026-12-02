'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  ResponsiveContainer,
  Legend,
  ComposedChart,
} from 'recharts';
import {
  TrendingUp,
  TrendingDown,
  Users,
  GraduationCap,
  Building,
  Award,
  BookOpen,
  Briefcase,
  Calendar,
  Download,
  BarChart3,
  Target,
  ArrowUpRight,
  ArrowDownRight,
  Upload,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { getStorageData } from '@/lib/storage';

const chartConfig = {
  placed: { label: 'Placed', color: 'hsl(var(--primary))' },
  total: { label: 'Total', color: 'hsl(var(--muted-foreground))' },
  journals: { label: 'Journals', color: 'hsl(var(--primary))' },
  conferences: { label: 'Conferences', color: 'hsl(var(--success))' },
  citations: { label: 'Citations', color: 'hsl(var(--warning))' },
} as const;

const COLORS = [
  'hsl(var(--primary))',
  'hsl(var(--success))',
  'hsl(var(--warning))',
  'hsl(var(--chart-4))',
  'hsl(var(--chart-5))',
];

export function AnalyticsContent() {
  const [selectedYear, setSelectedYear] = useState('2024');
  const [selectedDepartment, setSelectedDepartment] = useState('all');

  const faculty = getStorageData<any>('faculty', []);
  const students = getStorageData<any>('students_portal', []);
  const c4Students = getStorageData<any>('c4_students', []);
  const allStudents = students.length > 0 ? students : c4Students;
  const placements = getStorageData<any>('c4_placements', []);
  const batchMetrics = getStorageData<any>('c4_batch_metrics', []);
  const documents = getStorageData<any>('document_files', []);
  const marks = getStorageData<any>('students_marks', []);
  const pos = getStorageData<any>('nba_obe_pos', []);

  const hasData = faculty.length > 0 || allStudents.length > 0 || placements.length > 0 || documents.length > 0;

  // Real KPI calculations
  const totalStudentsCount = allStudents.length;
  const placedCount = placements.length;
  const placementRate = totalStudentsCount > 0 ? Math.round((placedCount / totalStudentsCount) * 100) : 0;
  
  const totalPublications = faculty.reduce((acc: number, f: any) => acc + (Number(f.publications) || 0), 0);
  
  const packagesList = placements.map((p: any) => Number(p.package) || Number(p.salary) || 0).filter((v: number) => v > 0);
  const avgPackage = packagesList.length > 0
    ? (packagesList.reduce((acc: number, v: number) => acc + v, 0) / packagesList.length).toFixed(1)
    : '--';

  const attainedPos = pos.filter((p: any) => typeof p.currentAttainment === 'number' && p.currentAttainment > 0);
  const avgPoAttainment = attainedPos.length > 0
    ? Math.round(attainedPos.reduce((acc: number, p: any) => acc + p.currentAttainment, 0) / attainedPos.length)
    : null;

  // Real Top Recruiters
  const recruiterMap: Record<string, number> = {};
  placements.forEach((p: any) => {
    const comp = p.company || p.companyName || 'Other';
    recruiterMap[comp] = (recruiterMap[comp] || 0) + 1;
  });
  const topRecruiters = Object.entries(recruiterMap)
    .map(([company, count]) => ({ company, count, avgPackage: 6 }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  // Real Criteria Progress from actual documents
  const criteriaList = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8', 'C9', 'C10'];
  const accreditationReadiness = criteriaList.map((crit) => {
    const docs = documents.filter((d: any) => d.criterion === crit);
    const count = docs.length;
    const verified = docs.filter((d: any) => d.status === 'verified').length;
    const score = count > 0 ? Math.min(100, Math.round((verified / count) * 100)) : 0;
    return {
      criterion: crit,
      current: score,
      target: 100,
      gap: 100 - score,
    };
  });

  const kpiCards = [
    {
      title: 'Placement Rate',
      value: totalStudentsCount > 0 ? `${placementRate}%` : '--',
      subtitle: totalStudentsCount > 0 ? `${placedCount} / ${totalStudentsCount} placed` : 'Pending student data',
      icon: Briefcase,
      color: 'text-success',
    },
    {
      title: 'Avg. Package (LPA)',
      value: avgPackage !== '--' ? `${avgPackage} LPA` : '--',
      subtitle: packagesList.length > 0 ? 'Verified offers' : 'Awaiting placement records',
      icon: Award,
      color: 'text-primary',
    },
    {
      title: 'Faculty Publications',
      value: totalPublications.toString(),
      subtitle: faculty.length > 0 ? `From ${faculty.length} faculty profiles` : 'Pending faculty dataset',
      icon: BookOpen,
      color: 'text-success',
    },
    {
      title: 'Avg. PO Attainment',
      value: avgPoAttainment !== null ? `${avgPoAttainment}%` : '--',
      subtitle: avgPoAttainment !== null ? 'Computed from marks' : 'Awaiting assessment marks',
      icon: Target,
      color: 'text-warning',
    },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Analytics & BI</h1>
          <p className="text-muted-foreground">
            Authentic institutional metrics and data-driven accreditation intelligence
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={selectedYear} onValueChange={setSelectedYear}>
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {['2024', '2023', '2022', '2021'].map((year) => (
                <SelectItem key={year} value={year}>
                  {year}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" asChild>
            <Link href="/sar">
              <Download className="mr-2 h-4 w-4" />
              SAR Document
            </Link>
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        {kpiCards.map((kpi) => (
          <Card key={kpi.title} className="hover:shadow-md transition-shadow">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center justify-between">
                {kpi.title}
                <kpi.icon className="h-4 w-4 text-muted-foreground" />
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{kpi.value}</div>
              <p className="text-xs text-muted-foreground mt-1">{kpi.subtitle}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {!hasData ? (
        <Card className="border-dashed my-6">
          <CardContent className="flex flex-col items-center justify-center py-20 text-center text-muted-foreground">
            <BarChart3 className="h-16 w-16 mb-4 text-muted-foreground/30" />
            <h3 className="text-lg font-semibold text-foreground mb-1">No Analytics Data Available Yet</h3>
            <p className="text-sm max-w-md mb-6 text-muted-foreground">
              Analytics and business intelligence dashboards are calculated exclusively from authentic institutional datasets. Import faculty, student, marks, or placement records to generate live visualizations.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Button variant="default" asChild>
                <Link href="/import">
                  <Upload className="mr-2 h-4 w-4" />
                  Import Institutional Datasets
                </Link>
              </Button>
              <Button variant="outline" asChild>
                <Link href="/onboarding">
                  <Calendar className="mr-2 h-4 w-4" />
                  View Onboarding Checklist
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        /* Main Content Tabs */
        <Tabs defaultValue="accreditation">
          <TabsList>
            <TabsTrigger value="accreditation">Criterion Readiness</TabsTrigger>
            <TabsTrigger value="placement">Placement Analytics</TabsTrigger>
            <TabsTrigger value="publications">Faculty Research</TabsTrigger>
          </TabsList>

          <TabsContent value="accreditation" className="space-y-4 mt-4">
            <div className="grid gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Criterion Evidence Readiness</CardTitle>
                  <CardDescription>
                    Percentage of uploaded and verified evidence per NBA Criterion
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={accreditationReadiness}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                      <XAxis dataKey="criterion" />
                      <YAxis domain={[0, 100]} />
                      <ChartTooltip />
                      <Bar dataKey="current" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} name="Verified %" />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Accreditation Progress Radar</CardTitle>
                  <CardDescription>
                    Composite readiness distribution across all 10 criteria
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <RadarChart cx="50%" cy="50%" outerRadius="75%" data={accreditationReadiness}>
                      <PolarGrid stroke="hsl(var(--border))" />
                      <PolarAngleAxis dataKey="criterion" className="text-xs" />
                      <PolarRadiusAxis angle={30} domain={[0, 100]} />
                      <Radar
                        name="Readiness"
                        dataKey="current"
                        stroke="hsl(var(--primary))"
                        fill="hsl(var(--primary))"
                        fillOpacity={0.3}
                      />
                    </RadarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="placement" className="space-y-4 mt-4">
            <div className="grid gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Top Recruiters by Placed Students</CardTitle>
                  <CardDescription>
                    Derived strictly from authentic student placement logs
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {topRecruiters.length === 0 ? (
                    <div className="text-center py-12 text-sm text-muted-foreground">
                      No company placement entries recorded yet.
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {topRecruiters.map((recruiter) => (
                        <div key={recruiter.company} className="flex items-center justify-between border-b pb-2">
                          <span className="font-medium text-sm">{recruiter.company}</span>
                          <Badge variant="secondary">{recruiter.count} Students</Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Placement Summary</CardTitle>
                  <CardDescription>Criterion 4.4 Verified Metrics</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex justify-between items-center py-2 border-b text-sm">
                    <span className="text-muted-foreground">Total Enrolled Batch</span>
                    <span className="font-bold">{totalStudentsCount}</span>
                  </div>
                  <div className="flex justify-between items-center py-2 border-b text-sm">
                    <span className="text-muted-foreground">Students Placed in Companies</span>
                    <span className="font-bold text-success">{placedCount}</span>
                  </div>
                  <div className="flex justify-between items-center py-2 border-b text-sm">
                    <span className="text-muted-foreground">Placement Index</span>
                    <span className="font-bold text-primary">{placementRate}%</span>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="publications" className="space-y-4 mt-4">
            <Card>
              <CardHeader>
                <CardTitle>Faculty Research Profile</CardTitle>
                <CardDescription>Criterion 5 Faculty Contributions</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex justify-between py-2 border-b text-sm">
                  <span className="text-muted-foreground">Total Verified Publications</span>
                  <span className="font-bold text-lg">{totalPublications}</span>
                </div>
                <div className="flex justify-between py-2 border-b text-sm">
                  <span className="text-muted-foreground">Faculty Members with Publications</span>
                  <span className="font-bold">{faculty.filter((f: any) => (Number(f.publications) || 0) > 0).length} of {faculty.length}</span>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
