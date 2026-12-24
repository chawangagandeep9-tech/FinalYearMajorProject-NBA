// @ts-nocheck
'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/lib/auth-context';
import { useRealtimeTable } from '@/hooks/use-realtime-table';
import { ROLE_LABELS, isFacultyManagerRole, type UserRole } from '@/lib/roles';
import { isSupabaseConfigured } from '@/lib/storage';
import { validateEvidenceFile } from '@/lib/storage/document-storage';
import {
  FacultyMasterRecord,
  FacultyQualification,
  FacultyExperience,
  FacultyAppointment,
  FacultyDocument,
  FacultyCriterionMapping,
  CriterionEvidenceMapping,
  FacultyActivityRecord,
  FacultyChangeHistoryEntry,
  MissingEvidenceAlert,
  NBA_CRITERIA_METADATA,
  NBACriterionCode,
  calculateInstituteExperience,
  maskPan,
  generateUniqueFacultyId,
} from '@/lib/faculty-types';
import {
  getFacultyMasterRecords,
  createFacultyMasterRecord,
  updateFacultyMasterRecord,
  archiveFacultyRecord,
  getFacultyCriterionMappings,
  addFacultyCriterionMapping,
  deleteFacultyCriterionMapping,
  autoSyncFacultyCriterionMappings,
  getFacultyQualifications,
  addFacultyQualification,
  verifyQualificationCertificate,
  deleteFacultyQualification,
  getFacultyExperience,
  addFacultyExperience,
  deleteFacultyExperience,
  getFacultyAppointments,
  addFacultyAppointment,
  deleteFacultyAppointment,
  getFacultyDocuments,
  uploadFacultyDocument,
  getSignedFacultyDocumentUrl,
  verifyFacultyDocument,
  deleteFacultyDocument,
  verifyFacultyByHOD,
  approveFacultyProfile,
  getFacultyChangeHistory,
  getCriterionEvidenceMappings,
  getFacultyActivityRecords,
  addFacultyActivityRecord,
  getMissingInformationAndEvidenceAlerts,
  exportFacultyMasterToExcel,
  exportFacultyMasterToCsv,
  downloadFacultyMasterTemplate,
  exportCriterionReportToExcel,
  exportCriterionReportToWord,
  printCriterionReportToPdf,
} from '@/lib/faculty-service';
import {
  Search,
  Plus,
  Filter,
  Download,
  Upload,
  MoreVertical,
  Eye,
  EyeOff,
  Edit,
  Trash2,
  Mail,
  Phone,
  Award,
  BookOpen,
  GraduationCap,
  Briefcase,
  FileText,
  TrendingUp,
  Users,
  Building,
  Loader2,
  CheckCircle2,
  ExternalLink,
  ShieldCheck,
  AlertCircle,
  Link as LinkIcon,
  Layers,
  Calendar,
  FileSpreadsheet,
  FileCode,
  Printer,
  RefreshCw,
  FolderOpen,
  UserCheck,
  Sparkles,
  SlidersHorizontal,
  ChevronRight,
  ShieldAlert,
} from 'lucide-react';

const DEPARTMENTS = ['Computer Science', 'Electronics', 'Mechanical', 'Civil', 'AI & ML'];
const DESIGNATIONS = ['Professor', 'Associate Professor', 'Assistant Professor', 'Professor & HOD', 'Lecturer'];
const NATURE_OF_ASSOCIATION = ['Regular', 'Contract', 'Ad Hoc'];
const CONTRACT_TYPES = ['Full-time', 'Part-time', 'Hourly', 'N/A'];
const CRITERIA_KEYS: NBACriterionCode[] = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8', 'C9'];

const emptyFacultyForm: Omit<FacultyMasterRecord, 'id' | 'created_at' | 'updated_at'> = {
  faculty_id: '',
  name: '',
  email: '',
  phone: '',
  pan_no: '',
  apaar_id: '',
  highest_degree: 'Ph.D in Computer Science & Engineering',
  university: 'Visvesvaraya Technological University',
  specialization: 'Artificial Intelligence & Machine Learning',
  joining_date_institute: new Date().toISOString().slice(0, 10),
  joining_date_department: new Date().toISOString().slice(0, 10),
  designation_joining: 'Assistant Professor',
  present_designation: 'Assistant Professor',
  date_designated_prof: '',
  nature_of_association: 'Regular',
  contract_type: 'Full-time',
  currently_associated: true,
  date_of_leaving: '',
  department: 'Computer Science',
  publications: 0,
  patents: 0,
  projects: 0,
  consultancy_amount: 0,
  api_score: 85,
  status: 'active',
};

