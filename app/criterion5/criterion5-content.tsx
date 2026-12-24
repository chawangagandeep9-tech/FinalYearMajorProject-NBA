// @ts-nocheck
'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { CriterionApprovalPanel } from '@/components/criterion-approval-panel';
import { runAutomaticDataMapping } from '@/lib/central-integration-engine';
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
import { useToast } from '@/hooks/use-toast';
import * as XLSX from 'xlsx';
import {
  Users, ClipboardList, GraduationCap, TrendingUp, Lightbulb, BookOpen,
  FlaskConical, BarChart3, Plus, Trash2, Download, Bookmark, AlertCircle, RefreshCw,
  Award, FileText, Briefcase, Upload, UserPlus, CheckCircle2, ShieldAlert,
} from 'lucide-react';
import {
  C5FacultyMetrics, C5FacultyCadre, C5FacultyQualification, C5FacultyRetention,
  C5Innovation, C5FDPActivity, C5ResearchPublication, C5ResearchProject,
  C5CalculationHistory, C5NBAScore,
  fetchFacultyMetrics, fetchFacultyCadre, fetchFacultyQualification, fetchFacultyRetention,
  fetchInnovations, fetchFDPActivities, fetchResearchPublications, fetchResearchProjects,
  fetchCalculationHistory,
  upsertFacultyMetrics, upsertFacultyCadre, upsertFacultyQualification, upsertFacultyRetention,
  insertInnovation, deleteInnovation,
  insertFDPActivity, deleteFDPActivity,
  insertResearchPublication, deleteResearchPublication,
  insertResearchProject, deleteResearchProject,
  deleteFacultyMetrics, deleteFacultyCadre, deleteFacultyQualification, deleteFacultyRetention,
  insertCalculationHistory,
  computeC5NBAScore,
  syncCriterion5SnapshotsFromFacultyMaster,
  INNOVATION_TYPES, FDP_PROGRAM_TYPES, PUBLICATION_TYPES, INDEXED_IN_OPTIONS, PROJECT_STATUS,
} from '@/lib/criterion5-data';

import {
  getFacultyMasterRecords,
  createFacultyMasterRecord,
  deleteFacultyMasterRecord,
} from '@/lib/faculty-service';
import { getCriterionMaxMarks } from '@/lib/framework/gapc-v4-tier2';

const DEPARTMENTS = ['all', 'Computer Science', 'Electronics', 'Mechanical', 'Civil'];

interface FacultyRosterEntry {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  department: string;
  designation: string;
  qualification: string | null;
  specialization: string | null;
  experience: number;
  publications: number;
  patents: number;
  projects: number;
  status: string;
  joining_date: string;
}

const DESIGNATIONS = ['Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer', 'Visiting Faculty', 'Adjunct Faculty'];

