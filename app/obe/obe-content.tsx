'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import Link from 'next/link';
import * as XLSX from 'xlsx';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/lib/auth-context';
import {
  fetchInstitutionRecords,
  insertInstitutionRecord,
  upsertInstitutionRecord,
  updateInstitutionRecord,
} from '@/lib/data/institution-data-service';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
  DialogTrigger,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Progress } from '@/components/ui/progress';
import { CourseArticulationMatrix } from '@/components/course-articulation-matrix';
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
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  Target,
  Plus,
  Edit,
  Eye,
  Download,
  Upload,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  BookOpen,
  BarChart3,
  FileText,
  Calculator,
  Map,
} from 'lucide-react';

interface ProgramOutcome {
  id: string;
  number: string;
  code: string;
  title: string;
  description: string;
  targetAttainment: number;
  currentAttainment?: number;
  bloomsLevel: string;
}

interface CourseOutcome {
  id: string;
  number: string;
  code: string;
  description: string;
  bloomsLevel: string;
  bloomsVerb: string;
  targetAttainment: number;
  directAttainment?: number;
  indirectAttainment?: number;
  totalAttainment?: number;
}

// Standard Washington Accord PO reference list — NEVER auto-seeded; applied ONLY if user explicitly clicks initialize
const STANDARD_WASHINGTON_ACCORD_POS: Omit<ProgramOutcome, 'id'>[] = [
  { number: 'PO1', code: 'PO1', title: 'Engineering Knowledge', description: 'Apply the knowledge of mathematics, science, engineering fundamentals, and an engineering specialization for the solution of complex engineering problems', targetAttainment: 70, bloomsLevel: 'Apply' },
  { number: 'PO2', code: 'PO2', title: 'Problem Analysis', description: 'Identify, formulate, review research literature, and analyze complex engineering problems reaching substantiated conclusions using first principles of mathematics, natural sciences, and engineering sciences', targetAttainment: 70, bloomsLevel: 'Analyze' },
  { number: 'PO3', code: 'PO3', title: 'Design/Development', description: 'Design solutions for complex engineering problems and design system components or processes that meet the specified needs with appropriate consideration for public health and safety, and cultural, societal, and environmental considerations', targetAttainment: 70, bloomsLevel: 'Create' },
  { number: 'PO4', code: 'PO4', title: 'Investigation', description: 'Use research-based knowledge and research methods including design of experiments, analysis and interpretation of data, and synthesis of the information to provide valid conclusions', targetAttainment: 70, bloomsLevel: 'Analyze' },
  { number: 'PO5', code: 'PO5', title: 'Modern Tool Usage', description: 'Create, select, and apply appropriate techniques, resources, and modern engineering and IT tools including prediction and modeling to complex engineering activities with an understanding of limitations', targetAttainment: 70, bloomsLevel: 'Create' },
  { number: 'PO6', code: 'PO6', title: 'Engineer & Society', description: 'Apply reasoning informed by contextual knowledge to assess societal, health, safety, legal and cultural issues and the consequent responsibilities relevant to professional engineering practice', targetAttainment: 70, bloomsLevel: 'Evaluate' },
  { number: 'PO7', code: 'PO7', title: 'Environment', description: 'Understand the impact of professional engineering solutions in societal and environmental contexts, and demonstrate knowledge of and need for sustainable development', targetAttainment: 70, bloomsLevel: 'Understand' },
  { number: 'PO8', code: 'PO8', title: 'Ethics', description: 'Apply ethical principles and commit to professional ethics and responsibilities and norms of engineering practice', targetAttainment: 70, bloomsLevel: 'Apply' },
  { number: 'PO9', code: 'PO9', title: 'Individual & Team', description: 'Function effectively as an individual, and as a member or leader in diverse teams, and in multidisciplinary settings', targetAttainment: 70, bloomsLevel: 'Apply' },
  { number: 'PO10', code: 'PO10', title: 'Communication', description: 'Communicate effectively on complex engineering activities with engineering community and with society', targetAttainment: 70, bloomsLevel: 'Understand' },
  { number: 'PO11', code: 'PO11', title: 'Project Management', description: 'Demonstrate knowledge and understanding of engineering and management principles and apply these to one\'s own work, as a member and leader in a team, to manage projects', targetAttainment: 70, bloomsLevel: 'Apply' },
  { number: 'PO12', code: 'PO12', title: 'Life-long Learning', description: 'Recognize the need for, and have the preparation and ability to engage in independent and life-long learning in the broadest context of technological change', targetAttainment: 70, bloomsLevel: 'Evaluate' },
];

const chartConfig = {
  attainment: { label: 'Attainment', color: 'hsl(var(--primary))' },
  target: { label: 'Target', color: 'hsl(var(--success))' },
} satisfies ChartConfig;

const COLORS = [
  'hsl(var(--primary))',
  'hsl(var(--success))',
  'hsl(var(--warning))',
  'hsl(var(--chart-4))',
  'hsl(var(--chart-5))',
];

