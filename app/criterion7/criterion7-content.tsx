// @ts-nocheck
'use client';

import { useState, useEffect, useCallback } from 'react';
import { CriterionApprovalPanel } from '@/components/criterion-approval-panel';
import { CriterionWorkflowHub } from '@/components/criterion-workflow-hub';
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/hooks/use-toast';
import * as XLSX from 'xlsx';
import {
  FlaskConical, BarChart3, Plus, Trash2, Download, Bookmark, AlertCircle,
  FileText, Wrench, Users, Shield, FolderKanban, FileCheck, Settings2,
  MoreVertical, Edit3, CheckCircle2, Clock, XCircle, Search, Building,
  Microscope, HardHat,
} from 'lucide-react';
import {
  C6Laboratory, C6Equipment, C6TechnicalStaff, C6MaintenanceRecord,
  C6ProjectLab, C6SafetyChecklist, C6Evidence, C6Marks,
  C6NBAScore, C6NBASubScore,
  fetchLaboratories, fetchEquipment, fetchTechnicalStaff, fetchMaintenanceRecords,
  fetchProjectLabs, fetchSafetyChecklists, fetchEvidence, fetchMarks, fetchCalculationHistory,
  upsertLaboratory, upsertSafetyChecklist, upsertMarks,
  insertEquipment, deleteEquipment,
  insertTechnicalStaff, deleteTechnicalStaff,
  insertMaintenance, deleteMaintenance,
  insertProjectLab, deleteProjectLab,
  insertEvidence, deleteEvidence,
  deleteLaboratory, deleteSafetyChecklist, deleteMarks,
  insertCalculationHistory,
  computeC6NBAScore,
  DEPARTMENTS, ACADEMIC_YEARS, EQUIPMENT_CONDITIONS, EQUIPMENT_STATUS,
  MAINTENANCE_TYPES, MAINTENANCE_STATUS, PROJECT_STATUS, EMPLOYMENT_TYPES,
  STAFF_STATUS, VERIFICATION_STATUSES, SAFETY_CHECKLIST_ITEMS,
} from '@/lib/criterion6-data';

