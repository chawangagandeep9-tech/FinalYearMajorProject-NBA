// @ts-nocheck
'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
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
  type ChartConfig,
} from '@/components/ui/chart';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  LineChart,
  Line,
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
} from 'recharts';
import {
  TrendingUp,
  Users,
  GraduationCap,
  FileText,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  ArrowRight,
  Target,
  Sparkles,
  ShieldCheck,
  ExternalLink,
  ChevronRight,
  Layers,
  FileCheck,
  Upload,
  AlertTriangle,
  HelpCircle,
  Database,
  Building,
} from 'lucide-react';
import { DashboardStats } from '@/lib/types';
import { getDashboardStats } from '@/lib/dashboard-data';
import { aggregateNBAScore } from '@/lib/nba-math-engine';
import {
  GAPC_V4_TIER_II_CONFIG,
  getFrameworkCriteria,
  getFrameworkTotalMarks,
} from '@/lib/framework/gapc-v4-tier2';
import { checkOnboardingProgress, getImportAuditLogs, getStorageObject } from '@/lib/storage';
import { useAuth } from '@/lib/auth-context';
import { useRealtimeTable } from '@/hooks/use-realtime-table';
import { DEFAULT_INSTITUTION_PROFILE } from '@/lib/institution-defaults';

const chartConfig = {
  score: { label: 'Score', color: 'hsl(var(--primary))' },
  completion: { label: 'Completion', color: 'hsl(var(--success))' },
  faculty: { label: 'Faculty', color: 'hsl(var(--chart-1))' },
  students: { label: 'Students', color: 'hsl(var(--chart-2))' },
} satisfies ChartConfig;

interface CriterionMeta {
  id: string;
  code: string;
  title: string;
  maxMarks: number;
  route: string;
}

const CRITERIA_DEFINITIONS: CriterionMeta[] = getFrameworkCriteria(GAPC_V4_TIER_II_CONFIG).map((def) => ({
  id: String(def.number),
  code: def.code,
  title: def.title,
  maxMarks: def.maxMarks,
  route: def.route,
}));

const TOTAL_FRAMEWORK_MARKS = getFrameworkTotalMarks(GAPC_V4_TIER_II_CONFIG);

function buildEmptyPreviewStats(): DashboardStats {
  const criterionScores: Record<string, number> = {};
  for (const def of CRITERIA_DEFINITIONS) {
    criterionScores[def.id] = 0;
  }
  return {
    accreditation_readiness: 0,
    criteria_completion: 0,
    pending_actions: 0,
    faculty_count: 0,
    student_count: 0,
    placements_count: 0,
    documents_uploaded: 0,
    publications_count: 0,
    criterion_scores: criterionScores,
    monthly_trend: [],
    department_comparison: [],
    attainment_summary: {
      direct_attainment: 0,
      indirect_attainment: 0,
      combined_attainment: 0,
      target_threshold: 70.0,
      courses_assessed: 0,
      courses_attained: 0,
    },
    database_errors: [],
    data_source: 'empty',
  };
}