export function Criterion5Content() {
  const [metrics, setMetrics] = useState<C5FacultyMetrics[]>([]);
  const [cadre, setCadre] = useState<C5FacultyCadre[]>([]);
  const [qualifications, setQualifications] = useState<C5FacultyQualification[]>([]);
  const [retention, setRetention] = useState<C5FacultyRetention[]>([]);
  const [innovations, setInnovations] = useState<C5Innovation[]>([]);
  const [fdpActivities, setFdpActivities] = useState<C5FDPActivity[]>([]);
  const [publications, setPublications] = useState<C5ResearchPublication[]>([]);
  const [projects, setProjects] = useState<C5ResearchProject[]>([]);
  const [history, setHistory] = useState<C5CalculationHistory[]>([]);
  const [roster, setRoster] = useState<FacultyRosterEntry[]>([]);
  const [nbaScore, setNbaScore] = useState<C5NBAScore | null>(null);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const load = useCallback(async () => {
    try {
      const [m, c, q, r, inn, fdp, pubs, projs, hist, facList] = await Promise.all([
        fetchFacultyMetrics(), fetchFacultyCadre(), fetchFacultyQualification(), fetchFacultyRetention(),
        fetchInnovations(), fetchFDPActivities(), fetchResearchPublications(), fetchResearchProjects(),
        fetchCalculationHistory(),
        getFacultyMasterRecords(),
      ]);
      setMetrics(m); setCadre(c); setQualifications(q); setRetention(r);
      setInnovations(inn); setFdpActivities(fdp); setPublications(pubs); setProjects(projs);
      setHistory(hist);
      setRoster(facList as unknown as FacultyRosterEntry[]);
      setNbaScore(computeC5NBAScore(m, c, q, r, inn, fdp, pubs, projs));
    } catch (err) {
      console.error(err);
      toast({ title: 'Error', description: 'Failed to load Criterion 5 data', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  const handleSaveCalculation = async () => {
    if (!nbaScore) return;
    try {
      await insertCalculationHistory({
        criterion_key: '5',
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
    const wb = XLSX.utils.book_new();
    const scorecard = nbaScore?.subScores.map((s) => ({
      Key: s.key, 'Sub-Criteria': s.title, 'Max Marks': s.maxMarks,
      'Earned Marks': s.earnedMarks.toFixed(1), Percentage: s.percentage.toFixed(1) + '%',
      Status: s.status,
    })) || [];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(scorecard), 'NBA Scorecard');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(metrics as unknown as Record<string, unknown>[]), 'Faculty Metrics');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(cadre as unknown as Record<string, unknown>[]), 'Cadre');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(qualifications as unknown as Record<string, unknown>[]), 'Qualification');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(retention as unknown as Record<string, unknown>[]), 'Retention');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(innovations as unknown as Record<string, unknown>[]), 'Innovations');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(fdpActivities as unknown as Record<string, unknown>[]), 'FDP Activities');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(publications as unknown as Record<string, unknown>[]), 'Publications');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(projects as unknown as Record<string, unknown>[]), 'Research Projects');
    XLSX.writeFile(wb, 'NBA_Criterion5_Faculty.xlsx');
  };

  if (loading) {
    return <div className="flex items-center justify-center py-20 text-muted-foreground">Loading Criterion 5 data...</div>;
  }
  if (!nbaScore) {
    return <div className="text-center py-20 text-muted-foreground">Failed to load data</div>;
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">NBA Criterion 5 - Faculty</h1>
          <p className="text-muted-foreground">Faculty performance evaluation (100 marks)</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            onClick={async () => {
              const snapshotSummary = await syncCriterion5SnapshotsFromFacultyMaster('2025-26', 'Criterion 5 Sync');
              await runAutomaticDataMapping('criterion5_table5a_sync');
              await load();
              toast({
                title: 'Central Faculty Master Synced',
                description: `Updated academic-year snapshots (${snapshotSummary.totalFaculty} roster, ${snapshotSummary.verifiedFacultyCount} verified).`,
              });
            }}
          >
            <RefreshCw className="mr-2 h-4 w-4" />Sync Table 5A
          </Button>
          <Button variant="outline" onClick={handleExportExcel}><Download className="mr-2 h-4 w-4" />Export</Button>
          <Button onClick={handleSaveCalculation}><Bookmark className="mr-2 h-4 w-4" />Save Score</Button>
        </div>
      </div>

      {/* Overall Score Card */}
      <Card className="border-2 border-primary/20">
        <CardContent className="pt-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-center">
            <div className="flex items-center gap-4">
              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-primary/10">
                <span className="text-2xl font-bold text-primary">{nbaScore.totalEarned}</span>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Score</p>
                <p className="text-3xl font-bold">{nbaScore.totalEarned} <span className="text-lg text-muted-foreground">/ {nbaScore.totalMax}</span></p>
                <p className="text-sm font-medium text-primary">{nbaScore.overallPercentage.toFixed(1)}%</p>
              </div>
            </div>
            <Progress value={nbaScore.overallPercentage} className="flex-1 h-3" />
          </div>
          {nbaScore.warnings.length > 0 && (
            <div className="mt-4 rounded-lg border border-warning/40 bg-warning/5 p-3">
              <p className="text-sm font-medium text-warning mb-1 flex items-center gap-1"><AlertCircle className="h-4 w-4" />Warnings</p>
              <ul className="space-y-0.5">
                {nbaScore.warnings.map((w, i) => <li key={i} className="text-xs text-muted-foreground">{w}</li>)}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>

      <CriterionApprovalPanel
        criterionNo={5}
        criterionTitle="Faculty Information"
        currentScore={nbaScore.totalEarned}
        maxMarks={getCriterionMaxMarks('C5')}
      />

      <Tabs defaultValue="dashboard">
        <TabsList className="grid w-full grid-cols-2 md:grid-cols-4 lg:grid-cols-9">
          <TabsTrigger value="dashboard"><BarChart3 className="mr-1 h-4 w-4" />Overview</TabsTrigger>
          <TabsTrigger value="roster"><Users className="mr-1 h-4 w-4" />Roster</TabsTrigger>
          <TabsTrigger value="5.1">5.1 SFR</TabsTrigger>
          <TabsTrigger value="5.2">5.2 Cadre</TabsTrigger>
          <TabsTrigger value="5.3">5.3 Qualification</TabsTrigger>
          <TabsTrigger value="5.4">5.4 Retention</TabsTrigger>
          <TabsTrigger value="5.5">5.5 Innovations</TabsTrigger>
          <TabsTrigger value="5.6">5.6 FDP</TabsTrigger>
          <TabsTrigger value="5.7">5.7 R&D</TabsTrigger>
        </TabsList>

        <TabsContent value="dashboard" className="mt-4">
          <DashboardTab nbaScore={nbaScore} />
        </TabsContent>
        <TabsContent value="roster" className="mt-4">
          <FacultyRosterTab roster={roster} onReload={load} />
        </TabsContent>
        <TabsContent value="5.1" className="mt-4">
          <SFRTab metrics={metrics} onReload={load} />
        </TabsContent>
        <TabsContent value="5.2" className="mt-4">
          <CadreTab cadre={cadre} onReload={load} />
        </TabsContent>
        <TabsContent value="5.3" className="mt-4">
          <QualificationTab qualifications={qualifications} onReload={load} />
        </TabsContent>
        <TabsContent value="5.4" className="mt-4">
          <RetentionTab retention={retention} onReload={load} />
        </TabsContent>
        <TabsContent value="5.5" className="mt-4">
          <InnovationsTab innovations={innovations} onReload={load} />
        </TabsContent>
        <TabsContent value="5.6" className="mt-4">
          <FDPTab activities={fdpActivities} onReload={load} />
        </TabsContent>
        <TabsContent value="5.7" className="mt-4">
          <ResearchTab publications={publications} projects={projects} onReload={load} />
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
    </div>
  );
}

// ===================== FACULTY ROSTER TAB =====================
function FacultyRosterTab({ roster, onReload }: { roster: FacultyRosterEntry[]; onReload: () => void }) {
  const { toast } = useToast();
  const [addOpen, setAddOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importPreview, setImportPreview] = useState<Partial<FacultyRosterEntry>[]>([]);
  const [importing, setImporting] = useState(false);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [form, setForm] = useState({
    name: '', email: '', phone: '', department: 'Computer Science',
    designation: 'Assistant Professor', qualification: '', specialization: '',
    experience: '0', publications: '0', patents: '0', projects: '0',
    status: 'active', joining_date: new Date().toISOString().slice(0, 10),
  });

  const filtered = roster.filter((f) => {
    const matchSearch = f.name.toLowerCase().includes(search.toLowerCase()) ||
      f.email.toLowerCase().includes(search.toLowerCase()) ||
      (f.designation ?? '').toLowerCase().includes(search.toLowerCase());
    const matchDept = deptFilter === 'all' || f.department === deptFilter;
    return matchSearch && matchDept;
  });

  const handleAdd = async () => {
    if (!form.name.trim() || !form.email.trim() || !form.designation.trim()) {
      toast({ title: 'Missing fields', description: 'Name, email, and designation are required.', variant: 'destructive' });
      return;
    }
    try {
      await createFacultyMasterRecord({
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || undefined,
        department: form.department,
        designation_joining: form.designation,
        present_designation: form.designation,
        highest_degree: form.qualification.trim() || 'M.Tech',
        university: 'Affiliated University',
        specialization: form.specialization.trim() || 'Engineering',
        experience_institute_years: parseInt(form.experience) || 0,
        publications: parseInt(form.publications) || 0,
        patents: parseInt(form.patents) || 0,
        projects: parseInt(form.projects) || 0,
        nature_of_association: 'Regular',
        currently_associated: form.status === 'active',
        status: form.status,
        joining_date_institute: form.joining_date,
      }, 'Criterion 5 Coordinator');

      toast({ title: 'Faculty added to Master Database', description: `${form.name} registered successfully.` });
      setAddOpen(false);
      setForm({ name: '', email: '', phone: '', department: 'Computer Science', designation: 'Assistant Professor', qualification: '', specialization: '', experience: '0', publications: '0', patents: '0', projects: '0', status: 'active', joining_date: new Date().toISOString().slice(0, 10) });
      onReload();
    } catch (err) {
      toast({ title: 'Error', description: (err as Error).message, variant: 'destructive' });
    }
  };

  const handleDelete = async (id: string, name: string) => {
    try {
      await deleteFacultyMasterRecord(id, 'Criterion 5 Coordinator');
      toast({ title: 'Faculty removed from Central Master', description: `${name} has been removed.` });
      onReload();
    } catch (err) {
      toast({ title: 'Error', description: (err as Error).message, variant: 'destructive' });
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf);
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);
      const mapped: Partial<FacultyRosterEntry>[] = rows.map((r) => ({
        name: String(r['Name'] ?? r['name'] ?? '').trim(),
        email: String(r['Email'] ?? r['email'] ?? '').trim(),
        phone: String(r['Phone'] ?? r['phone'] ?? '').trim() || null,
        department: String(r['Department'] ?? r['department'] ?? 'Computer Science').trim(),
        designation: String(r['Designation'] ?? r['designation'] ?? 'Assistant Professor').trim(),
        qualification: String(r['Qualification'] ?? r['qualification'] ?? '').trim() || null,
        specialization: String(r['Specialization'] ?? r['specialization'] ?? '').trim() || null,
        experience: parseInt(String(r['Experience'] ?? r['experience'] ?? '0')) || 0,
        publications: parseInt(String(r['Publications'] ?? r['publications'] ?? '0')) || 0,
        patents: parseInt(String(r['Patents'] ?? r['patents'] ?? '0')) || 0,
        projects: parseInt(String(r['Projects'] ?? r['projects'] ?? '0')) || 0,
        status: String(r['Status'] ?? r['status'] ?? 'active').trim(),
        joining_date: String(r['Joining Date'] ?? r['joining_date'] ?? new Date().toISOString().slice(0, 10)).trim(),
      })).filter((r) => r.name && r.email);
      if (mapped.length === 0) {
        toast({ title: 'No valid rows', description: 'Excel must have Name and Email columns.', variant: 'destructive' });
        return;
      }
      setImportPreview(mapped);
      setImportOpen(true);
    } catch {
      toast({ title: 'Import failed', description: 'Could not read the file. Use .xlsx or .csv format.', variant: 'destructive' });
    }
    e.target.value = '';
  };

  const handleConfirmImport = async () => {
    setImporting(true);
    const valid = importPreview.filter((r) => r.name && r.email);
    let success = 0, failed = 0;
    for (const row of valid) {
      try {
        await createFacultyMasterRecord({
          name: row.name,
          email: row.email,
          phone: row.phone || undefined,
          department: row.department ?? 'Computer Science',
          designation_joining: row.designation ?? 'Assistant Professor',
          present_designation: row.designation ?? 'Assistant Professor',
          highest_degree: row.qualification ?? 'M.Tech',
          university: 'Affiliated University',
          specialization: row.specialization ?? 'Engineering',
          experience_institute_years: row.experience ?? 0,
          publications: row.publications ?? 0,
          patents: row.patents ?? 0,
          projects: row.projects ?? 0,
          nature_of_association: 'Regular',
          currently_associated: row.status !== 'left' && row.status !== 'inactive',
          status: row.status ?? 'active',
          joining_date_institute: row.joining_date ?? new Date().toISOString().slice(0, 10),
        }, 'Criterion 5 Import');
        success++;
      } catch {
        failed++;
      }
    }
    setImporting(false);
    setImportOpen(false);
    setImportPreview([]);
    toast({
      title: `Import complete: ${success} added${failed > 0 ? `, ${failed} failed` : ''}`,
      variant: failed > 0 ? 'destructive' : 'default',
    });
    onReload();
  };

  const handleDownloadTemplate = () => {
    const template = [{
      Name: 'Dr. Jane Doe', Email: 'jane.doe@college.edu', Phone: '9876543210',
      Department: 'Computer Science', Designation: 'Professor',
      Qualification: 'Ph.D', Specialization: 'Machine Learning',
      Experience: 15, Publications: 20, Patents: 2, Projects: 3,
      Status: 'active', 'Joining Date': '2010-08-01',
    }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(template), 'Faculty Template');
    XLSX.writeFile(wb, 'Faculty_Import_Template.xlsx');
  };

  const totalFaculty = roster.length;
  const profCount = roster.filter((f) => /professor/i.test(f.designation)).length;
  const phdCount = roster.filter((f) => /ph\.?d/i.test(f.qualification ?? '')).length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Faculty Roster</h3>
          <p className="text-sm text-muted-foreground">Import or add faculty members — drives SFR, cadre, and qualification metrics</p>
        </div>
        <div className="flex items-center gap-2">
          <input ref={fileInputRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={handleFileUpload} />
          <Button size="sm" variant="outline" onClick={handleDownloadTemplate}><Download className="mr-1 h-4 w-4" />Template</Button>
          <Button size="sm" variant="outline" onClick={() => fileInputRef.current?.click()}><Upload className="mr-1 h-4 w-4" />Import Excel</Button>
          <Button size="sm" onClick={() => setAddOpen(true)}><UserPlus className="mr-1 h-4 w-4" />Add Faculty</Button>
        </div>
      </div>

      {/* Quick stats */}
      <div className="grid gap-3 sm:grid-cols-3">
        <Card><CardContent className="py-3 flex items-center justify-between"><span className="text-sm text-muted-foreground">Total Faculty</span><span className="text-xl font-bold">{totalFaculty}</span></CardContent></Card>
        <Card><CardContent className="py-3 flex items-center justify-between"><span className="text-sm text-muted-foreground">Professors</span><span className="text-xl font-bold text-primary">{profCount}</span></CardContent></Card>
        <Card><CardContent className="py-3 flex items-center justify-between"><span className="text-sm text-muted-foreground">PhD Holders</span><span className="text-xl font-bold text-success">{phdCount}</span></CardContent></Card>
      </div>

      {/* Search */}
      <div className="flex gap-2">
        <Input placeholder="Search by name, email, or designation..." value={search} onChange={(e) => setSearch(e.target.value)} className="flex-1" />
        <Select value={deptFilter} onValueChange={setDeptFilter}>
          <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
          <SelectContent>{DEPARTMENTS.map((d) => <SelectItem key={d} value={d}>{d === 'all' ? 'All Departments' : d}</SelectItem>)}</SelectContent>
        </Select>
      </div>

      {/* Table */}
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead><TableHead>Department</TableHead><TableHead>Designation</TableHead>
            <TableHead>Qualification</TableHead><TableHead className="text-center">Exp</TableHead>
            <TableHead className="text-center">Pubs</TableHead><TableHead>Verification &amp; Status</TableHead><TableHead></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {filtered.map((f: any) => {
            const desig = f.present_designation || f.designation || '-';
            const qual = f.highest_degree || f.qualification || '-';
            const expYrs = f.experience_institute_years ?? f.experience ?? 0;
            const isVerified = f.hod_verified === true && f.profile_approval_status === 'approved';
            return (
              <TableRow key={f.id}>
                <TableCell>
                  <div className="font-medium">{f.name}</div>
                  <div className="text-xs text-muted-foreground">{f.email}</div>
                </TableCell>
                <TableCell className="text-sm">{f.department}</TableCell>
                <TableCell className="text-sm">{desig}</TableCell>
                <TableCell className="text-sm">{qual}</TableCell>
                <TableCell className="text-center">{expYrs}</TableCell>
                <TableCell className="text-center">{f.publications ?? 0}</TableCell>
                <TableCell>
                  <div className="flex flex-col gap-1">
                    <Badge variant={f.status === 'active' ? 'default' : 'secondary'} className="capitalize w-fit">
                      {String(f.status || 'active').replace(/_/g, ' ')}
                    </Badge>
                    {isVerified ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                        <CheckCircle2 className="h-3 w-3" /> HOD Verified &amp; Approved
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700">
                        <ShieldAlert className="h-3 w-3" /> Unverified (Not Evidence)
                      </span>
                    )}
                  </div>
                </TableCell>
                <TableCell><Button variant="ghost" size="sm" onClick={() => handleDelete(f.id, f.name)}><Trash2 className="h-4 w-4 text-destructive" /></Button></TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      {filtered.length === 0 && <div className="py-10 text-center text-muted-foreground">No faculty found. Use Import Excel or Add Faculty to get started.</div>}

      {/* Add Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>Add Faculty Member</DialogTitle><DialogDescription>Enter details for a new faculty member</DialogDescription></DialogHeader>
          <div className="space-y-3 py-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label>Name *</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
              <div className="space-y-1"><Label>Email *</Label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label>Phone</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
              <div className="space-y-1"><Label>Department</Label><Select value={form.department} onValueChange={(v) => setForm({ ...form, department: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{DEPARTMENTS.filter((d) => d !== 'all').map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent></Select></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label>Designation *</Label><Select value={form.designation} onValueChange={(v) => setForm({ ...form, designation: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{DESIGNATIONS.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent></Select></div>
              <div className="space-y-1"><Label>Status</Label><Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="active">Active</SelectItem><SelectItem value="on_leave">On Leave</SelectItem><SelectItem value="inactive">Inactive</SelectItem></SelectContent></Select></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label>Qualification</Label><Input placeholder="Ph.D, M.Tech, etc." value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} /></div>
              <div className="space-y-1"><Label>Specialization</Label><Input value={form.specialization} onChange={(e) => setForm({ ...form, specialization: e.target.value })} /></div>
            </div>
            <div className="grid grid-cols-4 gap-3">
              <div className="space-y-1"><Label>Experience (yrs)</Label><Input type="number" value={form.experience} onChange={(e) => setForm({ ...form, experience: e.target.value })} /></div>
              <div className="space-y-1"><Label>Publications</Label><Input type="number" value={form.publications} onChange={(e) => setForm({ ...form, publications: e.target.value })} /></div>
              <div className="space-y-1"><Label>Patents</Label><Input type="number" value={form.patents} onChange={(e) => setForm({ ...form, patents: e.target.value })} /></div>
              <div className="space-y-1"><Label>Projects</Label><Input type="number" value={form.projects} onChange={(e) => setForm({ ...form, projects: e.target.value })} /></div>
            </div>
            <div className="space-y-1"><Label>Joining Date</Label><Input type="date" value={form.joining_date} onChange={(e) => setForm({ ...form, joining_date: e.target.value })} /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button><Button onClick={handleAdd}>Add Faculty</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Import Preview Dialog */}
      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader><DialogTitle>Import Preview ({importPreview.length} faculty)</DialogTitle><DialogDescription>Review the data before importing. Rows without name or email are skipped.</DialogDescription></DialogHeader>
          <div className="max-h-[400px] overflow-y-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead><TableHead>Email</TableHead><TableHead>Dept</TableHead>
                  <TableHead>Designation</TableHead><TableHead>Qualification</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {importPreview.map((r, i) => (
                  <TableRow key={i}>
                    <TableCell className="font-medium">{r.name}</TableCell>
                    <TableCell className="text-sm">{r.email}</TableCell>
                    <TableCell className="text-sm">{r.department}</TableCell>
                    <TableCell className="text-sm">{r.designation}</TableCell>
                    <TableCell className="text-sm">{r.qualification ?? '-'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setImportOpen(false); setImportPreview([]); }}>Cancel</Button>
            <Button onClick={handleConfirmImport} disabled={importing}>
              {importing ? 'Importing...' : `Import ${importPreview.length} Faculty`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ===================== DASHBOARD TAB =====================
function DashboardTab({ nbaScore }: { nbaScore: C5NBAScore }) {
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {nbaScore.subScores.map((s) => {
          const icons: Record<string, typeof Users> = {
            '5.1': Users, '5.2': ClipboardList, '5.3': GraduationCap, '5.4': TrendingUp,
            '5.5': Lightbulb, '5.6': BookOpen, '5.7': FlaskConical,
          };
          const Icon = icons[s.key] || Users;
          return (
            <Card key={s.key} className="hover:shadow-md transition-shadow">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm flex items-center gap-1">
                    <Icon className="h-4 w-4 text-primary" />{s.key} {s.title}
                  </CardTitle>
                  <Badge variant={s.status === 'complete' ? 'default' : s.status === 'partial' ? 'secondary' : 'destructive'} className="text-xs capitalize">
                    {s.status}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex items-baseline gap-1">
                  <span className="text-2xl font-bold text-primary">{s.earnedMarks.toFixed(1)}</span>
                  <span className="text-sm text-muted-foreground">/ {s.maxMarks}</span>
                </div>
                <Progress value={s.percentage} className="mt-2 h-2" />
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardHeader><CardTitle>Sub-Criteria Score Breakdown</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Key</TableHead><TableHead>Sub-Criteria</TableHead>
                <TableHead className="text-center">Max</TableHead><TableHead className="text-center">Earned</TableHead>
                <TableHead className="text-center">%</TableHead><TableHead>Formula Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {nbaScore.subScores.map((s) => (
                <TableRow key={s.key}>
                  <TableCell className="font-bold text-primary">{s.key}</TableCell>
                  <TableCell className="font-medium">{s.title}</TableCell>
                  <TableCell className="text-center">{s.maxMarks}</TableCell>
                  <TableCell className="text-center font-bold">{s.earnedMarks.toFixed(1)}</TableCell>
                  <TableCell className="text-center">{s.percentage.toFixed(1)}%</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {s.dataPoints.map((dp, i) => <span key={i} className="mr-3 inline-block">{dp.label}: <span className="font-medium">{dp.value}</span></span>)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

// ===================== 5.1 SFR TAB =====================
function SFRTab({ metrics, onReload }: { metrics: C5FacultyMetrics[]; onReload: () => void }) {
  const { toast } = useToast();
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({
    academic_year: '2024-25', department: 'all',
    sanctioned_intake: '120', enrolled_students: '120',
    total_faculty: '8', adjunct_faculty: '0', visiting_faculty: '0',
  });

  const handleSave = async () => {
    try {
      await upsertFacultyMetrics({
        academic_year: form.academic_year, department: form.department,
        sanctioned_intake: parseInt(form.sanctioned_intake) || 0,
        enrolled_students: parseInt(form.enrolled_students) || 0,
        total_faculty: parseInt(form.total_faculty) || 0,
        adjunct_faculty: parseInt(form.adjunct_faculty) || 0,
        visiting_faculty: parseInt(form.visiting_faculty) || 0,
      });
      toast({ title: 'Faculty metrics saved' });
      setAddOpen(false); onReload();
    } catch {
      toast({ title: 'Error', description: 'Failed to save', variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">5.1 Student-Faculty Ratio (20 marks)</h3>
          <p className="text-sm text-muted-foreground">SFR = Enrolled Students / Total Faculty (lower is better)</p>
        </div>
        <Button size="sm" onClick={() => setAddOpen(true)}><Plus className="mr-1 h-4 w-4" />Add / Edit</Button>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Year</TableHead><TableHead>Department</TableHead>
            <TableHead className="text-center">Intake</TableHead><TableHead className="text-center">Enrolled</TableHead>
            <TableHead className="text-center">Faculty</TableHead><TableHead className="text-center">Adjunct</TableHead>
            <TableHead className="text-center">Visiting</TableHead><TableHead className="text-center">SFR</TableHead>
            <TableHead></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {metrics.map((m) => {
            const effectiveFaculty = m.total_faculty + m.adjunct_faculty * 0.5 + m.visiting_faculty * 0.25;
            const sfr = effectiveFaculty > 0 ? m.enrolled_students / effectiveFaculty : 0;
            return (
              <TableRow key={m.id}>
                <TableCell className="font-medium">{m.academic_year}</TableCell>
                <TableCell>{m.department === 'all' ? 'All' : m.department}</TableCell>
                <TableCell className="text-center">{m.sanctioned_intake}</TableCell>
                <TableCell className="text-center">{m.enrolled_students}</TableCell>
                <TableCell className="text-center">{m.total_faculty}</TableCell>
                <TableCell className="text-center">{m.adjunct_faculty}</TableCell>
                <TableCell className="text-center">{m.visiting_faculty}</TableCell>
                <TableCell className="text-center font-bold text-primary">1:{sfr.toFixed(1)}</TableCell>
                <TableCell>
                  <Button variant="ghost" size="sm" onClick={() => { deleteFacultyMetrics(m.id).then(onReload); toast({ title: 'Deleted' }); }}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      {metrics.length === 0 && <div className="py-10 text-center text-muted-foreground">No faculty metrics found. Add yearly data to calculate SFR.</div>}

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Add Faculty Metrics</DialogTitle><DialogDescription>Yearly student and faculty counts for SFR calculation</DialogDescription></DialogHeader>
          <div className="space-y-3 py-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label>Academic Year</Label><Input value={form.academic_year} onChange={(e) => setForm({ ...form, academic_year: e.target.value })} /></div>
              <div className="space-y-1"><Label>Department</Label><Select value={form.department} onValueChange={(v) => setForm({ ...form, department: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{DEPARTMENTS.map((d) => <SelectItem key={d} value={d}>{d === 'all' ? 'All Departments' : d}</SelectItem>)}</SelectContent></Select></div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1"><Label>Sanctioned Intake</Label><Input type="number" value={form.sanctioned_intake} onChange={(e) => setForm({ ...form, sanctioned_intake: e.target.value })} /></div>
              <div className="space-y-1"><Label>Enrolled Students</Label><Input type="number" value={form.enrolled_students} onChange={(e) => setForm({ ...form, enrolled_students: e.target.value })} /></div>
              <div className="space-y-1"><Label>Total Faculty</Label><Input type="number" value={form.total_faculty} onChange={(e) => setForm({ ...form, total_faculty: e.target.value })} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label>Adjunct Faculty</Label><Input type="number" value={form.adjunct_faculty} onChange={(e) => setForm({ ...form, adjunct_faculty: e.target.value })} /></div>
              <div className="space-y-1"><Label>Visiting Faculty</Label><Input type="number" value={form.visiting_faculty} onChange={(e) => setForm({ ...form, visiting_faculty: e.target.value })} /></div>
            </div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button><Button onClick={handleSave}>Save</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ===================== 5.2 CADRE TAB =====================
function CadreTab({ cadre, onReload }: { cadre: C5FacultyCadre[]; onReload: () => void }) {
  const { toast } = useToast();
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({
    academic_year: '2024-25', department: 'all',
    professors: '2', associate_professors: '4', assistant_professors: '10', total_sanctioned: '16',
  });

  const handleSave = async () => {
    try {
      await upsertFacultyCadre({
        academic_year: form.academic_year, department: form.department,
        professors: parseInt(form.professors) || 0,
        associate_professors: parseInt(form.associate_professors) || 0,
        assistant_professors: parseInt(form.assistant_professors) || 0,
        total_sanctioned: parseInt(form.total_sanctioned) || 0,
      });
      toast({ title: 'Cadre data saved' });
      setAddOpen(false); onReload();
    } catch {
      toast({ title: 'Error', description: 'Failed to save', variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">5.2 Faculty Cadre Proportion (25 marks)</h3>
          <p className="text-sm text-muted-foreground">Academic-year snapshot synced from Central Faculty Master (1:2:6 Benchmark)</p>
        </div>
        <Button size="sm" onClick={() => setAddOpen(true)}><Plus className="mr-1 h-4 w-4" />Add / Edit</Button>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Year</TableHead><TableHead>Department</TableHead>
            <TableHead className="text-center">Prof</TableHead><TableHead className="text-center">Assoc Prof</TableHead>
            <TableHead className="text-center">Asst Prof</TableHead><TableHead className="text-center">Total</TableHead>
            <TableHead className="text-center">Master Source</TableHead><TableHead></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {cadre.map((c: any) => {
            const profs = c.professor_count ?? c.professors ?? 0;
            const assoc = c.assoc_prof_count ?? c.associate_professors ?? 0;
            const asst = c.asst_prof_count ?? c.assistant_professors ?? 0;
            const verifiedCount = c.verified_faculty_count ?? 0;
            const srcCount = c.source_faculty_count ?? c.total_faculty ?? (profs + assoc + asst);
            return (
              <TableRow key={c.id}>
                <TableCell className="font-medium">{c.academic_year}</TableCell>
                <TableCell>{c.department === 'all' ? 'All' : c.department}</TableCell>
                <TableCell className="text-center">{profs}</TableCell>
                <TableCell className="text-center">{assoc}</TableCell>
                <TableCell className="text-center">{asst}</TableCell>
                <TableCell className="text-center font-bold">{profs + assoc + asst}</TableCell>
                <TableCell className="text-center text-xs">
                  <Badge variant={c.is_verified_snapshot ? 'default' : 'outline'} className="text-[10px]">
                    {verifiedCount}/{srcCount} verified
                  </Badge>
                </TableCell>
                <TableCell><Button variant="ghost" size="sm" onClick={() => { deleteFacultyCadre(c.id).then(onReload); toast({ title: 'Deleted' }); }}><Trash2 className="h-4 w-4 text-destructive" /></Button></TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      {cadre.length === 0 && <div className="py-10 text-center text-muted-foreground">No cadre data found.</div>}

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Add Cadre Distribution</DialogTitle></DialogHeader>
          <div className="space-y-3 py-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label>Academic Year</Label><Input value={form.academic_year} onChange={(e) => setForm({ ...form, academic_year: e.target.value })} /></div>
              <div className="space-y-1"><Label>Department</Label><Select value={form.department} onValueChange={(v) => setForm({ ...form, department: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{DEPARTMENTS.map((d) => <SelectItem key={d} value={d}>{d === 'all' ? 'All' : d}</SelectItem>)}</SelectContent></Select></div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1"><Label>Professors</Label><Input type="number" value={form.professors} onChange={(e) => setForm({ ...form, professors: e.target.value })} /></div>
              <div className="space-y-1"><Label>Assoc Prof</Label><Input type="number" value={form.associate_professors} onChange={(e) => setForm({ ...form, associate_professors: e.target.value })} /></div>
              <div className="space-y-1"><Label>Asst Prof</Label><Input type="number" value={form.assistant_professors} onChange={(e) => setForm({ ...form, assistant_professors: e.target.value })} /></div>
            </div>
            <div className="space-y-1"><Label>Sanctioned Posts</Label><Input type="number" value={form.total_sanctioned} onChange={(e) => setForm({ ...form, total_sanctioned: e.target.value })} /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button><Button onClick={handleSave}>Save</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ===================== 5.3 QUALIFICATION TAB =====================
function QualificationTab({ qualifications, onReload }: { qualifications: C5FacultyQualification[]; onReload: () => void }) {
  const { toast } = useToast();
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({
    academic_year: '2024-25', department: 'all',
    phd_count: '8', pg_count: '6', ug_count: '2', total_faculty: '16',
  });

  const handleSave = async () => {
    try {
      await upsertFacultyQualification({
        academic_year: form.academic_year, department: form.department,
        phd_count: parseInt(form.phd_count) || 0,
        masters_count: parseInt(form.pg_count) || 0,
        ug_count: parseInt(form.ug_count) || 0,
        total_faculty: parseInt(form.total_faculty) || 0,
      });
      toast({ title: 'Qualification data saved' });
      setAddOpen(false); onReload();
    } catch {
      toast({ title: 'Error', description: 'Failed to save', variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">5.3 Faculty Qualification FQI (25 marks)</h3>
          <p className="text-sm text-muted-foreground">Academic-year qualification snapshot from Central Faculty Master &amp; verified certificates</p>
        </div>
        <Button size="sm" onClick={() => setAddOpen(true)}><Plus className="mr-1 h-4 w-4" />Add / Edit</Button>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Year</TableHead><TableHead>Department</TableHead>
            <TableHead className="text-center">PhD</TableHead><TableHead className="text-center">PG</TableHead>
            <TableHead className="text-center">UG</TableHead><TableHead className="text-center">Total</TableHead>
            <TableHead className="text-center">PhD %</TableHead><TableHead className="text-center">Verified</TableHead><TableHead></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {qualifications.map((q: any) => {
            const masters = q.masters_count ?? q.pg_count ?? 0;
            const total = q.phd_count + masters + (q.ug_count ?? 0);
            const pct = total > 0 ? (q.phd_count / total) * 100 : 0;
            return (
              <TableRow key={q.id}>
                <TableCell className="font-medium">{q.academic_year}</TableCell>
                <TableCell>{q.department === 'all' ? 'All' : q.department}</TableCell>
                <TableCell className="text-center text-success font-medium">{q.phd_count}</TableCell>
                <TableCell className="text-center">{masters}</TableCell>
                <TableCell className="text-center">{q.ug_count}</TableCell>
                <TableCell className="text-center font-bold">{total}</TableCell>
                <TableCell className="text-center font-bold text-primary">{pct.toFixed(1)}%</TableCell>
                <TableCell className="text-center text-xs">
                  <Badge variant={q.is_verified_snapshot ? 'default' : 'outline'} className="text-[10px]">
                    {q.verified_faculty_count ?? 0}/{q.source_faculty_count ?? total}
                  </Badge>
                </TableCell>
                <TableCell><Button variant="ghost" size="sm" onClick={() => { deleteFacultyQualification(q.id).then(onReload); toast({ title: 'Deleted' }); }}><Trash2 className="h-4 w-4 text-destructive" /></Button></TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      {qualifications.length === 0 && <div className="py-10 text-center text-muted-foreground">No qualification data found.</div>}

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Add Qualification Distribution</DialogTitle></DialogHeader>
          <div className="space-y-3 py-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label>Academic Year</Label><Input value={form.academic_year} onChange={(e) => setForm({ ...form, academic_year: e.target.value })} /></div>
              <div className="space-y-1"><Label>Department</Label><Select value={form.department} onValueChange={(v) => setForm({ ...form, department: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{DEPARTMENTS.map((d) => <SelectItem key={d} value={d}>{d === 'all' ? 'All' : d}</SelectItem>)}</SelectContent></Select></div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1"><Label>PhD</Label><Input type="number" value={form.phd_count} onChange={(e) => setForm({ ...form, phd_count: e.target.value })} /></div>
              <div className="space-y-1"><Label>PG</Label><Input type="number" value={form.pg_count} onChange={(e) => setForm({ ...form, pg_count: e.target.value })} /></div>
              <div className="space-y-1"><Label>UG</Label><Input type="number" value={form.ug_count} onChange={(e) => setForm({ ...form, ug_count: e.target.value })} /></div>
            </div>
            <div className="space-y-1"><Label>Total Faculty</Label><Input type="number" value={form.total_faculty} onChange={(e) => setForm({ ...form, total_faculty: e.target.value })} /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button><Button onClick={handleSave}>Save</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ===================== 5.4 RETENTION TAB =====================
function RetentionTab({ retention, onReload }: { retention: C5FacultyRetention[]; onReload: () => void }) {
  const { toast } = useToast();
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({
    batch_year: '2022', department: 'all',
    joined_count: '10', left_count: '2', retained_count: '8', total_at_start: '10',
  });

  const handleSave = async () => {
    try {
      await upsertFacultyRetention({
        batch_year: parseInt(form.batch_year) || 2022, department: form.department,
        joined_count: parseInt(form.joined_count) || 0,
        left_count: parseInt(form.left_count) || 0,
        retained_count: parseInt(form.retained_count) || 0,
        total_at_start: parseInt(form.total_at_start) || 0,
      });
      toast({ title: 'Retention data saved' });
      setAddOpen(false); onReload();
    } catch {
      toast({ title: 'Error', description: 'Failed to save', variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">5.4 Faculty Retention (15 marks)</h3>
          <p className="text-sm text-muted-foreground">Retention rate over previous 3 batches</p>
        </div>
        <Button size="sm" onClick={() => setAddOpen(true)}><Plus className="mr-1 h-4 w-4" />Add / Edit</Button>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Batch Year</TableHead><TableHead>Department</TableHead>
            <TableHead className="text-center">Joined</TableHead><TableHead className="text-center">Left</TableHead>
            <TableHead className="text-center">Retained</TableHead><TableHead className="text-center">Start Total</TableHead>
            <TableHead className="text-center">Rate</TableHead><TableHead></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {retention.map((r) => {
            const rate = r.total_at_start > 0 ? (r.retained_count / r.total_at_start) * 100 : 0;
            return (
              <TableRow key={r.id}>
                <TableCell className="font-medium">{r.batch_year}</TableCell>
                <TableCell>{r.department === 'all' ? 'All' : r.department}</TableCell>
                <TableCell className="text-center">{r.joined_count}</TableCell>
                <TableCell className="text-center text-destructive">{r.left_count}</TableCell>
                <TableCell className="text-center text-success">{r.retained_count}</TableCell>
                <TableCell className="text-center">{r.total_at_start}</TableCell>
                <TableCell className="text-center font-bold text-primary">{rate.toFixed(1)}%</TableCell>
                <TableCell><Button variant="ghost" size="sm" onClick={() => { deleteFacultyRetention(r.id).then(onReload); toast({ title: 'Deleted' }); }}><Trash2 className="h-4 w-4 text-destructive" /></Button></TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      {retention.length === 0 && <div className="py-10 text-center text-muted-foreground">No retention data found.</div>}

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Add Retention Data</DialogTitle></DialogHeader>
          <div className="space-y-3 py-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label>Batch Year</Label><Input type="number" value={form.batch_year} onChange={(e) => setForm({ ...form, batch_year: e.target.value })} /></div>
              <div className="space-y-1"><Label>Department</Label><Select value={form.department} onValueChange={(v) => setForm({ ...form, department: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{DEPARTMENTS.map((d) => <SelectItem key={d} value={d}>{d === 'all' ? 'All' : d}</SelectItem>)}</SelectContent></Select></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label>Joined</Label><Input type="number" value={form.joined_count} onChange={(e) => setForm({ ...form, joined_count: e.target.value })} /></div>
              <div className="space-y-1"><Label>Left</Label><Input type="number" value={form.left_count} onChange={(e) => setForm({ ...form, left_count: e.target.value })} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label>Retained</Label><Input type="number" value={form.retained_count} onChange={(e) => setForm({ ...form, retained_count: e.target.value })} /></div>
              <div className="space-y-1"><Label>Total at Start</Label><Input type="number" value={form.total_at_start} onChange={(e) => setForm({ ...form, total_at_start: e.target.value })} /></div>
            </div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button><Button onClick={handleSave}>Save</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ===================== 5.5 INNOVATIONS TAB =====================
function InnovationsTab({ innovations, onReload }: { innovations: C5Innovation[]; onReload: () => void }) {
  const { toast } = useToast();
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({
    faculty_name: '', department: 'all', academic_year: '2024-25',
    innovation_type: 'teaching_method', title: '', description: '', impact: '',
  });

  const handleAdd = async () => {
    if (!form.title || !form.faculty_name) { toast({ title: 'Error', description: 'Title and faculty name are required', variant: 'destructive' }); return; }
    try {
      await insertInnovation({
        faculty_name: form.faculty_name, department: form.department, academic_year: form.academic_year,
        innovation_type: form.innovation_type, title: form.title,
        description: form.description || null, impact: form.impact || null,
      });
      toast({ title: 'Innovation added' });
      setAddOpen(false);
      setForm({ faculty_name: '', department: 'all', academic_year: '2024-25', innovation_type: 'teaching_method', title: '', description: '', impact: '' });
      onReload();
    } catch {
      toast({ title: 'Error', description: 'Failed to add', variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">5.5 Innovations by Faculty (10 marks)</h3>
          <p className="text-sm text-muted-foreground">Innovations in teaching and learning methods</p>
        </div>
        <Button size="sm" onClick={() => setAddOpen(true)}><Plus className="mr-1 h-4 w-4" />Add Innovation</Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {innovations.map((inn) => (
          <Card key={inn.id} className="hover:shadow-md transition-shadow">
            <CardHeader>
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10"><Lightbulb className="h-5 w-5 text-primary" /></div>
                  <div>
                    <CardTitle className="text-base">{inn.title}</CardTitle>
                    <CardDescription className="text-xs">{inn.faculty_name} - {inn.academic_year}</CardDescription>
                  </div>
                </div>
                <Button variant="ghost" size="sm" onClick={() => { deleteInnovation(inn.id).then(onReload); toast({ title: 'Deleted' }); }}><Trash2 className="h-4 w-4 text-destructive" /></Button>
              </div>
            </CardHeader>
            <CardContent>
              <Badge variant="outline" className="mb-2 capitalize">{inn.innovation_type.replace(/_/g, ' ')}</Badge>
              <p className="text-sm text-muted-foreground mb-2">{inn.description ?? '-'}</p>
              {inn.impact && <p className="text-xs text-muted-foreground"><span className="font-medium">Impact:</span> {inn.impact}</p>}
            </CardContent>
          </Card>
        ))}
      </div>
      {innovations.length === 0 && <div className="py-10 text-center text-muted-foreground">No innovations recorded yet.</div>}

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Add Innovation</DialogTitle><DialogDescription>Teaching/learning innovation by faculty</DialogDescription></DialogHeader>
          <div className="space-y-3 py-4">
            <div className="space-y-1"><Label>Faculty Name *</Label><Input value={form.faculty_name} onChange={(e) => setForm({ ...form, faculty_name: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label>Department</Label><Select value={form.department} onValueChange={(v) => setForm({ ...form, department: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{DEPARTMENTS.map((d) => <SelectItem key={d} value={d}>{d === 'all' ? 'All' : d}</SelectItem>)}</SelectContent></Select></div>
              <div className="space-y-1"><Label>Academic Year</Label><Input value={form.academic_year} onChange={(e) => setForm({ ...form, academic_year: e.target.value })} /></div>
            </div>
            <div className="space-y-1"><Label>Innovation Type</Label><Select value={form.innovation_type} onValueChange={(v) => setForm({ ...form, innovation_type: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{INNOVATION_TYPES.map((t) => <SelectItem key={t} value={t} className="capitalize">{t.replace(/_/g, ' ')}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-1"><Label>Title *</Label><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
            <div className="space-y-1"><Label>Description</Label><Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
            <div className="space-y-1"><Label>Impact</Label><Textarea value={form.impact} onChange={(e) => setForm({ ...form, impact: e.target.value })} /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button><Button onClick={handleAdd}>Add</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ===================== 5.6 FDP TAB =====================
function FDPTab({ activities, onReload }: { activities: C5FDPActivity[]; onReload: () => void }) {
  const { toast } = useToast();
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({
    faculty_name: '', department: 'all', academic_year: '2024-25',
    program_type: 'fdp', title: '', organizer: '', duration_days: '5',
    mode: 'offline', start_date: '', end_date: '',
  });

  const handleAdd = async () => {
    if (!form.title || !form.faculty_name) { toast({ title: 'Error', description: 'Title and faculty name are required', variant: 'destructive' }); return; }
    try {
      await insertFDPActivity({
        faculty_name: form.faculty_name, department: form.department, academic_year: form.academic_year,
        program_type: form.program_type, title: form.title, organizer: form.organizer || null,
        duration_days: parseInt(form.duration_days) || 1, mode: form.mode,
        start_date: form.start_date || null, end_date: form.end_date || null,
      });
      toast({ title: 'FDP added' });
      setAddOpen(false);
      setForm({ faculty_name: '', department: 'all', academic_year: '2024-25', program_type: 'fdp', title: '', organizer: '', duration_days: '5', mode: 'offline', start_date: '', end_date: '' });
      onReload();
    } catch {
      toast({ title: 'Error', description: 'Failed to add', variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">5.6 Faculty Development Programs (10 marks)</h3>
          <p className="text-sm text-muted-foreground">FDPs, STTPs, training programs, workshops attended by faculty</p>
        </div>
        <Button size="sm" onClick={() => setAddOpen(true)}><Plus className="mr-1 h-4 w-4" />Add FDP</Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {activities.map((a) => (
          <Card key={a.id} className="hover:shadow-md transition-shadow">
            <CardHeader>
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10"><BookOpen className="h-5 w-5 text-primary" /></div>
                  <div>
                    <CardTitle className="text-base">{a.title}</CardTitle>
                    <CardDescription className="text-xs">{a.faculty_name} - {a.academic_year}</CardDescription>
                  </div>
                </div>
                <Button variant="ghost" size="sm" onClick={() => { deleteFDPActivity(a.id).then(onReload); toast({ title: 'Deleted' }); }}><Trash2 className="h-4 w-4 text-destructive" /></Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2 mb-2">
                <Badge variant="outline" className="capitalize">{a.program_type.replace(/_/g, ' ')}</Badge>
                <Badge variant="secondary" className="capitalize">{a.mode}</Badge>
                <Badge variant="secondary">{a.duration_days} days</Badge>
              </div>
              {a.organizer && <p className="text-xs text-muted-foreground">By: {a.organizer}</p>}
            </CardContent>
          </Card>
        ))}
      </div>
      {activities.length === 0 && <div className="py-10 text-center text-muted-foreground">No FDP activities recorded yet.</div>}

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Add FDP / Training Activity</DialogTitle></DialogHeader>
          <div className="space-y-3 py-4">
            <div className="space-y-1"><Label>Faculty Name *</Label><Input value={form.faculty_name} onChange={(e) => setForm({ ...form, faculty_name: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label>Department</Label><Select value={form.department} onValueChange={(v) => setForm({ ...form, department: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{DEPARTMENTS.map((d) => <SelectItem key={d} value={d}>{d === 'all' ? 'All' : d}</SelectItem>)}</SelectContent></Select></div>
              <div className="space-y-1"><Label>Academic Year</Label><Input value={form.academic_year} onChange={(e) => setForm({ ...form, academic_year: e.target.value })} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label>Program Type</Label><Select value={form.program_type} onValueChange={(v) => setForm({ ...form, program_type: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{FDP_PROGRAM_TYPES.map((t) => <SelectItem key={t} value={t} className="capitalize">{t.replace(/_/g, ' ')}</SelectItem>)}</SelectContent></Select></div>
              <div className="space-y-1"><Label>Mode</Label><Select value={form.mode} onValueChange={(v) => setForm({ ...form, mode: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="offline">Offline</SelectItem><SelectItem value="online">Online</SelectItem><SelectItem value="hybrid">Hybrid</SelectItem></SelectContent></Select></div>
            </div>
            <div className="space-y-1"><Label>Title *</Label><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
            <div className="space-y-1"><Label>Organizer</Label><Input value={form.organizer} onChange={(e) => setForm({ ...form, organizer: e.target.value })} /></div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1"><Label>Duration (days)</Label><Input type="number" value={form.duration_days} onChange={(e) => setForm({ ...form, duration_days: e.target.value })} /></div>
              <div className="space-y-1"><Label>Start Date</Label><Input type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} /></div>
              <div className="space-y-1"><Label>End Date</Label><Input type="date" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} /></div>
            </div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button><Button onClick={handleAdd}>Add</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ===================== 5.7 RESEARCH TAB =====================
function ResearchTab({
  publications, projects, onReload,
}: { publications: C5ResearchPublication[]; projects: C5ResearchProject[]; onReload: () => void }) {
  const { toast } = useToast();
  const [addPubOpen, setAddPubOpen] = useState(false);
  const [addProjOpen, setAddProjOpen] = useState(false);
  const [pubForm, setPubForm] = useState({
    faculty_name: '', department: 'all', academic_year: '2024-25',
    publication_type: 'journal', title: '', journal_name: '', indexed_in: 'Scopus',
    co_authors: '0', doi: '', publication_date: '',
  });
  const [projForm, setProjForm] = useState({
    faculty_name: '', department: 'all', academic_year: '2024-25',
    project_title: '', funding_agency: '', amount_sanctioned: '0', duration_months: '12', status: 'ongoing',
  });

  const handleAddPub = async () => {
    if (!pubForm.title || !pubForm.faculty_name) { toast({ title: 'Error', description: 'Title and faculty name required', variant: 'destructive' }); return; }
    try {
      await insertResearchPublication({
        faculty_name: pubForm.faculty_name, department: pubForm.department, academic_year: pubForm.academic_year,
        publication_type: pubForm.publication_type, title: pubForm.title,
        journal_name: pubForm.journal_name || null, indexed_in: pubForm.indexed_in,
        co_authors: parseInt(pubForm.co_authors) || 0, doi: pubForm.doi || null,
        publication_date: pubForm.publication_date || null,
      });
      toast({ title: 'Publication added' });
      setAddPubOpen(false);
      setPubForm({ faculty_name: '', department: 'all', academic_year: '2024-25', publication_type: 'journal', title: '', journal_name: '', indexed_in: 'Scopus', co_authors: '0', doi: '', publication_date: '' });
      onReload();
    } catch {
      toast({ title: 'Error', description: 'Failed to add', variant: 'destructive' });
    }
  };

  const handleAddProj = async () => {
    if (!projForm.project_title || !projForm.faculty_name) { toast({ title: 'Error', description: 'Title and faculty name required', variant: 'destructive' }); return; }
    try {
      await insertResearchProject({
        faculty_name: projForm.faculty_name, department: projForm.department, academic_year: projForm.academic_year,
        project_title: projForm.project_title, funding_agency: projForm.funding_agency || null,
        amount_sanctioned: parseFloat(projForm.amount_sanctioned) || 0,
        duration_months: parseInt(projForm.duration_months) || 0, status: projForm.status,
      });
      toast({ title: 'Research project added' });
      setAddProjOpen(false);
      setProjForm({ faculty_name: '', department: 'all', academic_year: '2024-25', project_title: '', funding_agency: '', amount_sanctioned: '0', duration_months: '12', status: 'ongoing' });
      onReload();
    } catch {
      toast({ title: 'Error', description: 'Failed to add', variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-6">
      {/* Publications Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold flex items-center gap-2"><FileText className="h-5 w-5 text-primary" />5.7 Research Publications (6 marks)</h3>
            <p className="text-sm text-muted-foreground">Journal papers, conference papers, books, book chapters, patents</p>
          </div>
          <Button size="sm" onClick={() => setAddPubOpen(true)}><Plus className="mr-1 h-4 w-4" />Add Publication</Button>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Title</TableHead><TableHead>Faculty</TableHead><TableHead>Type</TableHead>
              <TableHead>Journal</TableHead><TableHead>Indexed</TableHead><TableHead>Year</TableHead><TableHead></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {publications.map((p) => (
              <TableRow key={p.id}>
                <TableCell className="font-medium max-w-xs truncate">{p.title}</TableCell>
                <TableCell className="text-sm">{p.faculty_name}</TableCell>
                <TableCell><Badge variant="outline" className="capitalize">{p.publication_type.replace(/_/g, ' ')}</Badge></TableCell>
                <TableCell className="text-sm">{p.journal_name ?? '-'}</TableCell>
                <TableCell><Badge variant="secondary">{p.indexed_in ?? '-'}</Badge></TableCell>
                <TableCell className="text-sm">{p.academic_year}</TableCell>
                <TableCell><Button variant="ghost" size="sm" onClick={() => { deleteResearchPublication(p.id).then(onReload); toast({ title: 'Deleted' }); }}><Trash2 className="h-4 w-4 text-destructive" /></Button></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {publications.length === 0 && <div className="py-6 text-center text-muted-foreground">No publications recorded yet.</div>}
      </div>

      {/* Projects Section (5.7.1) */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold flex items-center gap-2"><Briefcase className="h-5 w-5 text-primary" />5.7.1 Sponsored Research Projects (4 marks)</h3>
            <p className="text-sm text-muted-foreground">Funded research projects by faculty</p>
          </div>
          <Button size="sm" onClick={() => setAddProjOpen(true)}><Plus className="mr-1 h-4 w-4" />Add Project</Button>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Project Title</TableHead><TableHead>Faculty</TableHead><TableHead>Agency</TableHead>
              <TableHead className="text-right">Amount</TableHead><TableHead className="text-center">Duration</TableHead>
              <TableHead>Status</TableHead><TableHead>Year</TableHead><TableHead></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {projects.map((p) => (
              <TableRow key={p.id}>
                <TableCell className="font-medium max-w-xs truncate">{p.project_title}</TableCell>
                <TableCell className="text-sm">{p.faculty_name}</TableCell>
                <TableCell className="text-sm">{p.funding_agency ?? '-'}</TableCell>
                <TableCell className="text-right font-medium">{p.amount_sanctioned > 0 ? `Rs. ${p.amount_sanctioned.toLocaleString('en-IN')}` : '-'}</TableCell>
                <TableCell className="text-center">{p.duration_months} mo</TableCell>
                <TableCell><Badge variant={p.status === 'ongoing' ? 'default' : p.status === 'completed' ? 'secondary' : 'outline'} className="capitalize">{p.status}</Badge></TableCell>
                <TableCell className="text-sm">{p.academic_year}</TableCell>
                <TableCell><Button variant="ghost" size="sm" onClick={() => { deleteResearchProject(p.id).then(onReload); toast({ title: 'Deleted' }); }}><Trash2 className="h-4 w-4 text-destructive" /></Button></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {projects.length === 0 && <div className="py-6 text-center text-muted-foreground">No research projects recorded yet.</div>}
      </div>

      {/* Add Publication Dialog */}
      <Dialog open={addPubOpen} onOpenChange={setAddPubOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Add Research Publication</DialogTitle></DialogHeader>
          <div className="space-y-3 py-4">
            <div className="space-y-1"><Label>Faculty Name *</Label><Input value={pubForm.faculty_name} onChange={(e) => setPubForm({ ...pubForm, faculty_name: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label>Department</Label><Select value={pubForm.department} onValueChange={(v) => setPubForm({ ...pubForm, department: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{DEPARTMENTS.map((d) => <SelectItem key={d} value={d}>{d === 'all' ? 'All' : d}</SelectItem>)}</SelectContent></Select></div>
              <div className="space-y-1"><Label>Academic Year</Label><Input value={pubForm.academic_year} onChange={(e) => setPubForm({ ...pubForm, academic_year: e.target.value })} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label>Publication Type</Label><Select value={pubForm.publication_type} onValueChange={(v) => setPubForm({ ...pubForm, publication_type: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{PUBLICATION_TYPES.map((t) => <SelectItem key={t} value={t} className="capitalize">{t.replace(/_/g, ' ')}</SelectItem>)}</SelectContent></Select></div>
              <div className="space-y-1"><Label>Indexed In</Label><Select value={pubForm.indexed_in} onValueChange={(v) => setPubForm({ ...pubForm, indexed_in: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{INDEXED_IN_OPTIONS.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent></Select></div>
            </div>
            <div className="space-y-1"><Label>Title *</Label><Input value={pubForm.title} onChange={(e) => setPubForm({ ...pubForm, title: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label>Journal Name</Label><Input value={pubForm.journal_name} onChange={(e) => setPubForm({ ...pubForm, journal_name: e.target.value })} /></div>
              <div className="space-y-1"><Label>Co-authors</Label><Input type="number" value={pubForm.co_authors} onChange={(e) => setPubForm({ ...pubForm, co_authors: e.target.value })} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label>DOI</Label><Input value={pubForm.doi} onChange={(e) => setPubForm({ ...pubForm, doi: e.target.value })} /></div>
              <div className="space-y-1"><Label>Publication Date</Label><Input type="date" value={pubForm.publication_date} onChange={(e) => setPubForm({ ...pubForm, publication_date: e.target.value })} /></div>
            </div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setAddPubOpen(false)}>Cancel</Button><Button onClick={handleAddPub}>Add</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Project Dialog */}
      <Dialog open={addProjOpen} onOpenChange={setAddProjOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Add Research Project</DialogTitle></DialogHeader>
          <div className="space-y-3 py-4">
            <div className="space-y-1"><Label>Faculty Name *</Label><Input value={projForm.faculty_name} onChange={(e) => setProjForm({ ...projForm, faculty_name: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label>Department</Label><Select value={projForm.department} onValueChange={(v) => setProjForm({ ...projForm, department: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{DEPARTMENTS.map((d) => <SelectItem key={d} value={d}>{d === 'all' ? 'All' : d}</SelectItem>)}</SelectContent></Select></div>
              <div className="space-y-1"><Label>Academic Year</Label><Input value={projForm.academic_year} onChange={(e) => setProjForm({ ...projForm, academic_year: e.target.value })} /></div>
            </div>
            <div className="space-y-1"><Label>Project Title *</Label><Input value={projForm.project_title} onChange={(e) => setProjForm({ ...projForm, project_title: e.target.value })} /></div>
            <div className="space-y-1"><Label>Funding Agency</Label><Input value={projForm.funding_agency} onChange={(e) => setProjForm({ ...projForm, funding_agency: e.target.value })} /></div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1"><Label>Amount (Rs.)</Label><Input type="number" value={projForm.amount_sanctioned} onChange={(e) => setProjForm({ ...projForm, amount_sanctioned: e.target.value })} /></div>
              <div className="space-y-1"><Label>Duration (months)</Label><Input type="number" value={projForm.duration_months} onChange={(e) => setProjForm({ ...projForm, duration_months: e.target.value })} /></div>
              <div className="space-y-1"><Label>Status</Label><Select value={projForm.status} onValueChange={(v) => setProjForm({ ...projForm, status: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{PROJECT_STATUS.map((s) => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}</SelectContent></Select></div>
            </div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setAddProjOpen(false)}>Cancel</Button><Button onClick={handleAddProj}>Add</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

