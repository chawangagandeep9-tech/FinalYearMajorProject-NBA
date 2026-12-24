'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/lib/auth-context';
import {
  collectVerifiedSARData,
  type VerifiedSARDataset,
} from '@/lib/sar/sar-data-collector';
import {
  validateSARDataset,
  type SARValidationReport,
} from '@/lib/sar/sar-validation';
import {
  buildSAREvidenceIndex,
  type SAREvidenceIndex,
} from '@/lib/sar/sar-evidence-index';
import {
  listSARVersions,
  createSARVersion,
  removeSARVersion,
  type SARVersionRecord,
} from '@/lib/sar/sar-versioning';
import {
  downloadSARDocx,
  downloadSARPdf,
  downloadSARConsolidatedExcel,
  downloadCriterionExcelReport,
  downloadSAREvidenceIndexExcel,
  downloadSARValidationExcel,
} from '@/lib/sar/sar-document-builder';
import { buildGroundedSARContext } from '@/lib/ai/sar-prompts';
import { generateAIDraftedSARNarrative } from '@/lib/sar-reporting-engine';
import { NBACriterionCode } from '@/lib/faculty-types';
import { getFrameworkCriteria } from '@/lib/framework/gapc-v4-tier2';
import { NBASARDocument } from '@/components/nba-sar-document';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import {
  FileText,
  Plus,
  Download,
  Eye,
  Edit,
  Trash2,
  Sparkles,
  Brain,
  CheckCircle2,
  AlertCircle,
  Clock,
  Send,
  RefreshCw,
  FileDown,
  FileSpreadsheet,
  File,
} from 'lucide-react';

interface SARReport {
  id: string;
  title: string;
  type: 'SAR' | 'SSR' | 'IIQA' | 'AQAR';
  department: string;
  academicYear: string;
  status: 'draft' | 'review' | 'final' | 'submitted';
  progress: number;
  generatedBy: string;
  lastModified: string;
  aiGenerated: boolean;
  wordCount: number;
  sections: { name: string; status: string; progress: number }[];
}

const reports: SARReport[] = [];

