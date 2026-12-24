'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  FileCheck,
  Upload,
  Eye,
  CheckCircle2,
  AlertCircle,
  Clock,
  FileText,
  Users,
  Building,
  TrendingUp,
  ArrowRight,
  Plus,
  Table as TableIcon,
  ShieldCheck,
  GraduationCap,
  FlaskConical,
  BookOpen,
  Target,
  FileSpreadsheet,
} from 'lucide-react';
import { CourseArticulationMatrix } from '@/components/course-articulation-matrix';
import { ProofAttachmentModal } from '@/components/proof-attachment-modal';
import { Criterion3VTUCurriculum } from '@/components/criterion3-vtu-curriculum';
import { useAuth } from '@/lib/auth-context';
import { getDashboardStats } from '@/lib/dashboard-data';
import { aggregateNBAScore } from '@/lib/nba-math-engine';
import {
  GAPC_V4_TIER_II_CONFIG,
  getFrameworkCriteria,
  getFrameworkTotalMarks,
} from '@/lib/framework/gapc-v4-tier2';
import { getStorageData } from '@/lib/storage';
import {
  getAllCriterionApprovals,
  CriterionNo,
} from '@/lib/criterion-approvals';
import { CriterionApprovalPanel } from '@/components/criterion-approval-panel';

export type CriterionStatusType = 'approved' | 'needs_verification' | 'draft' | 'rejected' | 'incomplete';

export interface Criterion {
  id: string;
  number: number;
  name: string;
  description: string;
  weightagePercent: number;
  maxMarks: number;
  claimedMarks: number;
  completion: number;
  status: CriterionStatusType;
  evidenceCount: number;
  evidenceRequired: number;
  routeHref?: string;
  subCriteria?: { number: string; name: string; maxMarks: number; claimedMarks: number; completion: number }[];
}

export const criteriaData1000: Criterion[] = (() => {
  const totalMarks = getFrameworkTotalMarks(GAPC_V4_TIER_II_CONFIG);
  return getFrameworkCriteria(GAPC_V4_TIER_II_CONFIG).map((def) => ({
    id: String(def.number),
    number: def.number,
    name: def.title,
    description: def.description,
    weightagePercent: Number(((def.maxMarks / totalMarks) * 100).toFixed(1)),
    maxMarks: def.maxMarks,
    claimedMarks: 0,
    completion: 0,
    status: 'incomplete' as const,
    evidenceCount: 0,
    evidenceRequired: def.evidenceRequired,
    routeHref: def.route,
    subCriteria: def.subCriteria.map((sc) => ({
      number: sc.number,
      name: sc.name,
      maxMarks: sc.maxMarks,
      claimedMarks: 0,
      completion: 0,
    })),
  }));
})();