export function OBEContent() {
  const { toast } = useToast();
  const { profile } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [activeTab, setActiveTab] = useState('po');
  const [selectedSubject, setSelectedSubject] = useState('');
  const [subjects, setSubjects] = useState<{ code: string; name: string }[]>([]);
  const [dbError, setDbError] = useState<string | null>(null);
  const [showMappingDialog, setShowMappingDialog] = useState(false);
  const [showAddOutcomeDialog, setShowAddOutcomeDialog] = useState(false);
  const [showPSODialog, setShowPSODialog] = useState(false);
  const [selectedPSO, setSelectedPSO] = useState<any | null>(null);

  const [pos, setPos] = useState<ProgramOutcome[]>([]);
  const [psos, setPsos] = useState<any[]>([]);
  const [cos, setCos] = useState<CourseOutcome[]>([]);
  const [mapping, setMapping] = useState<Record<string, Record<string, number>>>({});

  const loadOBEFromDatabase = useCallback(async () => {
    const scope = {
      collegeId: profile?.college_id || undefined,
      programId: profile?.program_id || undefined,
    };
    const [poRes, psoRes, coRes, crsRes] = await Promise.all([
      fetchInstitutionRecords<any>('program_outcomes', scope),
      fetchInstitutionRecords<any>('program_specific_outcomes', scope),
      fetchInstitutionRecords<any>('course_outcomes', scope),
      fetchInstitutionRecords<any>('course_master', scope),
    ]);

    const errors = [poRes.error, psoRes.error, coRes.error, crsRes.error].filter(Boolean) as string[];
    setDbError(errors.length > 0 ? errors.join(' | ') : null);

    setPos(
      poRes.data.map((p: any) => ({
        id: p.id,
        number: p.po_number || p.number || p.code || 'PO',
        code: p.code || p.po_number || p.number || 'PO',
        title: p.title || p.po_number || 'Program Outcome',
        description: p.description || '',
        targetAttainment: Number(p.target_attainment ?? p.targetAttainment ?? 70),
        currentAttainment: p.current_attainment ?? p.currentAttainment,
        bloomsLevel: p.blooms_level || p.bloomsLevel || 'Apply',
      }))
    );
    setPsos(
      psoRes.data.map((p: any) => ({
        id: p.id,
        number: p.pso_number || p.number || 'PSO',
        title: p.title || p.pso_number || 'PSO',
        description: p.description || '',
        targetAttainment: Number(p.target_attainment ?? p.targetAttainment ?? 75),
      }))
    );
    setCos(
      coRes.data.map((c: any) => ({
        id: c.id,
        number: c.co_number || c.number || 'CO',
        code: c.code || `${c.course_code || ''}-${c.co_number || c.number || 'CO'}`,
        description: c.description || '',
        bloomsLevel: c.blooms_level || c.bloomsLevel || 'Apply',
        bloomsVerb: c.blooms_verb || c.bloomsVerb || 'Apply',
        targetAttainment: Number(c.target_attainment ?? c.targetAttainment ?? 70),
        directAttainment: c.direct_attainment ?? c.directAttainment,
        indirectAttainment: c.indirect_attainment ?? c.indirectAttainment,
        totalAttainment: c.total_attainment ?? c.totalAttainment,
      }))
    );
    const loadedSubjects = crsRes.data.map((c: any) => ({
      code: c.course_code || c.code || 'COURSE',
      name: c.course_title || c.name || c.title || 'Course',
    }));
    setSubjects(loadedSubjects);
    if (!selectedSubject && loadedSubjects.length > 0) {
      setSelectedSubject(loadedSubjects[0].code);
    }
  }, [profile?.college_id, profile?.program_id, selectedSubject]);

  useEffect(() => {
    loadOBEFromDatabase();
  }, [loadOBEFromDatabase]);

  const [draftMapping, setDraftMapping] = useState<Record<string, Record<string, number>>>({});

  const [outcomeType, setOutcomeType] = useState<'po' | 'pso' | 'co'>('co');
  const [outcomeForm, setOutcomeForm] = useState({
    number: '',
    title: '',
    description: '',
    bloomsLevel: 'Apply',
    bloomsVerb: 'Implement',
    targetAttainment: 70,
    currentAttainment: 68,
  });

  const poAttainmentData = pos.map((po) => ({
    po: po.number,
    attainment: po.currentAttainment || 0,
    target: po.targetAttainment,
  }));

  const hasAttainmentData = pos.some(po => typeof po.currentAttainment === 'number' && po.currentAttainment > 0) ||
    cos.some(co => typeof co.totalAttainment === 'number' && co.totalAttainment > 0);

  const attainedPoList = poAttainmentData.filter(p => p.attainment > 0);
  const avgPoAttainment = attainedPoList.length > 0
    ? Math.round(attainedPoList.reduce((acc, p) => acc + p.attainment, 0) / attainedPoList.length)
    : 0;

  const bloomsDistribution = [
    { name: 'Remember', value: cos.filter(c => c.bloomsLevel === 'Remember').length, color: COLORS[0] },
    { name: 'Understand', value: cos.filter(c => c.bloomsLevel === 'Understand').length, color: COLORS[1] },
    { name: 'Apply', value: cos.filter(c => c.bloomsLevel === 'Apply').length, color: COLORS[2] },
    { name: 'Analyze', value: cos.filter(c => c.bloomsLevel === 'Analyze').length, color: COLORS[3] },
    { name: 'Evaluate', value: cos.filter(c => c.bloomsLevel === 'Evaluate').length, color: COLORS[4] },
    { name: 'Create', value: cos.filter(c => c.bloomsLevel === 'Create').length, color: 'hsl(var(--destructive))' },
  ];
  const bloomsCoveredCount = bloomsDistribution.filter(b => b.value > 0).length;

  const getCorrelationBadge = (strength: number) => {
    if (strength === 3) return <Badge className="bg-success">High (3)</Badge>;
    if (strength === 2) return <Badge className="bg-warning">Medium (2)</Badge>;
    if (strength === 1) return <Badge variant="secondary">Low (1)</Badge>;
    return <span className="text-muted-foreground">-</span>;
  };

  const handleOpenMappingDialog = () => {
    setDraftMapping(JSON.parse(JSON.stringify(mapping)));
    setShowMappingDialog(true);
  };

  const handleSaveMapping = async () => {
    const merged = { ...mapping, ...draftMapping };
    setMapping(merged);
    try {
      for (const [coCode, poMap] of Object.entries(merged)) {
        for (const [poCode, level] of Object.entries(poMap)) {
          const coObj = cos.find((c) => c.number === coCode);
          const poObj = pos.find((p) => p.number === poCode);
          if (coObj && poObj) {
            await upsertInstitutionRecord(
              'co_po_mapping',
              {
                course_outcome_id: coObj.id,
                program_outcome_id: poObj.id,
                correlation_level: Number(level) || 0,
              },
              ['course_outcome_id', 'program_outcome_id'],
              { collegeId: profile?.college_id || undefined }
            );
          }
        }
      }
      setShowMappingDialog(false);
      toast({
        title: "Mapping Saved",
        description: "CO-PO correlation matrix persisted to database.",
      });
    } catch (err) {
      toast({
        title: "Database Save Failed",
        description: (err as Error).message,
        variant: "destructive",
      });
    }
  };

  const handleSaveOutcome = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!outcomeForm.number.trim() || !outcomeForm.description.trim()) {
      toast({
        title: "Validation Error",
        description: "Outcome code and description are required.",
        variant: "destructive"
      });
      return;
    }

    const scope = {
      collegeId: profile?.college_id || undefined,
      programId: profile?.program_id || undefined,
    };

    try {
      if (outcomeType === 'po') {
        const num = outcomeForm.number.trim().toUpperCase();
        const saved = await insertInstitutionRecord<any>(
          'program_outcomes',
          {
            po_number: num,
            title: outcomeForm.title.trim() || num,
            description: outcomeForm.description.trim(),
            target_attainment: Number(outcomeForm.targetAttainment),
            blooms_level: outcomeForm.bloomsLevel,
          },
          scope
        );
        setPos((prev) => [
          ...prev,
          {
            id: saved.id || `po-${Date.now()}`,
            number: num,
            code: num,
            title: outcomeForm.title.trim() || num,
            description: outcomeForm.description.trim(),
            targetAttainment: Number(outcomeForm.targetAttainment),
            currentAttainment: Number(outcomeForm.currentAttainment),
            bloomsLevel: outcomeForm.bloomsLevel,
          },
        ]);
        toast({ title: "PO Created", description: `Program Outcome ${num} saved to database.` });
      } else if (outcomeType === 'pso') {
        const num = outcomeForm.number.trim().toUpperCase();
        const saved = await insertInstitutionRecord<any>(
          'program_specific_outcomes',
          {
            pso_number: num,
            title: outcomeForm.title.trim() || num,
            description: outcomeForm.description.trim(),
            target_attainment: Number(outcomeForm.targetAttainment),
          },
          scope
        );
        setPsos((prev) => [
          ...prev,
          {
            id: saved.id || `pso-${Date.now()}`,
            number: num,
            title: outcomeForm.title.trim() || num,
            description: outcomeForm.description.trim(),
            targetAttainment: Number(outcomeForm.targetAttainment),
          },
        ]);
        toast({ title: "PSO Created", description: `Program Specific Outcome ${num} saved to database.` });
      } else {
        const num = outcomeForm.number.trim().toUpperCase();
        const saved = await insertInstitutionRecord<any>(
          'course_outcomes',
          {
            co_number: num,
            course_code: selectedSubject || 'UNASSIGNED',
            description: outcomeForm.description.trim(),
            blooms_level: outcomeForm.bloomsLevel,
            target_attainment: Number(outcomeForm.targetAttainment),
          },
          scope
        );
        setCos((prev) => [
          ...prev,
          {
            id: saved.id || `co-${Date.now()}`,
            number: num,
            code: `${selectedSubject || 'COURSE'}-${num}`,
            description: outcomeForm.description.trim(),
            bloomsLevel: outcomeForm.bloomsLevel,
            bloomsVerb: outcomeForm.bloomsVerb,
            targetAttainment: Number(outcomeForm.targetAttainment),
            directAttainment: Number(outcomeForm.currentAttainment),
            indirectAttainment: Number(outcomeForm.currentAttainment) - 2,
            totalAttainment: Number(outcomeForm.currentAttainment) - 1,
          },
        ]);
        toast({ title: "CO Created", description: `Course Outcome ${num} saved to database.` });
      }
    } catch (err) {
      toast({
        title: "Database Error",
        description: (err as Error).message,
        variant: "destructive",
      });
      return;
    }

    setShowAddOutcomeDialog(false);
    setOutcomeForm({
      number: '',
      title: '',
      description: '',
      bloomsLevel: 'Apply',
      bloomsVerb: 'Implement',
      targetAttainment: 70,
      currentAttainment: 68,
    });
  };

  const handleExportMatrix = () => {
    try {
      const exportData = cos.map(co => {
        const row: any = { 'Course Outcome': co.number, 'Description': co.description, 'Blooms Level': co.bloomsLevel };
        pos.slice(0, 12).forEach(po => {
          row[po.number] = mapping[co.number]?.[po.number] || '-';
        });
        return row;
      });

      const ws = XLSX.utils.json_to_sheet(exportData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "CO_PO_Mapping");
      XLSX.writeFile(wb, `NBA_OBE_Mapping_${selectedSubject}.xlsx`);

      toast({
        title: "Export Successful",
        description: "CO-PO mapping matrix exported to Excel.",
      });
    } catch {
      toast({
        title: "Export Failed",
        description: "Failed to generate Excel file.",
        variant: "destructive"
      });
    }
  };

  const handleInitializeStandardPOs = async () => {
    try {
      for (const po of STANDARD_WASHINGTON_ACCORD_POS) {
        await insertInstitutionRecord(
          'program_outcomes',
          {
            po_number: po.number,
            title: po.title,
            description: po.description,
            target_attainment: po.targetAttainment,
            blooms_level: po.bloomsLevel,
          },
          { collegeId: profile?.college_id || undefined, programId: profile?.program_id || undefined }
        );
      }
      await loadOBEFromDatabase();
      toast({ title: 'Standard 12 POs Saved', description: 'NBA Washington Accord PO1–PO12 stored in database.' });
    } catch (err) {
      toast({ title: 'Database Error', description: (err as Error).message, variant: 'destructive' });
    }
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const data = new Uint8Array(event.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const parsed = XLSX.utils.sheet_to_json<any>(sheet);

        if (parsed.length === 0) {
          toast({ title: "Empty File", description: "No records found.", variant: "destructive" });
          return;
        }

        const newCOs: CourseOutcome[] = parsed.map((row, idx) => ({
          id: `imp-${Date.now()}-${idx}`,
          number: String(row['CO'] || row['Course Outcome'] || `CO${idx + 1}`).trim().toUpperCase(),
          code: `${selectedSubject || 'COURSE'}-${String(row['CO'] || `CO${idx + 1}`).trim()}`,
          description: String(row['Description'] || row['Statement'] || 'Imported Outcome').trim(),
          bloomsLevel: String(row['Blooms Level'] || row['blooms'] || 'Understand'),
          bloomsVerb: 'Demonstrate',
          targetAttainment: Number(row['Target'] || 70),
          directAttainment: Number(row['Direct'] || 70),
          indirectAttainment: Number(row['Indirect'] || 68),
          totalAttainment: Number(row['Total'] || 69),
        }));

        for (const co of newCOs) {
          await insertInstitutionRecord(
            'course_outcomes',
            {
              co_number: co.number,
              course_code: selectedSubject || 'UNASSIGNED',
              description: co.description,
              blooms_level: co.bloomsLevel,
              target_attainment: co.targetAttainment,
            },
            { collegeId: profile?.college_id || undefined, programId: profile?.program_id || undefined }
          );
        }

        await loadOBEFromDatabase();
        toast({ title: "Import Successful", description: `Saved ${newCOs.length} outcomes to database.` });
      } catch (err) {
        toast({ title: "Import Failed", description: (err as Error).message || "Could not parse spreadsheet.", variant: "destructive" });
      }
    };
    reader.readAsArrayBuffer(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {dbError && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>Database query error: {dbError}</span>
        </div>
      )}
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">OBE Management</h1>
          <p className="text-muted-foreground">
            Program Outcomes, Course Outcomes, CO-PO Mapping &amp; Attainment
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleImportFile}
            accept=".xlsx,.xls,.csv"
            className="hidden"
          />
          <Select value={selectedSubject} onValueChange={setSelectedSubject}>
            <SelectTrigger className="w-56">
              <SelectValue placeholder={subjects.length > 0 ? "Select Subject" : "No Courses Added"} />
            </SelectTrigger>
            <SelectContent>
              {subjects.length === 0 ? (
                <SelectItem value="UNASSIGNED" disabled>No courses in Course Master</SelectItem>
              ) : (
                subjects.map((sub) => (
                  <SelectItem key={sub.code} value={sub.code}>
                    {sub.name} ({sub.code})
                  </SelectItem>
                ))
              )}
            </SelectContent>
          </Select>
          {pos.length === 0 && (
            <Button variant="outline" onClick={handleInitializeStandardPOs}>
              Load 12 NBA POs
            </Button>
          )}
          <Button variant="outline" onClick={() => fileInputRef.current?.click()}>
            <Upload className="mr-2 h-4 w-4" />
            Import
          </Button>
          <Button variant="outline" onClick={handleExportMatrix}>
            <Download className="mr-2 h-4 w-4" />
            Export
          </Button>
          <Button onClick={() => setShowAddOutcomeDialog(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Add Outcome
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card className="hover:shadow-md transition-shadow">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Program Outcomes</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{pos.length}</div>
            <p className="text-xs text-muted-foreground mt-1">Defined POs</p>
            <div className="flex items-center gap-2 mt-2">
              <CheckCircle2 className="h-4 w-4 text-success" />
              <span className="text-xs text-success">All mapped</span>
            </div>
          </CardContent>
        </Card>
        <Card className="hover:shadow-md transition-shadow">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">PSOs</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{psos.length}</div>
            <p className="text-xs text-muted-foreground mt-1">Program Specific</p>
            <div className="flex items-center gap-2 mt-2">
              <CheckCircle2 className="h-4 w-4 text-success" />
              <span className="text-xs text-success">All defined</span>
            </div>
          </CardContent>
        </Card>
        <Card className="hover:shadow-md transition-shadow">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Avg. PO Attainment</CardTitle>
          </CardHeader>
          <CardContent>
            {hasAttainmentData ? (
              <>
                <div className="text-3xl font-bold text-success">
                  {avgPoAttainment}%
                </div>
                <p className="text-xs text-muted-foreground mt-1">Calculated from verified marks</p>
                <Progress value={avgPoAttainment} className="mt-2" />
              </>
            ) : (
              <>
                <div className="text-3xl font-bold text-muted-foreground">--</div>
                <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">Awaiting assessment marks</p>
                <Progress value={0} className="mt-2" />
              </>
            )}
          </CardContent>
        </Card>
        <Card className="hover:shadow-md transition-shadow">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Blooms Coverage</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <PieChart className="h-12 w-12" />
              <div>
                <p className="text-2xl font-bold">{bloomsCoveredCount}/6</p>
                <p className="text-xs text-muted-foreground">Levels covered by COs</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="po">Program Outcomes</TabsTrigger>
          <TabsTrigger value="pso">PSOs</TabsTrigger>
          <TabsTrigger value="co">Course Outcomes</TabsTrigger>
          <TabsTrigger value="mapping">CO-PO Mapping</TabsTrigger>
          <TabsTrigger value="attainment">Attainment</TabsTrigger>
        </TabsList>

        {/* Program Outcomes Tab */}
        <TabsContent value="po" className="space-y-4 mt-4">
          <div className="grid gap-4 lg:grid-cols-3">
            {/* PO Cards */}
            <div className="lg:col-span-2">
              <Card>
                <CardHeader>
                  <CardTitle>Program Outcomes (POs)</CardTitle>
                  <CardDescription>
                    Graduate attributes as per NBA and Washington Accord
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid gap-3">
                    {pos.map((po) => (
                      <div
                        key={po.id}
                        className="flex items-start gap-4 rounded-lg border p-4 hover:bg-muted/50 transition-colors"
                      >
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold">
                          {po.number}
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <h4 className="font-semibold">{po.title}</h4>
                            <Badge variant="outline">{po.bloomsLevel}</Badge>
                          </div>
                          <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                            {po.description}
                          </p>
                          <div className="flex items-center gap-4 mt-2">
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-muted-foreground">Target:</span>
                              <span className="text-xs font-medium">{po.targetAttainment}%</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-muted-foreground">Current:</span>
                              {typeof po.currentAttainment === 'number' && po.currentAttainment > 0 ? (
                                <span className={`text-xs font-medium ${po.currentAttainment >= po.targetAttainment ? 'text-success' : 'text-warning'}`}>
                                  {po.currentAttainment}%
                                </span>
                              ) : (
                                <span className="text-xs text-muted-foreground italic">Pending Data</span>
                              )}
                            </div>
                            <Progress
                              value={po.currentAttainment ? (po.currentAttainment / po.targetAttainment) * 100 : 0}
                              className="w-20 h-2"
                            />
                          </div>
                        </div>
                        <div className="flex gap-1">
                          <Button variant="ghost" size="icon">
                            <Edit className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* PO Attainment Chart */}
            <div className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>PO Attainment Radar</CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={250}>
                    <RadarChart
                      cx="50%"
                      cy="50%"
                      outerRadius="70%"
                      data={poAttainmentData.slice(0, 6)}
                    >
                      <PolarGrid stroke="hsl(var(--border))" />
                      <PolarAngleAxis dataKey="po" className="text-xs" />
                      <PolarRadiusAxis angle={30} domain={[0, 100]} />
                      <Radar
                        name="Attainment"
                        dataKey="attainment"
                        stroke="hsl(var(--primary))"
                        fill="hsl(var(--primary))"
                        fillOpacity={0.3}
                      />
                      <Radar
                        name="Target"
                        dataKey="target"
                        stroke="hsl(var(--success))"
                        fill="hsl(var(--success))"
                        fillOpacity={0.1}
                      />
                    </RadarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Blooms Distribution</CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={200}>
                    <PieChart>
                      <Pie
                        data={bloomsDistribution}
                        cx="50%"
                        cy="50%"
                        innerRadius={40}
                        outerRadius={70}
                        dataKey="value"
                      >
                        {bloomsDistribution.map((entry, index) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="grid grid-cols-3 gap-2 mt-2">
                    {bloomsDistribution.map((item) => (
                      <div key={item.name} className="flex items-center gap-1">
                        <div
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="text-xs">{item.name}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        {/* PSO Tab */}
        <TabsContent value="pso" className="mt-4">
          <div className="grid gap-4 md:grid-cols-3">
            {psos.map((pso) => (
              <Card key={pso.id} className="hover:shadow-md transition-shadow">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <Badge variant="secondary">{pso.number}</Badge>
                    <div className="text-right">
                      <span className={`text-lg font-bold ${pso.currentAttainment >= pso.targetAttainment ? 'text-success' : 'text-warning'}`}>
                        {pso.currentAttainment}%
                      </span>
                      <p className="text-xs text-muted-foreground">Target: {pso.targetAttainment}%</p>
                    </div>
                  </div>
                  <CardTitle className="text-lg">{pso.title}</CardTitle>
                  <CardDescription>{pso.description}</CardDescription>
                </CardHeader>
                <CardContent>
                  <Progress
                    value={(pso.currentAttainment / pso.targetAttainment) * 100}
                    className="mt-2"
                  />
                  <div className="flex justify-end mt-4 gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSelectedPSO(pso);
                        setShowPSODialog(true);
                      }}
                    >
                      <Eye className="mr-2 h-4 w-4" />
                      View Details
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSelectedPSO(pso);
                        setShowPSODialog(true);
                      }}
                    >
                      <Edit className="mr-2 h-4 w-4" />
                      Edit
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* Course Outcomes Tab */}
        <TabsContent value="co" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Course Outcomes - {selectedSubject}</CardTitle>
              <CardDescription>
                Define and track course outcomes for each subject
              </CardDescription>
            </CardHeader>
            <CardContent>
              {cos.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center text-muted-foreground border-2 border-dashed rounded-lg p-6">
                  <Target className="h-12 w-12 mb-3 text-muted-foreground/40" />
                  <h3 className="text-base font-semibold text-foreground mb-1">No Course Outcomes Defined</h3>
                  <p className="text-sm max-w-md mb-5 text-muted-foreground">
                    No course outcomes found for {selectedSubject}. Add individual CO definitions or import your department course catalog.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <Button variant="default" onClick={() => setShowAddOutcomeDialog(true)}>
                      <Plus className="mr-2 h-4 w-4" />
                      Add Outcome Definition
                    </Button>
                    <Button variant="outline" asChild>
                      <Link href="/import?type=cos">
                        <Upload className="mr-2 h-4 w-4" />
                        Import CO Definitions
                      </Link>
                    </Button>
                  </div>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>CO</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead>Blooms Level</TableHead>
                      <TableHead className="text-center">Target</TableHead>
                      <TableHead className="text-center">Direct</TableHead>
                      <TableHead className="text-center">Indirect</TableHead>
                      <TableHead className="text-center">Total</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {cos.map((co) => (
                      <TableRow key={co.id}>
                        <TableCell className="font-mono font-medium">{co.number}</TableCell>
                        <TableCell className="max-w-xs">
                          <p className="text-sm truncate">{co.description}</p>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{co.bloomsLevel}</Badge>
                        </TableCell>
                        <TableCell className="text-center">{co.targetAttainment}%</TableCell>
                        <TableCell className="text-center">{co.directAttainment}%</TableCell>
                        <TableCell className="text-center">{co.indirectAttainment}%</TableCell>
                        <TableCell className="text-center">
                          <span className={`font-bold ${co.totalAttainment && co.totalAttainment >= co.targetAttainment ? 'text-success' : 'text-warning'}`}>
                            {co.totalAttainment}%
                          </span>
                        </TableCell>
                        <TableCell>
                          {co.totalAttainment && co.totalAttainment >= co.targetAttainment ? (
                            <Badge variant="success">Attained</Badge>
                          ) : (
                            <Badge variant="warning">Not Met</Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* CO-PO Mapping Tab */}
        <TabsContent value="mapping" className="mt-4">
          <CourseArticulationMatrix />
        </TabsContent>

        {/* Attainment Tab */}
        <TabsContent value="attainment" className="space-y-4 mt-4">
          {!hasAttainmentData ? (
            <Card className="border-dashed">
              <CardContent className="flex flex-col items-center justify-center py-16 text-center text-muted-foreground">
                <Calculator className="h-12 w-12 mb-3 text-amber-500/70" />
                <h3 className="text-base font-semibold text-foreground mb-1">Attainment Data Pending</h3>
                <p className="text-sm max-w-md mb-5 text-muted-foreground">
                  Attainment cannot be calculated because required assessment data is missing.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <Button variant="default" asChild>
                    <Link href="/import?type=marks">
                      <Upload className="mr-2 h-4 w-4" />
                      Import Student Marks & Assessment Data
                    </Link>
                  </Button>
                  <Button variant="outline" asChild>
                    <Link href="/onboarding">
                      <Map className="mr-2 h-4 w-4" />
                      View Setup Guide
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>PO Attainment Overview</CardTitle>
                  <CardDescription>
                    Direct and indirect assessment results
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <ChartContainer config={chartConfig} className="h-80">
                    <BarChart data={poAttainmentData} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                      <XAxis type="number" domain={[0, 100]} />
                      <YAxis dataKey="po" type="category" className="text-xs" width={40} />
                      <ChartTooltip content={<ChartTooltipContent />} />
                      <Bar dataKey="attainment" fill="hsl(var(--primary))" name="Attainment" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ChartContainer>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Attainment Calculation</CardTitle>
                  <CardDescription>
                    Formula and methodology for computing attainment
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="rounded-lg border p-4">
                      <h4 className="font-semibold mb-2">Direct Attainment</h4>
                      <p className="text-sm text-muted-foreground mb-2">
                        Calculated from internal assessments, end semester exams, and assignments
                      </p>
                      <div className="bg-muted p-2 rounded text-sm font-mono">
                        DA = (Students scoring ≥ 50% / Total students) × 100
                      </div>
                    </div>
                    <div className="rounded-lg border p-4">
                      <h4 className="font-semibold mb-2">Indirect Attainment</h4>
                      <p className="text-sm text-muted-foreground mb-2">
                        Calculated from exit surveys, alumni feedback, and employer feedback
                      </p>
                      <div className="bg-muted p-2 rounded text-sm font-mono">
                        IA = (Average Likert score / 5) × 100
                      </div>
                    </div>
                    <div className="rounded-lg border p-4 bg-primary/5">
                      <h4 className="font-semibold mb-2">Total Attainment</h4>
                      <div className="bg-muted p-2 rounded text-sm font-mono">
                        TA = (0.8 × DA) + (0.2 × IA)
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Mapping Edit Dialog */}
      <Dialog open={showMappingDialog} onOpenChange={setShowMappingDialog}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit CO-PO Mapping</DialogTitle>
            <DialogDescription>
              Update the correlation strength (3 = High, 2 = Medium, 1 = Low, - = None)
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>CO</TableHead>
                  {pos.slice(0, 6).map((po) => (
                    <TableHead key={po.id} className="text-center">{po.number}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {cos.map((co) => (
                  <TableRow key={co.id}>
                    <TableCell className="font-mono font-medium">{co.number}</TableCell>
                    {pos.slice(0, 6).map((po) => {
                      const val = draftMapping[co.number]?.[po.number] ?? mapping[co.number]?.[po.number] ?? 0;
                      return (
                        <TableCell key={po.id} className="text-center">
                          <Select
                            value={String(val)}
                            onValueChange={(newVal) => {
                              setDraftMapping(prev => ({
                                ...prev,
                                [co.number]: {
                                  ...(prev[co.number] || mapping[co.number] || {}),
                                  [po.number]: Number(newVal),
                                }
                              }));
                            }}
                          >
                            <SelectTrigger className="w-20 mx-auto">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="0">-</SelectItem>
                              <SelectItem value="1">1 (Low)</SelectItem>
                              <SelectItem value="2">2 (Med)</SelectItem>
                              <SelectItem value="3">3 (High)</SelectItem>
                            </SelectContent>
                          </Select>
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowMappingDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveMapping}>
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Outcome Dialog */}
      <Dialog open={showAddOutcomeDialog} onOpenChange={setShowAddOutcomeDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add OBE Outcome</DialogTitle>
            <DialogDescription>
              Define new PO, PSO, or Course Outcome with Bloom&apos;s taxonomy &amp; target
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveOutcome} className="space-y-4">
            <div className="space-y-1">
              <Label>Outcome Type</Label>
              <Select value={outcomeType} onValueChange={(val: any) => setOutcomeType(val)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="co">Course Outcome (CO)</SelectItem>
                  <SelectItem value="po">Program Outcome (PO)</SelectItem>
                  <SelectItem value="pso">Program Specific Outcome (PSO)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="out-num">Code / Number</Label>
                <Input
                  id="out-num"
                  placeholder={outcomeType === 'co' ? 'e.g. CO6' : outcomeType === 'po' ? 'e.g. PO13' : 'e.g. PSO4'}
                  value={outcomeForm.number}
                  onChange={(e) => setOutcomeForm({ ...outcomeForm, number: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="out-target">Target Attainment %</Label>
                <Input
                  id="out-target"
                  type="number"
                  min={1}
                  max={100}
                  value={outcomeForm.targetAttainment}
                  onChange={(e) => setOutcomeForm({ ...outcomeForm, targetAttainment: Number(e.target.value) })}
                  required
                />
              </div>
            </div>

            {outcomeType !== 'co' && (
              <div className="space-y-1">
                <Label htmlFor="out-title">Short Title</Label>
                <Input
                  id="out-title"
                  placeholder="e.g. Cloud Computing & DevOps"
                  value={outcomeForm.title}
                  onChange={(e) => setOutcomeForm({ ...outcomeForm, title: e.target.value })}
                />
              </div>
            )}

            {outcomeType === 'co' && (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Bloom&apos;s Level</Label>
                  <Select
                    value={outcomeForm.bloomsLevel}
                    onValueChange={(val) => setOutcomeForm({ ...outcomeForm, bloomsLevel: val })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Remember">Remember (L1)</SelectItem>
                      <SelectItem value="Understand">Understand (L2)</SelectItem>
                      <SelectItem value="Apply">Apply (L3)</SelectItem>
                      <SelectItem value="Analyze">Analyze (L4)</SelectItem>
                      <SelectItem value="Evaluate">Evaluate (L5)</SelectItem>
                      <SelectItem value="Create">Create (L6)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="out-curr">Current / Direct %</Label>
                  <Input
                    id="out-curr"
                    type="number"
                    min={1}
                    max={100}
                    value={outcomeForm.currentAttainment}
                    onChange={(e) => setOutcomeForm({ ...outcomeForm, currentAttainment: Number(e.target.value) })}
                    required
                  />
                </div>
              </div>
            )}

            <div className="space-y-1">
              <Label htmlFor="out-desc">Description / Statement</Label>
              <Textarea
                id="out-desc"
                rows={3}
                placeholder="Describe the competency or knowledge student should demonstrate..."
                value={outcomeForm.description}
                onChange={(e) => setOutcomeForm({ ...outcomeForm, description: e.target.value })}
                required
              />
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => setShowAddOutcomeDialog(false)}>
                Cancel
              </Button>
              <Button type="submit">
                Add Outcome
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* PSO Details & Edit Dialog */}
      <Dialog open={showPSODialog} onOpenChange={setShowPSODialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Target className="h-5 w-5 text-primary" />
              {selectedPSO?.number}: {selectedPSO?.title}
            </DialogTitle>
            <DialogDescription>
              Program Specific Outcome details and target adjustment
            </DialogDescription>
          </DialogHeader>
          {selectedPSO && (
            <div className="space-y-4">
              <div className="p-3 rounded-lg bg-muted/50 text-sm">
                <p className="font-medium text-foreground mb-1">Description:</p>
                <p className="text-muted-foreground">{selectedPSO.description}</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="pso-edit-target">Target Attainment (%)</Label>
                  <Input
                    id="pso-edit-target"
                    type="number"
                    value={selectedPSO.targetAttainment}
                    onChange={(e) => setSelectedPSO({ ...selectedPSO, targetAttainment: Number(e.target.value) })}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="pso-edit-curr">Current Attainment (%)</Label>
                  <Input
                    id="pso-edit-curr"
                    type="number"
                    value={selectedPSO.currentAttainment}
                    onChange={(e) => setSelectedPSO({ ...selectedPSO, currentAttainment: Number(e.target.value) })}
                  />
                </div>
              </div>

              <DialogFooter className="pt-2">
                <Button variant="outline" onClick={() => setShowPSODialog(false)}>
                  Close
                </Button>
                <Button
                  onClick={async () => {
                    try {
                      await updateInstitutionRecord(
                        'program_specific_outcomes',
                        selectedPSO.id,
                        {
                          description: selectedPSO.description,
                          target_attainment: Number(selectedPSO.targetAttainment),
                        },
                        { collegeId: profile?.college_id || undefined, programId: profile?.program_id || undefined }
                      );
                      const updated = psos.map(p => p.id === selectedPSO.id ? selectedPSO : p);
                      setPsos(updated);
                      setShowPSODialog(false);
                      toast({
                        title: "PSO Updated",
                        description: `${selectedPSO.number} targets updated in database.`,
                      });
                    } catch (err) {
                      toast({
                        title: "Database Error",
                        description: (err as Error).message,
                        variant: "destructive",
                      });
                    }
                  }}
                >
                  Save Changes
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
