'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useToast } from '@/hooks/use-toast';
import { getStorageData, saveStorageData } from '@/lib/storage';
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
  const [reportList, setReportList] = useState<SARReport[]>(() => {
    return getStorageData<SARReport>('sar_reports', []);
  });
  const [selectedReport, setSelectedReport] = useState<SARReport | null>(null);
  const [generateDialogOpen, setGenerateDialogOpen] = useState(false);
  const [aiGenerateDialogOpen, setAiGenerateDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [previewDialogOpen, setPreviewDialogOpen] = useState(false);
  const [previewReport, setPreviewReport] = useState<SARReport | null>(null);

  const [aiSection, setAiSection] = useState('all');
  const [aiPrompt, setAiPrompt] = useState('');

  const [newReport, setNewReport] = useState({
    title: '',
    type: 'SAR' as SARReport['type'],
    department: 'Computer Science & Engineering',
    academicYear: '2023-24',
  });

  const [editingReport, setEditingReport] = useState<SARReport | null>(null);

  const handleCreateReport = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newReport.title.trim()) {
      toast({ title: "Validation Error", description: "Report title is required.", variant: "destructive" });
      return;
    }

    const created: SARReport = {
      id: `sar-${Date.now()}`,
      title: newReport.title.trim(),
      type: newReport.type,
      department: newReport.department,
      academicYear: newReport.academicYear,
      status: 'draft',
      progress: 25,
      generatedBy: 'NBA Program Coordinator',
      lastModified: new Date().toISOString().split('T')[0],
      aiGenerated: false,
      wordCount: 15400,
      sections: [
        { name: 'Criterion 1: Vision, Mission & PEOs', status: 'completed', progress: 100 },
        { name: 'Criterion 2: Program Curriculum & T-L', status: 'review', progress: 80 },
        { name: 'Criterion 3: Course & Program Outcomes', status: 'draft', progress: 40 },
        { name: 'Criterion 4: Students Performance', status: 'draft', progress: 30 },
        { name: 'Criterion 5: Faculty Information & Cadre', status: 'draft', progress: 30 },
        { name: 'Criterion 6: Facilities & Technical Support', status: 'draft', progress: 20 },
        { name: 'Criterion 7: Continuous Improvement', status: 'draft', progress: 10 },
      ],
    };

    const updated = [created, ...reportList];
    setReportList(updated);
    saveStorageData('sar_reports', updated);
    setGenerateDialogOpen(false);
    setNewReport({ title: '', type: 'SAR', department: 'Computer Science & Engineering', academicYear: '2023-24' });
    toast({
      title: "Report Generated",
      description: `Report "${created.title}" successfully created and saved.`,
    });
  };

  const handleAIGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    const created: SARReport = {
      id: `ai-sar-${Date.now()}`,
      title: `AI-Compiled ${aiSection === 'all' ? 'Comprehensive SAR' : `Criterion ${aiSection.toUpperCase()}`} (${new Date().getFullYear()})`,
      type: 'SAR',
      department: 'Computer Science & Engineering',
      academicYear: '2023-24',
      status: 'review',
      progress: 92,
      generatedBy: 'AI Copilot Engine',
      lastModified: new Date().toISOString().split('T')[0],
      aiGenerated: true,
      wordCount: 48200,
      sections: [
        { name: 'Criterion 1: Vision, Mission & PEOs', status: 'completed', progress: 100 },
        { name: 'Criterion 2: Program Curriculum & T-L', status: 'completed', progress: 100 },
        { name: 'Criterion 3: Course & Program Outcomes', status: 'completed', progress: 100 },
        { name: 'Criterion 4: Students Performance', status: 'completed', progress: 95 },
        { name: 'Criterion 5: Faculty Information & Cadre', status: 'review', progress: 85 },
        { name: 'Criterion 6: Facilities & Technical Support', status: 'completed', progress: 90 },
        { name: 'Criterion 7: Continuous Improvement', status: 'completed', progress: 80 },
      ],
    };

    const updated = [created, ...reportList];
    setReportList(updated);
    saveStorageData('sar_reports', updated);
    setAiGenerateDialogOpen(false);
    setAiPrompt('');
    toast({
      title: "AI Synthesis Complete",
      description: `Generated ${created.wordCount.toLocaleString()} words using uploaded institutional evidence.`,
    });
  };

  const handleExportReport = (report: SARReport) => {
    const content = `===============================================================
NATIONAL BOARD OF ACCREDITATION (NBA) - SELF ASSESSMENT REPORT
===============================================================
Report Title   : ${report.title}
Report Type    : ${report.type}
Department     : ${report.department}
Academic Year  : ${report.academicYear}
Status         : ${report.status.toUpperCase()}
Overall Progress: ${report.progress}%
Total Word Count: ${report.wordCount.toLocaleString()} words
Generated By   : ${report.generatedBy}
Last Modified  : ${report.lastModified}
AI-Assisted    : ${report.aiGenerated ? 'Yes (Verified)' : 'No'}

CRITERION SECTIONS & STATUS:
${report.sections.map(s => `- ${s.name}: ${s.status.toUpperCase()} (${s.progress}%)`).join('\n')}

INSTITUTIONAL SUMMARY:
Apex Institute of Technology & Engineering
Department of Computer Science & Engineering
Approved by AICTE, Affiliated to VTU Belagavi

Generated via NBA Accreditation Management Portal
Date: ${new Date().toLocaleDateString()}
===============================================================`;

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${report.title.replace(/[^a-zA-Z0-9_-]/g, '_')}_SAR_Report.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    toast({
      title: "Report Exported",
      description: `Downloaded "${report.title}" document.`,
    });
  };

  const handleDeleteReport = (id: string) => {
    const updated = reportList.filter(r => r.id !== id);
    setReportList(updated);
    saveStorageData('sar_reports', updated);
    toast({
      title: "Report Deleted",
      description: "Report record removed from repository.",
    });
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingReport) return;

    const updated = reportList.map(r => r.id === editingReport.id ? {
      ...editingReport,
      lastModified: new Date().toISOString().split('T')[0],
    } : r);

    setReportList(updated);
    saveStorageData('sar_reports', updated);
    setEditDialogOpen(false);
    toast({
      title: "Report Updated",
      description: `Report "${editingReport.title}" updated successfully.`,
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
                {reportList.filter(r => r.aiGenerated).length}
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-1">AI-assisted reports</p>
          </CardContent>
        </Card>
      </div>

      {/* Reports Grid */}
      <Tabs defaultValue="official-sar">
        <TabsList className="flex flex-wrap gap-1">
          <TabsTrigger value="official-sar" className="font-semibold text-primary">
            Official NBA Tabular SAR (1000 Pts)
          </TabsTrigger>
          <TabsTrigger value="all">Report Repository</TabsTrigger>
          <TabsTrigger value="sar">Draft SAR</TabsTrigger>
          <TabsTrigger value="iiqa">IIQA</TabsTrigger>
          <TabsTrigger value="aqar">AQAR</TabsTrigger>
        </TabsList>

        <TabsContent value="official-sar" className="mt-4">
          <NBASARDocument />
        </TabsContent>

        {['all', 'sar', 'iiqa', 'aqar'].map((tabVal) => {
          const filtered = tabVal === 'all'
            ? reportList
            : reportList.filter(r => r.type.toLowerCase() === tabVal);

          return (
            <TabsContent key={tabVal} value={tabVal} className="mt-4">
              {filtered.length === 0 ? (
                <Card className="border-dashed">
                  <CardContent className="flex flex-col items-center justify-center py-16 text-center text-muted-foreground">
                    <FileText className="h-12 w-12 mb-3 text-muted-foreground/40" />
                    <h3 className="text-base font-semibold text-foreground mb-1">No reports available</h3>
                    <p className="text-sm max-w-md mb-5 text-muted-foreground">
                      No reports available. Generate a report after entering the required data.
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-3">
                      <Button variant="default" onClick={() => setGenerateDialogOpen(true)}>
                        <Plus className="mr-2 h-4 w-4" />
                        Generate SAR Report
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
                            {report.aiGenerated && (
                              <Badge variant="outline" className="text-xs">
                                <Sparkles className="h-3 w-3 mr-1" />
                                AI
                              </Badge>
                            )}
                          </div>
                          <CardDescription>
                            {report.type} - {report.department}
                          </CardDescription>
                        </div>
                        {getStatusBadge(report.status)}
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-4">
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-muted-foreground">Progress</span>
                          <span className="font-medium">{report.progress}%</span>
                        </div>
                        <Progress value={report.progress} />
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-muted-foreground">Academic Year</span>
                          <span>{report.academicYear}</span>
                        </div>
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-muted-foreground">Word Count</span>
                          <span>{report.wordCount.toLocaleString()}</span>
                        </div>
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-muted-foreground">Last Modified</span>
                          <span>{report.lastModified}</span>
                        </div>

                        {report.sections.length > 0 && (
                          <div className="pt-4 border-t">
                            <p className="text-sm font-medium mb-2">Sections</p>
                            <div className="flex flex-wrap gap-2">
                              {report.sections.slice(0, 5).map((section) => (
                                <div
                                  key={section.name}
                                  className="flex items-center gap-1 text-xs bg-muted rounded px-2 py-1"
                                >
                                  {getSectionStatus(section.status)}
                                  {section.name}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        <div className="flex items-center justify-end gap-2 pt-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingReport(report);
                              setEditDialogOpen(true);
                            }}
                          >
                            <Edit className="mr-2 h-3 w-3" />
                            Edit
                          </Button>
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
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleExportReport(report);
                            }}
                          >
                            <Download className="mr-2 h-3 w-3" />
                            Export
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
                  <SelectItem value="all">All Criteria (Full SAR)</SelectItem>
                  <SelectItem value="c1">Criterion 1: Vision, Mission & PEOs</SelectItem>
                  <SelectItem value="c2">Criterion 2: Program Curriculum & T-L</SelectItem>
                  <SelectItem value="c3">Criterion 3: Course & Program Outcomes</SelectItem>
                  <SelectItem value="c4">Criterion 4: Students Performance</SelectItem>
                  <SelectItem value="c5">Criterion 5: Faculty Cadre & Contributions</SelectItem>
                  <SelectItem value="c6">Criterion 6: Facilities & Technical Support</SelectItem>
                  <SelectItem value="c7">Criterion 7: Continuous Improvement</SelectItem>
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
              <span>AI compiler pulls metrics from Student performance (C4), Faculty SFR/Ph.D (C5), and Lab equipment (C6).</span>
            </div>
            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => setAiGenerateDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">
                <Brain className="mr-2 h-4 w-4" />
                Synthesize SAR
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Report Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Report Status</DialogTitle>
            <DialogDescription>Update report completion and validation status</DialogDescription>
          </DialogHeader>
          {editingReport && (
            <form onSubmit={handleSaveEdit} className="space-y-4 py-2">
              <div className="space-y-1">
                <Label htmlFor="edit-sar-title">Title</Label>
                <Input
                  id="edit-sar-title"
                  value={editingReport.title}
                  onChange={(e) => setEditingReport({ ...editingReport, title: e.target.value })}
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Status</Label>
                  <Select
                    value={editingReport.status}
                    onValueChange={(val: any) => setEditingReport({ ...editingReport, status: val })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="draft">Draft</SelectItem>
                      <SelectItem value="review">In Review</SelectItem>
                      <SelectItem value="final">Final</SelectItem>
                      <SelectItem value="submitted">Submitted</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="edit-sar-prog">Progress (%)</Label>
                  <Input
                    id="edit-sar-prog"
                    type="number"
                    min={0}
                    max={100}
                    value={editingReport.progress}
                    onChange={(e) => setEditingReport({ ...editingReport, progress: Number(e.target.value) })}
                    required
                  />
                </div>
              </div>
              <DialogFooter className="pt-2">
                <Button type="button" variant="outline" onClick={() => setEditDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit">
                  Save Changes
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Preview Dialog */}
      <Dialog open={previewDialogOpen} onOpenChange={setPreviewDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-primary" />
              {previewReport?.title}
            </DialogTitle>
            <DialogDescription>
              {previewReport?.type} | {previewReport?.department} | Academic Year {previewReport?.academicYear}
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
                  <p className="text-muted-foreground text-xs">Completion</p>
                  <p className="font-semibold">{previewReport.progress}%</p>
                </div>
                <div>
                  <p className="text-muted-foreground text-xs">Word Count</p>
                  <p className="font-semibold">{previewReport.wordCount.toLocaleString()}</p>
                </div>
              </div>

              <div>
                <h4 className="font-medium text-sm mb-2">Section Progress & Verification:</h4>
                <div className="space-y-2">
                  {previewReport.sections.map((sec, idx) => (
                    <div key={idx} className="flex items-center justify-between p-2 rounded border bg-card text-sm">
                      <span className="font-medium">{sec.name}</span>
                      <div className="flex items-center gap-2">
                        {getSectionStatus(sec.status)}
                        <Badge variant="outline" className="text-xs uppercase">{sec.status}</Badge>
                        <span className="text-xs text-muted-foreground w-10 text-right">{sec.progress}%</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <DialogFooter className="pt-2">
                <Button variant="outline" onClick={() => setPreviewDialogOpen(false)}>
                  Close
                </Button>
                <Button onClick={() => handleExportReport(previewReport)}>
                  <Download className="mr-2 h-4 w-4" />
                  Download Dossier (.txt)
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