export function DashboardContent({ previewMode = false }: { previewMode?: boolean }) {
  const { profile, loading: authLoading } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedDepartment, setSelectedDepartment] = useState('all');
  const [onboarding, setOnboarding] = useState(() => checkOnboardingProgress());
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [collegeProfile, setCollegeProfile] = useState<any>(null);

  const loadDashboardData = useCallback(async () => {
    if (previewMode && !profile) {
      setStats(buildEmptyPreviewStats());
      setOnboarding(checkOnboardingProgress());
      setAuditLogs([]);
      setCollegeProfile(null);
      setLoading(false);
      return;
    }
    try {
      const data = await getDashboardStats(profile?.college_id || undefined);
      setStats(data);
      setOnboarding(checkOnboardingProgress());
      setAuditLogs(getImportAuditLogs().slice(0, 5));
      setCollegeProfile(getStorageObject('college_profile', null));
    } catch (error) {
      console.error('Failed to fetch authentic dashboard stats:', error);
    } finally {
      setLoading(false);
    }
  }, [profile, previewMode]);

  useEffect(() => {
    if (authLoading) return;
    loadDashboardData();
  }, [authLoading, loadDashboardData]);

  // Live refresh when any core institutional table changes in Supabase Realtime
  useRealtimeTable({
    tables: [
      'faculty_master',
      'c4_students',
      'evidence_repository',
      'criterion_approvals',
      'c5_faculty_metrics',
      'central_sync_logs',
    ],
    collegeId: profile?.college_id || undefined,
    enabled: Boolean(profile?.college_id),
    onChange: () => {
      loadDashboardData();
    },
  });

  if (loading) {
    return <DashboardSkeleton />;
  }

  if (!stats) {
    return (
      <div className="p-8 text-center text-muted-foreground">
        <AlertTriangle className="h-8 w-8 mx-auto mb-2 text-destructive" />
        <h2 className="text-lg font-semibold text-foreground">Database Connection Error</h2>
        <p className="text-sm mt-1">Unable to load authentic institutional records. Please verify database connectivity.</p>
        <Button className="mt-4" onClick={() => window.location.reload()}>
          Retry
        </Button>
      </div>
    );
  }

  // Calculate master aggregate score strictly from authentic database records (C1–C9, 1000 Marks)
  const nbaAggregation = aggregateNBAScore({
    c1_curriculum: stats.criterion_scores['1'] || 0,
    c2_teaching_learning: stats.criterion_scores['2'] || 0,
    c3_assessment_attainment: stats.criterion_scores['3'] || 0,
    c4_student_performance: stats.criterion_scores['4'] || 0,
    c5_faculty_information: stats.criterion_scores['5'] || 0,
    c6_faculty_contributions: stats.criterion_scores['6'] || 0,
    c7_facilities_support: stats.criterion_scores['7'] || 0,
    c8_continuous_improvement: stats.criterion_scores['8'] || 0,
    c9_support_governance: stats.criterion_scores['9'] || 0,
  });

  const radarData = CRITERIA_DEFINITIONS.map((meta) => {
    const earned = stats.criterion_scores[meta.id] || 0;
    const percentage = Number(((earned / meta.maxMarks) * 100).toFixed(1));
    return {
      criterion: meta.code,
      score: percentage,
      earned,
      max: meta.maxMarks,
      fullMark: 100,
    };
  });

  const isWorkspaceEmpty = stats.faculty_count === 0 && stats.student_count === 0 && stats.documents_uploaded === 0;

  // Real SFR calculation
  const sfrRatio =
    stats.faculty_count > 0 && stats.student_count > 0
      ? (stats.student_count / stats.faculty_count).toFixed(1)
      : 'N/A';

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between border-b pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-3xl font-bold tracking-tight">NBA SAR Dashboard</h1>
            <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/30 text-xs">
              Live Real Data
            </Badge>
          </div>
          <p className="text-muted-foreground text-sm mt-1">
            {collegeProfile?.institutionName
              ? `${collegeProfile.institutionName} • ${collegeProfile.program || 'Engineering Program'}`
              : `${DEFAULT_INSTITUTION_PROFILE.institutionName} — ${DEFAULT_INSTITUTION_PROFILE.approval} | ${DEFAULT_INSTITUTION_PROFILE.affiliation}`}
          </p>
          {!collegeProfile?.institutionName && (
            <p className="text-muted-foreground text-xs mt-0.5">
              {DEFAULT_INSTITUTION_PROFILE.address}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Link href="/import">
            <Button variant="outline" size="sm">
              <Upload className="mr-2 h-4 w-4" />
              Import Datasets
            </Button>
          </Link>
          <Link href="/onboarding">
            <Button variant="default" size="sm">
              <Layers className="mr-2 h-4 w-4" />
              Setup Guide ({onboarding.completedCount}/10)
            </Button>
          </Link>
        </div>
      </div>

      {/* ONBOARDING WARNING BANNER IF SETUP IS INCOMPLETE */}
      {!onboarding.isComplete && (
        <Alert className="bg-primary/5 border-primary/20">
          <Layers className="h-4 w-4 text-primary" />
          <AlertTitle className="text-sm font-semibold flex items-center justify-between">
            <span>Institutional Workspace Setup In Progress ({onboarding.completedCount} of 10 Completed)</span>
            <Link href="/onboarding" className="text-xs font-semibold text-primary hover:underline">
              View Guide &rarr;
            </Link>
          </AlertTitle>
          <AlertDescription className="text-xs text-muted-foreground mt-1">
            To achieve accurate NBA score calculations without missing data blocks, complete the remaining onboarding steps
            or import your institution&apos;s Excel spreadsheets.
          </AlertDescription>
        </Alert>
      )}

      {/* DATABASE ERROR ALERT (FAIL VISIBLY, NEVER MASK WITH FAKE DATA) */}
      {stats.database_errors && stats.database_errors.length > 0 && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle className="text-sm font-semibold">
            Database Read Error ({stats.database_errors.length} query failure{stats.database_errors.length > 1 ? 's' : ''})
          </AlertTitle>
          <AlertDescription className="text-xs mt-1 space-y-1">
            <p>
              Affected institutional queries failed and were not replaced with synthetic or cached fallback records:
            </p>
            <ul className="list-disc pl-4 font-mono text-[11px]">
              {stats.database_errors.slice(0, 4).map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      {/* EMPTY STATE CARD (IF 0 RECORDS LOADED) */}
      {isWorkspaceEmpty && (
        <Card className="border-2 border-dashed border-primary/30 bg-primary/[0.02] p-8 text-center shadow-sm">
          <div className="max-w-md mx-auto space-y-3">
            <div className="h-12 w-12 rounded-full bg-primary/10 text-primary flex items-center justify-center mx-auto">
              <Database className="h-6 w-6" />
            </div>
            <h2 className="text-lg font-bold text-foreground">Authentic Institutional Workspace Initialized</h2>
            <p className="text-xs text-muted-foreground leading-relaxed">
              In accordance with our strict no-demo-data policy, this workspace does not contain synthetic records or simulated statistics.
              Please import your college&apos;s faculty, student, or curriculum datasets to generate live NBA evaluation scores.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-2 pt-2">
              <Link href="/import">
                <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white">
                  <Upload className="h-4 w-4 mr-2" />
                  Import College Excel / CSV File
                </Button>
              </Link>
              <Link href="/onboarding">
                <Button variant="outline" size="sm">
                  <Layers className="h-4 w-4 mr-2" />
                  Follow 10-Step Setup Guide
                </Button>
              </Link>
            </div>
          </div>
        </Card>
      )}

      {/* MASTER 1000-POINT SCORECARD BANNER */}
      <Card className="border-2 border-primary/20 shadow-md bg-gradient-to-br from-card via-card to-primary/[0.03]">
        <CardContent className="p-6">
          <div className="grid gap-6 lg:grid-cols-12 items-center">
            {/* Primary Score & Status */}
            <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-border/80 pb-6 lg:pb-0 lg:pr-6 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <Award className="h-4 w-4 text-primary" />
                  Total Evaluated Score
                </span>
                <Badge
                  variant={
                    nbaAggregation.readinessEstimate === 'Strong Readiness (Est. 6-Year Band)'
                      ? 'success'
                      : nbaAggregation.readinessEstimate === 'Moderate Readiness (Est. 3-Year Band)'
                      ? 'secondary'
                      : 'outline'
                  }
                  className="font-medium shadow-sm"
                >
                  <Sparkles className="mr-1 h-3 w-3" />
                  {nbaAggregation.readinessEstimate}
                </Badge>
              </div>

              <div className="flex items-baseline gap-3">
                <div className="text-4xl md:text-5xl font-black text-primary tracking-tight">
                  {nbaAggregation.totalEarned}
                </div>
                <div className="text-xl font-medium text-muted-foreground">
                  / {TOTAL_FRAMEWORK_MARKS} <span className="text-sm font-normal">Marks</span>
                </div>
                <Badge variant="outline" className="ml-auto font-bold text-sm bg-background">
                  {nbaAggregation.percentage}%
                </Badge>
              </div>

              <div className="space-y-1.5 pt-1">
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Strong Readiness Benchmark ({GAPC_V4_TIER_II_CONFIG.readinessRules.strongTotalMin} / {TOTAL_FRAMEWORK_MARKS})</span>
                  <span className="font-semibold text-foreground">{nbaAggregation.percentage}%</span>
                </div>
                <Progress value={nbaAggregation.percentage} className="h-2.5" />
              </div>

              <p className="text-xs text-muted-foreground leading-relaxed pt-1">
                {nbaAggregation.disclaimer}
              </p>
            </div>

            {/* Self-Assessment Readiness Benchmarks */}
            <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-border/80 pb-6 lg:pb-0 lg:px-6 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-primary" />
                Target Readiness Benchmarks (Estimate)
              </h3>

              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between p-2 rounded-md bg-muted/50 border">
                  <div className="flex items-center gap-2">
                    <CheckCircle2
                      className={`h-4 w-4 shrink-0 ${
                        nbaAggregation.totalEarned >= GAPC_V4_TIER_II_CONFIG.readinessRules.strongTotalMin
                          ? 'text-emerald-500'
                          : 'text-muted-foreground'
                      }`}
                    />
                    <span>Composite Score &ge; {GAPC_V4_TIER_II_CONFIG.readinessRules.strongTotalMin} ({((GAPC_V4_TIER_II_CONFIG.readinessRules.strongTotalMin / TOTAL_FRAMEWORK_MARKS) * 100).toFixed(0)}%)</span>
                  </div>
                  <span className="font-mono font-semibold">{nbaAggregation.totalEarned} pts</span>
                </div>

                {nbaAggregation.qualifyingChecks.map((check) => (
                  <div key={check.code} className="flex items-center justify-between p-2 rounded-md bg-muted/50 border">
                    <div className="flex items-center gap-2">
                      <CheckCircle2
                        className={`h-4 w-4 shrink-0 ${
                          check.met ? 'text-emerald-500' : 'text-muted-foreground'
                        }`}
                      />
                      <span>{check.label}</span>
                    </div>
                    <span className="font-mono font-semibold">
                      {check.actualPercent.toFixed(1)}%
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Outcome Attainment Summary */}
            <div className="lg:col-span-4 lg:pl-6 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <Target className="h-4 w-4 text-primary" />
                  Outcome Attainment Engine
                </h3>
                <Badge variant="outline" className="text-xs">
                  Target &ge; 70%
                </Badge>
              </div>

              {stats.attainment_summary && (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="p-2.5 rounded-lg border bg-background/50">
                      <span className="text-muted-foreground block text-[11px]">Direct Attainment (80%)</span>
                      <span className="text-lg font-bold text-foreground">
                        {stats.attainment_summary.direct_attainment}%
                      </span>
                    </div>
                    <div className="p-2.5 rounded-lg border bg-background/50">
                      <span className="text-muted-foreground block text-[11px]">Indirect Attainment (20%)</span>
                      <span className="text-lg font-bold text-foreground">
                        {stats.attainment_summary.indirect_attainment}%
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between p-2 rounded-md bg-primary/5 border border-primary/20 text-xs">
                    <span className="font-medium text-foreground">Combined Attainment</span>
                    <span className="font-bold text-primary font-mono text-sm">
                      {stats.attainment_summary.combined_attainment}%
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-muted-foreground px-1">
                    <span>Assessed: {stats.attainment_summary.courses_assessed} courses</span>
                    <span className="font-medium">
                      Attained: {stats.attainment_summary.courses_attained} courses
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Real Metrics Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Faculty Strength & SFR</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div className="text-3xl font-bold">{stats.faculty_count}</div>
              <Badge variant="outline" className="font-mono text-xs">
                SFR: {sfrRatio}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground mt-1">Active full-time engineering faculty</p>
            <div className="flex items-center gap-2 mt-3">
              <Link href="/faculty" className="text-xs text-primary hover:underline flex items-center">
                Manage Directory &rarr;
              </Link>
            </div>
          </CardContent>
        </Card>

        <Card className="hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Students & Placements</CardTitle>
            <GraduationCap className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div className="text-3xl font-bold">{stats.student_count.toLocaleString()}</div>
              <Badge variant="outline" className="font-mono text-xs">
                Placed: {stats.placements_count}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground mt-1">Enrolled undergraduate students</p>
            <div className="flex items-center gap-2 mt-3">
              <Link href="/students" className="text-xs text-primary hover:underline flex items-center">
                View Student Roll &rarr;
              </Link>
            </div>
          </CardContent>
        </Card>

        <Card className="hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">SAR Criteria Progress</CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <div className="text-3xl font-bold">{stats.criteria_completion}%</div>
              <Badge variant="outline" className="text-xs">
                {stats.pending_actions} Pending
              </Badge>
            </div>
            <Progress value={stats.criteria_completion} className="mt-3" />
            <p className="mt-2 text-xs text-muted-foreground">
              Criteria evaluated from verified inputs
            </p>
          </CardContent>
        </Card>

        <Card className="hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Evidence Documents</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div className="text-3xl font-bold">{stats.documents_uploaded}</div>
              <Badge variant="secondary" className="text-xs">
                {stats.publications_count} Publications
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground mt-1">Uploaded institutional proofs</p>
            <div className="flex items-center gap-2 mt-3">
              <Link href="/documents" className="text-xs text-primary hover:underline flex items-center">
                Document Repository &rarr;
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ALL 10 CRITERIA SCORE MATRIX */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold tracking-tight">1000-Point Criteria Breakdown</h2>
            <p className="text-xs text-muted-foreground">
              Real-time earned marks out of NBA maximum scores for UG Engineering Tier-II
            </p>
          </div>
          <Link href="/criteria" className="text-xs font-medium text-primary hover:underline flex items-center">
            View Complete Matrix
            <ChevronRight className="ml-1 h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
          {CRITERIA_DEFINITIONS.map((criterion) => {
            const earned = stats.criterion_scores[criterion.id] || 0;
            const pct = Math.round((earned / criterion.maxMarks) * 100);
            const statusLabel =
              earned === 0
                ? 'Not Started'
                : earned >= criterion.maxMarks * 0.8
                ? 'Verified'
                : 'In Progress';

            return (
              <Card key={criterion.id} className="hover:shadow-md transition-all hover:border-primary/40 group">
                <CardContent className="p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <Badge variant="secondary" className="font-bold text-xs">
                      {criterion.code}
                    </Badge>
                    <Badge
                      variant={
                        statusLabel === 'Verified'
                          ? 'success'
                          : statusLabel === 'In Progress'
                          ? 'outline'
                          : 'secondary'
                      }
                      className="text-[10px] px-1.5 py-0"
                    >
                      {statusLabel}
                    </Badge>
                  </div>

                  <div>
                    <h3 className="text-xs font-semibold line-clamp-1 group-hover:text-primary transition-colors">
                      {criterion.title}
                    </h3>
                    <p className="text-[11px] text-muted-foreground truncate">
                      Max: {criterion.maxMarks} marks
                    </p>
                  </div>

                  <div className="pt-1">
                    <div className="flex items-baseline justify-between text-xs">
                      <span className="font-bold text-base text-foreground font-mono">
                        {earned}
                      </span>
                      <span className="text-muted-foreground text-xs">
                        / {criterion.maxMarks} <span className="font-semibold text-[10px]">({pct}%)</span>
                      </span>
                    </div>
                    <Progress value={pct} className="h-1.5 mt-1.5" />
                  </div>

                  <div className="pt-1 border-t border-border/50">
                    <Link
                      href={criterion.route}
                      className="text-[11px] font-medium text-primary flex items-center justify-between hover:underline"
                    >
                      <span>Open Criterion</span>
                      <ExternalLink className="h-3 w-3 opacity-70" />
                    </Link>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Visual Analytics Row */}
      <div className="grid gap-4 lg:grid-cols-7">
        {/* Radar Chart */}
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle className="text-base">9-Criteria Performance Radar</CardTitle>
            <CardDescription>
              Evaluated marks across C1 to C9 strictly calculated from verified institutional data
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={260}>
              <RadarChart cx="50%" cy="50%" outerRadius="75%" data={radarData}>
                <PolarGrid stroke="hsl(var(--border))" />
                <PolarAngleAxis dataKey="criterion" className="text-xs font-semibold" />
                <PolarRadiusAxis angle={30} domain={[0, 100]} />
                <Radar
                  name="Attainment %"
                  dataKey="score"
                  stroke="hsl(var(--primary))"
                  fill="hsl(var(--primary))"
                  fillOpacity={0.25}
                />
              </RadarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Recent Audit & Import Trail */}
        <Card className="lg:col-span-3">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base">Recent Import & Audit Logs</CardTitle>
                <CardDescription>Verified datasets saved to PostgreSQL</CardDescription>
              </div>
              <Link href="/import" className="text-xs text-primary hover:underline">
                View All
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {auditLogs.length === 0 ? (
              <div className="py-8 text-center text-muted-foreground text-xs">
                <Database className="h-6 w-6 mx-auto mb-2 opacity-40" />
                No datasets imported yet. Upload college files via the Dataset Import module.
              </div>
            ) : (
              <div className="space-y-3">
                {auditLogs.map((log) => (
                  <div key={log.id} className="p-2.5 rounded-lg border bg-muted/20 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-foreground capitalize">{log.entityType.replace('_', ' ')}</span>
                      <Badge variant="outline" className="text-[10px] bg-emerald-500/10 text-emerald-600 border-emerald-500/30">
                        {log.importedRows} rows
                      </Badge>
                    </div>
                    <div className="text-muted-foreground truncate font-mono text-[11px]">{log.fileName}</div>
                    <div className="text-[10px] text-muted-foreground flex items-center justify-between pt-1">
                      <span>By: {log.importedBy}</span>
                      <span>{new Date(log.timestamp).toLocaleDateString()}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-9 w-48" />
      </div>
      <Skeleton className="h-44 w-full" />
      <div className="grid grid-cols-4 gap-4">
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
      </div>
    </div>
  );
}