export function CriteriaContent() {
  const { profile } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [criteriaList, setCriteriaList] = useState<Criterion[]>(criteriaData1000);

  useEffect(() => {
    async function hydrateLiveScores() {
      try {
        const instId = profile?.college_id || undefined;
        const [stats, approvals] = await Promise.all([
          getDashboardStats(instId),
          getAllCriterionApprovals('2025-26', instId),
        ]);
        const proofDocs = getStorageData<any>('proof_documents', [], instId);
        const facultyDocs = getStorageData<any>('faculty_documents', [], instId);

        setCriteriaList(
          criteriaData1000.map((c) => {
            const earned = Math.min(c.maxMarks, Number(stats.criterion_scores[String(c.number)] || 0));
            const ratio = c.maxMarks > 0 ? earned / c.maxMarks : 0;
            const completion = Math.round(ratio * 100);

            const code = `C${c.number}`;
            const attachedProofs =
              proofDocs.filter((p) => Number(p.criterionNo) === c.number).length +
              facultyDocs.filter((d) => Array.isArray(d.reusable_criteria) && d.reusable_criteria.includes(code)).length;

            const officialApproval = approvals[c.number as CriterionNo];
            let status: CriterionStatusType = 'incomplete';
            if (officialApproval && officialApproval.status !== 'incomplete') {
              status = officialApproval.status;
            } else if (completion >= 80 && attachedProofs > 0) {
              status = 'needs_verification';
            } else if (earned > 0 || attachedProofs > 0) {
              status = 'draft';
            }

            return {
              ...c,
              claimedMarks: earned,
              completion,
              status,
              evidenceCount: attachedProofs,
              subCriteria: c.subCriteria?.map((sub) => ({
                ...sub,
                claimedMarks: Number((sub.maxMarks * ratio).toFixed(1)),
                completion,
              })),
            };
          })
        );
      } catch (err) {
        console.warn('Unable to compute live criteria scores:', err);
      }
    }
    hydrateLiveScores();
  }, [profile?.college_id]);

  const totalMaxMarks = criteriaList.reduce((acc, c) => acc + c.maxMarks, 0); // 1000
  const totalClaimedMarks = Number(criteriaList.reduce((acc, c) => acc + c.claimedMarks, 0).toFixed(1));
  const overallPercentage = totalMaxMarks > 0 ? ((totalClaimedMarks / totalMaxMarks) * 100).toFixed(1) : '0.0';
  const aggregate = aggregateNBAScore({
    c1_curriculum: criteriaList[0]?.claimedMarks,
    c2_teaching_learning: criteriaList[1]?.claimedMarks,
    c3_assessment_attainment: criteriaList[2]?.claimedMarks,
    c4_student_performance: criteriaList[3]?.claimedMarks,
    c5_faculty_information: criteriaList[4]?.claimedMarks,
    c6_faculty_contributions: criteriaList[5]?.claimedMarks,
    c7_facilities_support: criteriaList[6]?.claimedMarks,
    c8_continuous_improvement: criteriaList[7]?.claimedMarks,
    c9_support_governance: criteriaList[8]?.claimedMarks,
  });

  const approvedCount = criteriaList.filter((c) => c.status === 'approved').length;
  const needsVerifCount = criteriaList.filter((c) => c.status === 'needs_verification').length;
  const draftCount = criteriaList.filter((c) => c.status === 'draft').length;
  const incompleteCount = criteriaList.filter((c) => c.status === 'incomplete').length;

  const filteredCriteria = criteriaList.filter((c) => {
    if (filterStatus === 'all') return true;
    return c.status === filterStatus;
  });

  const getStatusBadge = (status: CriterionStatusType) => {
    switch (status) {
      case 'approved':
        return (
          <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30">
            <CheckCircle2 className="h-3 w-3 mr-1" />
            Approved
          </Badge>
        );
      case 'needs_verification':
        return (
          <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30">
            <Clock className="h-3 w-3 mr-1" />
            Needs Verification
          </Badge>
        );
      case 'draft':
        return (
          <Badge className="bg-blue-500/15 text-blue-700 dark:text-blue-400 border-blue-500/30">
            <Clock className="h-3 w-3 mr-1" />
            Draft
          </Badge>
        );
      case 'rejected':
        return (
          <Badge className="bg-rose-500/15 text-rose-700 dark:text-rose-400 border-rose-500/30">
            <Clock className="h-3 w-3 mr-1" />
            Returned / Rejected
          </Badge>
        );
      case 'incomplete':
        return (
          <Badge className="bg-slate-500/15 text-slate-700 dark:text-slate-400 border-slate-500/30">
            <AlertCircle className="h-3 w-3 mr-1" />
            Incomplete
          </Badge>
        );
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-3xl font-bold tracking-tight">NBA Criteria Compliance</h1>
            <Badge variant="outline" className="text-xs bg-primary/10 text-primary border-primary/20">
              UG-EG Tier-II V4.0 (1000-Point Model)
            </Badge>
          </div>
          <p className="text-muted-foreground text-sm mt-1">
            Real-time compliance, mark tallying, and supporting proof verification across all 9 NBA GAPC V4.0 criteria (C1–C9).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link href="/sar">
            <Button className="gap-2">
              <FileSpreadsheet className="h-4 w-4" />
              Generate Official SAR
            </Button>
          </Link>
        </div>
      </div>

      {/* High-Level 1000-Point Scorecard Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-primary/20 bg-primary/5">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-primary">
              Composite Score (1000 Marks)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline justify-between">
              <span className="text-3xl font-extrabold text-foreground">{totalClaimedMarks}</span>
              <span className="text-sm font-semibold text-muted-foreground">/ 1000 Marks</span>
            </div>
            <Progress value={Number(overallPercentage)} className="mt-3 h-2" />
            <div className="flex items-center justify-between text-xs text-muted-foreground mt-2">
              <span>Readiness: {overallPercentage}%</span>
              <span
                className={`font-semibold ${
                  aggregate.readinessEstimate === 'Strong Readiness (Est. 6-Year Band)'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : aggregate.readinessEstimate === 'Moderate Readiness (Est. 3-Year Band)'
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-muted-foreground'
                }`}
              >
                {aggregate.readinessEstimate}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Approved Criteria
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-emerald-600 dark:text-emerald-400">
              {approvedCount} <span className="text-sm font-normal text-muted-foreground">/ 9</span>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Passed IQAC &amp; Coordinator verification
            </p>
            <div className="flex gap-1.5 mt-3">
              <Badge variant="outline" className="text-[10px] bg-emerald-500/10 text-emerald-600">
                {criteriaList.filter((c) => c.status === 'approved').map((c) => `C${c.number}`).join(', ') || 'None yet'}
              </Badge>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Needs Verification
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-amber-600 dark:text-amber-400">
              {needsVerifCount} <span className="text-sm font-normal text-muted-foreground">criteria</span>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Awaiting auditor or chair sign-off
            </p>
            <div className="flex gap-1.5 mt-3">
              <Badge variant="outline" className="text-[10px] bg-amber-500/10 text-amber-600">
                {criteriaList.filter((c) => c.status === 'needs_verification').map((c) => `C${c.number}`).join(', ') || 'None pending'}
              </Badge>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Proofs Attached
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-foreground">
              {criteriaList.reduce((acc, c) => acc + c.evidenceCount, 0)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Audit-linked supporting documents
            </p>
            <div className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 mt-3 font-medium">
              <ShieldCheck className="h-3.5 w-3.5" />
              {criteriaList.some((c) => c.evidenceCount > 0) ? 'Digital evidence linked' : 'Upload proofs to verify'}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <TabsList>
            <TabsTrigger value="overview" className="gap-2">
              <FileCheck className="h-4 w-4" />
              Criteria Breakdown (1000 Marks)
            </TabsTrigger>
            <TabsTrigger value="matrix" className="gap-2">
              <TableIcon className="h-4 w-4 text-primary" />
              Table 1.4.2.1: Articulation Matrix
            </TabsTrigger>
          </TabsList>

          {activeTab === 'overview' && (
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-muted-foreground mr-1">Filter Status:</span>
              <Button
                variant={filterStatus === 'all' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setFilterStatus('all')}
                className="h-7 text-xs"
              >
                All (9)
              </Button>
              <Button
                variant={filterStatus === 'approved' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setFilterStatus('approved')}
                className="h-7 text-xs"
              >
                Approved ({approvedCount})
              </Button>
              <Button
                variant={filterStatus === 'needs_verification' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setFilterStatus('needs_verification')}
                className="h-7 text-xs"
              >
                Pending ({needsVerifCount})
              </Button>
              <Button
                variant={filterStatus === 'draft' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setFilterStatus('draft')}
                className="h-7 text-xs"
              >
                Draft ({draftCount})
              </Button>
            </div>
          )}
        </div>

        {/* Tab 1: Overview Accordion */}
        <TabsContent value="overview" className="mt-4">
          <Accordion type="single" collapsible className="space-y-4">
            {filteredCriteria.map((c) => (
              <AccordionItem
                key={c.id}
                value={c.id}
                className="rounded-xl border bg-card/60 backdrop-blur-sm overflow-hidden transition-all hover:border-primary/30"
              >
                <AccordionTrigger className="px-6 py-4 hover:no-underline">
                  <div className="flex flex-1 items-center gap-4 text-left">
                    <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary font-bold text-sm shrink-0">
                      C{c.number}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-foreground text-sm truncate">
                          Criterion {c.number}: {c.name}
                        </span>
                        {getStatusBadge(c.status)}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">
                        {c.description}
                      </p>
                    </div>

                    <div className="hidden sm:flex items-center gap-6 px-4 shrink-0 text-right">
                      <div>
                        <div className="text-[10px] text-muted-foreground uppercase font-semibold">Weightage</div>
                        <div className="text-xs font-bold text-foreground">{c.weightagePercent}%</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-muted-foreground uppercase font-semibold">Marks Claimed</div>
                        <div className="text-xs font-extrabold text-primary">
                          {c.claimedMarks} / {c.maxMarks}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-muted-foreground uppercase font-semibold">Proofs</div>
                        <div className="text-xs font-semibold text-foreground">
                          {c.evidenceCount} docs
                        </div>
                      </div>
                    </div>
                  </div>
                </AccordionTrigger>

                <AccordionContent className="px-6 pb-6 pt-2 border-t bg-muted/10 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-lg bg-card border">
                    <div>
                      <div className="text-xs font-bold text-foreground">Scope & Compliance Description</div>
                      <p className="text-xs text-muted-foreground mt-0.5">{c.description}</p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <ProofAttachmentModal
                        referenceId={`criterion_${c.number}`}
                        criterionNo={c.number}
                        tableReference={`Criterion ${c.number}`}
                        recordTitle={`Criterion ${c.number}: ${c.name}`}
                      />

                      {c.routeHref && (
                        <Link href={c.routeHref}>
                          <Button size="sm" className="h-8 gap-1.5 text-xs">
                            Open Module
                            <ArrowRight className="h-3 w-3" />
                          </Button>
                        </Link>
                      )}

                      {c.number === 1 && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => setActiveTab('matrix')}
                          className="h-8 gap-1.5 text-xs"
                        >
                          <TableIcon className="h-3 w-3 text-primary" />
                          Open Articulation Matrix
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Criterion-Level Approval Workflow */}
                  <CriterionApprovalPanel
                    criterionNo={c.number as CriterionNo}
                    criterionTitle={c.name}
                    currentScore={c.claimedMarks}
                    maxMarks={c.maxMarks}
                    onStatusChange={(rec) => {
                      setCriteriaList((prev) =>
                        prev.map((item) =>
                          item.number === c.number ? { ...item, status: rec.status } : item
                        )
                      );
                    }}
                  />

                  {/* Sub-Criteria Table */}
                  {c.subCriteria && c.subCriteria.length > 0 && (
                    <div className="border rounded-lg overflow-hidden bg-card text-xs">
                      <div className="p-3 bg-muted/40 font-semibold text-foreground flex items-center justify-between">
                        <span>Sub-Criteria Breakdown & Point Allocation</span>
                        <span className="text-[11px] font-normal text-muted-foreground">
                          Max: {c.maxMarks} Marks
                        </span>
                      </div>
                      <div className="divide-y">
                        {c.subCriteria.map((sub) => (
                          <div
                            key={sub.number}
                            className="p-3 flex items-center justify-between hover:bg-muted/20 transition-colors"
                          >
                            <div className="flex items-center gap-3">
                              <span className="font-mono font-bold text-primary w-8">{sub.number}</span>
                              <span className="text-foreground font-medium">{sub.name}</span>
                            </div>

                            <div className="flex items-center gap-4 text-right">
                              <span className="font-semibold text-foreground">
                                {sub.claimedMarks} / {sub.maxMarks} Marks
                              </span>
                              <Badge variant="outline" className="text-[10px] w-12 justify-center">
                                {sub.completion}%
                              </Badge>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Special Deep Dive: Criterion 3 Department-Wise VTU 2022 Scheme Subject Extraction */}
                  {c.number === 3 && <Criterion3VTUCurriculum />}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </TabsContent>

        {/* Tab 2: Course Articulation Matrix */}
        <TabsContent value="matrix" className="mt-4">
          <CourseArticulationMatrix />
        </TabsContent>
      </Tabs>
    </div>
  );
}