export function FacultyContent() {
  const { toast } = useToast();
  const { profile, hasPermission } = useAuth();

  // Standardized RBAC role from AuthContext
  const activeRole: UserRole = profile?.role || 'faculty';
  const activeRoleLabel = ROLE_LABELS[activeRole];
  const canManageFaculty = hasPermission('manage_faculty') || isFacultyManagerRole(activeRole);

  // Main Datasets
  const [faculty, setFaculty] = useState<FacultyMasterRecord[]>([]);
  const [allMappings, setAllMappings] = useState<FacultyCriterionMapping[]>([]);
  const [allDocuments, setAllDocuments] = useState<FacultyDocument[]>([]);
  const [alerts, setAlerts] = useState<MissingEvidenceAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [syncingAll, setSyncingAll] = useState(false);

  // Active View Tab
  const [mainTab, setMainTab] = useState<'table5a' | 'dossier' | 'criterion_view' | 'vault' | 'alerts'>('table5a');

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDept, setSelectedDept] = useState('all');
  const [selectedDesignation, setSelectedDesignation] = useState('all');
  const [selectedAssociation, setSelectedAssociation] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all'); // all, active, left
  const [selectedCriterionTab, setSelectedCriterionTab] = useState<NBACriterionCode>('C1');

  // Privacy / PAN security
  const [showMaskedPan, setShowMaskedPan] = useState(true);

  // Faculty Dossier View Details
  const [selectedFaculty, setSelectedFaculty] = useState<FacultyMasterRecord | null>(null);
  const [facultyQuals, setFacultyQuals] = useState<FacultyQualification[]>([]);
  const [facultyExps, setFacultyExps] = useState<FacultyExperience[]>([]);
  const [facultyApps, setFacultyApps] = useState<FacultyAppointment[]>([]);
  const [facultyActivities, setFacultyActivities] = useState<FacultyActivityRecord[]>([]);
  const [facultyHistory, setFacultyHistory] = useState<FacultyChangeHistoryEntry[]>([]);
  const [dossierSubTab, setDossierSubTab] = useState('profile');

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingFaculty, setEditingFaculty] = useState<FacultyMasterRecord | null>(null);
  const [formData, setFormData] = useState(emptyFacultyForm);

  // Sub-record Modals
  const [showAddQualModal, setShowAddQualModal] = useState(false);
  const [newQualData, setNewQualData] = useState({
    degree_level: 'Master' as const,
    degree_name: '',
    university_board: '',
    specialization: '',
    year_of_passing: 2020,
    percentage_or_cgpa: '8.5 CGPA',
    is_highest_degree: false,
  });

  const [showAddExpModal, setShowAddExpModal] = useState(false);
  const [newExpData, setNewExpData] = useState({
    organization: '',
    designation: 'Assistant Professor',
    experience_type: 'Teaching' as const,
    from_date: '2018-06-01',
    to_date: '2021-05-31',
    years: 3.0,
    roles_responsibilities: '',
  });

  const [showAddAppModal, setShowAddAppModal] = useState(false);
  const [newAppData, setNewAppData] = useState({
    designation: 'Associate Professor',
    cadre: 'Associate Professor' as const,
    order_no: '',
    order_date: new Date().toISOString().slice(0, 10),
    effective_date: new Date().toISOString().slice(0, 10),
    nature_of_association: 'Regular' as const,
    pay_scale_or_level: 'Level 13A',
    is_current: true,
  });

  // Document Vault Upload Modal
  const [showDocModal, setShowDocModal] = useState(false);
  const [selectedDocFile, setSelectedDocFile] = useState<File | null>(null);
  const [newDocData, setNewDocData] = useState({
    faculty_id: '',
    document_title: '',
    document_type: 'Degree Certificate' as const,
    file_url: '',
    academic_year: '2023-24',
    tags: 'Table 5A, Official',
    reusable_criteria: ['C5', 'C1'] as NBACriterionCode[],
  });

  // Assign Criterion Mapping Modal
  const [showAddMappingModal, setShowAddMappingModal] = useState(false);
  const [newMappingData, setNewMappingData] = useState({
    faculty_id: '',
    criterion_code: 'C1' as NBACriterionCode,
    sub_criterion: '1.2',
    academic_year: '2023-24',
    role_title: 'Board of Studies (BOS) Member',
    responsibility_scope: 'Member' as const,
  });

  // Add Activity Record Modal
  const [showAddActivityModal, setShowAddActivityModal] = useState(false);
  const [newActivityData, setNewActivityData] = useState({
    faculty_id: '',
    criterion_code: 'C2' as NBACriterionCode,
    activity_type: 'Pedagogical Workshop',
    activity_title: '',
    description: '',
    date_conducted: new Date().toISOString().slice(0, 10),
    academic_year: '2023-24',
    impact_metrics: '60 Students Impacted',
    outcome: 'Hands-on practical mastery achieved.',
  });

  // Load All Core Data
  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [facList, mapList, docList, alertList] = await Promise.all([
        getFacultyMasterRecords(),
        getFacultyCriterionMappings(),
        getFacultyDocuments(),
        getMissingInformationAndEvidenceAlerts(),
      ]);
      setFaculty(facList);
      setAllMappings(mapList);
      setAllDocuments(docList);
      setAlerts(alertList);

      // Default select first faculty for dossier if none selected
      if (!selectedFaculty && facList.length > 0) {
        setSelectedFaculty(facList[0]);
      }
    } catch (err) {
      console.error('Failed to load faculty master data', err);
    } finally {
      setLoading(false);
    }
  }, [selectedFaculty]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Live refresh when faculty records, qualifications, documents, or mappings change in Supabase Realtime
  useRealtimeTable({
    tables: [
      'faculty_master',
      'faculty_qualifications',
      'faculty_documents',
      'faculty_criterion_mapping',
    ],
    collegeId: profile?.college_id || undefined,
    enabled: Boolean(profile?.college_id),
    onChange: () => {
      loadData();
    },
  });

  // Load sub-records whenever selected faculty changes
  const loadFacultySubRecords = useCallback(async (facId: string) => {
    try {
      const [q, e, a, acts, hist] = await Promise.all([
        getFacultyQualifications(facId),
        getFacultyExperience(facId),
        getFacultyAppointments(facId),
        getFacultyActivityRecords(facId),
        getFacultyChangeHistory(facId),
      ]);
      setFacultyQuals(q);
      setFacultyExps(e);
      setFacultyApps(a);
      setFacultyActivities(acts);
      setFacultyHistory(hist);
    } catch (err) {
      console.error('Failed to load faculty sub-records', err);
    }
  }, []);

  useEffect(() => {
    if (selectedFaculty?.id) {
      loadFacultySubRecords(selectedFaculty.id);
    }
  }, [selectedFaculty?.id, loadFacultySubRecords]);

  // Filtered Faculty List
  const filteredFaculty = useMemo(() => {
    return faculty.filter((f) => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        q === '' ||
        f.name.toLowerCase().includes(q) ||
        f.email.toLowerCase().includes(q) ||
        (f.faculty_id && f.faculty_id.toLowerCase().includes(q)) ||
        (f.specialization && f.specialization.toLowerCase().includes(q)) ||
        (f.pan_no && f.pan_no.toLowerCase().includes(q));

      const matchesDept = selectedDept === 'all' || f.department === selectedDept;
      const matchesDesig = selectedDesignation === 'all' || f.present_designation === selectedDesignation;
      const matchesAssoc = selectedAssociation === 'all' || f.nature_of_association === selectedAssociation;
      const matchesStatus =
        selectedStatus === 'all' ||
        (selectedStatus === 'active' && f.currently_associated) ||
        (selectedStatus === 'left' && !f.currently_associated);

      return matchesSearch && matchesDept && matchesDesig && matchesAssoc && matchesStatus;
    });
  }, [faculty, searchQuery, selectedDept, selectedDesignation, selectedAssociation, selectedStatus]);

  // Statistics Summary
  const stats = useMemo(() => {
    const total = faculty.length;
    const active = faculty.filter((f) => f.currently_associated).length;
    const professors = faculty.filter(
      (f) =>
        f.present_designation.toLowerCase().includes('professor') &&
        !f.present_designation.toLowerCase().includes('assistant') &&
        !f.present_designation.toLowerCase().includes('associate')
    ).length;
    const assocProfs = faculty.filter((f) => f.present_designation.toLowerCase().includes('associate')).length;
    const asstProfs = faculty.filter((f) => f.present_designation.toLowerCase().includes('assistant')).length;
    const phds = faculty.filter((f) => /ph\.?d/i.test(f.highest_degree)).length;

    const avgExp =
      total > 0
        ? (faculty.reduce((acc, f) => acc + (f.experience_institute_years || 0), 0) / total).toFixed(1)
        : '0.0';

    return {
      total,
      active,
      professors,
      assocProfs,
      asstProfs,
      phds,
      phdPercent: total > 0 ? Math.round((phds / total) * 100) : 0,
      avgExp,
      totalMappings: allMappings.length,
      totalDocuments: allDocuments.length,
      criticalAlerts: alerts.filter((a) => a.severity === 'critical').length,
      warningAlerts: alerts.filter((a) => a.severity === 'warning').length,
    };
  }, [faculty, allMappings, allDocuments, alerts]);

  // Auto-sync All Criteria Handler
  const handleAutoSyncAll = async () => {
    setSyncingAll(true);
    try {
      for (const fac of faculty) {
        await autoSyncFacultyCriterionMappings(fac.id, activeRoleLabel);
      }
      toast({
        title: 'Criteria Synchronized Successfully',
        description: `All ${faculty.length} faculty profiles were mapped and synchronized across C1–C9 under GAPC V4.0.`,
      });
      await loadData();
    } catch (e) {
      toast({
        title: 'Sync Failed',
        description: 'Failed to synchronize criteria records.',
        variant: 'destructive',
      });
    } finally {
      setSyncingAll(false);
    }
  };

  // Add Faculty Handler
  const handleSaveAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const generatedId = formData.faculty_id || generateUniqueFacultyId(faculty);
      const created = await createFacultyMasterRecord(
        { ...formData, faculty_id: generatedId, institution_id: profile?.college_id || undefined },
        activeRoleLabel
      );
      toast({
        title: 'Faculty Registered',
        description: `${created.name} (${created.faculty_id}) registered and automatically linked to relevant criteria.`,
      });
      setShowAddModal(false);
      setFormData(emptyFacultyForm);
      await loadData();
      setSelectedFaculty(created);
    } catch (err: any) {
      toast({
        title: 'Validation Error',
        description: err.message || 'Could not save faculty record.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  // Edit Faculty Handler
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingFaculty) return;

    setSaving(true);
    try {
      const updated = await updateFacultyMasterRecord(editingFaculty.id, editingFaculty, activeRoleLabel);
      if (updated) {
        toast({
          title: 'Faculty Master Updated',
          description: `Changes to ${updated.name} updated and propagated across all connected criteria automatically.`,
        });
        setShowEditModal(false);
        setEditingFaculty(null);
        await loadData();
        if (selectedFaculty?.id === updated.id) {
          setSelectedFaculty(updated);
        }
      }
    } catch (err: any) {
      toast({
        title: 'Update Failed',
        description: err.message || 'Could not update faculty record.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  // Archive Handler
  const handleArchive = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to archive ${name}? This will mark them as inactive while preserving historical cycle records.`)) {
      return;
    }
    try {
      await archiveFacultyRecord(id, activeRoleLabel);
      toast({
        title: 'Faculty Member Archived',
        description: `${name} has been archived.`,
      });
      await loadData();
    } catch (err) {
      toast({
        title: 'Archival Failed',
        description: 'Could not archive faculty record.',
        variant: 'destructive',
      });
    }
  };

  // Add Sub-record Handlers
  const handleAddQualification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFaculty) return;
    try {
      await addFacultyQualification({
        faculty_id: selectedFaculty.id,
        ...newQualData,
      });
      toast({ title: 'Qualification Added', description: `${newQualData.degree_name} added to records.` });
      setShowAddQualModal(false);
      loadFacultySubRecords(selectedFaculty.id);
    } catch (err) {
      toast({ title: 'Error', description: 'Failed to add qualification.', variant: 'destructive' });
    }
  };

  const handleAddExperience = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFaculty) return;
    try {
      await addFacultyExperience({
        faculty_id: selectedFaculty.id,
        ...newExpData,
      });
      toast({ title: 'Experience Recorded', description: `Experience at ${newExpData.organization} added.` });
      setShowAddExpModal(false);
      loadFacultySubRecords(selectedFaculty.id);
    } catch (err) {
      toast({ title: 'Error', description: 'Failed to add experience record.', variant: 'destructive' });
    }
  };

  const handleAddAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFaculty) return;
    try {
      await addFacultyAppointment({
        faculty_id: selectedFaculty.id,
        ...newAppData,
      });
      toast({ title: 'Appointment Recorded', description: `Designation as ${newAppData.designation} saved.` });
      setShowAddAppModal(false);
      loadFacultySubRecords(selectedFaculty.id);
    } catch (err) {
      toast({ title: 'Error', description: 'Failed to add appointment record.', variant: 'destructive' });
    }
  };

  const handleUploadDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    const facId = newDocData.faculty_id || selectedFaculty?.id;
    if (!facId) {
      toast({ title: 'Select Faculty', description: 'Please choose a faculty member for this document.', variant: 'destructive' });
      return;
    }
    if (!selectedDocFile && !newDocData.file_url.trim()) {
      toast({ title: 'Document File / URL Required', description: 'Please choose a file to upload to private storage or provide an external repository URL.', variant: 'destructive' });
      return;
    }
    try {
      await uploadFacultyDocument(
        {
          faculty_id: facId,
          document_title: newDocData.document_title,
          document_type: newDocData.document_type,
          file_url: selectedDocFile ? '' : newDocData.file_url.trim(),
          academic_year: newDocData.academic_year,
          is_verified: false,
          verification_status: 'pending',
          tags: newDocData.tags.split(',').map((t) => t.trim()).filter(Boolean),
          reusable_criteria: newDocData.reusable_criteria,
        },
        activeRoleLabel,
        profile?.college_id || undefined,
        selectedDocFile || undefined
      );
      toast({
        title: selectedDocFile ? 'Uploaded to Private Storage & Linked' : 'Document Linked',
        description: `Supporting document saved and linked across criteria [${newDocData.reusable_criteria.join(', ')}].`,
      });
      setShowDocModal(false);
      setSelectedDocFile(null);
      setNewDocData((prev) => ({ ...prev, document_title: '', file_url: '' }));
      await loadData();
    } catch (err: any) {
      toast({ title: 'Upload Failed', description: err?.message || 'Failed to upload document.', variant: 'destructive' });
    }
  };

  const handleOpenFacultyDoc = async (doc: FacultyDocument) => {
    try {
      const signedUrl = await getSignedFacultyDocumentUrl(
        doc,
        profile?.college_id || undefined,
        activeRoleLabel,
        profile?.role
      );
      window.open(signedUrl, '_blank', 'noopener,noreferrer');
    } catch (err: any) {
      toast({
        title: 'Document Access Error',
        description: err?.message || 'Unable to generate signed download link for this document.',
        variant: 'destructive',
      });
    }
  };

  const handleAddCriterionMapping = async (e: React.FormEvent) => {
    e.preventDefault();
    const facId = newMappingData.faculty_id || selectedFaculty?.id;
    if (!facId) return;

    try {
      await addFacultyCriterionMapping(
        {
          faculty_id: facId,
          criterion_code: newMappingData.criterion_code,
          sub_criterion: newMappingData.sub_criterion,
          academic_year: newMappingData.academic_year,
          role_title: newMappingData.role_title,
          responsibility_scope: newMappingData.responsibility_scope,
          mapping_type: 'manual',
          status: 'active',
        },
        activeRoleLabel
      );
      toast({
        title: 'Criterion Mapping Created',
        description: `Assigned role "${newMappingData.role_title}" under ${newMappingData.criterion_code}.`,
      });
      setShowAddMappingModal(false);
      const updated = await getFacultyCriterionMappings();
      setAllMappings(updated);
    } catch (err) {
      toast({ title: 'Error', description: 'Failed to add mapping.', variant: 'destructive' });
    }
  };

  const handleAddActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    const facId = newActivityData.faculty_id || selectedFaculty?.id;
    if (!facId) return;

    try {
      await addFacultyActivityRecord({
        faculty_id: facId,
        ...newActivityData,
      });
      toast({ title: 'Activity Logged', description: `Activity logged under ${newActivityData.criterion_code}.` });
      setShowAddActivityModal(false);
      if (selectedFaculty) loadFacultySubRecords(selectedFaculty.id);
    } catch (err) {
      toast({ title: 'Error', description: 'Failed to log activity.', variant: 'destructive' });
    }
  };

  const openDossier = (f: FacultyMasterRecord) => {
    setSelectedFaculty(f);
    setMainTab('dossier');
  };

  return (
    <div className="space-y-6">
      {/* ─── ROLE ACCESS & TOP CONTEXT BAR ────────────────────────────── */}
      <div className="flex flex-col gap-4 rounded-xl border bg-gradient-to-r from-blue-900/10 via-primary/5 to-emerald-900/10 p-4 shadow-sm md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                Central Faculty Master Database
              </h1>
              <Badge variant="outline" className="border-primary/40 bg-primary/10 text-primary font-mono text-xs">
                GAPC V4.0 Tier-II
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Unified Single Source of Truth • Connected to All 9 Criteria (C1–C9) • Table 5A Master
            </p>
          </div>
        </div>

        {/* Active Database-Verified Role & Master Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-lg border bg-background px-2.5 py-1 text-xs shadow-sm">
            <span className="text-muted-foreground font-medium">Access Role:</span>
            <span className="font-semibold text-primary">{activeRoleLabel}</span>
          </div>

          {/* Auto-Sync All Criteria */}
          <Button
            variant="outline"
            size="sm"
            onClick={handleAutoSyncAll}
            disabled={syncingAll}
            className="text-xs gap-1.5 border-primary/30 hover:bg-primary/5 text-primary"
            title="Auto-synchronize all faculty into applicable criteria C1–C9"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncingAll ? 'animate-spin' : ''}`} />
            Auto-Sync All Criteria
          </Button>

          {/* Sensitive PAN Mask Toggle */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowMaskedPan(!showMaskedPan)}
            className="text-xs gap-1.5"
            title="Toggle masking of Permanent Account Numbers (PAN)"
          >
            {showMaskedPan ? <Eye className="h-3.5 w-3.5 text-muted-foreground" /> : <EyeOff className="h-3.5 w-3.5 text-primary" />}
            {showMaskedPan ? 'Reveal PAN' : 'Mask PAN'}
          </Button>

          {/* Table 5A Template */}
          <Button
            variant="outline"
            size="sm"
            onClick={downloadFacultyMasterTemplate}
            className="text-xs gap-1.5"
          >
            <Download className="h-3.5 w-3.5" />
            Table 5A Template
          </Button>

          {/* Import Dataset */}
          <Link href="/import?entity=faculty">
            <Button variant="outline" size="sm" className="text-xs gap-1.5 text-blue-600 border-blue-200 hover:bg-blue-50">
              <Upload className="h-3.5 w-3.5" />
              Import
            </Button>
          </Link>

          {/* Export Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="text-xs gap-1.5 text-emerald-700 border-emerald-200 hover:bg-emerald-50">
                <FileSpreadsheet className="h-3.5 w-3.5" />
                Export Table 5A
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => exportFacultyMasterToExcel(faculty)} className="text-xs gap-2">
                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
                Export to Excel (.xlsx)
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => exportFacultyMasterToCsv(faculty)} className="text-xs gap-2">
                <FileText className="h-3.5 w-3.5 text-blue-600" />
                Export to CSV (.csv)
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Add Faculty (HOD / NBA Coordinator / Admin only) */}
          {canManageFaculty && (
            <Button
              size="sm"
              onClick={() => {
                setFormData({
                  ...emptyFacultyForm,
                  faculty_id: generateUniqueFacultyId(faculty),
                });
                setShowAddModal(true);
              }}
              className="text-xs gap-1.5 shadow-sm"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Faculty
            </Button>
          )}
        </div>
      </div>

      {/* ─── EXECUTIVE METRICS SUMMARY CARDS ──────────────────────────── */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Card className="p-3">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-blue-600" />
            <span className="text-xs text-muted-foreground font-medium">Total Roster</span>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold tracking-tight">{stats.total}</span>
            <span className="text-xs text-emerald-600 font-medium">({stats.active} Active)</span>
          </div>
          <p className="text-[10px] text-muted-foreground mt-0.5">Table 5A Master</p>
        </Card>

        <Card className="p-3">
          <div className="flex items-center gap-2">
            <Award className="h-4 w-4 text-purple-600" />
            <span className="text-xs text-muted-foreground font-medium">Cadre Ratio</span>
          </div>
          <div className="mt-2 flex items-baseline gap-1 text-sm font-semibold">
            <span className="text-blue-700">{stats.professors}P</span> :{' '}
            <span className="text-indigo-700">{stats.assocProfs}Asso</span> :{' '}
            <span className="text-cyan-700">{stats.asstProfs}Asst</span>
          </div>
          <p className="text-[10px] text-muted-foreground mt-0.5">Norm 1 : 2 : 6</p>
        </Card>

        <Card className="p-3">
          <div className="flex items-center gap-2">
            <GraduationCap className="h-4 w-4 text-emerald-600" />
            <span className="text-xs text-muted-foreground font-medium">Ph.D Cadre (FQI)</span>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold tracking-tight text-emerald-700">{stats.phdPercent}%</span>
            <span className="text-xs text-muted-foreground">({stats.phds}/{stats.total})</span>
          </div>
          <p className="text-[10px] text-muted-foreground mt-0.5">Doctoral Strength</p>
        </Card>

        <Card className="p-3">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-indigo-600" />
            <span className="text-xs text-muted-foreground font-medium">Criteria Links</span>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold tracking-tight text-indigo-700">{stats.totalMappings}</span>
            <span className="text-xs text-muted-foreground">Allocations</span>
          </div>
          <p className="text-[10px] text-muted-foreground mt-0.5">Across C1–C9</p>
        </Card>

        <Card className="p-3">
          <div className="flex items-center gap-2">
            <FolderOpen className="h-4 w-4 text-amber-600" />
            <span className="text-xs text-muted-foreground font-medium">Document Vault</span>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold tracking-tight text-amber-700">{stats.totalDocuments}</span>
            <span className="text-xs text-muted-foreground">Proofs</span>
          </div>
          <p className="text-[10px] text-muted-foreground mt-0.5">Reusable Evidence</p>
        </Card>

        <Card className="p-3 cursor-pointer hover:border-red-300 transition-colors" onClick={() => setMainTab('alerts')}>
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-red-600" />
            <span className="text-xs text-muted-foreground font-medium">Compliance Alerts</span>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold tracking-tight text-red-600">{alerts.length}</span>
            <span className="text-[10px] text-red-500 font-medium">({stats.criticalAlerts} Critical)</span>
          </div>
          <p className="text-[10px] text-muted-foreground mt-0.5">Missing Info / Docs</p>
        </Card>
      </div>

      {/* ─── PRIMARY VIEW SELECTOR TABS ──────────────────────────────── */}
      <Tabs value={mainTab} onValueChange={(val: any) => setMainTab(val)} className="space-y-4">
        <TabsList className="grid w-full grid-cols-2 md:grid-cols-5 h-auto p-1 bg-muted/60">
          <TabsTrigger value="table5a" className="py-2 text-xs font-semibold gap-1.5">
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Table 5A Master View
          </TabsTrigger>
          <TabsTrigger value="dossier" className="py-2 text-xs font-semibold gap-1.5">
            <UserCheck className="h-3.5 w-3.5" />
            Faculty-Wise Dossier
          </TabsTrigger>
          <TabsTrigger value="criterion_view" className="py-2 text-xs font-semibold gap-1.5">
            <Layers className="h-3.5 w-3.5" />
            Criterion-Wise (C1–C9)
          </TabsTrigger>
          <TabsTrigger value="vault" className="py-2 text-xs font-semibold gap-1.5">
            <FolderOpen className="h-3.5 w-3.5" />
            Supporting Document Vault
          </TabsTrigger>
          <TabsTrigger value="alerts" className="py-2 text-xs font-semibold gap-1.5 relative">
            <AlertCircle className="h-3.5 w-3.5 text-amber-600" />
            Evidence Alerts
            {alerts.length > 0 && (
              <Badge variant="destructive" className="ml-1 h-4 px-1.5 text-[10px]">
                {alerts.length}
              </Badge>
            )}
          </TabsTrigger>
        </TabsList>

        {/* ─── TAB 1: TABLE 5A OFFICIAL MASTER VIEW ────────────────────── */}
        <TabsContent value="table5a" className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div>
                  <CardTitle className="text-base font-semibold flex items-center gap-2">
                    Official NBA Criterion 5, Table No. 5A: Faculty Details
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Format prescribed by NBA Tier-II (UG Engineering). Contains Permanent Account Number (PAN), joining dates, experience, designation progression, and association status.
                  </CardDescription>
                </div>

                {/* Search & Filters */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative w-48 sm:w-64">
                    <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                    <Input
                      placeholder="Search name, PAN, ID, specialization..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-8 text-xs h-8"
                    />
                  </div>

                  <Select value={selectedDept} onValueChange={setSelectedDept}>
                    <SelectTrigger className="h-8 w-36 text-xs">
                      <SelectValue placeholder="Department" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Departments</SelectItem>
                      {DEPARTMENTS.map((d) => (
                        <SelectItem key={d} value={d}>{d}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Select value={selectedDesignation} onValueChange={setSelectedDesignation}>
                    <SelectTrigger className="h-8 w-36 text-xs">
                      <SelectValue placeholder="Designation" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Designations</SelectItem>
                      {DESIGNATIONS.map((d) => (
                        <SelectItem key={d} value={d}>{d}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Select value={selectedAssociation} onValueChange={setSelectedAssociation}>
                    <SelectTrigger className="h-8 w-32 text-xs">
                      <SelectValue placeholder="Association" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Types</SelectItem>
                      {NATURE_OF_ASSOCIATION.map((a) => (
                        <SelectItem key={a} value={a}>{a}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardHeader>

            <CardContent>
              {loading ? (
                <div className="flex h-48 items-center justify-center">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              ) : filteredFaculty.length === 0 ? (
                <div className="flex h-48 flex-col items-center justify-center text-center">
                  <Users className="h-8 w-8 text-muted-foreground/40 mb-2" />
                  <p className="text-sm font-medium">No faculty records match current filters</p>
                  <p className="text-xs text-muted-foreground">Try clearing filters or add a new faculty member</p>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-md border">
                  <Table className="text-xs whitespace-nowrap">
                    <TableHeader className="bg-muted/50">
                      <TableRow>
                        <TableHead className="w-12 text-center">S.N.</TableHead>
                        <TableHead>Faculty ID</TableHead>
                        <TableHead>Name of the Faculty</TableHead>
                        <TableHead>PAN No.</TableHead>
                        <TableHead>APAAR ID</TableHead>
                        <TableHead>Highest Degree</TableHead>
                        <TableHead>University</TableHead>
                        <TableHead>Specialization</TableHead>
                        <TableHead>Date of Joining Inst.</TableHead>
                        <TableHead className="text-center">Exp. in Current Inst.</TableHead>
                        <TableHead>Joining Designation</TableHead>
                        <TableHead>Present Designation</TableHead>
                        <TableHead>Prof. Designation Date</TableHead>
                        <TableHead>Nature of Assoc.</TableHead>
                        <TableHead>Contract Type</TableHead>
                        <TableHead className="text-center">Currently Associated</TableHead>
                        <TableHead>Date of Leaving</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredFaculty.map((f, index) => {
                        const exp = calculateInstituteExperience(f.joining_date_institute);
                        return (
                          <TableRow key={f.id} className="hover:bg-muted/30">
                            <TableCell className="text-center font-mono text-muted-foreground">
                              {index + 1}
                            </TableCell>
                            <TableCell className="font-mono font-semibold text-primary">
                              {f.faculty_id || f.employee_id}
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-col">
                                <span className="font-medium text-foreground cursor-pointer hover:underline text-blue-600" onClick={() => openDossier(f)}>
                                  {f.name}
                                </span>
                                <span className="text-[10px] text-muted-foreground">{f.email}</span>
                              </div>
                            </TableCell>
                            <TableCell className="font-mono font-medium">
                              {showMaskedPan ? maskPan(f.pan_no) : (f.pan_no || '—')}
                            </TableCell>
                            <TableCell className="font-mono text-muted-foreground">
                              {f.apaar_id || '—'}
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className="text-[10px] bg-primary/5">
                                {f.highest_degree}
                              </Badge>
                            </TableCell>
                            <TableCell className="max-w-[160px] truncate" title={f.university}>
                              {f.university}
                            </TableCell>
                            <TableCell className="max-w-[160px] truncate" title={f.specialization}>
                              {f.specialization}
                            </TableCell>
                            <TableCell className="font-mono">{f.joining_date_institute}</TableCell>
                            <TableCell className="text-center font-semibold text-emerald-700 bg-emerald-50/50">
                              {exp.display}
                            </TableCell>
                            <TableCell className="text-muted-foreground">{f.designation_joining}</TableCell>
                            <TableCell>
                              <Badge
                                variant="secondary"
                                className={`text-[10px] ${
                                  f.present_designation.includes('Professor')
                                    ? 'bg-blue-100 text-blue-800'
                                    : 'bg-slate-100 text-slate-800'
                                }`}
                              >
                                {f.present_designation}
                              </Badge>
                            </TableCell>
                            <TableCell className="font-mono text-muted-foreground">
                              {f.date_designated_prof || '—'}
                            </TableCell>
                            <TableCell>
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium ${
                                  f.nature_of_association === 'Regular'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {f.nature_of_association}
                              </span>
                            </TableCell>
                            <TableCell>{f.contract_type || 'Full-time'}</TableCell>
                            <TableCell className="text-center">
                              {f.currently_associated ? (
                                <Badge variant="outline" className="text-[10px] border-emerald-300 text-emerald-700 bg-emerald-50">
                                  Yes
                                </Badge>
                              ) : (
                                <Badge variant="outline" className="text-[10px] border-red-300 text-red-700 bg-red-50">
                                  No
                                </Badge>
                              )}
                            </TableCell>
                            <TableCell className="font-mono text-muted-foreground">
                              {f.currently_associated ? '—' : (f.date_of_leaving || '—')}
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex items-center justify-end gap-1">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7 text-blue-600 hover:text-blue-700"
                                  onClick={() => openDossier(f)}
                                  title="View Full 360° Dossier & Criteria Links"
                                >
                                  <ChevronRight className="h-4 w-4" />
                                </Button>
                                {canManageFaculty && (
                                  <>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-7 w-7 text-muted-foreground hover:text-foreground"
                                      onClick={() => {
                                        setEditingFaculty({ ...f });
                                        setShowEditModal(true);
                                      }}
                                      title="Edit Table 5A Information"
                                    >
                                      <Edit className="h-3.5 w-3.5" />
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-7 w-7 text-muted-foreground hover:text-red-600"
                                      onClick={() => handleArchive(f.id, f.name)}
                                      title="Archive Faculty"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </Button>
                                  </>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ─── TAB 2: FACULTY-WISE DOSSIER VIEW ────────────────────────── */}
        <TabsContent value="dossier" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {/* Faculty Selector Sidebar */}
            <Card className="md:col-span-1 p-3">
              <div className="space-y-2">
                <div className="flex items-center justify-between pb-2 border-b">
                  <span className="text-xs font-semibold text-foreground">Select Faculty Member</span>
                  <Badge variant="outline" className="text-[10px]">{faculty.length}</Badge>
                </div>
                <div className="space-y-1 max-h-[600px] overflow-y-auto pr-1">
                  {faculty.map((fac) => (
                    <button
                      key={fac.id}
                      onClick={() => setSelectedFaculty(fac)}
                      className={`w-full text-left p-2 rounded-lg text-xs transition-colors flex flex-col gap-0.5 ${
                        selectedFaculty?.id === fac.id
                          ? 'bg-primary text-primary-foreground shadow-sm'
                          : 'hover:bg-muted text-foreground'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold truncate">{fac.name}</span>
                        <span className={`text-[10px] font-mono ${selectedFaculty?.id === fac.id ? 'text-primary-foreground/80' : 'text-muted-foreground'}`}>
                          {fac.faculty_id}
                        </span>
                      </div>
                      <span className={`text-[11px] truncate ${selectedFaculty?.id === fac.id ? 'text-primary-foreground/90' : 'text-muted-foreground'}`}>
                        {fac.present_designation}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </Card>

            {/* Dossier Content */}
            <div className="md:col-span-3 space-y-4">
              {selectedFaculty ? (
                <Card>
                  <CardHeader className="pb-3 border-b">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <CardTitle className="text-lg font-bold">{selectedFaculty.name}</CardTitle>
                          <Badge variant="secondary" className="font-mono text-xs">
                            {selectedFaculty.faculty_id}
                          </Badge>
                          <Badge
                            variant="outline"
                            className={`text-xs ${
                              selectedFaculty.currently_associated
                                ? 'border-emerald-300 text-emerald-700 bg-emerald-50'
                                : 'border-red-300 text-red-700'
                            }`}
                          >
                            {selectedFaculty.currently_associated ? 'Active Roster' : 'Left Institution'}
                          </Badge>
                          <Badge
                            variant="outline"
                            className={`text-xs ${
                              selectedFaculty.hod_verified
                                ? 'border-blue-300 text-blue-700 bg-blue-50'
                                : 'border-amber-300 text-amber-700 bg-amber-50'
                            }`}
                          >
                            {selectedFaculty.hod_verified ? 'HOD Verified' : 'HOD Unverified'}
                          </Badge>
                          <Badge
                            variant="outline"
                            className={`text-xs ${
                              selectedFaculty.profile_approval_status === 'approved'
                                ? 'border-emerald-400 text-emerald-800 bg-emerald-50'
                                : 'border-slate-300 text-slate-700'
                            }`}
                          >
                            Approval: {selectedFaculty.profile_approval_status || 'pending'}
                          </Badge>
                        </div>
                        <CardDescription className="text-xs mt-1 flex flex-wrap items-center gap-3 text-muted-foreground">
                          <span>{selectedFaculty.present_designation}</span>
                          <span>•</span>
                          <span>{selectedFaculty.department}</span>
                          <span>•</span>
                          <span>{selectedFaculty.email}</span>
                          <span>•</span>
                          <span>Joining: {selectedFaculty.joining_date_institute} ({calculateInstituteExperience(selectedFaculty.joining_date_institute).display})</span>
                        </CardDescription>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {canManageFaculty && !selectedFaculty.hod_verified && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={async () => {
                              const updated = await verifyFacultyByHOD(
                                selectedFaculty.id,
                                profile?.full_name || activeRoleLabel
                              );
                              if (updated) {
                                setSelectedFaculty(updated);
                                await loadData();
                                await loadFacultySubRecords(selectedFaculty.id);
                                toast({ title: 'HOD Verification Recorded', description: `${selectedFaculty.name} marked as HOD verified.` });
                              }
                            }}
                            className="text-xs gap-1.5 border-blue-300 text-blue-700 hover:bg-blue-50"
                          >
                            HOD Verify
                          </Button>
                        )}
                        {canManageFaculty && selectedFaculty.profile_approval_status !== 'approved' && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={async () => {
                              const updated = await approveFacultyProfile(
                                selectedFaculty.id,
                                'approved',
                                profile?.full_name || activeRoleLabel
                              );
                              if (updated) {
                                setSelectedFaculty(updated);
                                await loadData();
                                await loadFacultySubRecords(selectedFaculty.id);
                                toast({ title: 'Profile Approved', description: `${selectedFaculty.name} profile approved for SAR claims.` });
                              }
                            }}
                            className="text-xs gap-1.5 border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                          >
                            Approve Profile
                          </Button>
                        )}
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setEditingFaculty({ ...selectedFaculty });
                            setShowEditModal(true);
                          }}
                          className="text-xs gap-1.5"
                        >
                          <Edit className="h-3.5 w-3.5" />
                          Edit Profile
                        </Button>
                        <Button
                          size="sm"
                          onClick={async () => {
                            await autoSyncFacultyCriterionMappings(selectedFaculty.id, activeRoleLabel);
                            toast({ title: 'Synced', description: `${selectedFaculty.name} synced across criteria.` });
                            loadData();
                          }}
                          className="text-xs gap-1.5"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          Auto-Sync
                        </Button>
                      </div>
                    </div>

                    {/* Dossier Sub-Tabs */}
                    <div className="flex border-b pt-3 overflow-x-auto gap-4 text-xs font-medium">
                      {[
                        { id: 'profile', label: 'Table 5A Profile' },
                        { id: 'qualifications', label: `Qualifications (${facultyQuals.length})` },
                        { id: 'experience', label: `Prior Experience (${facultyExps.length})` },
                        { id: 'appointments', label: `Appointments (${facultyApps.length})` },
                        { id: 'criteria_map', label: `Connected Criteria (${allMappings.filter((m) => m.faculty_id === selectedFaculty.id).length})` },
                        { id: 'documents', label: `Evidence Vault (${allDocuments.filter((d) => d.faculty_id === selectedFaculty.id).length})` },
                        { id: 'activities', label: `Activity Records (${facultyActivities.length})` },
                        { id: 'history', label: `Change History (${facultyHistory.length})` },
                      ].map((sub) => (
                        <button
                          key={sub.id}
                          onClick={() => setDossierSubTab(sub.id)}
                          className={`pb-2.5 transition-colors border-b-2 whitespace-nowrap ${
                            dossierSubTab === sub.id
                              ? 'border-primary text-primary font-semibold'
                              : 'border-transparent text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          {sub.label}
                        </button>
                      ))}
                    </div>
                  </CardHeader>

                  <CardContent className="pt-4">
                    {/* Sub-tab 1: Table 5A Profile */}
                    {dossierSubTab === 'profile' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                        <div className="p-3 border rounded-lg bg-muted/20 space-y-1">
                          <span className="text-muted-foreground font-medium">PAN Number</span>
                          <p className="font-mono text-sm font-semibold text-foreground">
                            {showMaskedPan ? maskPan(selectedFaculty.pan_no) : (selectedFaculty.pan_no || 'Not Registered')}
                          </p>
                        </div>
                        <div className="p-3 border rounded-lg bg-muted/20 space-y-1">
                          <span className="text-muted-foreground font-medium">APAAR Faculty ID</span>
                          <p className="font-mono text-sm font-semibold text-foreground">
                            {selectedFaculty.apaar_id || '—'}
                          </p>
                        </div>
                        <div className="p-3 border rounded-lg bg-muted/20 space-y-1">
                          <span className="text-muted-foreground font-medium">Highest Academic Degree</span>
                          <p className="font-semibold text-sm text-foreground">{selectedFaculty.highest_degree}</p>
                        </div>
                        <div className="p-3 border rounded-lg bg-muted/20 space-y-1">
                          <span className="text-muted-foreground font-medium">Awarding University</span>
                          <p className="text-sm text-foreground">{selectedFaculty.university}</p>
                        </div>
                        <div className="p-3 border rounded-lg bg-muted/20 space-y-1">
                          <span className="text-muted-foreground font-medium">Specialization</span>
                          <p className="text-sm text-foreground">{selectedFaculty.specialization}</p>
                        </div>
                        <div className="p-3 border rounded-lg bg-muted/20 space-y-1">
                          <span className="text-muted-foreground font-medium">Nature of Association</span>
                          <p className="text-sm font-semibold text-emerald-700">{selectedFaculty.nature_of_association} ({selectedFaculty.contract_type || 'Full-time'})</p>
                        </div>
                        <div className="p-3 border rounded-lg bg-muted/20 space-y-1">
                          <span className="text-muted-foreground font-medium">Joining Designation</span>
                          <p className="text-sm text-foreground">{selectedFaculty.designation_joining}</p>
                        </div>
                        <div className="p-3 border rounded-lg bg-muted/20 space-y-1">
                          <span className="text-muted-foreground font-medium">Present Designation</span>
                          <p className="text-sm font-semibold text-primary">{selectedFaculty.present_designation}</p>
                        </div>
                        <div className="p-3 border rounded-lg bg-muted/20 space-y-1">
                          <span className="text-muted-foreground font-medium">Current Institute Experience</span>
                          <p className="text-sm font-semibold text-emerald-700 font-mono">
                            {calculateInstituteExperience(selectedFaculty.joining_date_institute).display}
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Sub-tab 2: Qualifications */}
                    {dossierSubTab === 'qualifications' && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-muted-foreground">
                            Degree certificates and academic credentials.
                          </span>
                          <Button size="sm" onClick={() => setShowAddQualModal(true)} className="text-xs gap-1.5 h-7">
                            <Plus className="h-3 w-3" /> Add Degree
                          </Button>
                        </div>

                        {facultyQuals.length === 0 ? (
                          <div className="p-6 text-center border rounded-lg bg-muted/10 text-muted-foreground text-xs">
                            Highest degree on Table 5A: <strong>{selectedFaculty.highest_degree}</strong> ({selectedFaculty.university}).
                            <br />Click &quot;Add Degree&quot; to register Bachelor, Master or Doctoral certificates.
                          </div>
                        ) : (
                          <div className="border rounded-md overflow-x-auto">
                            <Table className="text-xs">
                              <TableHeader className="bg-muted/40">
                                <TableRow>
                                  <TableHead>Level</TableHead>
                                  <TableHead>Degree Title</TableHead>
                                  <TableHead>University / Board</TableHead>
                                  <TableHead>Specialization</TableHead>
                                  <TableHead>Year</TableHead>
                                  <TableHead>Grade / %</TableHead>
                                  <TableHead>Certificate Verification</TableHead>
                                  <TableHead className="text-right">Actions</TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {facultyQuals.map((q) => (
                                  <TableRow key={q.id}>
                                    <TableCell className="font-semibold text-primary">{q.degree_level}</TableCell>
                                    <TableCell>{q.degree_name}</TableCell>
                                    <TableCell>{q.university_board}</TableCell>
                                    <TableCell>{q.specialization || '—'}</TableCell>
                                    <TableCell className="font-mono">{q.year_of_passing}</TableCell>
                                    <TableCell>{q.percentage_or_cgpa || '—'}</TableCell>
                                    <TableCell>
                                      <Badge
                                        variant={q.verification_status === 'verified' ? 'default' : 'outline'}
                                        className={`text-[10px] ${
                                          q.verification_status === 'verified'
                                            ? 'bg-emerald-600'
                                            : q.verification_status === 'rejected'
                                            ? 'border-red-300 text-red-700'
                                            : 'border-amber-300 text-amber-700'
                                        }`}
                                      >
                                        {q.verification_status || 'pending'}
                                      </Badge>
                                    </TableCell>
                                    <TableCell className="text-right space-x-1">
                                      {canManageFaculty && q.verification_status !== 'verified' && (
                                        <Button
                                          variant="outline"
                                          size="sm"
                                          className="h-6 text-[10px] px-2 text-emerald-700 border-emerald-300"
                                          onClick={async () => {
                                            await verifyQualificationCertificate(
                                              q.id,
                                              'verified',
                                              profile?.full_name || activeRoleLabel
                                            );
                                            loadFacultySubRecords(selectedFaculty.id);
                                            loadData();
                                            toast({ title: 'Certificate Verified', description: `${q.degree_name} verified.` });
                                          }}
                                        >
                                          Verify
                                        </Button>
                                      )}
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-6 w-6 text-red-500"
                                        onClick={async () => {
                                          await deleteFacultyQualification(q.id);
                                          loadFacultySubRecords(selectedFaculty.id);
                                        }}
                                      >
                                        <Trash2 className="h-3 w-3" />
                                      </Button>
                                    </TableCell>
                                  </TableRow>
                                ))}
                              </TableBody>
                            </Table>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Sub-tab 3: Experience */}
                    {dossierSubTab === 'experience' && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-muted-foreground">
                            Prior teaching, industry, and research appointments outside current institution.
                          </span>
                          <Button size="sm" onClick={() => setShowAddExpModal(true)} className="text-xs gap-1.5 h-7">
                            <Plus className="h-3 w-3" /> Add Experience
                          </Button>
                        </div>

                        {facultyExps.length === 0 ? (
                          <div className="p-6 text-center border rounded-lg bg-muted/10 text-muted-foreground text-xs">
                            No external experience records logged yet.
                          </div>
                        ) : (
                          <div className="border rounded-md overflow-x-auto">
                            <Table className="text-xs">
                              <TableHeader className="bg-muted/40">
                                <TableRow>
                                  <TableHead>Organization</TableHead>
                                  <TableHead>Designation</TableHead>
                                  <TableHead>Type</TableHead>
                                  <TableHead>From - To</TableHead>
                                  <TableHead className="text-center">Years</TableHead>
                                  <TableHead className="text-right">Actions</TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {facultyExps.map((e) => (
                                  <TableRow key={e.id}>
                                    <TableCell className="font-semibold">{e.organization}</TableCell>
                                    <TableCell>{e.designation}</TableCell>
                                    <TableCell>
                                      <Badge variant="outline" className="text-[10px]">{e.experience_type}</Badge>
                                    </TableCell>
                                    <TableCell className="font-mono text-muted-foreground">
                                      {e.from_date} to {e.to_date || 'Present'}
                                    </TableCell>
                                    <TableCell className="text-center font-mono font-semibold text-emerald-700">
                                      {e.years} Yrs
                                    </TableCell>
                                    <TableCell className="text-right">
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-6 w-6 text-red-500"
                                        onClick={async () => {
                                          await deleteFacultyExperience(e.id);
                                          loadFacultySubRecords(selectedFaculty.id);
                                        }}
                                      >
                                        <Trash2 className="h-3 w-3" />
                                      </Button>
                                    </TableCell>
                                  </TableRow>
                                ))}
                              </TableBody>
                            </Table>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Sub-tab 4: Appointments */}
                    {dossierSubTab === 'appointments' && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-muted-foreground">
                            Designation and cadre appointments order history.
                          </span>
                          <Button size="sm" onClick={() => setShowAddAppModal(true)} className="text-xs gap-1.5 h-7">
                            <Plus className="h-3 w-3" /> Record Appointment
                          </Button>
                        </div>

                        {facultyApps.length === 0 ? (
                          <div className="p-6 text-center border rounded-lg bg-muted/10 text-muted-foreground text-xs">
                            Initial appointment: <strong>{selectedFaculty.designation_joining}</strong> on {selectedFaculty.joining_date_institute}.
                            <br />Present: <strong>{selectedFaculty.present_designation}</strong>.
                          </div>
                        ) : (
                          <div className="border rounded-md overflow-x-auto">
                            <Table className="text-xs">
                              <TableHeader className="bg-muted/40">
                                <TableRow>
                                  <TableHead>Designation</TableHead>
                                  <TableHead>Cadre</TableHead>
                                  <TableHead>Order No.</TableHead>
                                  <TableHead>Effective Date</TableHead>
                                  <TableHead>Pay Level</TableHead>
                                  <TableHead className="text-center">Current</TableHead>
                                  <TableHead className="text-right">Actions</TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {facultyApps.map((a) => (
                                  <TableRow key={a.id}>
                                    <TableCell className="font-semibold text-primary">{a.designation}</TableCell>
                                    <TableCell>{a.cadre}</TableCell>
                                    <TableCell className="font-mono text-muted-foreground">{a.order_no || '—'}</TableCell>
                                    <TableCell className="font-mono">{a.effective_date}</TableCell>
                                    <TableCell>{a.pay_scale_or_level || '—'}</TableCell>
                                    <TableCell className="text-center">
                                      {a.is_current ? <Badge className="text-[10px] bg-emerald-600">Current</Badge> : <span className="text-muted-foreground">—</span>}
                                    </TableCell>
                                    <TableCell className="text-right">
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-6 w-6 text-red-500"
                                        onClick={async () => {
                                          await deleteFacultyAppointment(a.id);
                                          loadFacultySubRecords(selectedFaculty.id);
                                        }}
                                      >
                                        <Trash2 className="h-3 w-3" />
                                      </Button>
                                    </TableCell>
                                  </TableRow>
                                ))}
                              </TableBody>
                            </Table>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Sub-tab 5: Criteria Mapping */}
                    {dossierSubTab === 'criteria_map' && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-muted-foreground">
                            Criterion role allocations across NBA Criteria 1 to 9 (GAPC V4.0). Enter information once; dynamically reused.
                          </span>
                          <Button size="sm" onClick={() => {
                            setNewMappingData({ ...newMappingData, faculty_id: selectedFaculty.id });
                            setShowAddMappingModal(true);
                          }} className="text-xs gap-1.5 h-7">
                            <Plus className="h-3 w-3" /> Assign Criterion Role
                          </Button>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                          {CRITERIA_KEYS.map((critCode) => {
                            const meta = NBA_CRITERIA_METADATA[critCode];
                            const mappings = allMappings.filter(
                              (m) => m.faculty_id === selectedFaculty.id && m.criterion_code === critCode
                            );
                            const hasLink = mappings.length > 0;

                            return (
                              <Card key={critCode} className={`p-3 border transition-colors ${hasLink ? 'border-primary/40 bg-primary/5' : 'border-dashed opacity-60'}`}>
                                <div className="flex items-start justify-between">
                                  <div>
                                    <Badge variant={hasLink ? 'default' : 'outline'} className="text-[10px]">
                                      {critCode}
                                    </Badge>
                                    <h4 className="text-xs font-semibold mt-1 text-foreground">{meta.title}</h4>
                                  </div>
                                  <span className="text-[10px] text-muted-foreground font-mono">{meta.maxMarks}M</span>
                                </div>

                                {hasLink ? (
                                  <div className="mt-2 space-y-1.5 border-t pt-2">
                                    {mappings.map((m) => (
                                      <div key={m.id} className="text-[11px] flex items-start justify-between gap-1">
                                        <div>
                                          <p className="font-medium text-foreground">{m.role_title}</p>
                                          <p className="text-[10px] text-muted-foreground">
                                            Scope: {m.responsibility_scope} • {m.academic_year}
                                          </p>
                                        </div>
                                        <Button
                                          variant="ghost"
                                          size="icon"
                                          className="h-5 w-5 text-muted-foreground hover:text-red-500"
                                          onClick={async () => {
                                            await deleteFacultyCriterionMapping(m.id);
                                            const updated = await getFacultyCriterionMappings();
                                            setAllMappings(updated);
                                          }}
                                        >
                                          <Trash2 className="h-2.5 w-2.5" />
                                        </Button>
                                      </div>
                                    ))}
                                  </div>
                                ) : (
                                  <div className="mt-3">
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => {
                                        setNewMappingData({
                                          faculty_id: selectedFaculty.id,
                                          criterion_code: critCode,
                                          sub_criterion: '1.1',
                                          academic_year: '2023-24',
                                          role_title: meta.facultyRoleTypes[0] || 'Criterion Contributor',
                                          responsibility_scope: 'Member',
                                        });
                                        setShowAddMappingModal(true);
                                      }}
                                      className="h-6 w-full text-[11px] text-primary"
                                    >
                                      + Link to {critCode}
                                    </Button>
                                  </div>
                                )}
                              </Card>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Sub-tab 6: Documents */}
                    {dossierSubTab === 'documents' && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-muted-foreground">
                            Supporting evidence documents uploaded for {selectedFaculty.name}, reused across criteria.
                          </span>
                          <Button size="sm" onClick={() => {
                            setNewDocData({ ...newDocData, faculty_id: selectedFaculty.id });
                            setShowDocModal(true);
                          }} className="text-xs gap-1.5 h-7">
                            <Upload className="h-3 w-3" /> Upload Document
                          </Button>
                        </div>

                        {allDocuments.filter((d) => d.faculty_id === selectedFaculty.id).length === 0 ? (
                          <div className="p-6 text-center border rounded-lg bg-muted/10 text-muted-foreground text-xs">
                            No documents uploaded yet for this faculty member. Upload degree certificates, promotion orders, course files, or mentoring logs.
                          </div>
                        ) : (
                          <div className="border rounded-md overflow-x-auto">
                            <Table className="text-xs">
                              <TableHeader className="bg-muted/40">
                                <TableRow>
                                  <TableHead>Document Title</TableHead>
                                  <TableHead>Type</TableHead>
                                  <TableHead>Reused Across Criteria</TableHead>
                                  <TableHead>Year</TableHead>
                                  <TableHead className="text-center">Verification</TableHead>
                                  <TableHead className="text-right">Actions</TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {allDocuments
                                  .filter((d) => d.faculty_id === selectedFaculty.id)
                                  .map((doc) => (
                                    <TableRow key={doc.id}>
                                      <TableCell>
                                        <div className="flex items-center gap-1.5 font-medium text-foreground">
                                          <FileText className="h-3.5 w-3.5 text-blue-600" />
                                          <button
                                            type="button"
                                            onClick={() => handleOpenFacultyDoc(doc)}
                                            className="hover:underline text-left text-blue-600"
                                          >
                                            {doc.document_title}
                                          </button>
                                        </div>
                                      </TableCell>
                                      <TableCell>
                                        <Badge variant="outline" className="text-[10px]">{doc.document_type}</Badge>
                                      </TableCell>
                                      <TableCell>
                                        <div className="flex flex-wrap gap-1">
                                          {doc.reusable_criteria?.map((c) => (
                                            <Badge key={c} variant="secondary" className="text-[9px] bg-primary/10 text-primary">
                                              {c}
                                            </Badge>
                                          ))}
                                        </div>
                                      </TableCell>
                                      <TableCell className="font-mono text-muted-foreground">{doc.academic_year}</TableCell>
                                      <TableCell className="text-center">
                                        {doc.is_verified ? (
                                          <Badge className="text-[9px] bg-emerald-600">Verified</Badge>
                                        ) : (
                                          <Badge variant="outline" className="text-[9px] text-amber-600">Pending</Badge>
                                        )}
                                      </TableCell>
                                      <TableCell className="text-right space-x-1">
                                        {canManageFaculty && !doc.is_verified && (
                                          <Button
                                            variant="outline"
                                            size="sm"
                                            className="h-6 text-[10px] px-2 text-emerald-700 border-emerald-300"
                                            onClick={async () => {
                                              await verifyFacultyDocument(
                                                doc.id,
                                                'verified',
                                                profile?.full_name || activeRoleLabel
                                              );
                                              await loadData();
                                              await loadFacultySubRecords(selectedFaculty.id);
                                              toast({ title: 'Evidence Verified', description: `${doc.document_title} verified for NBA claims.` });
                                            }}
                                          >
                                            Verify
                                          </Button>
                                        )}
                                        <Button
                                          variant="ghost"
                                          size="icon"
                                          className="h-6 w-6 text-red-500"
                                          onClick={async () => {
                                            await deleteFacultyDocument(doc.id);
                                            loadData();
                                          }}
                                        >
                                          <Trash2 className="h-3 w-3" />
                                        </Button>
                                      </TableCell>
                                    </TableRow>
                                  ))}
                              </TableBody>
                            </Table>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Sub-tab 7: Activities */}
                    {dossierSubTab === 'activities' && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-muted-foreground">
                            Granular activity log across all 9 criteria with student & stakeholder impact metrics.
                          </span>
                          <Button size="sm" onClick={() => {
                            setNewActivityData({ ...newActivityData, faculty_id: selectedFaculty.id });
                            setShowAddActivityModal(true);
                          }} className="text-xs gap-1.5 h-7">
                            <Plus className="h-3 w-3" /> Log Activity
                          </Button>
                        </div>

                        {facultyActivities.length === 0 ? (
                          <div className="p-6 text-center border rounded-lg bg-muted/10 text-muted-foreground text-xs">
                            No granular activity records logged yet. Click &quot;Log Activity&quot; to register workshops, audits, student mentoring sessions, or lab improvements.
                          </div>
                        ) : (
                          <div className="space-y-2">
                            {facultyActivities.map((act) => (
                              <div key={act.id} className="p-3 border rounded-lg bg-muted/10 text-xs flex items-start justify-between gap-3">
                                <div>
                                  <div className="flex items-center gap-2">
                                    <Badge variant="outline" className="font-mono text-[10px] text-primary">{act.criterion_code}</Badge>
                                    <span className="font-semibold text-foreground">{act.activity_title}</span>
                                    <span className="text-muted-foreground">({act.activity_type})</span>
                                  </div>
                                  <p className="text-muted-foreground mt-1">{act.description}</p>
                                  <div className="flex items-center gap-3 mt-1.5 text-[11px] text-emerald-700 font-medium">
                                    <span>Impact: {act.impact_metrics || 'High'}</span>
                                    <span>•</span>
                                    <span>Date: {act.date_conducted}</span>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                    {/* Sub-tab 8: Change History */}
                    {dossierSubTab === 'history' && (
                      <div className="space-y-3">
                        <span className="text-xs text-muted-foreground block">
                          Audit trail of profile edits, HOD verifications, certificate approvals, and Criterion 5 snapshot syncs.
                        </span>
                        {facultyHistory.length === 0 ? (
                          <div className="p-6 text-center border rounded-lg bg-muted/10 text-muted-foreground text-xs">
                            No change history events logged for {selectedFaculty.name} yet.
                          </div>
                        ) : (
                          <div className="space-y-2">
                            {facultyHistory.map((h) => (
                              <div key={h.id} className="p-3 border rounded-lg bg-muted/10 text-xs flex items-start justify-between gap-3">
                                <div>
                                  <div className="flex items-center gap-2">
                                    <Badge variant="outline" className="font-mono text-[10px] capitalize">
                                      {h.action_type.replace(/_/g, ' ')}
                                    </Badge>
                                    <span className="font-semibold text-foreground">{h.field_changed || 'profile'}</span>
                                  </div>
                                  {h.new_value && (
                                    <p className="text-muted-foreground mt-1">
                                      Updated value: <span className="text-foreground font-medium">{h.new_value}</span>
                                    </p>
                                  )}
                                  {h.remarks && <p className="text-[11px] text-muted-foreground mt-0.5">{h.remarks}</p>}
                                </div>
                                <div className="text-right text-[11px] text-muted-foreground shrink-0">
                                  <div className="font-medium text-foreground">{h.actor_name}</div>
                                  <div>{new Date(h.created_at).toLocaleString()}</div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              ) : null}
            </div>
          </div>
        </TabsContent>

        {/* ─── TAB 3: CRITERION-WISE VIEW (C1 TO C9 GAPC V4.0) ─────────── */}
        <TabsContent value="criterion_view" className="space-y-4">
          <Card>
            <CardHeader className="pb-3 border-b">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                <div>
                  <CardTitle className="text-base font-semibold">
                    NBA Criteria Alignment Matrix (GAPC V4.0 Tier-II)
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Inspect allocated faculty, assigned roles, and supporting evidence mapped into each criterion.
                  </CardDescription>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => exportCriterionReportToExcel(selectedCriterionTab, faculty, allMappings, allDocuments)}
                    className="text-xs gap-1.5 text-emerald-700 border-emerald-300"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" />
                    Export Excel
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => exportCriterionReportToWord(selectedCriterionTab, faculty, allMappings, allDocuments)}
                    className="text-xs gap-1.5 text-blue-700 border-blue-300"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    Export Word (.doc)
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => printCriterionReportToPdf(selectedCriterionTab, faculty, allMappings, allDocuments)}
                    className="text-xs gap-1.5 text-purple-700 border-purple-300"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Print / PDF
                  </Button>
                </div>
              </div>

              {/* Criterion Navigation Pills */}
              <div className="grid grid-cols-3 sm:grid-cols-9 gap-1.5 pt-3">
                {CRITERIA_KEYS.map((code) => {
                  const m = NBA_CRITERIA_METADATA[code];
                  const count = allMappings.filter((map) => map.criterion_code === code).length;
                  return (
                    <button
                      key={code}
                      onClick={() => setSelectedCriterionTab(code)}
                      className={`p-2 rounded-lg border text-left text-xs transition-colors flex flex-col justify-between ${
                        selectedCriterionTab === code
                          ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                          : 'hover:bg-muted/60 text-foreground'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold">{code}</span>
                        <Badge
                          variant="secondary"
                          className={`text-[9px] px-1 py-0 ${
                            selectedCriterionTab === code ? 'bg-primary-foreground/20 text-primary-foreground' : ''
                          }`}
                        >
                          {count}
                        </Badge>
                      </div>
                      <span className="text-[10px] mt-1 truncate">{m.title}</span>
                    </button>
                  );
                })}
              </div>
            </CardHeader>

            <CardContent className="pt-4 space-y-4">
              {/* Selected Criterion Metadata Banner */}
              <div className="rounded-lg border bg-muted/20 p-3 text-xs space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-primary">
                      {selectedCriterionTab}: {NBA_CRITERIA_METADATA[selectedCriterionTab].title}
                    </span>
                    <Badge variant="outline" className="font-mono text-xs">
                      Max Marks: {NBA_CRITERIA_METADATA[selectedCriterionTab].maxMarks}
                    </Badge>
                  </div>
                  <Link href={NBA_CRITERIA_METADATA[selectedCriterionTab].route}>
                    <Button variant="ghost" size="sm" className="h-6 text-xs text-blue-600 gap-1 p-0">
                      Open Dedicated {selectedCriterionTab} Module <ExternalLink className="h-3 w-3" />
                    </Button>
                  </Link>
                </div>
                <p className="text-muted-foreground">{NBA_CRITERIA_METADATA[selectedCriterionTab].description}</p>
                <div className="flex flex-wrap items-center gap-2 pt-1 border-t text-[11px]">
                  <span className="font-semibold text-foreground">Required Evidence Types:</span>
                  {NBA_CRITERIA_METADATA[selectedCriterionTab].requiredEvidenceTypes.map((et) => (
                    <Badge key={et} variant="secondary" className="text-[10px] bg-background">
                      {et}
                    </Badge>
                  ))}
                </div>
              </div>

              {/* Allocated Faculty Table */}
              <div className="border rounded-md overflow-x-auto">
                <Table className="text-xs">
                  <TableHeader className="bg-muted/50">
                    <TableRow>
                      <TableHead className="w-12 text-center">S.N.</TableHead>
                      <TableHead>Faculty ID</TableHead>
                      <TableHead>Faculty Name</TableHead>
                      <TableHead>Present Designation</TableHead>
                      <TableHead>Assigned Criterion Role</TableHead>
                      <TableHead>Scope</TableHead>
                      <TableHead>Mapping Type</TableHead>
                      <TableHead>Evidence Attached</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {allMappings.filter((m) => m.criterion_code === selectedCriterionTab).length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={9} className="text-center py-6 text-muted-foreground">
                          No faculty mapped to {selectedCriterionTab} yet. Click &quot;Auto-Sync All Criteria&quot; or assign manually.
                        </TableCell>
                      </TableRow>
                    ) : (
                      allMappings
                        .filter((m) => m.criterion_code === selectedCriterionTab)
                        .map((map, idx) => {
                          const fac = faculty.find((f) => f.id === map.faculty_id);
                          const linkedDocs = allDocuments.filter(
                            (d) => d.faculty_id === map.faculty_id && d.reusable_criteria?.includes(selectedCriterionTab)
                          );

                          return (
                            <TableRow key={map.id}>
                              <TableCell className="text-center font-mono text-muted-foreground">{idx + 1}</TableCell>
                              <TableCell className="font-mono font-semibold text-primary">{fac?.faculty_id || 'N/A'}</TableCell>
                              <TableCell className="font-medium">{fac?.name || 'Unknown'}</TableCell>
                              <TableCell>{fac?.present_designation || 'Assistant Professor'}</TableCell>
                              <TableCell className="font-semibold text-foreground">{map.role_title}</TableCell>
                              <TableCell>
                                <Badge variant="outline" className="text-[10px]">{map.responsibility_scope}</Badge>
                              </TableCell>
                              <TableCell>
                                <Badge variant="secondary" className="text-[10px]">
                                  {map.mapping_type}
                                </Badge>
                              </TableCell>
                              <TableCell>
                                {linkedDocs.length > 0 ? (
                                  <div className="flex items-center gap-1 text-emerald-700 font-medium">
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    <span>{linkedDocs.length} Document(s)</span>
                                  </div>
                                ) : (
                                  <span className="text-amber-600 text-[11px]">Pending upload</span>
                                )}
                              </TableCell>
                              <TableCell className="text-right">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-6 w-6 text-red-500"
                                  onClick={async () => {
                                    await deleteFacultyCriterionMapping(map.id);
                                    const updated = await getFacultyCriterionMappings();
                                    setAllMappings(updated);
                                  }}
                                >
                                  <Trash2 className="h-3 w-3" />
                                </Button>
                              </TableCell>
                            </TableRow>
                          );
                        })
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ─── TAB 4: SUPPORTING DOCUMENT VAULT ────────────────────────── */}
        <TabsContent value="vault" className="space-y-4">
          <Card>
            <CardHeader className="pb-3 border-b">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                <div>
                  <CardTitle className="text-base font-semibold flex items-center gap-2">
                    Central Supporting Document Vault & Reusability Repository
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Upload certificates, orders, and logs once. Reusable across applicable NBA criteria (C1 to C9).
                  </CardDescription>
                </div>

                <Button
                  size="sm"
                  onClick={() => {
                    setNewDocData({
                      ...newDocData,
                      faculty_id: faculty[0]?.id || '',
                    });
                    setShowDocModal(true);
                  }}
                  className="text-xs gap-1.5"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Upload New Document
                </Button>
              </div>
            </CardHeader>

            <CardContent className="pt-4">
              <div className="border rounded-md overflow-x-auto">
                <Table className="text-xs">
                  <TableHeader className="bg-muted/50">
                    <TableRow>
                      <TableHead className="w-12 text-center">S.N.</TableHead>
                      <TableHead>Faculty Member</TableHead>
                      <TableHead>Document Title</TableHead>
                      <TableHead>Document Type</TableHead>
                      <TableHead>Reused In Criteria</TableHead>
                      <TableHead>Academic Year</TableHead>
                      <TableHead className="text-center">Verification Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {allDocuments.map((doc, idx) => {
                      const fac = faculty.find((f) => f.id === doc.faculty_id);
                      return (
                        <TableRow key={doc.id}>
                          <TableCell className="text-center font-mono text-muted-foreground">{idx + 1}</TableCell>
                          <TableCell className="font-semibold text-primary">{fac?.name || 'Institution-wide'}</TableCell>
                          <TableCell>
                            <button
                              type="button"
                              onClick={() => handleOpenFacultyDoc(doc)}
                              className="text-blue-600 hover:underline flex items-center gap-1 font-medium text-left"
                            >
                              <FileText className="h-3.5 w-3.5" />
                              {doc.document_title}
                            </button>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-[10px]">{doc.document_type}</Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1">
                              {doc.reusable_criteria?.map((crit) => (
                                <Badge key={crit} variant="secondary" className="text-[9px] bg-primary/10 text-primary font-bold">
                                  {crit}
                                </Badge>
                              ))}
                            </div>
                          </TableCell>
                          <TableCell className="font-mono text-muted-foreground">{doc.academic_year}</TableCell>
                          <TableCell className="text-center">
                            {doc.is_verified ? (
                              <Badge className="text-[10px] bg-emerald-600">Verified</Badge>
                            ) : (
                              <Badge variant="outline" className="text-[10px] text-amber-600">Pending Review</Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6 text-red-500"
                              onClick={async () => {
                                await deleteFacultyDocument(doc.id);
                                loadData();
                              }}
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ─── TAB 5: COMPLIANCE & MISSING EVIDENCE ALERTS ─────────────── */}
        <TabsContent value="alerts" className="space-y-4">
          <Card>
            <CardHeader className="pb-3 border-b">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base font-semibold flex items-center gap-2">
                    <ShieldAlert className="h-5 w-5 text-red-600" />
                    Missing Information & Evidence Compliance Alerts
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Real-time automated audit flags for missing PAN numbers, unattached degree proofs, and criteria allocation gaps.
                  </CardDescription>
                </div>
                <Badge variant="destructive" className="text-xs">
                  {alerts.length} Action Items Identified
                </Badge>
              </div>
            </CardHeader>

            <CardContent className="pt-4 space-y-3">
              {alerts.length === 0 ? (
                <div className="p-8 text-center border rounded-lg bg-emerald-50/50 text-emerald-800 text-xs">
                  <CheckCircle2 className="h-8 w-8 mx-auto mb-2 text-emerald-600" />
                  <strong>100% Accreditation Compliance!</strong>
                  <br />All faculty records have verified PAN numbers, degree proofs, and complete criteria mappings.
                </div>
              ) : (
                <div className="space-y-2">
                  {alerts.map((al) => (
                    <div
                      key={al.id}
                      className={`p-3 rounded-lg border text-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
                        al.severity === 'critical'
                          ? 'border-red-300 bg-red-50/50 text-red-950'
                          : al.severity === 'warning'
                          ? 'border-amber-300 bg-amber-50/50 text-amber-950'
                          : 'border-blue-200 bg-blue-50/50 text-blue-950'
                      }`}
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <Badge
                            variant={al.severity === 'critical' ? 'destructive' : 'outline'}
                            className="text-[10px] font-bold"
                          >
                            {al.severity.toUpperCase()}
                          </Badge>
                          <Badge variant="outline" className="text-[10px] font-mono">
                            {al.criterion_code}
                          </Badge>
                          <span className="font-bold text-foreground">{al.faculty_name} ({al.faculty_code})</span>
                        </div>
                        <p className="font-medium text-foreground">{al.title}</p>
                        <p className="text-muted-foreground text-[11px]">{al.description}</p>
                      </div>

                      <div className="shrink-0">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            const fac = faculty.find((f) => f.id === al.faculty_id);
                            if (fac) {
                              setEditingFaculty({ ...fac });
                              setShowEditModal(true);
                            }
                          }}
                          className="text-xs h-7 gap-1"
                        >
                          Resolve Gap <ChevronRight className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* ─── MODAL: ADD FACULTY MEMBER ───────────────────────────────── */}
      <Dialog open={showAddModal} onOpenChange={setShowAddModal}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">Register New Faculty Master Record</DialogTitle>
            <DialogDescription className="text-xs">
              Follows NBA Table No. 5A format. Information entered here is automatically reused and mapped to applicable criteria.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveAdd} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Faculty ID (Unique) *</Label>
                <Input
                  value={formData.faculty_id}
                  onChange={(e) => setFormData({ ...formData, faculty_id: e.target.value })}
                  placeholder="e.g. FAC-2024-005"
                  className="text-xs h-8 font-mono"
                  required
                />
              </div>

              <div>
                <Label className="text-xs">Full Name *</Label>
                <Input
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. Dr. Ramesh Kumar"
                  className="text-xs h-8"
                  required
                />
              </div>

              <div>
                <Label className="text-xs">Institutional Email *</Label>
                <Input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="name@institution.edu.in"
                  className="text-xs h-8"
                  required
                />
              </div>

              <div>
                <Label className="text-xs">Phone Number</Label>
                <Input
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="+91 98450 12345"
                  className="text-xs h-8"
                />
              </div>

              <div>
                <Label className="text-xs">PAN No. (10 Characters) *</Label>
                <Input
                  value={formData.pan_no}
                  onChange={(e) => setFormData({ ...formData, pan_no: e.target.value.toUpperCase() })}
                  placeholder="ABCDE1234F"
                  maxLength={10}
                  className="text-xs h-8 font-mono uppercase"
                  required
                />
              </div>

              <div>
                <Label className="text-xs">APAAR ID (Optional)</Label>
                <Input
                  value={formData.apaar_id}
                  onChange={(e) => setFormData({ ...formData, apaar_id: e.target.value })}
                  placeholder="APAAR-98765432"
                  className="text-xs h-8 font-mono"
                />
              </div>

              <div>
                <Label className="text-xs">Highest Degree *</Label>
                <Input
                  value={formData.highest_degree}
                  onChange={(e) => setFormData({ ...formData, highest_degree: e.target.value })}
                  placeholder="e.g. Ph.D in Computer Science"
                  className="text-xs h-8"
                  required
                />
              </div>

              <div>
                <Label className="text-xs">University Awarded *</Label>
                <Input
                  value={formData.university}
                  onChange={(e) => setFormData({ ...formData, university: e.target.value })}
                  placeholder="e.g. Anna University"
                  className="text-xs h-8"
                  required
                />
              </div>

              <div className="sm:col-span-2">
                <Label className="text-xs">Area of Specialization *</Label>
                <Input
                  value={formData.specialization}
                  onChange={(e) => setFormData({ ...formData, specialization: e.target.value })}
                  placeholder="e.g. Distributed Computing & Cloud Infrastructure"
                  className="text-xs h-8"
                  required
                />
              </div>

              <div>
                <Label className="text-xs">Date of Joining in Institution *</Label>
                <Input
                  type="date"
                  value={formData.joining_date_institute}
                  onChange={(e) => setFormData({ ...formData, joining_date_institute: e.target.value })}
                  className="text-xs h-8"
                  required
                />
              </div>

              <div>
                <Label className="text-xs">Date of Joining in Department</Label>
                <Input
                  type="date"
                  value={formData.joining_date_department}
                  onChange={(e) => setFormData({ ...formData, joining_date_department: e.target.value })}
                  className="text-xs h-8"
                />
              </div>

              <div>
                <Label className="text-xs">Designation at Joining *</Label>
                <Select
                  value={formData.designation_joining}
                  onValueChange={(val) => setFormData({ ...formData, designation_joining: val })}
                >
                  <SelectTrigger className="text-xs h-8">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DESIGNATIONS.map((d) => (
                      <SelectItem key={d} value={d}>{d}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="text-xs">Present Designation *</Label>
                <Select
                  value={formData.present_designation}
                  onValueChange={(val) => setFormData({ ...formData, present_designation: val })}
                >
                  <SelectTrigger className="text-xs h-8">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DESIGNATIONS.map((d) => (
                      <SelectItem key={d} value={d}>{d}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="text-xs">Nature of Association *</Label>
                <Select
                  value={formData.nature_of_association}
                  onValueChange={(val: any) => setFormData({ ...formData, nature_of_association: val })}
                >
                  <SelectTrigger className="text-xs h-8">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {NATURE_OF_ASSOCIATION.map((a) => (
                      <SelectItem key={a} value={a}>{a}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="text-xs">Contractual Employment Type</Label>
                <Select
                  value={formData.contract_type}
                  onValueChange={(val: any) => setFormData({ ...formData, contract_type: val })}
                >
                  <SelectTrigger className="text-xs h-8">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CONTRACT_TYPES.map((c) => (
                      <SelectItem key={c} value={c}>{c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setShowAddModal(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={saving}>
                {saving ? 'Registering...' : 'Register Faculty & Auto-Sync Criteria'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ─── MODAL: EDIT FACULTY MEMBER ──────────────────────────────── */}
      <Dialog open={showEditModal} onOpenChange={setShowEditModal}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">Edit Faculty Information</DialogTitle>
            <DialogDescription className="text-xs">
              Updates to master records are automatically synchronized across all connected criteria C1 through C9.
            </DialogDescription>
          </DialogHeader>

          {editingFaculty && (
            <form onSubmit={handleSaveEdit} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs">Faculty ID</Label>
                  <Input
                    value={editingFaculty.faculty_id || editingFaculty.employee_id}
                    onChange={(e) => setEditingFaculty({ ...editingFaculty, faculty_id: e.target.value })}
                    className="text-xs h-8 font-mono"
                    required
                  />
                </div>

                <div>
                  <Label className="text-xs">Full Name</Label>
                  <Input
                    value={editingFaculty.name}
                    onChange={(e) => setEditingFaculty({ ...editingFaculty, name: e.target.value })}
                    className="text-xs h-8"
                    required
                  />
                </div>

                <div>
                  <Label className="text-xs">PAN No.</Label>
                  <Input
                    value={editingFaculty.pan_no}
                    onChange={(e) => setEditingFaculty({ ...editingFaculty, pan_no: e.target.value.toUpperCase() })}
                    maxLength={10}
                    className="text-xs h-8 font-mono uppercase"
                  />
                </div>

                <div>
                  <Label className="text-xs">APAAR ID</Label>
                  <Input
                    value={editingFaculty.apaar_id}
                    onChange={(e) => setEditingFaculty({ ...editingFaculty, apaar_id: e.target.value })}
                    className="text-xs h-8 font-mono"
                  />
                </div>

                <div>
                  <Label className="text-xs">Highest Degree</Label>
                  <Input
                    value={editingFaculty.highest_degree}
                    onChange={(e) => setEditingFaculty({ ...editingFaculty, highest_degree: e.target.value })}
                    className="text-xs h-8"
                    required
                  />
                </div>

                <div>
                  <Label className="text-xs">University Awarded</Label>
                  <Input
                    value={editingFaculty.university}
                    onChange={(e) => setEditingFaculty({ ...editingFaculty, university: e.target.value })}
                    className="text-xs h-8"
                    required
                  />
                </div>

                <div className="sm:col-span-2">
                  <Label className="text-xs">Specialization</Label>
                  <Input
                    value={editingFaculty.specialization}
                    onChange={(e) => setEditingFaculty({ ...editingFaculty, specialization: e.target.value })}
                    className="text-xs h-8"
                    required
                  />
                </div>

                <div>
                  <Label className="text-xs">Present Designation</Label>
                  <Select
                    value={editingFaculty.present_designation}
                    onValueChange={(val) => setEditingFaculty({ ...editingFaculty, present_designation: val })}
                  >
                    <SelectTrigger className="text-xs h-8">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {DESIGNATIONS.map((d) => (
                        <SelectItem key={d} value={d}>{d}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label className="text-xs">Date Designated as Professor</Label>
                  <Input
                    type="date"
                    value={editingFaculty.date_designated_prof || ''}
                    onChange={(e) => setEditingFaculty({ ...editingFaculty, date_designated_prof: e.target.value })}
                    className="text-xs h-8"
                  />
                </div>

                <div>
                  <Label className="text-xs">Nature of Association</Label>
                  <Select
                    value={editingFaculty.nature_of_association}
                    onValueChange={(val: any) => setEditingFaculty({ ...editingFaculty, nature_of_association: val })}
                  >
                    <SelectTrigger className="text-xs h-8">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {NATURE_OF_ASSOCIATION.map((a) => (
                        <SelectItem key={a} value={a}>{a}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label className="text-xs">Currently Associated?</Label>
                  <Select
                    value={editingFaculty.currently_associated ? 'yes' : 'no'}
                    onValueChange={(val) => setEditingFaculty({ ...editingFaculty, currently_associated: val === 'yes' })}
                  >
                    <SelectTrigger className="text-xs h-8">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="yes">Yes (Active Faculty)</SelectItem>
                      <SelectItem value="no">No (Relieved / Left)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <DialogFooter className="pt-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowEditModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={saving}>
                  {saving ? 'Updating...' : 'Save & Propagate Updates'}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* ─── MODAL: ADD QUALIFICATION ────────────────────────────────── */}
      <Dialog open={showAddQualModal} onOpenChange={setShowAddQualModal}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold">Add Academic Qualification</DialogTitle>
            <DialogDescription className="text-xs">Register degree certificate into faculty master records.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddQualification} className="space-y-3 text-xs">
            <div>
              <Label className="text-xs">Degree Level</Label>
              <Select
                value={newQualData.degree_level}
                onValueChange={(val: any) => setNewQualData({ ...newQualData, degree_level: val })}
              >
                <SelectTrigger className="text-xs h-8"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {['Ph.D', 'Post-Doc', 'Master', 'Bachelor', 'Diploma', 'Certification'].map((l) => (
                    <SelectItem key={l} value={l}>{l}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Degree Title</Label>
              <Input
                value={newQualData.degree_name}
                onChange={(e) => setNewQualData({ ...newQualData, degree_name: e.target.value })}
                placeholder="e.g. M.Tech in Software Engineering"
                className="text-xs h-8"
                required
              />
            </div>
            <div>
              <Label className="text-xs">University / Board</Label>
              <Input
                value={newQualData.university_board}
                onChange={(e) => setNewQualData({ ...newQualData, university_board: e.target.value })}
                placeholder="e.g. Visvesvaraya Technological University"
                className="text-xs h-8"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="text-xs">Year of Passing</Label>
                <Input
                  type="number"
                  value={newQualData.year_of_passing}
                  onChange={(e) => setNewQualData({ ...newQualData, year_of_passing: parseInt(e.target.value, 10) })}
                  className="text-xs h-8 font-mono"
                />
              </div>
              <div>
                <Label className="text-xs">Percentage / CGPA</Label>
                <Input
                  value={newQualData.percentage_or_cgpa}
                  onChange={(e) => setNewQualData({ ...newQualData, percentage_or_cgpa: e.target.value })}
                  placeholder="e.g. 8.8 CGPA"
                  className="text-xs h-8"
                />
              </div>
            </div>
            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setShowAddQualModal(false)}>Cancel</Button>
              <Button type="submit" size="sm">Add Qualification</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ─── MODAL: ADD PRIOR EXPERIENCE ─────────────────────────────── */}
      <Dialog open={showAddExpModal} onOpenChange={setShowAddExpModal}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold">Add Prior Experience Record</DialogTitle>
            <DialogDescription className="text-xs">Prior teaching, industry, or research experience.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddExperience} className="space-y-3 text-xs">
            <div>
              <Label className="text-xs">Organization / University</Label>
              <Input
                value={newExpData.organization}
                onChange={(e) => setNewExpData({ ...newExpData, organization: e.target.value })}
                placeholder="e.g. Infosys Ltd / National Institute of Technology"
                className="text-xs h-8"
                required
              />
            </div>
            <div>
              <Label className="text-xs">Designation Held</Label>
              <Input
                value={newExpData.designation}
                onChange={(e) => setNewExpData({ ...newExpData, designation: e.target.value })}
                placeholder="e.g. Assistant Professor / Software Engineer"
                className="text-xs h-8"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="text-xs">Type</Label>
                <Select
                  value={newExpData.experience_type}
                  onValueChange={(val: any) => setNewExpData({ ...newExpData, experience_type: val })}
                >
                  <SelectTrigger className="text-xs h-8"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Teaching">Teaching</SelectItem>
                    <SelectItem value="Industry">Industry</SelectItem>
                    <SelectItem value="Research">Research</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Total Completed Years</Label>
                <Input
                  type="number"
                  step="0.1"
                  value={newExpData.years}
                  onChange={(e) => setNewExpData({ ...newExpData, years: parseFloat(e.target.value) || 0 })}
                  className="text-xs h-8 font-mono"
                  required
                />
              </div>
            </div>
            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setShowAddExpModal(false)}>Cancel</Button>
              <Button type="submit" size="sm">Save Experience</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ─── MODAL: ADD APPOINTMENT PROGRESSION ───────────────────────── */}
      <Dialog open={showAddAppModal} onOpenChange={setShowAddAppModal}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold">Record Cadre Appointment Order</DialogTitle>
            <DialogDescription className="text-xs">Track promotions and designation changes.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddAppointment} className="space-y-3 text-xs">
            <div>
              <Label className="text-xs">Designation</Label>
              <Input
                value={newAppData.designation}
                onChange={(e) => setNewAppData({ ...newAppData, designation: e.target.value })}
                placeholder="e.g. Associate Professor"
                className="text-xs h-8"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="text-xs">Cadre</Label>
                <Select
                  value={newAppData.cadre}
                  onValueChange={(val: any) => setNewAppData({ ...newAppData, cadre: val })}
                >
                  <SelectTrigger className="text-xs h-8"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {['Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer'].map((c) => (
                      <SelectItem key={c} value={c}>{c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Effective Date</Label>
                <Input
                  type="date"
                  value={newAppData.effective_date}
                  onChange={(e) => setNewAppData({ ...newAppData, effective_date: e.target.value })}
                  className="text-xs h-8"
                  required
                />
              </div>
            </div>
            <div>
              <Label className="text-xs">Order Number</Label>
              <Input
                value={newAppData.order_no}
                onChange={(e) => setNewAppData({ ...newAppData, order_no: e.target.value })}
                placeholder="e.g. APPT/2022/CS-04"
                className="text-xs h-8 font-mono"
              />
            </div>
            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setShowAddAppModal(false)}>Cancel</Button>
              <Button type="submit" size="sm">Save Appointment</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ─── MODAL: UPLOAD SUPPORTING DOCUMENT (REUSABLE) ─────────────── */}
      <Dialog open={showDocModal} onOpenChange={setShowDocModal}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold">Upload Supporting Evidence Document</DialogTitle>
            <DialogDescription className="text-xs">
              Upload proof document once and check all criteria where it should be reused.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUploadDocument} className="space-y-3 text-xs">
            <div>
              <Label className="text-xs">Associated Faculty Member</Label>
              <Select
                value={newDocData.faculty_id}
                onValueChange={(val) => setNewDocData({ ...newDocData, faculty_id: val })}
              >
                <SelectTrigger className="text-xs h-8"><SelectValue placeholder="Select Faculty" /></SelectTrigger>
                <SelectContent>
                  {faculty.map((f) => (
                    <SelectItem key={f.id} value={f.id}>{f.name} ({f.faculty_id})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-xs">Document Title *</Label>
              <Input
                value={newDocData.document_title}
                onChange={(e) => setNewDocData({ ...newDocData, document_title: e.target.value })}
                placeholder="e.g. Ph.D Degree Certificate / Course File Sample"
                className="text-xs h-8"
                required
              />
            </div>

            <div>
              <Label className="text-xs">Upload Private Evidence File (or Verified URL)</Label>
              <div className="space-y-1.5 mt-1">
                <Input
                  type="file"
                  accept=".pdf,.doc,.docx,.xlsx,.csv,.png,.jpg,.jpeg,.zip"
                  className="text-xs h-8 cursor-pointer"
                  onChange={(e) => {
                    const file = e.target.files?.[0] || null;
                    if (!file) {
                      setSelectedDocFile(null);
                      return;
                    }
                    const validation = validateEvidenceFile({ name: file.name, size: file.size, type: file.type });
                    if (!validation.valid) {
                      toast({ title: 'Invalid File', description: validation.error, variant: 'destructive' });
                      e.target.value = '';
                      setSelectedDocFile(null);
                      return;
                    }
                    setSelectedDocFile(file);
                    setNewDocData((prev) => ({
                      ...prev,
                      document_title: prev.document_title || file.name.replace(/\.[^/.]+$/, ''),
                      file_url: '',
                    }));
                  }}
                />
                {selectedDocFile ? (
                  <p className="text-[11px] text-emerald-700 font-medium">
                    Ready for private upload: {selectedDocFile.name} ({Math.round(selectedDocFile.size / 1024)} KB)
                  </p>
                ) : (
                  <Input
                    type="text"
                    value={newDocData.file_url}
                    onChange={(e) => setNewDocData({ ...newDocData, file_url: e.target.value })}
                    placeholder="Optional external repository URL (https://...)"
                    className="text-xs h-8"
                  />
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="text-xs">Document Type</Label>
                <Select
                  value={newDocData.document_type}
                  onValueChange={(val: any) => setNewDocData({ ...newDocData, document_type: val })}
                >
                  <SelectTrigger className="text-xs h-8"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {[
                      'Degree Certificate',
                      'Joining Order',
                      'Promotion Order',
                      'Course File',
                      'Mentoring Record',
                      'FDP Certificate',
                      'Publication Proof',
                      'Patent Grant',
                      'Lab Incharge Order',
                      'Audit Action Proof',
                      'Governance Appointment',
                      'Other',
                    ].map((t) => (
                      <SelectItem key={t} value={t}>{t}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="text-xs">Academic Year</Label>
                <Input
                  value={newDocData.academic_year}
                  onChange={(e) => setNewDocData({ ...newDocData, academic_year: e.target.value })}
                  placeholder="2023-24"
                  className="text-xs h-8 font-mono"
                />
              </div>
            </div>

            <div>
              <Label className="text-xs">Reusable Across Criteria (Select All Applicable)</Label>
              <div className="grid grid-cols-3 gap-2 mt-1.5 p-2.5 border rounded-lg bg-muted/20">
                {CRITERIA_KEYS.map((code) => {
                  const isChecked = newDocData.reusable_criteria.includes(code);
                  return (
                    <label key={code} className="flex items-center gap-1.5 cursor-pointer text-[11px]">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={(e) => {
                          const updated = e.target.checked
                            ? [...newDocData.reusable_criteria, code]
                            : newDocData.reusable_criteria.filter((c) => c !== code);
                          setNewDocData({ ...newDocData, reusable_criteria: updated });
                        }}
                        className="rounded border-gray-300 text-primary focus:ring-primary h-3.5 w-3.5"
                      />
                      <span className="font-semibold">{code}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div>
              <Label className="text-xs">Tags (comma separated)</Label>
              <Input
                value={newDocData.tags}
                onChange={(e) => setNewDocData({ ...newDocData, tags: e.target.value })}
                placeholder="Table 5A, Ph.D, Syllabus"
                className="text-xs h-8"
              />
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setShowDocModal(false)}>Cancel</Button>
              <Button type="submit" size="sm">Upload & Link Across Criteria</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ─── MODAL: ASSIGN CRITERION ROLE ────────────────────────────── */}
      <Dialog open={showAddMappingModal} onOpenChange={setShowAddMappingModal}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold">Assign Faculty to NBA Criterion</DialogTitle>
            <DialogDescription className="text-xs">Explicitly link faculty member to a specific criterion role.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddCriterionMapping} className="space-y-3 text-xs">
            <div>
              <Label className="text-xs">Target Criterion</Label>
              <Select
                value={newMappingData.criterion_code}
                onValueChange={(val: any) => setNewMappingData({ ...newMappingData, criterion_code: val })}
              >
                <SelectTrigger className="text-xs h-8"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CRITERIA_KEYS.map((k) => (
                    <SelectItem key={k} value={k}>{k}: {NBA_CRITERIA_METADATA[k].title}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Assigned Role Title</Label>
              <Input
                value={newMappingData.role_title}
                onChange={(e) => setNewMappingData({ ...newMappingData, role_title: e.target.value })}
                placeholder="e.g. Course Coordinator / Lab In-Charge"
                className="text-xs h-8"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="text-xs">Responsibility Scope</Label>
                <Select
                  value={newMappingData.responsibility_scope}
                  onValueChange={(val: any) => setNewMappingData({ ...newMappingData, responsibility_scope: val })}
                >
                  <SelectTrigger className="text-xs h-8"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {['Lead', 'Coordinator', 'Member', 'Evaluator'].map((s) => (
                      <SelectItem key={s} value={s}>{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Academic Year</Label>
                <Input
                  value={newMappingData.academic_year}
                  onChange={(e) => setNewMappingData({ ...newMappingData, academic_year: e.target.value })}
                  placeholder="2023-24"
                  className="text-xs h-8 font-mono"
                />
              </div>
            </div>
            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setShowAddMappingModal(false)}>Cancel</Button>
              <Button type="submit" size="sm">Save Role Assignment</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ─── MODAL: LOG ACTIVITY RECORD ──────────────────────────────── */}
      <Dialog open={showAddActivityModal} onOpenChange={setShowAddActivityModal}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold">Log Criterion Activity Record</DialogTitle>
            <DialogDescription className="text-xs">Record activities with impact metrics.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddActivity} className="space-y-3 text-xs">
            <div>
              <Label className="text-xs">Criterion</Label>
              <Select
                value={newActivityData.criterion_code}
                onValueChange={(val: any) => setNewActivityData({ ...newActivityData, criterion_code: val })}
              >
                <SelectTrigger className="text-xs h-8"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CRITERIA_KEYS.map((k) => (
                    <SelectItem key={k} value={k}>{k}: {NBA_CRITERIA_METADATA[k].title}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Activity Title</Label>
              <Input
                value={newActivityData.activity_title}
                onChange={(e) => setNewActivityData({ ...newActivityData, activity_title: e.target.value })}
                placeholder="e.g. Conducted CO Attainment Workshop"
                className="text-xs h-8"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="text-xs">Activity Type</Label>
                <Input
                  value={newActivityData.activity_type}
                  onChange={(e) => setNewActivityData({ ...newActivityData, activity_type: e.target.value })}
                  placeholder="e.g. Workshop / Audit"
                  className="text-xs h-8"
                />
              </div>
              <div>
                <Label className="text-xs">Date Conducted</Label>
                <Input
                  type="date"
                  value={newActivityData.date_conducted}
                  onChange={(e) => setNewActivityData({ ...newActivityData, date_conducted: e.target.value })}
                  className="text-xs h-8"
                  required
                />
              </div>
            </div>
            <div>
              <Label className="text-xs">Impact Metrics</Label>
              <Input
                value={newActivityData.impact_metrics}
                onChange={(e) => setNewActivityData({ ...newActivityData, impact_metrics: e.target.value })}
                placeholder="e.g. 64 Students benefited, 5 COs assessed"
                className="text-xs h-8"
              />
            </div>
            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setShowAddActivityModal(false)}>Cancel</Button>
              <Button type="submit" size="sm">Log Activity</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