export function SARContent() {
  const { toast } = useToast();
  const { profile } = useAuth();
  const [dataset, setDataset] = useState<VerifiedSARDataset | null>(null);
  const [validation, setValidation] = useState<SARValidationReport | null>(null);
  const [evidenceIndex, setEvidenceIndex] = useState<SAREvidenceIndex | null>(null);
  const [reportList, setReportList] = useState<SARVersionRecord[]>([]);
  const [generateDialogOpen, setGenerateDialogOpen] = useState(false);
  const [aiGenerateDialogOpen, setAiGenerateDialogOpen] = useState(false);
  const [previewDialogOpen, setPreviewDialogOpen] = useState(false);
  const [previewReport, setPreviewReport] = useState<SARVersionRecord | null>(null);

  const [aiSection, setAiSection] = useState('all');
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiSynthesizing, setAiSynthesizing] = useState(false);

  const [newReport, setNewReport] = useState({
    title: '',
    type: 'SAR' as SARVersionRecord['report_type'],
    department: '',
    academicYear: '',
  });

  const loadVerifiedWorkspace = useCallback(async () => {
    const scopeId = profile?.college_id || undefined;
    const [verified, versions] = await Promise.all([
      collectVerifiedSARData({ collegeId: scopeId }),
      listSARVersions(scopeId),
    ]);
    setDataset(verified);
    setValidation(validateSARDataset(verified));
    setEvidenceIndex(buildSAREvidenceIndex(verified));
    setReportList(versions);
    setNewReport((prev) => ({
      ...prev,
      department: prev.department || verified.departmentName,
      academicYear: prev.academicYear || verified.academicYear,
    }));
  }, [profile?.college_id]);

  useEffect(() => {
    loadVerifiedWorkspace().catch(() => {});
  }, [loadVerifiedWorkspace]);

  const handleCreateReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newReport.title.trim()) {
      toast({ title: 'Validation Error', description: 'Report title is required.', variant: 'destructive' });
      return;
    }
    const verified =
      dataset ||
      (await collectVerifiedSARData({
        collegeId: profile?.college_id || undefined,
        departmentName: newReport.department || undefined,
        academicYear: newReport.academicYear || undefined,
      }));
    const val = validateSARDataset(verified);
    const drafted = generateAIDraftedSARNarrative(verified, 'all');

    const created = await createSARVersion({
      title: newReport.title.trim(),
      reportType: newReport.type,
      dataset: verified,
      validation: val,
      narrativeMarkdown: drafted.markdown,
      generatedBy: profile?.full_name || 'Authorized Coordinator',
      aiAssisted: false,
      collegeId: profile?.college_id || undefined,
    });

    await loadVerifiedWorkspace();
    setGenerateDialogOpen(false);
    setNewReport({
      title: '',
      type: 'SAR',
      department: verified.departmentName,
      academicYear: verified.academicYear,
    });
    toast({
      title: `SAR Snapshot ${created.version_label} Created`,
      description: `Compiled ${created.word_count.toLocaleString()} words (${created.total_earned}/1000 Marks).`,
    });
  };

  const handleAIGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setAiSynthesizing(true);
    try {
      const verified =
        dataset || (await collectVerifiedSARData({ collegeId: profile?.college_id || undefined }));
      const val = validation || validateSARDataset(verified);
      const evIdx = evidenceIndex || buildSAREvidenceIndex(verified);
      const sectionKey =
        aiSection === 'all' ? 'all' : (aiSection.toUpperCase() as NBACriterionCode);
      const ctx = buildGroundedSARContext(verified, val, evIdx);

      let markdown = '';
      let title = '';
      let provider = 'deterministic_grounded_engine';
      try {
        const res = await fetch('/api/ai/sar-draft', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            targetCriterion: sectionKey,
            userInstruction: aiPrompt,
            context: ctx,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          markdown = data.markdown;
          title = data.title;
          provider = data.provider;
        }
      } catch {
        // fallback cleanly to local deterministic grounded generator
      }

      if (!markdown) {
        const fallbackDraft = generateAIDraftedSARNarrative(verified, sectionKey, aiPrompt);
        markdown = fallbackDraft.markdown;
        title = fallbackDraft.title;
      }

      const created = await createSARVersion({
        title,
        reportType: 'SAR',
        dataset: verified,
        validation: val,
        narrativeMarkdown: markdown,
        generatedBy: `${profile?.full_name || 'Coordinator'} (${provider})`,
        aiAssisted: true,
        aiProvider: provider,
        collegeId: profile?.college_id || undefined,
      });

      await loadVerifiedWorkspace();
      setAiGenerateDialogOpen(false);
      setAiPrompt('');
      toast({
        title: `SAR Version ${created.version_label} Drafted`,
        description: `Computed ${created.word_count.toLocaleString()} grounded words via ${provider}.`,
      });
    } finally {
      setAiSynthesizing(false);
    }
  };

  const handleExportReport = async (
    report: SARVersionRecord | null,
    format: 'docx' | 'pdf' | 'excel' = 'docx'
  ) => {
    const verified =
      dataset ||
      (await collectVerifiedSARData({
        collegeId: profile?.college_id || undefined,
        departmentName: report?.department,
        academicYear: report?.academic_year,
      }));
    const val = validation || validateSARDataset(verified);
    const evIdx = evidenceIndex || buildSAREvidenceIndex(verified);

    if (format === 'excel') {
      downloadSARConsolidatedExcel(verified, val, evIdx);
    } else if (format === 'pdf') {
      downloadSARPdf(verified, val, evIdx, report?.narrative_excerpt);
    } else {
      downloadSARDocx(verified, val, evIdx, report?.narrative_excerpt);
    }

    toast({
      title: `SAR Exported (${format.toUpperCase()})`,
      description: `Generated verified GAPC V4.0 package for ${verified.institutionName}.`,
    });
  };

  const handleDeleteReport = async (id: string) => {
    await removeSARVersion(id, profile?.college_id || undefined);
    await loadVerifiedWorkspace();
    toast({
      title: 'SAR Version Removed',
      description: 'Version record removed from institutional history.',
    });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'draft':
        return <Badge variant="secondary">Draft</Badge>;
      case 'review':
        return <Badge className="bg-warning">In Review</Badge>;
      case 'final':
        return <Badge className="bg-success">Final</Badge>;
      case 'submitted':
        return <Badge className="bg-primary">Submitted</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  const getSectionStatus = (status: string) => {
    switch (status) {
      case 'completed':
        return <CheckCircle2 className="h-4 w-4 text-success" />;
      case 'review':
        return <Clock className="h-4 w-4 text-warning" />;
      default:
        return <AlertCircle className="h-4 w-4 text-muted-foreground" />;
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">SAR Automation</h1>
          <p className="text-muted-foreground">
            Self Assessment Report generation and management
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setAiGenerateDialogOpen(true)}>
            <Brain className="mr-2 h-4 w-4" />
            AI Generate
          </Button>
          <Button onClick={() => setGenerateDialogOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            New Report
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card className="hover:shadow-md transition-shadow">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Reports</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{reportList.length}</div>
            <p className="text-xs text-muted-foreground mt-1">Generated reports</p>
          </CardContent>
        </Card>
        <Card className="hover:shadow-md transition-shadow">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Completed</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-success">
              {reportList.filter(r => r.status === 'submitted' || r.status === 'final').length}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Ready for submission</p>
          </CardContent>
        </Card>
        <Card className="hover:shadow-md transition-shadow">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">In Progress</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-warning">
              {reportList.filter(r => r.status === 'draft' || r.status === 'review').length}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Under preparation</p>
          </CardContent>
        </Card>
        <Card className="hover:shadow-md transition-shadow">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">AI Generated</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              <div className="text-3xl font-bold">
                {reportList.filter(r => r.ai_assisted).length}
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-1">AI-assisted versions</p>
          </CardContent>
        </Card>
      </div>

      {/* Reports Grid */}
      <Tabs defaultValue="official-sar">
        <TabsList className="flex flex-wrap gap-1">
          <TabsTrigger value="official-sar" className="font-semibold text-primary">
            Official NBA SAR (1000 Pts)
          </TabsTrigger>
          <TabsTrigger value="validation">
            Validation Report ({validation?.errorCount ?? 0} Err)
          </TabsTrigger>
          <TabsTrigger value="evidence-index">
            Evidence Index ({evidenceIndex?.totalItems ?? 0})
          </TabsTrigger>
          <TabsTrigger value="criterion-excel">Criterion Excel Reports</TabsTrigger>
          <TabsTrigger value="all">Versions ({reportList.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="official-sar" className="mt-4">
          <NBASARDocument />
        </TabsContent>

        <TabsContent value="validation" className="mt-4 space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4">
              <div>
                <CardTitle>SAR Completeness &amp; Mathematical Validation Report</CardTitle>
                <CardDescription>
                  Gate: <strong>{validation?.readinessGate || 'Evaluating...'}</strong> •{' '}
                  {validation?.errorCount ?? 0} Error(s), {validation?.warningCount ?? 0} Warning(s)
                </CardDescription>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => validation && downloadSARValidationExcel(validation)}
                disabled={!validation}
              >
                <FileSpreadsheet className="mr-2 h-4 w-4 text-emerald-600" />
                Export Validation (.xlsx)
              </Button>
            </CardHeader>
            <CardContent className="space-y-2">
              {!validation || validation.issues.length === 0 ? (
                <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
                  All GAPC V4.0 Tier-II mathematical checks, approvals, and evidence verifications passed.
                </div>
              ) : (
                validation.issues.map((iss) => (
                  <div
                    key={iss.id}
                    className={`p-3 rounded-lg border text-xs ${
                      iss.severity === 'error'
                        ? 'bg-destructive/5 border-destructive/30'
                        : iss.severity === 'warning'
                        ? 'bg-amber-500/5 border-amber-500/30'
                        : 'bg-muted/40'
                    }`}
                  >
                    <div className="flex items-center justify-between font-semibold">
                      <span>[{iss.severity.toUpperCase()}][{iss.scope}] {iss.title}</span>
                    </div>
                    <p className="text-muted-foreground mt-1">{iss.detail}</p>
                    <p className="text-primary font-medium mt-1">Remediation: {iss.remediation}</p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="evidence-index" className="mt-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4">
              <div>
                <CardTitle>SAR Evidence Annexure Index</CardTitle>
                <CardDescription>
                  {evidenceIndex?.verifiedCount ?? 0} Verified / {evidenceIndex?.totalItems ?? 0} Indexed Annexures
                </CardDescription>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => evidenceIndex && downloadSAREvidenceIndexExcel(evidenceIndex)}
                disabled={!evidenceIndex}
              >
                <Download className="mr-2 h-4 w-4" />
                Download Index (.xlsx)
              </Button>
            </CardHeader>
            <CardContent>
              {!evidenceIndex || evidenceIndex.entries.length === 0 ? (
                <div className="py-8 text-center text-sm text-muted-foreground">
                  No institutional evidence annexures indexed yet.
                </div>
              ) : (
                <div className="space-y-2">
                  {evidenceIndex.entries.map((entry) => (
                    <div key={`${entry.annexureCode}-${entry.documentId}`} className="flex flex-wrap items-center justify-between p-2.5 rounded border text-xs">
                      <div>
                        <span className="font-mono font-bold text-indigo-700 mr-2">{entry.annexureCode}</span>
                        <span className="font-semibold">{entry.title}</span>{' '}
                        <span className="text-muted-foreground">({entry.fileName} • v{entry.versionNumber})</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">{entry.storageMode}</Badge>
                        <Badge variant={entry.verificationStatus === 'verified' ? 'success' : 'warning'}>
                          {entry.verificationStatus.toUpperCase()}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="criterion-excel" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Criterion-Wise Excel Workbooks (C1–C9)</CardTitle>
              <CardDescription>
                Download individual GAPC V4.0 criterion scorecards paired with their evidence &amp; validation checks.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {getFrameworkCriteria().map((crit) => (
                <div key={crit.code} className="p-3 rounded-lg border flex items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-bold">{crit.code}: {crit.shortTitle}</div>
                    <div className="text-muted-foreground">
                      {dataset?.criteriaReadiness.find((c) => c.code === crit.code)?.earnedMarks ?? 0} / {crit.maxMarks} Marks
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!dataset || !validation || !evidenceIndex}
                    onClick={() =>
                      dataset &&
                      validation &&
                      evidenceIndex &&
                      downloadCriterionExcelReport(crit.code, dataset, evidenceIndex, validation)
                    }
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5 mr-1 text-emerald-600" />
                    .xlsx
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {['all'].map((tabVal) => {
          const filtered = reportList;

          return (
            <TabsContent key={tabVal} value={tabVal} className="mt-4">
              {filtered.length === 0 ? (
                <Card className="border-dashed">
                  <CardContent className="flex flex-col items-center justify-center py-16 text-center text-muted-foreground">
                    <FileText className="h-12 w-12 mb-3 text-muted-foreground/40" />
                    <h3 className="text-base font-semibold text-foreground mb-1">No SAR versions saved yet</h3>
                    <p className="text-sm max-w-md mb-5 text-muted-foreground">
                      Create a versioned SAR snapshot or AI draft grounded in verified C1–C9 institutional data.
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-3">
                      <Button variant="default" onClick={() => setGenerateDialogOpen(true)}>
                        <Plus className="mr-2 h-4 w-4" />
                        Save SAR Version
                      </Button>
                      <Button variant="outline" asChild>
                        <Link href="/onboarding">
                          <CheckCircle2 className="mr-2 h-4 w-4" />
                          Complete Institutional Setup
                        </Link>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {filtered.map((report) => (
                  <Card
                    key={report.id}
                    className="hover:shadow-md transition-shadow cursor-pointer"
                    onClick={() => {
                      setPreviewReport(report);
                      setPreviewDialogOpen(true);
                    }}
                  >
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div>
                          <div className="flex items-center gap-2">
                            <CardTitle>{report.title}</CardTitle>
                            <Badge variant="outline" className="font-mono text-xs">{report.version_label}</Badge>
                            {report.ai_assisted && (
                              <Badge variant="outline" className="text-xs">
                                <Sparkles className="h-3 w-3 mr-1" />
                                {report.ai_provider || 'AI'}
                              </Badge>
                            )}
                          </div>
                          <CardDescription>
                            {report.report_type} • {report.department} • {report.total_earned}/{report.total_max} Marks
                          </CardDescription>
                        </div>
                        {getStatusBadge(report.status)}
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-4">
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-muted-foreground">Readiness</span>
                          <span className="font-medium">{report.readiness_percent}%</span>
                        </div>
                        <Progress value={report.readiness_percent} />
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-muted-foreground">Academic Year</span>
                          <span>{report.academic_year}</span>
                        </div>
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-muted-foreground">Measured Word Count</span>
                          <span>{report.word_count.toLocaleString()}</span>
                        </div>
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-muted-foreground">Saved</span>
                          <span>{report.created_at.split('T')[0]}</span>
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPreviewReport(report);
                              setPreviewDialogOpen(true);
                            }}
                          >
                            <Eye className="mr-2 h-3 w-3" />
                            Preview
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleExportReport(report, 'pdf');
                            }}
                          >
                            PDF
                          </Button>
                          <Button
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleExportReport(report, 'docx');
                            }}
                          >
                            <Download className="mr-2 h-3 w-3" />
                            .docx
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-destructive hover:bg-destructive/10"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteReport(report.id);
                            }}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
            </TabsContent>
          );
        })}
      </Tabs>

      {/* Generate Dialog */}
      <Dialog open={generateDialogOpen} onOpenChange={setGenerateDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Generate New Report</DialogTitle>
            <DialogDescription>
              Create a new NBA SAR, IIQA, or AQAR dossier
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateReport} className="space-y-4 py-2">
            <div className="space-y-1">
              <Label htmlFor="sar-title">Report Title</Label>
              <Input
                id="sar-title"
                placeholder="e.g. NBA Tier-II SAR (2024-2027)"
                value={newReport.title}
                onChange={(e) => setNewReport({ ...newReport, title: e.target.value })}
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Report Type</Label>
                <Select
                  value={newReport.type}
                  onValueChange={(val: any) => setNewReport({ ...newReport, type: val })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="SAR">SAR (Self Assessment Report)</SelectItem>
                    <SelectItem value="IIQA">IIQA (Institutional Quality)</SelectItem>
                    <SelectItem value="AQAR">AQAR (Annual Report)</SelectItem>
                    <SelectItem value="SSR">SSR (Self Study Report)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Academic Year</Label>
                <Select
                  value={newReport.academicYear}
                  onValueChange={(val) => setNewReport({ ...newReport, academicYear: val })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="2023-24">2023-24</SelectItem>
                    <SelectItem value="2022-23">2022-23</SelectItem>
                    <SelectItem value="2021-22">2021-22</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="sar-dept">Department</Label>
              <Input
                id="sar-dept"
                value={newReport.department}
                onChange={(e) => setNewReport({ ...newReport, department: e.target.value })}
                required
              />
            </div>
            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => setGenerateDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">
                Generate Dossier
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* AI Generate Dialog */}
      <Dialog open={aiGenerateDialogOpen} onOpenChange={setAiGenerateDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Brain className="h-5 w-5 text-primary" />
              AI-Powered SAR Dossier Synthesis
            </DialogTitle>
            <DialogDescription>
              Auto-generate NBA Criteria narratives from curriculum and faculty repository
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAIGenerate} className="space-y-4 py-2">
            <div className="space-y-1">
              <Label>Target Criterion / Section</Label>
              <Select value={aiSection} onValueChange={setAiSection}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Criteria (Full SAR — C1 to C9)</SelectItem>
                  {getFrameworkCriteria().map((c) => (
                    <SelectItem key={c.code} value={c.code.toLowerCase()}>
                      Criterion {c.number}: {c.title} ({c.maxMarks} Marks)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="ai-instructions">Custom Context & Directives</Label>
              <Textarea
                id="ai-instructions"
                rows={3}
                placeholder="e.g. Focus on latest industry-aligned electives, cloud computing laboratories, and high placement ratios..."
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
              />
            </div>
            <div className="bg-primary/5 border rounded-lg p-3 text-xs text-muted-foreground flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary shrink-0" />
              <span>AI compiler pulls metrics from Student performance (C4), Faculty SFR/Ph.D (C5), Contributions (C6), and Lab facilities (C7).</span>
            </div>
            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => setAiGenerateDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={aiSynthesizing}>
                <Brain className="mr-2 h-4 w-4" />
                {aiSynthesizing ? 'Synthesizing...' : 'Synthesize SAR'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Preview Dialog */}
      <Dialog open={previewDialogOpen} onOpenChange={setPreviewDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-primary" />
              {previewReport?.title} ({previewReport?.version_label})
            </DialogTitle>
            <DialogDescription>
              {previewReport?.report_type} | {previewReport?.department} | Academic Year {previewReport?.academic_year}
            </DialogDescription>
          </DialogHeader>
          {previewReport && (
            <div className="space-y-4 py-2">
              <div className="grid grid-cols-3 gap-3 p-3 rounded-lg bg-muted/50 text-sm">
                <div>
                  <p className="text-muted-foreground text-xs">Status</p>
                  <p className="font-semibold capitalize">{previewReport.status}</p>
                </div>
                <div>
                  <p className="text-muted-foreground text-xs">Readiness</p>
                  <p className="font-semibold">{previewReport.readiness_percent}%</p>
                </div>
                <div>
                  <p className="text-muted-foreground text-xs">Word Count</p>
                  <p className="font-semibold">{previewReport.word_count.toLocaleString()}</p>
                </div>
              </div>

              <div>
                <h4 className="font-medium text-sm mb-2">Section Progress &amp; Sign-Off:</h4>
                <div className="space-y-2">
                  {previewReport.sections.map((sec, idx) => (
                    <div key={idx} className="flex items-center justify-between p-2 rounded border bg-card text-sm">
                      <span className="font-medium">{sec.name}</span>
                      <div className="flex items-center gap-2">
                        {getSectionStatus(sec.status)}
                        <Badge variant="outline" className="text-xs uppercase">{sec.status}</Badge>
                        <span className="text-xs text-muted-foreground w-12 text-right">{sec.earned}/{sec.max}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <DialogFooter className="pt-2">
                <Button variant="outline" onClick={() => setPreviewDialogOpen(false)}>
                  Close
                </Button>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" onClick={() => handleExportReport(previewReport, 'excel')}>
                    <FileSpreadsheet className="mr-2 h-4 w-4 text-emerald-600" />
                    Excel (.xlsx)
                  </Button>
                  <Button variant="outline" onClick={() => handleExportReport(previewReport, 'pdf')}>
                    <FileText className="mr-2 h-4 w-4" />
                    Binary PDF (.pdf)
                  </Button>
                  <Button onClick={() => handleExportReport(previewReport, 'docx')}>
                    <Download className="mr-2 h-4 w-4" />
                    Word (.docx)
                  </Button>
                </div>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
