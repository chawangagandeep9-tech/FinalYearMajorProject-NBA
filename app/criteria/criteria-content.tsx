'use client';

import { useState } from 'react';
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

export type CriterionStatusType = 'approved' | 'needs_verification' | 'draft' | 'incomplete';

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

export const criteriaData1000: Criterion[] = [
  {
    id: '1',
    number: 1,
    name: 'Vision, Mission, PEOs and Curriculum',
    description: 'Clearly stated Vision, Mission, PEOs, dissemination process, and National Credit Framework curriculum structure.',
    weightagePercent: 12,
    maxMarks: 120,
    claimedMarks: 105,
    completion: 88,
    status: 'approved',
    evidenceCount: 16,
    evidenceRequired: 16,
    subCriteria: [
      { number: '1.1', name: 'Vision and Mission Statements of Dept & Institution', maxMarks: 20, claimedMarks: 18, completion: 90 },
      { number: '1.2', name: 'Program Educational Objectives (PEOs) Formulation', maxMarks: 25, claimedMarks: 22, completion: 88 },
      { number: '1.3', name: 'Dissemination Process to Stakeholders', maxMarks: 15, claimedMarks: 13, completion: 87 },
      { number: '1.4', name: 'Curriculum Structure & NcRF (Total Hours / 30)', maxMarks: 35, claimedMarks: 31, completion: 89 },
      { number: '1.5', name: 'Table 1.4.2.1 Course Articulation Matrix', maxMarks: 25, claimedMarks: 21, completion: 84 },
    ],
  },
  {
    id: '2',
    number: 2,
    name: 'Program Outcomes (POs) and PSOs Attainment',
    description: 'Listing, correlation, and assessment of PO1–PO12 and 2–3 PSOs with direct (80%) and indirect (20%) methods.',
    weightagePercent: 10,
    maxMarks: 100,
    claimedMarks: 88,
    completion: 88,
    status: 'approved',
    evidenceCount: 14,
    evidenceRequired: 14,
    routeHref: '/obe',
    subCriteria: [
      { number: '2.1', name: 'Establishment of POs and PSOs Correlation', maxMarks: 30, claimedMarks: 27, completion: 90 },
      { number: '2.2', name: 'Assessment Tools (Direct 80% + Indirect 20%)', maxMarks: 40, claimedMarks: 35, completion: 88 },
      { number: '2.3', name: 'Evidence of Evaluation of PO/PSO Attainment', maxMarks: 30, claimedMarks: 26, completion: 87 },
    ],
  },
  {
    id: '3',
    number: 3,
    name: 'Teaching-Learning Process & Assessment',
    description: 'Adherence to academic calendar, pedagogical initiatives, ICT tools, continuous internal evaluation, and semester-end analysis.',
    weightagePercent: 12,
    maxMarks: 120,
    claimedMarks: 108,
    completion: 90,
    status: 'needs_verification',
    evidenceCount: 42,
    evidenceRequired: 45,
    routeHref: '/courses',
    subCriteria: [
      { number: '3.1', name: 'Pedagogical Initiatives & ICT Teaching Tools', maxMarks: 30, claimedMarks: 28, completion: 93 },
      { number: '3.2', name: 'Methodologies to Support Weak & Advanced Learners', maxMarks: 25, claimedMarks: 22, completion: 88 },
      { number: '3.3', name: 'Quality of Student Projects & Rubrics', maxMarks: 35, claimedMarks: 31, completion: 89 },
      { number: '3.4', name: 'Continuous Internal Evaluation (CIE) Quality', maxMarks: 30, claimedMarks: 27, completion: 90 },
    ],
  },
  {
    id: '4',
    number: 4,
    name: 'Students Performance, Placement & Progression',
    description: 'Enrolment ratio (20), success rate (15), academic performance API (30), and placement / higher studies / entrepreneurship (30).',
    weightagePercent: 12,
    maxMarks: 120,
    claimedMarks: 104,
    completion: 87,
    status: 'approved',
    evidenceCount: 52,
    evidenceRequired: 52,
    routeHref: '/criterion4',
    subCriteria: [
      { number: '4.1', name: 'Enrolment Ratio (Table 4.1.1 - 20 Marks)', maxMarks: 20, claimedMarks: 20, completion: 100 },
      { number: '4.2', name: 'Success Rate without Backlog & with Backlog (15 Marks)', maxMarks: 15, claimedMarks: 13, completion: 87 },
      { number: '4.3', name: 'Academic Performance Index API: X*(Y/Z) (30 Marks)', maxMarks: 30, claimedMarks: 24.5, completion: 82 },
      { number: '4.4', name: 'Placement, Higher Studies & Startups: P=0.3*Avg(P) (30 Marks)', maxMarks: 30, claimedMarks: 26.5, completion: 88 },
      { number: '4.5', name: 'Professional Activities, Chapters & Competitions (25 Marks)', maxMarks: 25, claimedMarks: 20, completion: 80 },
    ],
  },
  {
    id: '5',
    number: 5,
    name: 'Faculty Information, Cadre & Contributions',
    description: 'Student-Faculty Ratio SFR (30), Faculty Qualification Index FQI (25), Cadre Proportion (25), and Faculty Retention (10).',
    weightagePercent: 10,
    maxMarks: 100,
    claimedMarks: 89,
    completion: 89,
    status: 'approved',
    evidenceCount: 38,
    evidenceRequired: 38,
    routeHref: '/criterion5',
    subCriteria: [
      { number: '5.1', name: 'Student-Faculty Ratio SFR = S/TF (30 Marks)', maxMarks: 30, claimedMarks: 27.5, completion: 92 },
      { number: '5.2', name: 'Faculty Qualification Index FQI = 2.5*(10X+4Y)/RF (25 Marks)', maxMarks: 25, claimedMarks: 21.5, completion: 86 },
      { number: '5.3', name: 'Faculty Cadre Proportion 1:2:6 Benchmark (25 Marks)', maxMarks: 25, claimedMarks: 25, completion: 100 },
      { number: '5.4', name: 'Faculty Retention Index (10 Marks)', maxMarks: 10, claimedMarks: 8, completion: 80 },
      { number: '5.5', name: 'Faculty Innovations, FDPs & Development (10 Marks)', maxMarks: 10, claimedMarks: 7, completion: 70 },
    ],
  },
  {
    id: '6',
    number: 6,
    name: 'Facilities, Technical Support & Laboratories',
    description: 'Adequate computing facilities, ratio of hardware/software, safety measures, sponsored R&D, consultancy and seed money.',
    weightagePercent: 12,
    maxMarks: 120,
    claimedMarks: 110,
    completion: 92,
    status: 'approved',
    evidenceCount: 35,
    evidenceRequired: 35,
    routeHref: '/criterion6',
    subCriteria: [
      { number: '6.1', name: 'Adequacy of Laboratories & Technical Staff (40 Marks)', maxMarks: 40, claimedMarks: 38, completion: 95 },
      { number: '6.2', name: 'Laboratories Setup Ratio & Utilization (30 Marks)', maxMarks: 30, claimedMarks: 28, completion: 93 },
      { number: '6.3', name: 'Sponsored Research Projects (>=15 Lacs Scale) (25 Marks)', maxMarks: 25, claimedMarks: 23, completion: 92 },
      { number: '6.4', name: 'Consultancy & Seed Money Grants (25 Marks)', maxMarks: 25, claimedMarks: 21, completion: 84 },
    ],
  },
  {
    id: '7',
    number: 7,
    name: 'Continuous Improvement & Action Taken',
    description: 'Action taken based on PO/PSO attainment evaluation, academic audits, and improvement in placement/admissions.',
    weightagePercent: 8,
    maxMarks: 80,
    claimedMarks: 72,
    completion: 90,
    status: 'draft',
    evidenceCount: 18,
    evidenceRequired: 22,
    subCriteria: [
      { number: '7.1', name: 'Actions Taken on PO/PSO Attainment Gaps (35 Marks)', maxMarks: 35, claimedMarks: 32, completion: 91 },
      { number: '7.2', name: 'Academic Audit & Follow-up Implementation (25 Marks)', maxMarks: 25, claimedMarks: 22, completion: 88 },
      { number: '7.3', name: 'Improvements in Placement & Student Intake (20 Marks)', maxMarks: 20, claimedMarks: 18, completion: 90 },
    ],
  },
  {
    id: '8',
    number: 8,
    name: 'First Year Academics & Mentorship Process',
    description: 'First year performance, foundation courses, induction programs, and proctorial mentor-mentee counseling.',
    weightagePercent: 5,
    maxMarks: 50,
    claimedMarks: 45,
    completion: 90,
    status: 'draft',
    evidenceCount: 15,
    evidenceRequired: 18,
    subCriteria: [
      { number: '8.1', name: 'First Year Student-Faculty Ratio & Cadre (15 Marks)', maxMarks: 15, claimedMarks: 14, completion: 93 },
      { number: '8.2', name: 'Student Induction Program & Bridge Courses (15 Marks)', maxMarks: 15, claimedMarks: 13, completion: 87 },
      { number: '8.3', name: 'Mentor-Mentee System & Remedial Classes (20 Marks)', maxMarks: 20, claimedMarks: 18, completion: 90 },
    ],
  },
  {
    id: '9',
    number: 9,
    name: 'Student Support Systems & Governance',
    description: 'Mentoring system, feedback mechanisms from students/employers, professional chapters, and First Year SFR ratio.',
    weightagePercent: 12,
    maxMarks: 120,
    claimedMarks: 108,
    completion: 90,
    status: 'needs_verification',
    evidenceCount: 26,
    evidenceRequired: 30,
    subCriteria: [
      { number: '9.1', name: 'Mentoring System & Efficacy Assessment (30 Marks)', maxMarks: 30, claimedMarks: 27, completion: 90 },
      { number: '9.2', name: 'Feedback Collection, Analysis & Action Taken (30 Marks)', maxMarks: 30, claimedMarks: 28, completion: 93 },
      { number: '9.3', name: 'Professional Student Chapters (ACM, IEEE, CSI) (30 Marks)', maxMarks: 30, claimedMarks: 26, completion: 87 },
      { number: '9.4', name: 'First Year SFR NS1*0.8 + NS2*0.2 Formula (30 Marks)', maxMarks: 30, claimedMarks: 27, completion: 90 },
    ],
  },
  {
    id: '10',
    number: 10,
    name: 'Governance, Institutional Support & Budget',
    description: 'Organization structure, statutory bodies, resource allocation, and budget expenditure for Salary, Labs, R&D and SDGs.',
    weightagePercent: 7,
    maxMarks: 70,
    claimedMarks: 65,
    completion: 93,
    status: 'incomplete',
    evidenceCount: 20,
    evidenceRequired: 25,
    subCriteria: [
      { number: '10.1', name: 'Governance Structure & Strategic Plan (20 Marks)', maxMarks: 20, claimedMarks: 19, completion: 95 },
      { number: '10.2', name: 'Budget Allocation vs Expenditure (Table 10.1) (30 Marks)', maxMarks: 30, claimedMarks: 28, completion: 93 },
      { number: '10.3', name: 'Library, Internet & Institutional Support (20 Marks)', maxMarks: 20, claimedMarks: 18, completion: 90 },
    ],
  },
];