export function Criterion7Content() {
  const [labs, setLabs] = useState<C6Laboratory[]>([]);
  const [equipment, setEquipment] = useState<C6Equipment[]>([]);
  const [staff, setStaff] = useState<C6TechnicalStaff[]>([]);
  const [maintenance, setMaintenance] = useState<C6MaintenanceRecord[]>([]);
  const [projects, setProjects] = useState<C6ProjectLab[]>([]);
  const [safety, setSafety] = useState<C6SafetyChecklist[]>([]);
  const [evidence, setEvidence] = useState<C6Evidence[]>([]);
  const [marks, setMarks] = useState<C6Marks[]>([]);
  const [history, setHistory] = useState<{ id: string; total_earned: number; total_max: number; notes: string | null; created_at: string }[]>([]);
  const [nbaScore, setNbaScore] = useState<C6NBAScore | null>(null);
  const [loading, setLoading] = useState(true);
  const [deptFilter, setDeptFilter] = useState('all');
  const [yearFilter, setYearFilter] = useState('all');
  const { toast } = useToast();

  const load = useCallback(async () => {
    try {
      const [l, eq, st, mt, pl, sf, ev, mk, hist] = await Promise.all([
        fetchLaboratories(), fetchEquipment(), fetchTechnicalStaff(), fetchMaintenanceRecords(),
        fetchProjectLabs(), fetchSafetyChecklists(), fetchEvidence(), fetchMarks(),
        fetchCalculationHistory(),
      ]);
      setLabs(l); setEquipment(eq); setStaff(st); setMaintenance(mt);
      setProjects(pl); setSafety(sf); setEvidence(ev); setMarks(mk);
      setHistory(hist as typeof history);
      setNbaScore(computeC6NBAScore(l, eq, st, mt, pl, sf, ev, mk));
    } catch (err) {
      console.error(err);
      toast({ title: 'Error', description: 'Failed to load Criterion 7 data', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  const handleSaveCalculation = async () => {
    if (!nbaScore) return;
    try {
      await insertCalculationHistory({
        criterion_key: '7',
        total_earned: nbaScore.totalEarned,
        total_max: nbaScore.totalMax,
        sub_scores: nbaScore.subScores as unknown as Record<string, unknown>,
        calculated_by: 'NBA Coordinator',
        notes: `Overall: ${nbaScore.overallPercentage.toFixed(1)}%`,
      });
      toast({ title: 'Calculation saved to audit trail' });
      load();
    } catch {
      toast({ title: 'Error', description: 'Failed to save calculation', variant: 'destructive' });
    }
  };

  const handleExportExcel = () => {
    if (!nbaScore) return;
    const wb = XLSX.utils.book_new();
    const scorecard = nbaScore.subScores.map((s) => ({
      Key: s.key, 'Sub-Criteria': s.title, 'Max Marks': s.maxMarks,
      'Earned Marks': s.earnedMarks.toFixed(1), Percentage: s.percentage.toFixed(1) + '%',
      Status: s.status,
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(scorecard), 'NBA Scorecard');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(labs as unknown as Record<string, unknown>[]), 'Laboratories');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(equipment as unknown as Record<string, unknown>[]), 'Equipment');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(staff as unknown as Record<string, unknown>[]), 'Technical Staff');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(maintenance as unknown as Record<string, unknown>[]), 'Maintenance');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(projects as unknown as Record<string, unknown>[]), 'Project Labs');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(safety as unknown as Record<string, unknown>[]), 'Safety');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(evidence as unknown as Record<string, unknown>[]), 'Evidence');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(marks as unknown as Record<string, unknown>[]), 'Marks');
    XLSX.writeFile(wb, 'NBA_Criterion7_Facilities.xlsx');
    toast({ title: 'Excel exported', description: 'NBA_Criterion7_Facilities.xlsx downloaded' });
  };

  const handleExportPDF = () => {
    if (!nbaScore) return;
    const w = window.open('', '_blank');
    if (!w) {
      toast({ title: 'Pop-up blocked', description: 'Please allow pop-ups to generate PDF', variant: 'destructive' });
      return;
    }
    const rows = nbaScore.subScores.map((s: C6NBASubScore) => `
      <tr>
        <td style="padding:8px;border:1px solid #ddd;font-weight:bold">${s.key}</td>
        <td style="padding:8px;border:1px solid #ddd">${s.title}</td>
        <td style="padding:8px;border:1px solid #ddd;text-align:center">${s.maxMarks}</td>
        <td style="padding:8px;border:1px solid #ddd;text-align:center;font-weight:bold">${s.earnedMarks.toFixed(1)}</td>
        <td style="padding:8px;border:1px solid #ddd;text-align:center">${s.percentage.toFixed(1)}%</td>
        <td style="padding:8px;border:1px solid #ddd;text-align:center">${s.status}</td>
      </tr>`).join('');
    w.document.write(`<!DOCTYPE html><html><head><title>NBA Criterion 7 Report</title>
      <style>body{font-family:Arial,sans-serif;margin:40px;color:#333}
      h1{color:#1a56db}h2{color:#555}.score-box{display:flex;gap:20px;margin:20px 0}
      .score-card{background:#f0f4ff;padding:20px;border-radius:8px;text-align:center}
      table{width:100%;border-collapse:collapse;margin:20px 0}
      th{background:#1a56db;color:#fff;padding:10px;border:1px solid #ddd}
      td{font-size:14px}</style></head><body>
      <h1>NBA Criterion 7: Facilities and Technical Support</h1>
      <h2>Institutional Accreditation Report</h2>
      <div class="score-box">
        <div class="score-card"><div style="font-size:36px;font-weight:bold">${nbaScore.totalEarned}</div><div>Total Marks (out of ${nbaScore.totalMax})</div></div>
        <div class="score-card"><div style="font-size:36px;font-weight:bold">${nbaScore.overallPercentage.toFixed(1)}%</div><div>Overall Score</div></div>
        <div class="score-card"><div style="font-size:36px;font-weight:bold">${nbaScore.evidenceUploaded}</div><div>Evidence Uploaded</div></div>
        <div class="score-card"><div style="font-size:36px;font-weight:bold">${nbaScore.labUtilization.toFixed(0)}%</div><div>Lab Utilization</div></div>
        <div class="score-card"><div style="font-size:36px;font-weight:bold">${nbaScore.safetyCompliance.toFixed(0)}%</div><div>Safety Compliance</div></div>
      </div>
      <table><thead><tr><th>Key</th><th>Sub-Criteria</th><th>Max</th><th>Earned</th><th>%</th><th>Status</th></tr></thead>
      <tbody>${rows}</tbody></table>
      <p style="margin-top:30px;color:#888;font-size:12px">Generated on ${new Date().toLocaleString()}</p>
      <script>window.onload=function(){window.print()}</script>
      </body></html>`);
    w.document.close();
  };

  const filteredLabs = labs.filter((l) =>
    (deptFilter === 'all' || l.department === deptFilter) &&
    (yearFilter === 'all' || l.academic_year === yearFilter)
  );
  const filteredEquipment = equipment.filter((e) =>
    (deptFilter === 'all' || e.department === deptFilter) &&
    (yearFilter === 'all' || e.academic_year === yearFilter)
  );
  const filteredStaff = staff.filter((s) =>
    (deptFilter === 'all' || s.department === deptFilter) &&
    (yearFilter === 'all' || s.academic_year === yearFilter)
  );
  const filteredMaintenance = maintenance.filter((m) =>
    (deptFilter === 'all' || m.department === deptFilter) &&
    (yearFilter === 'all' || m.academic_year === yearFilter)
  );
  const filteredProjects = projects.filter((p) =>
    (deptFilter === 'all' || p.department === deptFilter) &&
    (yearFilter === 'all' || p.academic_year === yearFilter)
  );
  const filteredSafety = safety.filter((s) =>
    (deptFilter === 'all' || s.department === deptFilter) &&
    (yearFilter === 'all' || s.academic_year === yearFilter)
  );
  const filteredEvidence = evidence.filter((e) =>
    (deptFilter === 'all' || e.department === deptFilter) &&
    (yearFilter === 'all' || e.academic_year === yearFilter)
  );
  const filteredMarks = marks.filter((m) =>
    (deptFilter === 'all' || m.department === deptFilter || m.department === 'all') &&
    (yearFilter === 'all' || m.academic_year === yearFilter)
  );

  if (loading) {
    return <div className="flex items-center justify-center py-20 text-muted-foreground">Loading Criterion 7 data...</div>;
  }
  if (!nbaScore) {
    return <div className="text-center py-20 text-muted-foreground">Failed to load data</div>;
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">NBA Criterion 7 - Facilities &amp; Technical Support</h1>
          <p className="text-muted-foreground">Infrastructure &amp; laboratory evaluation (100 marks under GAPC V4.0)</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Select value={deptFilter} onValueChange={setDeptFilter}>
            <SelectTrigger className="w-40"><SelectValue placeholder="Department" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Departments</SelectItem>
              {DEPARTMENTS.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={yearFilter} onValueChange={setYearFilter}>
            <SelectTrigger className="w-36"><SelectValue placeholder="Year" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Years</SelectItem>
              {ACADEMIC_YEARS.map((y) => <SelectItem key={y} value={y}>{y}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button variant="outline" onClick={handleExportPDF}><FileText className="mr-2 h-4 w-4" />PDF</Button>
          <Button variant="outline" onClick={handleExportExcel}><Download className="mr-2 h-4 w-4" />Export</Button>
          <Button onClick={handleSaveCalculation}><Bookmark className="mr-2 h-4 w-4" />Save Score</Button>
        </div>
      </div>

      <CriterionApprovalPanel
        criterionNo={7}
        criterionTitle="Facilities and Technical Support"
        currentScore={nbaScore.totalEarned}
        maxMarks={100}
      />

      {/* Dashboard Stats */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="border-2 border-primary/20">
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
                <span className="text-xl font-bold text-primary">{nbaScore.totalEarned}</span>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Marks Obtained</p>
                <p className="text-2xl font-bold">{nbaScore.totalEarned} / {nbaScore.totalMax}</p>
                <p className="text-sm font-medium text-primary">{nbaScore.overallPercentage.toFixed(1)}%</p>
              </div>
            </div>
            <Progress value={nbaScore.overallPercentage} className="mt-3 h-2" />
          </CardContent>
        </Card>
        <Card className="hover:shadow-md transition-shadow">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <FileCheck className="h-8 w-8 text-primary" />
              <div>
                <p className="text-2xl font-bold">{nbaScore.evidenceUploaded}</p>
                <p className="text-sm text-muted-foreground">Evidence Uploaded</p>
                <p className="text-xs text-warning">{nbaScore.evidencePending} pending verification</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="hover:shadow-md transition-shadow">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <BarChart3 className="h-8 w-8 text-success" />
              <div>
                <p className="text-2xl font-bold">{nbaScore.labUtilization.toFixed(0)}%</p>
                <p className="text-sm text-muted-foreground">Lab Utilization</p>
                <p className="text-xs text-muted-foreground">{labs.length} laboratories registered</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="hover:shadow-md transition-shadow">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <Shield className="h-8 w-8 text-warning" />
              <div>
                <p className="text-2xl font-bold">{nbaScore.safetyCompliance.toFixed(0)}%</p>
                <p className="text-sm text-muted-foreground">Safety Compliance</p>
                <p className="text-xs text-muted-foreground">{safety.length} inspections recorded</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Warnings */}
      {nbaScore.warnings.length > 0 && (
        <div className="rounded-lg border border-warning/40 bg-warning/5 p-4">
          <p className="text-sm font-medium text-warning mb-2 flex items-center gap-1.5">
            <AlertCircle className="h-4 w-4" />Data Gaps Detected
          </p>
          <ul className="space-y-1">
            {nbaScore.warnings.map((w, i) => (
              <li key={i} className="text-sm text-muted-foreground">{w}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Tabs */}
      <Tabs defaultValue="dashboard">
        <TabsList className="grid w-full grid-cols-2 md:grid-cols-4 lg:grid-cols-8">
          <TabsTrigger value="dashboard"><BarChart3 className="mr-1 h-4 w-4" />Overview</TabsTrigger>
          <TabsTrigger value="labs"><FlaskConical className="mr-1 h-4 w-4" />Labs</TabsTrigger>
          <TabsTrigger value="equipment"><Microscope className="mr-1 h-4 w-4" />Equipment</TabsTrigger>
          <TabsTrigger value="staff"><HardHat className="mr-1 h-4 w-4" />Staff</TabsTrigger>
          <TabsTrigger value="maintenance"><Wrench className="mr-1 h-4 w-4" />Maint.</TabsTrigger>
          <TabsTrigger value="projects"><FolderKanban className="mr-1 h-4 w-4" />Projects</TabsTrigger>
          <TabsTrigger value="safety"><Shield className="mr-1 h-4 w-4" />Safety</TabsTrigger>
          <TabsTrigger value="marks"><Settings2 className="mr-1 h-4 w-4" />Marks</TabsTrigger>
        </TabsList>

        <TabsContent value="dashboard" className="mt-4">
          <DashboardTab nbaScore={nbaScore} labs={filteredLabs} equipment={filteredEquipment} staff={filteredStaff} evidence={filteredEvidence} />
        </TabsContent>
        <TabsContent value="labs" className="mt-4">
          <LaboratoriesTab labs={filteredLabs} onReload={load} />
        </TabsContent>
        <TabsContent value="equipment" className="mt-4">
          <EquipmentTab equipment={filteredEquipment} labs={labs} onReload={load} />
        </TabsContent>
        <TabsContent value="staff" className="mt-4">
          <TechnicalStaffTab staff={filteredStaff} onReload={load} />
        </TabsContent>
        <TabsContent value="maintenance" className="mt-4">
          <MaintenanceTab maintenance={filteredMaintenance} labs={labs} onReload={load} />
        </TabsContent>
        <TabsContent value="projects" className="mt-4">
          <ProjectLabTab projects={filteredProjects} onReload={load} />
        </TabsContent>
        <TabsContent value="safety" className="mt-4">
          <SafetyTab safety={filteredSafety} onReload={load} />
        </TabsContent>
        <TabsContent value="marks" className="mt-4">
          <MarksTab marks={filteredMarks} evidence={filteredEvidence} onReload={load} />
        </TabsContent>
      </Tabs>

      {history.length > 0 && (
        <Card>
          <CardHeader><CardTitle>Calculation History</CardTitle><CardDescription>Recent score saves</CardDescription></CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead><TableHead>Score</TableHead><TableHead>Max</TableHead>
                  <TableHead>%</TableHead><TableHead>Notes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history.map((h) => (
                  <TableRow key={h.id}>
                    <TableCell className="text-sm">{new Date(h.created_at).toLocaleString()}</TableCell>
                    <TableCell className="font-bold">{h.total_earned}</TableCell>
                    <TableCell>{h.total_max}</TableCell>
                    <TableCell>{((h.total_earned / h.total_max) * 100).toFixed(1)}%</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{h.notes ?? '-'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Unified Workflow Hub: Excel/CSV Lab Import, Private Evidence, Verification, Reports & Audit */}
      <CriterionWorkflowHub
        criterionNo={7}
        criterionTitle="Facilities and Technical Support"
        totalScore={nbaScore.totalEarned}
        maxMarks={100}
        subCriteriaSummary={nbaScore.subScores.map((s) => ({
          code: s.key,
          title: s.title,
          earned: s.earnedMarks,
          max: s.maxMarks,
        }))}
        records={filteredLabs as unknown as Record<string, any>[]}
        recordColumns={[
          { key: 'lab_name', label: 'Laboratory' },
          { key: 'department', label: 'Department' },
          { key: 'room_number', label: 'Room No.' },
          { key: 'capacity', label: 'Capacity' },
          { key: 'utilization_pct', label: 'Utilization %' },
          { key: 'academic_year', label: 'Academic Year' },
        ]}
        importFields={[
          { key: 'lab_name', label: 'Laboratory Name', required: true, example: 'Advanced Computing & Cloud Lab' },
          { key: 'department', label: 'Department', required: true, example: 'Computer Science' },
          { key: 'room_number', label: 'Room No.', example: 'CS-301' },
          { key: 'capacity', label: 'Student Capacity', example: '40' },
          { key: 'area_sqm', label: 'Floor Area (sqm)', example: '110' },
          { key: 'utilization_pct', label: 'Utilization %', example: '85' },
          { key: 'academic_year', label: 'Academic Year', example: '2025-2026' },
        ]}
        onImportRows={async (rows) => {
          let imported = 0;
          let failed = 0;
          const errors: string[] = [];
          for (const row of rows) {
            if (!row.lab_name || !row.department) {
              failed++;
              errors.push('Missing mandatory lab_name or department');
              continue;
            }
            await upsertLaboratory({
              lab_name: String(row.lab_name).trim(),
              department: String(row.department).trim(),
              room_number: row.room_number ? String(row.room_number).trim() : null,
              capacity: Number(row.capacity || 30),
              area_sqm: Number(row.area_sqm || 75),
              utilization_pct: Number(row.utilization_pct || 75),
              academic_year: row.academic_year ? String(row.academic_year).trim() : '2025-2026',
              incharge_name: null,
              status: 'active',
            });
            imported++;
          }
          return { imported, failed, errors };
        }}
        onRefresh={load}
      />
    </div>
  );
}

// ===================== DASHBOARD TAB =====================
function DashboardTab({ nbaScore, labs, equipment, staff, evidence }: {
  nbaScore: C6NBAScore;
  labs: C6Laboratory[];
  equipment: C6Equipment[];
  staff: C6TechnicalStaff[];
  evidence: C6Evidence[];
}) {
  const statusIcon = (status: string) => {
    if (status === 'complete') return <CheckCircle2 className="h-4 w-4 text-success" />;
    if (status === 'partial') return <Clock className="h-4 w-4 text-warning" />;
    return <XCircle className="h-4 w-4 text-destructive" />;
  };
  const statusBadge = (status: string) => {
    if (status === 'complete') return <Badge variant="success">Complete</Badge>;
    if (status === 'partial') return <Badge variant="warning">Partial</Badge>;
    return <Badge variant="destructive">Incomplete</Badge>;
  };

  return (
    <div className="space-y-6">
      {/* Sub-criteria scores */}
      <div className="grid gap-4 md:grid-cols-2">
        {nbaScore.subScores.map((s) => (
          <Card key={s.key} className="hover:shadow-md transition-shadow">
            <CardHeader>
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  {statusIcon(s.status)}
                  <div>
                    <CardTitle className="text-base">{s.key} {s.title}</CardTitle>
                    <CardDescription className="mt-1">{s.description}</CardDescription>
                  </div>
                </div>
                {statusBadge(s.status)}
              </div>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-3 mb-3">
                <div className="text-2xl font-bold">{s.earnedMarks.toFixed(0)} <span className="text-sm text-muted-foreground">/ {s.maxMarks}</span></div>
                <Progress value={s.percentage} className="flex-1 h-2" />
                <span className="text-sm font-medium text-primary">{s.percentage.toFixed(0)}%</span>
              </div>
              {/* Guidelines */}
              <div className="rounded-lg bg-muted/40 p-3 mb-3">
                <p className="text-xs font-medium text-muted-foreground mb-1.5">Evaluation Guidelines:</p>
                <ul className="space-y-0.5">
                  {s.guidelines.map((g, i) => (
                    <li key={i} className="text-xs text-muted-foreground flex items-start gap-1.5">
                      <span className="text-primary mt-0.5">â€¢</span> {g}
                    </li>
                  ))}
                </ul>
              </div>
              {/* Data Points */}
              <div className="grid grid-cols-2 gap-2">
                {s.dataPoints.map((dp, i) => (
                  <div key={i} className="flex items-center justify-between rounded border px-2 py-1.5">
                    <span className="text-xs text-muted-foreground">{dp.label}</span>
                    <span className="text-xs font-medium">{dp.value}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Summary Stats */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader><CardTitle className="text-sm">Laboratory Summary</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">Total Labs</span><span className="font-medium">{labs.length}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Total Equipment</span><span className="font-medium">{equipment.reduce((s, e) => s + e.quantity, 0)}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Operational</span><span className="font-medium text-success">{equipment.filter((e) => e.status === 'operational').length}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Non-functional</span><span className="font-medium text-destructive">{equipment.filter((e) => e.status === 'non_functional').length}</span></div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-sm">Technical Staff Summary</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">Total Staff</span><span className="font-medium">{staff.length}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Active</span><span className="font-medium text-success">{staff.filter((s) => s.status === 'active').length}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Regular</span><span className="font-medium">{staff.filter((s) => s.employment_type === 'regular').length}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Contract</span><span className="font-medium">{staff.filter((s) => s.employment_type === 'contract').length}</span></div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-sm">Evidence Summary</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">Total Evidence</span><span className="font-medium">{evidence.length}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Verified</span><span className="font-medium text-success">{evidence.filter((e) => e.verification_status === 'verified').length}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Pending</span><span className="font-medium text-warning">{evidence.filter((e) => e.verification_status === 'pending').length}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Rejected</span><span className="font-medium text-destructive">{evidence.filter((e) => e.verification_status === 'rejected').length}</span></div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// ===================== LABORATORIES TAB =====================
function LaboratoriesTab({ labs, onReload }: { labs: C6Laboratory[]; onReload: () => void }) {
  const { toast } = useToast();
  const [showAdd, setShowAdd] = useState(false);
  const [editTarget, setEditTarget] = useState<C6Laboratory | null>(null);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState({
    lab_name: '', lab_code: '', department: 'Computer Science', academic_year: '2025-2026',
    floor_area_sqm: '0', capacity: '0', utilization_pct: '0', lab_in_charge: '',
    established_year: '', purpose: '',
  });

  const filtered = labs.filter((l) =>
    l.lab_name.toLowerCase().includes(search.toLowerCase()) ||
    (l.lab_code ?? '').toLowerCase().includes(search.toLowerCase()) ||
    l.department.toLowerCase().includes(search.toLowerCase())
  );

  const handleSubmit = async () => {
    if (!form.lab_name.trim()) {
      toast({ title: 'Missing field', description: 'Lab name is required', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      await upsertLaboratory({
        lab_name: form.lab_name.trim(),
        lab_code: form.lab_code.trim() || null,
        department: form.department,
        academic_year: form.academic_year,
        floor_area_sqm: Number(form.floor_area_sqm) || 0,
        capacity: Number(form.capacity) || 0,
        utilization_pct: Number(form.utilization_pct) || 0,
        lab_in_charge: form.lab_in_charge.trim() || null,
        established_year: form.established_year ? Number(form.established_year) : null,
        purpose: form.purpose.trim() || null,
      });
      toast({ title: 'Laboratory saved', description: `${form.lab_name} has been saved.` });
      setShowAdd(false);
      setEditTarget(null);
      setForm({ lab_name: '', lab_code: '', department: 'Computer Science', academic_year: '2025-2026', floor_area_sqm: '0', capacity: '0', utilization_pct: '0', lab_in_charge: '', established_year: '', purpose: '' });
      onReload();
    } catch (err) {
      toast({ title: 'Error', description: String(err), variant: 'destructive' });
    }
    setSaving(false);
  };

  const handleEdit = (lab: C6Laboratory) => {
    setEditTarget(lab);
    setForm({
      lab_name: lab.lab_name, lab_code: lab.lab_code ?? '', department: lab.department,
      academic_year: lab.academic_year, floor_area_sqm: String(lab.floor_area_sqm),
      capacity: String(lab.capacity), utilization_pct: String(lab.utilization_pct),
      lab_in_charge: lab.lab_in_charge ?? '', established_year: lab.established_year ? String(lab.established_year) : '',
      purpose: lab.purpose ?? '',
    });
    setShowAdd(true);
  };

  const handleDelete = async (lab: C6Laboratory) => {
    try {
      await deleteLaboratory(lab.id);
      toast({ title: 'Laboratory deleted', description: `${lab.lab_name} removed.` });
      onReload();
    } catch {
      toast({ title: 'Error', description: 'Failed to delete laboratory', variant: 'destructive' });
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <CardTitle>Laboratory Management</CardTitle>
            <CardDescription>Register and manage laboratories across departments</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Search labs..." className="pl-8 w-48" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <Button onClick={() => { setEditTarget(null); setForm({ lab_name: '', lab_code: '', department: 'Computer Science', academic_year: '2025-2026', floor_area_sqm: '0', capacity: '0', utilization_pct: '0', lab_in_charge: '', established_year: '', purpose: '' }); setShowAdd(true); }}>
              <Plus className="mr-2 h-4 w-4" />Add Lab
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
            <FlaskConical className="h-12 w-12 mb-2" />
            <p>No laboratories found. Click &quot;Add Lab&quot; to register one.</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Lab Name</TableHead><TableHead>Code</TableHead><TableHead>Department</TableHead>
                <TableHead>Year</TableHead><TableHead className="text-center">Area (sqm)</TableHead>
                <TableHead className="text-center">Capacity</TableHead><TableHead className="text-center">Utilization</TableHead>
                <TableHead>In Charge</TableHead><TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((lab) => (
                <TableRow key={lab.id} className="hover:bg-muted/50">
                  <TableCell className="font-medium">{lab.lab_name}</TableCell>
                  <TableCell>{lab.lab_code ?? '-'}</TableCell>
                  <TableCell>{lab.department}</TableCell>
                  <TableCell>{lab.academic_year}</TableCell>
                  <TableCell className="text-center">{lab.floor_area_sqm}</TableCell>
                  <TableCell className="text-center">{lab.capacity}</TableCell>
                  <TableCell className="text-center">
                    <div className="flex flex-col items-center gap-1">
                      <span className={lab.utilization_pct >= 70 ? 'text-success font-medium' : lab.utilization_pct >= 40 ? 'text-warning' : 'text-destructive'}>
                        {lab.utilization_pct}%
                      </span>
                      <Progress value={lab.utilization_pct} className="w-16 h-1" />
                    </div>
                  </TableCell>
                  <TableCell>{lab.lab_in_charge ?? '-'}</TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon"><MoreVertical className="h-4 w-4" /></Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => handleEdit(lab)}><Edit3 className="mr-2 h-4 w-4" />Edit</DropdownMenuItem>
                        <DropdownMenuItem className="text-destructive" onClick={() => handleDelete(lab)}><Trash2 className="mr-2 h-4 w-4" />Delete</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>

      <Dialog open={showAdd} onOpenChange={setShowAdd}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editTarget ? 'Edit Laboratory' : 'Add Laboratory'}</DialogTitle>
            <DialogDescription>Enter laboratory details. Saving with the same lab name and year will update the existing entry.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2 md:grid-cols-2">
            <div className="space-y-2"><Label>Lab Name *</Label><Input value={form.lab_name} onChange={(e) => setForm({ ...form, lab_name: e.target.value })} placeholder="Network Lab" /></div>
            <div className="space-y-2"><Label>Lab Code</Label><Input value={form.lab_code} onChange={(e) => setForm({ ...form, lab_code: e.target.value })} placeholder="CS-LAB-01" /></div>
            <div className="space-y-2"><Label>Department</Label><Select value={form.department} onValueChange={(v) => setForm({ ...form, department: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{DEPARTMENTS.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-2"><Label>Academic Year</Label><Select value={form.academic_year} onValueChange={(v) => setForm({ ...form, academic_year: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{ACADEMIC_YEARS.map((y) => <SelectItem key={y} value={y}>{y}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-2"><Label>Floor Area (sqm)</Label><Input type="number" min="0" value={form.floor_area_sqm} onChange={(e) => setForm({ ...form, floor_area_sqm: e.target.value })} /></div>
            <div className="space-y-2"><Label>Capacity</Label><Input type="number" min="0" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} /></div>
            <div className="space-y-2"><Label>Utilization %</Label><Input type="number" min="0" max="100" value={form.utilization_pct} onChange={(e) => setForm({ ...form, utilization_pct: e.target.value })} /></div>
            <div className="space-y-2"><Label>Lab In Charge</Label><Input value={form.lab_in_charge} onChange={(e) => setForm({ ...form, lab_in_charge: e.target.value })} placeholder="Dr. Jane Doe" /></div>
            <div className="space-y-2"><Label>Established Year</Label><Input type="number" value={form.established_year} onChange={(e) => setForm({ ...form, established_year: e.target.value })} placeholder="2015" /></div>
            <div className="space-y-2 md:col-span-2"><Label>Purpose / Description</Label><Textarea value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} placeholder="Network configuration, routing, switching lab..." /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAdd(false)} disabled={saving}>Cancel</Button>
            <Button onClick={handleSubmit} disabled={saving}>{saving ? 'Saving...' : editTarget ? 'Update' : 'Add Laboratory'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

// ===================== EQUIPMENT TAB =====================
function EquipmentTab({ equipment, labs, onReload }: { equipment: C6Equipment[]; labs: C6Laboratory[]; onReload: () => void }) {
  const { toast } = useToast();
  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState({
    lab_id: '', equipment_name: '', make_model: '', department: 'Computer Science',
    academic_year: '2025-2026', quantity: '1', unit_cost: '0', purchase_date: '',
    condition_status: 'good', status: 'operational', last_service_date: '',
  });

  const filtered = equipment.filter((e) =>
    e.equipment_name.toLowerCase().includes(search.toLowerCase()) ||
    (e.make_model ?? '').toLowerCase().includes(search.toLowerCase())
  );

  const handleSubmit = async () => {
    if (!form.equipment_name.trim()) {
      toast({ title: 'Missing field', description: 'Equipment name is required', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      await insertEquipment({
        lab_id: form.lab_id || null,
        equipment_name: form.equipment_name.trim(),
        make_model: form.make_model.trim() || null,
        department: form.department,
        academic_year: form.academic_year,
        quantity: Number(form.quantity) || 1,
        unit_cost: Number(form.unit_cost) || 0,
        purchase_date: form.purchase_date || null,
        condition_status: form.condition_status,
        status: form.status,
        last_service_date: form.last_service_date || null,
      });
      toast({ title: 'Equipment added', description: `${form.equipment_name} has been added.` });
      setShowAdd(false);
      setForm({ lab_id: '', equipment_name: '', make_model: '', department: 'Computer Science', academic_year: '2025-2026', quantity: '1', unit_cost: '0', purchase_date: '', condition_status: 'good', status: 'operational', last_service_date: '' });
      onReload();
    } catch (err) {
      toast({ title: 'Error', description: String(err), variant: 'destructive' });
    }
    setSaving(false);
  };

  const handleDelete = async (item: C6Equipment) => {
    try {
      await deleteEquipment(item.id);
      toast({ title: 'Equipment deleted' });
      onReload();
    } catch {
      toast({ title: 'Error', description: 'Failed to delete', variant: 'destructive' });
    }
  };

  const condBadge = (cond: string) => {
    if (cond === 'excellent' || cond === 'good') return <Badge variant="success">{cond}</Badge>;
    if (cond === 'fair') return <Badge variant="warning">{cond}</Badge>;
    return <Badge variant="destructive">{cond}</Badge>;
  };
  const statusBadge = (status: string) => {
    if (status === 'operational') return <Badge variant="success">Operational</Badge>;
    if (status === 'under_repair') return <Badge variant="warning">Under Repair</Badge>;
    return <Badge variant="destructive">{status.replace('_', ' ')}</Badge>;
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div><CardTitle>Equipment & Facilities</CardTitle><CardDescription>Track equipment in each laboratory</CardDescription></div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Search equipment..." className="pl-8 w-48" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <Button onClick={() => setShowAdd(true)}><Plus className="mr-2 h-4 w-4" />Add Equipment</Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
            <Microscope className="h-12 w-12 mb-2" />
            <p>No equipment found. Click &quot;Add Equipment&quot; to register.</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Equipment</TableHead><TableHead>Make/Model</TableHead><TableHead>Department</TableHead>
                <TableHead className="text-center">Qty</TableHead><TableHead className="text-center">Unit Cost</TableHead>
                <TableHead>Condition</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((e) => (
                <TableRow key={e.id} className="hover:bg-muted/50">
                  <TableCell className="font-medium">{e.equipment_name}</TableCell>
                  <TableCell>{e.make_model ?? '-'}</TableCell>
                  <TableCell>{e.department}</TableCell>
                  <TableCell className="text-center">{e.quantity}</TableCell>
                  <TableCell className="text-center">â‚¹{e.unit_cost.toLocaleString()}</TableCell>
                  <TableCell>{condBadge(e.condition_status)}</TableCell>
                  <TableCell>{statusBadge(e.status)}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="icon" onClick={() => handleDelete(e)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>

      <Dialog open={showAdd} onOpenChange={setShowAdd}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Add Equipment</DialogTitle><DialogDescription>Register new equipment in a laboratory</DialogDescription></DialogHeader>
          <div className="grid gap-4 py-2 md:grid-cols-2">
            <div className="space-y-2"><Label>Equipment Name *</Label><Input value={form.equipment_name} onChange={(e) => setForm({ ...form, equipment_name: e.target.value })} placeholder="Oscilloscope" /></div>
            <div className="space-y-2"><Label>Make / Model</Label><Input value={form.make_model} onChange={(e) => setForm({ ...form, make_model: e.target.value })} placeholder="Tektronix TBS1052B" /></div>
            <div className="space-y-2"><Label>Assign to Lab</Label><Select value={form.lab_id} onValueChange={(v) => setForm({ ...form, lab_id: v })}><SelectTrigger><SelectValue placeholder="Select lab (optional)" /></SelectTrigger><SelectContent>{labs.map((l) => <SelectItem key={l.id} value={l.id}>{l.lab_name}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-2"><Label>Department</Label><Select value={form.department} onValueChange={(v) => setForm({ ...form, department: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{DEPARTMENTS.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-2"><Label>Academic Year</Label><Select value={form.academic_year} onValueChange={(v) => setForm({ ...form, academic_year: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{ACADEMIC_YEARS.map((y) => <SelectItem key={y} value={y}>{y}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-2"><Label>Quantity</Label><Input type="number" min="1" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} /></div>
            <div className="space-y-2"><Label>Unit Cost (â‚¹)</Label><Input type="number" min="0" value={form.unit_cost} onChange={(e) => setForm({ ...form, unit_cost: e.target.value })} /></div>
            <div className="space-y-2"><Label>Purchase Date</Label><Input type="date" value={form.purchase_date} onChange={(e) => setForm({ ...form, purchase_date: e.target.value })} /></div>
            <div className="space-y-2"><Label>Condition</Label><Select value={form.condition_status} onValueChange={(v) => setForm({ ...form, condition_status: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{EQUIPMENT_CONDITIONS.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-2"><Label>Status</Label><Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{EQUIPMENT_STATUS.map((s) => <SelectItem key={s} value={s}>{s.replace('_', ' ')}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-2"><Label>Last Service Date</Label><Input type="date" value={form.last_service_date} onChange={(e) => setForm({ ...form, last_service_date: e.target.value })} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAdd(false)} disabled={saving}>Cancel</Button>
            <Button onClick={handleSubmit} disabled={saving}>{saving ? 'Saving...' : 'Add Equipment'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

// ===================== TECHNICAL STAFF TAB =====================
function TechnicalStaffTab({ staff, onReload }: { staff: C6TechnicalStaff[]; onReload: () => void }) {
  const { toast } = useToast();
  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState({
    name: '', designation: '', department: 'Computer Science', academic_year: '2025-2026',
    qualification: '', lab_assigned: '', experience_years: '0', employment_type: 'regular', status: 'active',
  });

  const filtered = staff.filter((s) =>
    s.name.toLowerCase().includes(search.toLowerCase()) ||
    s.designation.toLowerCase().includes(search.toLowerCase())
  );

  const handleSubmit = async () => {
    if (!form.name.trim() || !form.designation.trim()) {
      toast({ title: 'Missing fields', description: 'Name and designation are required', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      await insertTechnicalStaff({
        name: form.name.trim(), designation: form.designation.trim(),
        department: form.department, academic_year: form.academic_year,
        qualification: form.qualification.trim() || null,
        lab_assigned: form.lab_assigned.trim() || null,
        experience_years: Number(form.experience_years) || 0,
        employment_type: form.employment_type, status: form.status,
      });
      toast({ title: 'Staff added', description: `${form.name} has been added.` });
      setShowAdd(false);
      setForm({ name: '', designation: '', department: 'Computer Science', academic_year: '2025-2026', qualification: '', lab_assigned: '', experience_years: '0', employment_type: 'regular', status: 'active' });
      onReload();
    } catch (err) {
      toast({ title: 'Error', description: String(err), variant: 'destructive' });
    }
    setSaving(false);
  };

  const handleDelete = async (item: C6TechnicalStaff) => {
    try {
      await deleteTechnicalStaff(item.id);
      toast({ title: 'Staff deleted' });
      onReload();
    } catch {
      toast({ title: 'Error', description: 'Failed to delete', variant: 'destructive' });
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div><CardTitle>Technical Staff</CardTitle><CardDescription>Technical manpower assigned to laboratories</CardDescription></div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Search staff..." className="pl-8 w-48" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <Button onClick={() => setShowAdd(true)}><Plus className="mr-2 h-4 w-4" />Add Staff</Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
            <HardHat className="h-12 w-12 mb-2" />
            <p>No technical staff found. Click &quot;Add Staff&quot; to register.</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead><TableHead>Designation</TableHead><TableHead>Department</TableHead>
                <TableHead>Qualification</TableHead><TableHead>Lab Assigned</TableHead>
                <TableHead className="text-center">Exp (yrs)</TableHead><TableHead>Type</TableHead><TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((s) => (
                <TableRow key={s.id} className="hover:bg-muted/50">
                  <TableCell className="font-medium">{s.name}</TableCell>
                  <TableCell>{s.designation}</TableCell>
                  <TableCell>{s.department}</TableCell>
                  <TableCell>{s.qualification ?? '-'}</TableCell>
                  <TableCell>{s.lab_assigned ?? '-'}</TableCell>
                  <TableCell className="text-center">{s.experience_years}</TableCell>
                  <TableCell><Badge variant="secondary">{s.employment_type}</Badge></TableCell>
                  <TableCell>
                    <Badge variant={s.status === 'active' ? 'success' : s.status === 'on_leave' ? 'warning' : 'secondary'}>
                      {s.status.replace('_', ' ')}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="icon" onClick={() => handleDelete(s)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>

      <Dialog open={showAdd} onOpenChange={setShowAdd}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Add Technical Staff</DialogTitle><DialogDescription>Register technical manpower</DialogDescription></DialogHeader>
          <div className="grid gap-4 py-2 md:grid-cols-2">
            <div className="space-y-2"><Label>Name *</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="John Doe" /></div>
            <div className="space-y-2"><Label>Designation *</Label><Input value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} placeholder="Lab Technician" /></div>
            <div className="space-y-2"><Label>Department</Label><Select value={form.department} onValueChange={(v) => setForm({ ...form, department: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{DEPARTMENTS.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-2"><Label>Academic Year</Label><Select value={form.academic_year} onValueChange={(v) => setForm({ ...form, academic_year: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{ACADEMIC_YEARS.map((y) => <SelectItem key={y} value={y}>{y}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-2"><Label>Qualification</Label><Input value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} placeholder="Diploma in Electronics" /></div>
            <div className="space-y-2"><Label>Lab Assigned</Label><Input value={form.lab_assigned} onChange={(e) => setForm({ ...form, lab_assigned: e.target.value })} placeholder="Network Lab" /></div>
            <div className="space-y-2"><Label>Experience (years)</Label><Input type="number" min="0" value={form.experience_years} onChange={(e) => setForm({ ...form, experience_years: e.target.value })} /></div>
            <div className="space-y-2"><Label>Employment Type</Label><Select value={form.employment_type} onValueChange={(v) => setForm({ ...form, employment_type: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{EMPLOYMENT_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-2"><Label>Status</Label><Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{STAFF_STATUS.map((s) => <SelectItem key={s} value={s}>{s.replace('_', ' ')}</SelectItem>)}</SelectContent></Select></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAdd(false)} disabled={saving}>Cancel</Button>
            <Button onClick={handleSubmit} disabled={saving}>{saving ? 'Saving...' : 'Add Staff'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

// ===================== MAINTENANCE TAB =====================
function MaintenanceTab({ maintenance, labs, onReload }: { maintenance: C6MaintenanceRecord[]; labs: C6Laboratory[]; onReload: () => void }) {
  const { toast } = useToast();
  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    lab_id: '', equipment_name: '', department: 'Computer Science', academic_year: '2025-2026',
    maintenance_type: 'preventive', description: '', cost: '0', service_date: '',
    next_service_date: '', performed_by: '', status: 'completed',
  });

  const handleSubmit = async () => {
    setSaving(true);
    try {
      await insertMaintenance({
        lab_id: form.lab_id || null,
        equipment_name: form.equipment_name.trim() || null,
        department: form.department, academic_year: form.academic_year,
        maintenance_type: form.maintenance_type,
        description: form.description.trim() || null,
        cost: Number(form.cost) || 0,
        service_date: form.service_date || null,
        next_service_date: form.next_service_date || null,
        performed_by: form.performed_by.trim() || null,
        status: form.status,
      });
      toast({ title: 'Maintenance record added' });
      setShowAdd(false);
      setForm({ lab_id: '', equipment_name: '', department: 'Computer Science', academic_year: '2025-2026', maintenance_type: 'preventive', description: '', cost: '0', service_date: '', next_service_date: '', performed_by: '', status: 'completed' });
      onReload();
    } catch (err) {
      toast({ title: 'Error', description: String(err), variant: 'destructive' });
    }
    setSaving(false);
  };

  const handleDelete = async (item: C6MaintenanceRecord) => {
    try {
      await deleteMaintenance(item.id);
      toast({ title: 'Record deleted' });
      onReload();
    } catch {
      toast({ title: 'Error', description: 'Failed to delete', variant: 'destructive' });
    }
  };

  const statusBadge = (status: string) => {
    if (status === 'completed') return <Badge variant="success">Completed</Badge>;
    if (status === 'in_progress') return <Badge variant="warning">In Progress</Badge>;
    if (status === 'scheduled') return <Badge variant="secondary">Scheduled</Badge>;
    return <Badge variant="destructive">Overdue</Badge>;
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div><CardTitle>Maintenance Records</CardTitle><CardDescription>Track lab and equipment maintenance</CardDescription></div>
          <Button onClick={() => setShowAdd(true)}><Plus className="mr-2 h-4 w-4" />Add Record</Button>
        </div>
      </CardHeader>
      <CardContent>
        {maintenance.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
            <Wrench className="h-12 w-12 mb-2" />
            <p>No maintenance records found. Click &quot;Add Record&quot; to create one.</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Equipment</TableHead><TableHead>Department</TableHead><TableHead>Type</TableHead>
                <TableHead>Description</TableHead><TableHead className="text-center">Cost</TableHead>
                <TableHead>Service Date</TableHead><TableHead>Performed By</TableHead><TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {maintenance.map((m) => (
                <TableRow key={m.id} className="hover:bg-muted/50">
                  <TableCell className="font-medium">{m.equipment_name ?? '-'}</TableCell>
                  <TableCell>{m.department}</TableCell>
                  <TableCell><Badge variant="secondary">{m.maintenance_type}</Badge></TableCell>
                  <TableCell className="max-w-xs truncate text-sm">{m.description ?? '-'}</TableCell>
                  <TableCell className="text-center">â‚¹{m.cost.toLocaleString()}</TableCell>
                  <TableCell className="text-sm">{m.service_date ?? '-'}</TableCell>
                  <TableCell className="text-sm">{m.performed_by ?? '-'}</TableCell>
                  <TableCell>{statusBadge(m.status)}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="icon" onClick={() => handleDelete(m)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>

      <Dialog open={showAdd} onOpenChange={setShowAdd}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Add Maintenance Record</DialogTitle></DialogHeader>
          <div className="grid gap-4 py-2 md:grid-cols-2">
            <div className="space-y-2"><Label>Lab</Label><Select value={form.lab_id} onValueChange={(v) => setForm({ ...form, lab_id: v })}><SelectTrigger><SelectValue placeholder="Select lab (optional)" /></SelectTrigger><SelectContent>{labs.map((l) => <SelectItem key={l.id} value={l.id}>{l.lab_name}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-2"><Label>Equipment Name</Label><Input value={form.equipment_name} onChange={(e) => setForm({ ...form, equipment_name: e.target.value })} placeholder="Oscilloscope" /></div>
            <div className="space-y-2"><Label>Department</Label><Select value={form.department} onValueChange={(v) => setForm({ ...form, department: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{DEPARTMENTS.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-2"><Label>Academic Year</Label><Select value={form.academic_year} onValueChange={(v) => setForm({ ...form, academic_year: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{ACADEMIC_YEARS.map((y) => <SelectItem key={y} value={y}>{y}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-2"><Label>Maintenance Type</Label><Select value={form.maintenance_type} onValueChange={(v) => setForm({ ...form, maintenance_type: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{MAINTENANCE_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-2"><Label>Cost (â‚¹)</Label><Input type="number" min="0" value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value })} /></div>
            <div className="space-y-2"><Label>Service Date</Label><Input type="date" value={form.service_date} onChange={(e) => setForm({ ...form, service_date: e.target.value })} /></div>
            <div className="space-y-2"><Label>Next Service Date</Label><Input type="date" value={form.next_service_date} onChange={(e) => setForm({ ...form, next_service_date: e.target.value })} /></div>
            <div className="space-y-2"><Label>Performed By</Label><Input value={form.performed_by} onChange={(e) => setForm({ ...form, performed_by: e.target.value })} /></div>
            <div className="space-y-2"><Label>Status</Label><Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{MAINTENANCE_STATUS.map((s) => <SelectItem key={s} value={s}>{s.replace('_', ' ')}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-2 md:col-span-2"><Label>Description</Label><Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAdd(false)} disabled={saving}>Cancel</Button>
            <Button onClick={handleSubmit} disabled={saving}>{saving ? 'Saving...' : 'Add Record'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

// ===================== PROJECT LAB TAB =====================
function ProjectLabTab({ projects, onReload }: { projects: C6ProjectLab[]; onReload: () => void }) {
  const { toast } = useToast();
  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    project_title: '', department: 'Computer Science', academic_year: '2025-2026',
    lab_name: '', student_count: '0', faculty_mentor: '', funding_source: '',
    amount: '0', outcome: '', start_date: '', end_date: '', status: 'ongoing',
  });

  const handleSubmit = async () => {
    if (!form.project_title.trim()) {
      toast({ title: 'Missing field', description: 'Project title is required', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      await insertProjectLab({
        project_title: form.project_title.trim(),
        department: form.department, academic_year: form.academic_year,
        lab_name: form.lab_name.trim() || null,
        student_count: Number(form.student_count) || 0,
        faculty_mentor: form.faculty_mentor.trim() || null,
        funding_source: form.funding_source.trim() || null,
        amount: Number(form.amount) || 0,
        outcome: form.outcome.trim() || null,
        start_date: form.start_date || null,
        end_date: form.end_date || null,
        status: form.status,
      });
      toast({ title: 'Project added' });
      setShowAdd(false);
      setForm({ project_title: '', department: 'Computer Science', academic_year: '2025-2026', lab_name: '', student_count: '0', faculty_mentor: '', funding_source: '', amount: '0', outcome: '', start_date: '', end_date: '', status: 'ongoing' });
      onReload();
    } catch (err) {
      toast({ title: 'Error', description: String(err), variant: 'destructive' });
    }
    setSaving(false);
  };

  const handleDelete = async (item: C6ProjectLab) => {
    try {
      await deleteProjectLab(item.id);
      toast({ title: 'Project deleted' });
      onReload();
    } catch {
      toast({ title: 'Error', description: 'Failed to delete', variant: 'destructive' });
    }
  };

  const statusBadge = (status: string) => {
    if (status === 'completed') return <Badge variant="success">Completed</Badge>;
    if (status === 'ongoing') return <Badge variant="warning">Ongoing</Badge>;
    return <Badge variant="secondary">{status}</Badge>;
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div><CardTitle>Project Laboratory</CardTitle><CardDescription>Student projects in dedicated lab spaces</CardDescription></div>
          <Button onClick={() => setShowAdd(true)}><Plus className="mr-2 h-4 w-4" />Add Project</Button>
        </div>
      </CardHeader>
      <CardContent>
        {projects.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
            <FolderKanban className="h-12 w-12 mb-2" />
            <p>No project lab entries found. Click &quot;Add Project&quot; to create one.</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Project Title</TableHead><TableHead>Department</TableHead><TableHead>Lab</TableHead>
                <TableHead className="text-center">Students</TableHead><TableHead>Mentor</TableHead>
                <TableHead className="text-center">Funding</TableHead><TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {projects.map((p) => (
                <TableRow key={p.id} className="hover:bg-muted/50">
                  <TableCell className="font-medium">{p.project_title}</TableCell>
                  <TableCell>{p.department}</TableCell>
                  <TableCell>{p.lab_name ?? '-'}</TableCell>
                  <TableCell className="text-center">{p.student_count}</TableCell>
                  <TableCell>{p.faculty_mentor ?? '-'}</TableCell>
                  <TableCell className="text-center">{p.funding_source ? `â‚¹${p.amount.toLocaleString()}` : '-'}</TableCell>
                  <TableCell>{statusBadge(p.status)}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="icon" onClick={() => handleDelete(p)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>

      <Dialog open={showAdd} onOpenChange={setShowAdd}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Add Project</DialogTitle></DialogHeader>
          <div className="grid gap-4 py-2 md:grid-cols-2">
            <div className="space-y-2 md:col-span-2"><Label>Project Title *</Label><Input value={form.project_title} onChange={(e) => setForm({ ...form, project_title: e.target.value })} /></div>
            <div className="space-y-2"><Label>Department</Label><Select value={form.department} onValueChange={(v) => setForm({ ...form, department: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{DEPARTMENTS.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-2"><Label>Academic Year</Label><Select value={form.academic_year} onValueChange={(v) => setForm({ ...form, academic_year: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{ACADEMIC_YEARS.map((y) => <SelectItem key={y} value={y}>{y}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-2"><Label>Lab Name</Label><Input value={form.lab_name} onChange={(e) => setForm({ ...form, lab_name: e.target.value })} /></div>
            <div className="space-y-2"><Label>Student Count</Label><Input type="number" min="0" value={form.student_count} onChange={(e) => setForm({ ...form, student_count: e.target.value })} /></div>
            <div className="space-y-2"><Label>Faculty Mentor</Label><Input value={form.faculty_mentor} onChange={(e) => setForm({ ...form, faculty_mentor: e.target.value })} /></div>
            <div className="space-y-2"><Label>Funding Source</Label><Input value={form.funding_source} onChange={(e) => setForm({ ...form, funding_source: e.target.value })} placeholder="DST / Industry" /></div>
            <div className="space-y-2"><Label>Amount (â‚¹)</Label><Input type="number" min="0" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></div>
            <div className="space-y-2"><Label>Start Date</Label><Input type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} /></div>
            <div className="space-y-2"><Label>End Date</Label><Input type="date" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} /></div>
            <div className="space-y-2"><Label>Status</Label><Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{PROJECT_STATUS.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-2 md:col-span-2"><Label>Outcome</Label><Textarea value={form.outcome} onChange={(e) => setForm({ ...form, outcome: e.target.value })} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAdd(false)} disabled={saving}>Cancel</Button>
            <Button onClick={handleSubmit} disabled={saving}>{saving ? 'Saving...' : 'Add Project'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

// ===================== SAFETY TAB =====================
function SafetyTab({ safety, onReload }: { safety: C6SafetyChecklist[]; onReload: () => void }) {
  const { toast } = useToast();
  const [showAdd, setShowAdd] = useState(false);
  const [editTarget, setEditTarget] = useState<C6SafetyChecklist | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<Record<string, string | boolean>>({
    lab_name: '', department: 'Computer Science', academic_year: '2025-2026',
    fire_safety: false, first_aid: false, emergency_exit: false, electrical_safety: false,
    chemical_safety: false, safety_training: false, signage: false, ppe: false,
    inspection_date: '', inspected_by: '', remarks: '',
  });

  const handleSubmit = async () => {
    if (!form.lab_name.toString().trim()) {
      toast({ title: 'Missing field', description: 'Lab name is required', variant: 'destructive' });
      return;
    }
    const checkedItems = SAFETY_CHECKLIST_ITEMS.filter((item) => form[item.key] === true).length;
    const compliancePct = Math.round((checkedItems / SAFETY_CHECKLIST_ITEMS.length) * 100);
    setSaving(true);
    try {
      await upsertSafetyChecklist({
        lab_name: form.lab_name.toString().trim(),
        department: form.department.toString(),
        academic_year: form.academic_year.toString(),
        fire_safety: Boolean(form.fire_safety),
        first_aid: Boolean(form.first_aid),
        emergency_exit: Boolean(form.emergency_exit),
        electrical_safety: Boolean(form.electrical_safety),
        chemical_safety: Boolean(form.chemical_safety),
        safety_training: Boolean(form.safety_training),
        signage: Boolean(form.signage),
        ppe: Boolean(form.ppe),
        inspection_date: form.inspection_date.toString() || null,
        inspected_by: form.inspected_by.toString().trim() || null,
        remarks: form.remarks.toString().trim() || null,
        compliance_pct: compliancePct,
      });
      toast({ title: 'Safety checklist saved', description: `Compliance: ${compliancePct}%` });
      setShowAdd(false);
      setEditTarget(null);
      setForm({ lab_name: '', department: 'Computer Science', academic_year: '2025-2026', fire_safety: false, first_aid: false, emergency_exit: false, electrical_safety: false, chemical_safety: false, safety_training: false, signage: false, ppe: false, inspection_date: '', inspected_by: '', remarks: '' });
      onReload();
    } catch (err) {
      toast({ title: 'Error', description: String(err), variant: 'destructive' });
    }
    setSaving(false);
  };

  const handleEdit = (item: C6SafetyChecklist) => {
    setEditTarget(item);
    setForm({
      lab_name: item.lab_name, department: item.department, academic_year: item.academic_year,
      fire_safety: item.fire_safety, first_aid: item.first_aid, emergency_exit: item.emergency_exit,
      electrical_safety: item.electrical_safety, chemical_safety: item.chemical_safety,
      safety_training: item.safety_training, signage: item.signage, ppe: item.ppe,
      inspection_date: item.inspection_date ?? '', inspected_by: item.inspected_by ?? '', remarks: item.remarks ?? '',
    });
    setShowAdd(true);
  };

  const handleDelete = async (item: C6SafetyChecklist) => {
    try {
      await deleteSafetyChecklist(item.id);
      toast({ title: 'Checklist deleted' });
      onReload();
    } catch {
      toast({ title: 'Error', description: 'Failed to delete', variant: 'destructive' });
    }
  };

  const complianceBadge = (pct: number) => {
    if (pct >= 90) return <Badge variant="success">{pct}%</Badge>;
    if (pct >= 70) return <Badge variant="warning">{pct}%</Badge>;
    return <Badge variant="destructive">{pct}%</Badge>;
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div><CardTitle>Safety Checklist</CardTitle><CardDescription>Lab safety compliance inspections</CardDescription></div>
          <Button onClick={() => { setEditTarget(null); setForm({ lab_name: '', department: 'Computer Science', academic_year: '2025-2026', fire_safety: false, first_aid: false, emergency_exit: false, electrical_safety: false, chemical_safety: false, safety_training: false, signage: false, ppe: false, inspection_date: '', inspected_by: '', remarks: '' }); setShowAdd(true); }}>
            <Plus className="mr-2 h-4 w-4" />Add Checklist
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {safety.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
            <Shield className="h-12 w-12 mb-2" />
            <p>No safety checklists found. Click &quot;Add Checklist&quot; to create one.</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Lab</TableHead><TableHead>Department</TableHead><TableHead>Year</TableHead>
                <TableHead>Inspection Date</TableHead><TableHead>Inspected By</TableHead>
                <TableHead className="text-center">Compliance</TableHead><TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {safety.map((s) => (
                <TableRow key={s.id} className="hover:bg-muted/50">
                  <TableCell className="font-medium">{s.lab_name}</TableCell>
                  <TableCell>{s.department}</TableCell>
                  <TableCell>{s.academic_year}</TableCell>
                  <TableCell className="text-sm">{s.inspection_date ?? '-'}</TableCell>
                  <TableCell className="text-sm">{s.inspected_by ?? '-'}</TableCell>
                  <TableCell className="text-center">{complianceBadge(s.compliance_pct)}</TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon"><MoreVertical className="h-4 w-4" /></Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => handleEdit(s)}><Edit3 className="mr-2 h-4 w-4" />Edit</DropdownMenuItem>
                        <DropdownMenuItem className="text-destructive" onClick={() => handleDelete(s)}><Trash2 className="mr-2 h-4 w-4" />Delete</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>

      <Dialog open={showAdd} onOpenChange={setShowAdd}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editTarget ? 'Edit Safety Checklist' : 'Add Safety Checklist'}</DialogTitle>
            <DialogDescription>Check all items that are compliant in the lab</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-2"><Label>Lab Name *</Label><Input value={form.lab_name as string} onChange={(e) => setForm({ ...form, lab_name: e.target.value })} /></div>
              <div className="space-y-2"><Label>Department</Label><Select value={form.department as string} onValueChange={(v) => setForm({ ...form, department: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{DEPARTMENTS.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent></Select></div>
              <div className="space-y-2"><Label>Academic Year</Label><Select value={form.academic_year as string} onValueChange={(v) => setForm({ ...form, academic_year: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{ACADEMIC_YEARS.map((y) => <SelectItem key={y} value={y}>{y}</SelectItem>)}</SelectContent></Select></div>
            </div>
            <div className="space-y-3 rounded-lg border p-4">
              <p className="text-sm font-medium">Safety Items</p>
              <div className="grid gap-3 md:grid-cols-2">
                {SAFETY_CHECKLIST_ITEMS.map((item) => (
                  <div key={item.key} className="flex items-center space-x-2">
                    <Checkbox
                      id={item.key}
                      checked={form[item.key] as boolean}
                      onCheckedChange={(checked) => setForm({ ...form, [item.key]: checked === true })}
                    />
                    <Label htmlFor={item.key} className="text-sm font-normal cursor-pointer">{item.label}</Label>
                  </div>
                ))}
              </div>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2"><Label>Inspection Date</Label><Input type="date" value={form.inspection_date as string} onChange={(e) => setForm({ ...form, inspection_date: e.target.value })} /></div>
              <div className="space-y-2"><Label>Inspected By</Label><Input value={form.inspected_by as string} onChange={(e) => setForm({ ...form, inspected_by: e.target.value })} /></div>
            </div>
            <div className="space-y-2"><Label>Remarks</Label><Textarea value={form.remarks as string} onChange={(e) => setForm({ ...form, remarks: e.target.value })} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAdd(false)} disabled={saving}>Cancel</Button>
            <Button onClick={handleSubmit} disabled={saving}>{saving ? 'Saving...' : editTarget ? 'Update' : 'Add Checklist'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

// ===================== MARKS & EVIDENCE TAB =====================
function MarksTab({ marks, evidence, onReload }: { marks: C6Marks[]; evidence: C6Evidence[]; onReload: () => void }) {
  const { toast } = useToast();
  const [showMarks, setShowMarks] = useState(false);
  const [showEvidence, setShowEvidence] = useState(false);
  const [saving, setSaving] = useState(false);
  const [marksForm, setMarksForm] = useState({
    sub_criterion: '7.1', department: 'all', academic_year: '2025-2026',
    max_marks: '35', earned_marks: '0', verification_status: 'pending', remarks: '',
  });
  const [evidenceForm, setEvidenceForm] = useState({
    sub_criterion: '7.1', department: 'Computer Science', academic_year: '2025-2026',
    title: '', description: '', file_url: '', file_type: 'document',
    uploaded_by: 'NBA Coordinator',
  });

  const SUB_CRITERIA_META = [
    { key: '7.1', max: 35 }, { key: '7.2', max: 25 }, { key: '7.3', max: 15 },
    { key: '7.4', max: 10 }, { key: '7.5', max: 15 },
  ];

  const handleMarksSubmit = async () => {
    setSaving(true);
    try {
      await upsertMarks({
        sub_criterion: marksForm.sub_criterion,
        department: marksForm.department,
        academic_year: marksForm.academic_year,
        max_marks: Number(marksForm.max_marks) || 0,
        earned_marks: Number(marksForm.earned_marks) || 0,
        verification_status: marksForm.verification_status,
        remarks: marksForm.remarks.trim() || null,
      });
      toast({ title: 'Marks saved' });
      setShowMarks(false);
      onReload();
    } catch (err) {
      toast({ title: 'Error', description: String(err), variant: 'destructive' });
    }
    setSaving(false);
  };

  const handleMarksDelete = async (item: C6Marks) => {
    try {
      await deleteMarks(item.id);
      toast({ title: 'Marks entry deleted' });
      onReload();
    } catch {
      toast({ title: 'Error', description: 'Failed to delete', variant: 'destructive' });
    }
  };

  const handleEvidenceSubmit = async () => {
    if (!evidenceForm.title.trim()) {
      toast({ title: 'Missing field', description: 'Title is required', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      await insertEvidence({
        sub_criterion: evidenceForm.sub_criterion,
        department: evidenceForm.department,
        academic_year: evidenceForm.academic_year,
        title: evidenceForm.title.trim(),
        description: evidenceForm.description.trim() || null,
        file_url: evidenceForm.file_url.trim() || null,
        file_type: evidenceForm.file_type,
        uploaded_by: evidenceForm.uploaded_by,
        verification_status: 'pending',
      });
      toast({ title: 'Evidence added' });
      setShowEvidence(false);
      setEvidenceForm({ sub_criterion: '7.1', department: 'Computer Science', academic_year: '2025-2026', title: '', description: '', file_url: '', file_type: 'document', uploaded_by: 'NBA Coordinator' });
      onReload();
    } catch (err) {
      toast({ title: 'Error', description: String(err), variant: 'destructive' });
    }
    setSaving(false);
  };

  const handleEvidenceDelete = async (item: C6Evidence) => {
    try {
      await deleteEvidence(item.id);
      toast({ title: 'Evidence deleted' });
      onReload();
    } catch {
      toast({ title: 'Error', description: 'Failed to delete', variant: 'destructive' });
    }
  };

  const verifyBadge = (status: string) => {
    if (status === 'verified') return <Badge variant="success">Verified</Badge>;
    if (status === 'rejected') return <Badge variant="destructive">Rejected</Badge>;
    return <Badge variant="warning">Pending</Badge>;
  };

  return (
    <div className="space-y-6">
      {/* Marks Entry */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div><CardTitle>Marks Entry & Verification</CardTitle><CardDescription>Enter and verify sub-criterion marks</CardDescription></div>
            <Button onClick={() => setShowMarks(true)}><Plus className="mr-2 h-4 w-4" />Add Marks</Button>
          </div>
        </CardHeader>
        <CardContent>
          {marks.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
              <Settings2 className="h-10 w-10 mb-2" />
              <p className="text-sm">No marks entries yet. Click &quot;Add Marks&quot; to enter scores.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Sub-Criterion</TableHead><TableHead>Department</TableHead><TableHead>Year</TableHead>
                  <TableHead className="text-center">Max</TableHead><TableHead className="text-center">Earned</TableHead>
                  <TableHead>Verification</TableHead><TableHead>Remarks</TableHead><TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {marks.map((m) => (
                  <TableRow key={m.id} className="hover:bg-muted/50">
                    <TableCell className="font-bold">{m.sub_criterion}</TableCell>
                    <TableCell>{m.department}</TableCell>
                    <TableCell>{m.academic_year}</TableCell>
                    <TableCell className="text-center">{m.max_marks}</TableCell>
                    <TableCell className="text-center font-bold text-primary">{m.earned_marks}</TableCell>
                    <TableCell>{verifyBadge(m.verification_status)}</TableCell>
                    <TableCell className="text-sm text-muted-foreground max-w-xs truncate">{m.remarks ?? '-'}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" onClick={() => handleMarksDelete(m)}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Evidence Repository */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div><CardTitle>Evidence Repository</CardTitle><CardDescription>Upload and manage evidence documents</CardDescription></div>
            <Button onClick={() => setShowEvidence(true)}><Plus className="mr-2 h-4 w-4" />Add Evidence</Button>
          </div>
        </CardHeader>
        <CardContent>
          {evidence.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
              <FileText className="h-10 w-10 mb-2" />
              <p className="text-sm">No evidence uploaded. Click &quot;Add Evidence&quot; to upload documents.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead><TableHead>Sub-Criterion</TableHead><TableHead>Department</TableHead>
                  <TableHead>Year</TableHead><TableHead>Type</TableHead><TableHead>Verification</TableHead>
                  <TableHead>Uploaded By</TableHead><TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {evidence.map((e) => (
                  <TableRow key={e.id} className="hover:bg-muted/50">
                    <TableCell className="font-medium">{e.title}</TableCell>
                    <TableCell><Badge variant="secondary">{e.sub_criterion}</Badge></TableCell>
                    <TableCell>{e.department}</TableCell>
                    <TableCell>{e.academic_year}</TableCell>
                    <TableCell>{e.file_type}</TableCell>
                    <TableCell>{verifyBadge(e.verification_status)}</TableCell>
                    <TableCell className="text-sm">{e.uploaded_by ?? '-'}</TableCell>
                    <TableCell className="text-right">
                      {e.file_url && (
                        <Button variant="ghost" size="icon" onClick={() => window.open(e.file_url!, '_blank')}>
                          <FileText className="h-4 w-4" />
                        </Button>
                      )}
                      <Button variant="ghost" size="icon" onClick={() => handleEvidenceDelete(e)}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Marks Dialog */}
      <Dialog open={showMarks} onOpenChange={setShowMarks}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Add Marks Entry</DialogTitle><DialogDescription>Enter marks for a sub-criterion</DialogDescription></DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label>Sub-Criterion</Label>
                <Select value={marksForm.sub_criterion} onValueChange={(v) => {
                  const meta = SUB_CRITERIA_META.find((m) => m.key === v);
                  setMarksForm({ ...marksForm, sub_criterion: v, max_marks: meta ? String(meta.max) : marksForm.max_marks });
                }}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{SUB_CRITERIA_META.map((m) => <SelectItem key={m.key} value={m.key}>{m.key}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Department</Label>
                <Select value={marksForm.department} onValueChange={(v) => setMarksForm({ ...marksForm, department: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Departments</SelectItem>
                    {DEPARTMENTS.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2"><Label>Academic Year</Label><Select value={marksForm.academic_year} onValueChange={(v) => setMarksForm({ ...marksForm, academic_year: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{ACADEMIC_YEARS.map((y) => <SelectItem key={y} value={y}>{y}</SelectItem>)}</SelectContent></Select></div>
              <div className="space-y-2"><Label>Max Marks</Label><Input type="number" min="0" value={marksForm.max_marks} onChange={(e) => setMarksForm({ ...marksForm, max_marks: e.target.value })} /></div>
              <div className="space-y-2"><Label>Earned Marks</Label><Input type="number" min="0" value={marksForm.earned_marks} onChange={(e) => setMarksForm({ ...marksForm, earned_marks: e.target.value })} /></div>
              <div className="space-y-2"><Label>Verification Status</Label><Select value={marksForm.verification_status} onValueChange={(v) => setMarksForm({ ...marksForm, verification_status: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{VERIFICATION_STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select></div>
            </div>
            <div className="space-y-2"><Label>Remarks</Label><Textarea value={marksForm.remarks} onChange={(e) => setMarksForm({ ...marksForm, remarks: e.target.value })} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowMarks(false)} disabled={saving}>Cancel</Button>
            <Button onClick={handleMarksSubmit} disabled={saving}>{saving ? 'Saving...' : 'Save Marks'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Evidence Dialog */}
      <Dialog open={showEvidence} onOpenChange={setShowEvidence}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Add Evidence</DialogTitle><DialogDescription>Upload evidence document reference</DialogDescription></DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label>Sub-Criterion</Label>
                <Select value={evidenceForm.sub_criterion} onValueChange={(v) => setEvidenceForm({ ...evidenceForm, sub_criterion: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{SUB_CRITERIA_META.map((m) => <SelectItem key={m.key} value={m.key}>{m.key}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-2"><Label>Department</Label><Select value={evidenceForm.department} onValueChange={(v) => setEvidenceForm({ ...evidenceForm, department: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{DEPARTMENTS.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent></Select></div>
              <div className="space-y-2"><Label>Academic Year</Label><Select value={evidenceForm.academic_year} onValueChange={(v) => setEvidenceForm({ ...evidenceForm, academic_year: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{ACADEMIC_YEARS.map((y) => <SelectItem key={y} value={y}>{y}</SelectItem>)}</SelectContent></Select></div>
              <div className="space-y-2"><Label>File Type</Label><Select value={evidenceForm.file_type} onValueChange={(v) => setEvidenceForm({ ...evidenceForm, file_type: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="document">Document</SelectItem><SelectItem value="image">Image</SelectItem><SelectItem value="video">Video</SelectItem><SelectItem value="link">Link</SelectItem></SelectContent></Select></div>
            </div>
            <div className="space-y-2"><Label>Title *</Label><Input value={evidenceForm.title} onChange={(e) => setEvidenceForm({ ...evidenceForm, title: e.target.value })} placeholder="Lab inventory report 2025" /></div>
            <div className="space-y-2"><Label>Description</Label><Textarea value={evidenceForm.description} onChange={(e) => setEvidenceForm({ ...evidenceForm, description: e.target.value })} /></div>
            <div className="space-y-2"><Label>File URL</Label><Input value={evidenceForm.file_url} onChange={(e) => setEvidenceForm({ ...evidenceForm, file_url: e.target.value })} placeholder="https://..." /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEvidence(false)} disabled={saving}>Cancel</Button>
            <Button onClick={handleEvidenceSubmit} disabled={saving}>{saving ? 'Saving...' : 'Add Evidence'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}