export function CriteriaContent() {
  const [activeTab, setActiveTab] = useState('overview');
  const [filterStatus, setFilterStatus] = useState<string>('all');

  const totalMaxMarks = criteriaData1000.reduce((acc, c) => acc + c.maxMarks, 0); // 1000
  const totalClaimedMarks = criteriaData1000.reduce((acc, c) => acc + c.claimedMarks, 0); // 894
  const overallPercentage = ((totalClaimedMarks / totalMaxMarks) * 100).toFixed(1);

  const approvedCount = criteriaData1000.filter((c) => c.status === 'approved').length;
  const needsVerifCount = criteriaData1000.filter((c) => c.status === 'needs_verification').length;
  const draftCount = criteriaData1000.filter((c) => c.status === 'draft').length;
  const incompleteCount = criteriaData1000.filter((c) => c.status === 'incomplete').length;

  const filteredCriteria = criteriaData1000.filter((c) => {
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
            Real-time compliance, mark tallying, and supporting proof verification across all 10 NBA criteria.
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
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                Accredited (6 Years)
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
              {approvedCount} <span className="text-sm font-normal text-muted-foreground">/ 10</span>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Passed IQAC & Coordinator verification
            </p>
            <div className="flex gap-1.5 mt-3">
              <Badge variant="outline" className="text-[10px] bg-emerald-500/10 text-emerald-600">
                C1, C2, C4, C5, C6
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
                Criterion 3 & 9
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
              {criteriaData1000.reduce((acc, c) => acc + c.evidenceCount, 0)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Audit-linked supporting documents
            </p>
            <div className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 mt-3 font-medium">
              <ShieldCheck className="h-3.5 w-3.5" />
              100% digital evidence ready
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
                All (10)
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
