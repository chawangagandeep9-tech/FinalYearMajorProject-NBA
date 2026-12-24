'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { useToast } from '@/hooks/use-toast';
import { getStorageData, saveStorageData } from '@/lib/storage';
import { getUnifiedEvidenceRepository } from '@/lib/evidence-repository';
import {
  uploadEvidenceDocument,
  uploadEvidenceNewVersion,
  getSignedEvidenceDownloadUrl,
  verifyEvidenceDocument,
  deleteEvidenceDocument,
  getDocumentVersions,
  getDocumentAccessAuditLogs,
  type EvidenceDocumentRecord,
  type DocumentAccessAuditEntry,
} from '@/lib/storage/evidence-service';
import { validateEvidenceFile } from '@/lib/storage/document-storage';
import { useAuth } from '@/lib/auth-context';
import { NBACriterionCode } from '@/lib/faculty-types';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
import { Progress } from '@/components/ui/progress';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  FolderOpen,
  File,
  FileText,
  Image as ImageIcon,
  Video,
  Upload,
  Download,
  Trash2,
  Eye,
  Share2,
  MoreVertical,
  Search,
  Plus,
  Grid,
  List,
  Folder,
  CheckCircle2,
  AlertCircle,
  Clock,
  HardDrive,
  Cloud,
  Tag,
} from 'lucide-react';

interface DocumentItem {
  id: string;
  name: string;
  type: 'folder' | 'file';
  size?: number;
  mimeType?: string;
  storagePath?: string | null;
  checksumSha256?: string | null;
  modified: string;
  uploadedBy: string;
  criterion?: string;
  category?: string;
  tags?: string[];
  status: 'verified' | 'pending' | 'rejected';
  version?: number;
}

interface FileStats {
  totalFiles: number;
  totalSize: string;
  verified: number;
  pending: number;
  storageUsed: string;
}

const folders: DocumentItem[] = [];
const files: DocumentItem[] = [];

const formatBytes = (bytes: number) => {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

const getFileIcon = (mimeType?: string) => {
  if (!mimeType) return <File className="h-8 w-8 text-muted-foreground" />;
  if (mimeType.includes('pdf')) return <FileText className="h-8 w-8 text-destructive" />;
  if (mimeType.includes('image')) return <ImageIcon className="h-8 w-8 text-success" />;
  if (mimeType.includes('video')) return <Video className="h-8 w-8 text-warning" />;
  return <File className="h-8 w-8 text-primary" />;
};

export function DocumentsContent() {
  const { toast } = useToast();
  const { profile, user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [folderList, setFolderList] = useState<DocumentItem[]>(() => {
    return getStorageData<DocumentItem>('document_folders', folders);
  });

  const [fileList, setFileList] = useState<DocumentItem[]>(files);

  const refreshRepository = async () => {
    const unified = await getUnifiedEvidenceRepository(undefined, profile?.college_id || undefined);
    const mapped: DocumentItem[] = unified.map((item) => ({
      id: item.id,
      name: item.title || item.file_name,
      type: 'file',
      size: item.file_size_bytes || 0,
      mimeType: item.mime_type || 'application/pdf',
      storagePath: item.storage_path || null,
      checksumSha256: item.checksum_sha256 || null,
      modified: (item.created_at || new Date().toISOString()).split('T')[0],
      uploadedBy: item.uploaded_by || item.source_module,
      criterion: item.criteria_tags[0] || undefined,
      category: item.document_category || item.source_module,
      tags: item.criteria_tags,
      status: item.verification_status,
      version: item.version_number || 1,
    }));
    setFileList(mapped);
  };

  useEffect(() => {
    let active = true;
    getUnifiedEvidenceRepository(undefined, profile?.college_id || undefined)
      .then((unified) => {
        if (!active) return;
        const mapped: DocumentItem[] = unified.map((item) => ({
          id: item.id,
          name: item.title || item.file_name,
          type: 'file',
          size: item.file_size_bytes || 0,
          mimeType: item.mime_type || 'application/pdf',
          storagePath: item.storage_path || null,
          checksumSha256: item.checksum_sha256 || null,
          modified: (item.created_at || new Date().toISOString()).split('T')[0],
          uploadedBy: item.uploaded_by || item.source_module,
          criterion: item.criteria_tags[0] || undefined,
          category: item.document_category || item.source_module,
          tags: item.criteria_tags,
          status: item.verification_status,
          version: item.version_number || 1,
        }));
        setFileList(mapped);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [profile?.college_id]);

  const [viewMode, setViewMode] = useState<'grid' | 'list'>('list');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState('all');
  const [quickFilter, setQuickFilter] = useState<'all' | 'recent' | 'verified' | 'pending' | 'cloud'>('all');
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [newFolderDialogOpen, setNewFolderDialogOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [previewDoc, setPreviewDoc] = useState<DocumentItem | null>(null);
  const [previewDialogOpen, setPreviewDialogOpen] = useState(false);
  const [previewVersions, setPreviewVersions] = useState<EvidenceDocumentRecord[]>([]);
  const [previewAuditLogs, setPreviewAuditLogs] = useState<DocumentAccessAuditEntry[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [currentPath, setCurrentPath] = useState<string[]>(['Home']);

  const [uploadCategory, setUploadCategory] = useState('Policy');
  const [uploadCriterion, setUploadCriterion] = useState('C1');
  const [selectedUploadFile, setSelectedUploadFile] = useState<File | null>(null);

  const filteredFiles = fileList.filter((file) => {
    const matchesSearch = file.name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesType = selectedType === 'all' || file.category?.toLowerCase() === selectedType.toLowerCase();

    let matchesQuick = true;
    if (quickFilter === 'verified') matchesQuick = file.status === 'verified';
    if (quickFilter === 'pending') matchesQuick = file.status === 'pending';
    if (quickFilter === 'recent') matchesQuick = file.modified.startsWith('2024') || file.modified.startsWith('2025');

    return matchesSearch && matchesType && matchesQuick;
  });

  const handleCreateFolder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) {
      toast({ title: "Validation Error", description: "Folder name is required.", variant: "destructive" });
      return;
    }

    const newFolder: DocumentItem = {
      id: `folder-${Date.now()}`,
      name: newFolderName.trim(),
      type: 'folder',
      modified: new Date().toISOString().split('T')[0],
      uploadedBy: 'NBA Program Coord',
      status: 'verified',
    };

    const updated = [newFolder, ...folderList];
    setFolderList(updated);
    saveStorageData('document_folders', updated);
    setNewFolderDialogOpen(false);
    setNewFolderName('');
    toast({
      title: "Folder Created",
      description: `Folder "${newFolder.name}" added to repository.`,
    });
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUploadFile) {
      toast({
        title: 'File Required',
        description: 'Select an authentic institutional document to upload to private storage.',
        variant: 'destructive',
      });
      return;
    }

    const validation = validateEvidenceFile({
      name: selectedUploadFile.name,
      size: selectedUploadFile.size,
      type: selectedUploadFile.type,
    });
    if (!validation.valid) {
      toast({
        title: 'File Validation Failed',
        description: validation.error,
        variant: 'destructive',
      });
      return;
    }

    setIsUploading(true);
    try {
      const critTag = uploadCriterion.toUpperCase() as NBACriterionCode;
      const created = await uploadEvidenceDocument({
        file: selectedUploadFile,
        title: selectedUploadFile.name,
        category: uploadCategory,
        academicYear: '2025-26',
        criteriaTags: [critTag],
        sourceModule: 'repository',
        uploadedBy: profile?.full_name || user?.email || 'Institutional Contributor',
        actorUserId: user?.id,
        actorRole: profile?.role,
        collegeId: profile?.college_id || undefined,
      });

      await refreshRepository();
      setUploadDialogOpen(false);
      setSelectedUploadFile(null);
      toast({
        title: 'Uploaded to Private Evidence Vault',
        description: `"${created.title}" stored securely (v${created.version_number}) and mapped to ${critTag}. Pending verification.`,
      });
    } catch (err: any) {
      toast({
        title: 'Private Upload Failed',
        description: err?.message || 'Unable to upload file to private Supabase Storage.',
        variant: 'destructive',
      });
    } finally {
      setIsUploading(false);
    }
  };

  const handleOpenPreview = async (doc: DocumentItem) => {
    setPreviewDoc(doc);
    setPreviewDialogOpen(true);
    setPreviewVersions([]);
    setPreviewAuditLogs([]);
    try {
      const [vers, logs] = await Promise.all([
        getDocumentVersions(doc.id, profile?.college_id || undefined),
        getDocumentAccessAuditLogs(doc.id, profile?.college_id || undefined, 15),
      ]);
      setPreviewVersions(vers);
      setPreviewAuditLogs(logs);
    } catch {
      // Non-fatal metadata preview
    }
  };

  const handleUploadNewVersion = async (doc: DocumentItem, file: File) => {
    const validation = validateEvidenceFile({ name: file.name, size: file.size, type: file.type });
    if (!validation.valid) {
      toast({ title: 'Validation Error', description: validation.error, variant: 'destructive' });
      return;
    }
    try {
      const next = await uploadEvidenceNewVersion({
        parentDocumentId: doc.id,
        file,
        uploadedBy: profile?.full_name || user?.email || 'Institutional Contributor',
        actorUserId: user?.id,
        actorRole: profile?.role,
        collegeId: profile?.college_id || undefined,
      });
      await refreshRepository();
      const [vers, logs] = await Promise.all([
        getDocumentVersions(next.id, profile?.college_id || undefined),
        getDocumentAccessAuditLogs(next.id, profile?.college_id || undefined, 15),
      ]);
      setPreviewVersions(vers);
      setPreviewAuditLogs(logs);
      toast({
        title: `Uploaded Version v${next.version_number}`,
        description: `"${next.file_name}" saved as the latest version.`,
      });
    } catch (err: any) {
      toast({
        title: 'Versioning Failed',
        description: err?.message || 'Unable to store new document version.',
        variant: 'destructive',
      });
    }
  };

  const handleDownloadFile = async (doc: DocumentItem, action: 'download' | 'preview' = 'download') => {
    try {
      const signed = await getSignedEvidenceDownloadUrl({
        documentId: doc.id,
        storagePath: doc.storagePath,
        documentTitle: doc.name,
        downloadFileName: doc.name,
        action,
        actorUserId: user?.id,
        actorName: profile?.full_name || user?.email || 'Authenticated User',
        actorRole: profile?.role,
        collegeId: profile?.college_id || undefined,
      });
      window.open(signed.signedUrl, '_blank', 'noopener,noreferrer');
      toast({
        title: action === 'download' ? 'Signed Download Ready' : 'Signed Preview Opened',
        description: `Time-limited URL (${Math.round(signed.expiresInSeconds / 60)} min TTL) issued and access logged.`,
      });
    } catch (err: any) {
      toast({
        title: 'Unable to Access File',
        description: err?.message || 'No stored private file found for this record.',
        variant: 'destructive',
      });
    }
  };

  const handleDeleteFile = async (id: string) => {
    try {
      await deleteEvidenceDocument({
        documentId: id,
        actorUserId: user?.id,
        actorName: profile?.full_name || user?.email || 'Authorized User',
        actorRole: profile?.role,
        collegeId: profile?.college_id || undefined,
      });
      await refreshRepository();
      toast({
        title: 'Document Removed',
        description: 'File and private storage object deleted and audit-logged.',
      });
    } catch (err: any) {
      toast({
        title: 'Delete Failed',
        description: err?.message || 'Unable to delete document.',
        variant: 'destructive',
      });
    }
  };

  const handleShareFile = async (doc: DocumentItem) => {
    try {
      const signed = await getSignedEvidenceDownloadUrl({
        documentId: doc.id,
        storagePath: doc.storagePath,
        documentTitle: doc.name,
        action: 'preview',
        expiresInSeconds: 600,
        actorUserId: user?.id,
        actorName: profile?.full_name || user?.email || 'Authenticated User',
        actorRole: profile?.role,
        collegeId: profile?.college_id || undefined,
      });
      if (navigator?.clipboard) {
        await navigator.clipboard.writeText(signed.signedUrl);
      }
      toast({
        title: 'Time-Limited Signed Link Copied',
        description: `Private 10-minute signed URL for "${doc.name}" copied and logged.`,
      });
    } catch (err: any) {
      toast({
        title: 'Signed Link Unavailable',
        description: err?.message || 'Upload a real file to generate a private signed URL.',
        variant: 'destructive',
      });
    }
  };

  const handleToggleVerify = async (id: string) => {
    const target = fileList.find((f) => f.id === id);
    const nextStatus = target?.status === 'verified' ? 'pending' : 'verified';
    try {
      await verifyEvidenceDocument({
        documentId: id,
        decision: nextStatus,
        verifierName: profile?.full_name || user?.email || 'Coordinator',
        verifierRole: profile?.role || 'faculty',
        verifierUserId: user?.id,
        collegeId: profile?.college_id || undefined,
      });
      await refreshRepository();
      toast({
        title: 'Verification Updated',
        description: `Document marked ${nextStatus.toUpperCase()} and recorded in audit trail.`,
      });
    } catch (err: any) {
      toast({
        title: 'Verification Denied',
        description: err?.message || 'Only authorized Coordinators, HODs, or Admins can verify evidence.',
        variant: 'destructive',
      });
    }
  };

  const totalVerified = fileList.filter(f => f.status === 'verified').length;
  const totalPending = fileList.filter(f => f.status === 'pending').length;
  const totalBytes = fileList.reduce((acc, f) => acc + (f.size || 0), 0);
  const storageQuotaBytes = 5 * 1024 * 1024 * 1024; // 5 GB institutional quota
  const storagePercent = totalBytes > 0 ? Math.min(Math.round((totalBytes / storageQuotaBytes) * 100), 100) : 0;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Document Repository</h1>
          <p className="text-muted-foreground">
            Evidence collection, organization, and management
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setUploadDialogOpen(true)}>
            <Upload className="mr-2 h-4 w-4" />
            Upload Files
          </Button>
          <Button onClick={() => setNewFolderDialogOpen(true)}>
            <Folder className="mr-2 h-4 w-4" />
            New Folder
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card className="hover:shadow-md transition-shadow">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Documents</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <File className="h-5 w-5 text-primary" />
              <div className="text-3xl font-bold">{fileList.length}</div>
            </div>
            <p className="text-xs text-muted-foreground mt-1">Accreditation Evidence Files</p>
          </CardContent>
        </Card>
        <Card className="hover:shadow-md transition-shadow">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Verified</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-success" />
              <div className="text-3xl font-bold text-success">{totalVerified}</div>
            </div>
            <p className="text-xs text-muted-foreground mt-1">Documents approved</p>
          </CardContent>
        </Card>
        <Card className="hover:shadow-md transition-shadow">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Pending Review</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-warning" />
              <div className="text-3xl font-bold text-warning">{totalPending}</div>
            </div>
            <p className="text-xs text-muted-foreground mt-1">Awaiting coordinator check</p>
          </CardContent>
        </Card>
        <Card className="hover:shadow-md transition-shadow">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Storage</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <HardDrive className="h-5 w-5 text-primary" />
              <div className="text-2xl font-bold">{formatBytes(totalBytes)}</div>
            </div>
            <Progress value={storagePercent} className="mt-2" />
            <p className="text-xs text-muted-foreground mt-1">{storagePercent}% of 5 GB allocated</p>
          </CardContent>
        </Card>
      </div>

      {/* Main Content */}
      <div className="grid gap-6 lg:grid-cols-4">
        {/* Sidebar */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="text-sm">Quick Access</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <Button
              variant={quickFilter === 'all' && selectedType === 'all' ? 'secondary' : 'ghost'}
              className="w-full justify-start"
              onClick={() => { setQuickFilter('all'); setSelectedType('all'); }}
            >
              <Folder className="mr-2 h-4 w-4" />All Documents
            </Button>
            <Button
              variant={quickFilter === 'recent' ? 'secondary' : 'ghost'}
              className="w-full justify-start"
              onClick={() => setQuickFilter('recent')}
            >
              <Clock className="mr-2 h-4 w-4" />Recent Files
            </Button>
            <Button
              variant={quickFilter === 'verified' ? 'secondary' : 'ghost'}
              className="w-full justify-start"
              onClick={() => setQuickFilter('verified')}
            >
              <CheckCircle2 className="mr-2 h-4 w-4 text-success" />Verified Only
            </Button>
            <Button
              variant={quickFilter === 'pending' ? 'secondary' : 'ghost'}
              className="w-full justify-start"
              onClick={() => setQuickFilter('pending')}
            >
              <AlertCircle className="mr-2 h-4 w-4 text-warning" />Pending Review
            </Button>
          </CardContent>
          <CardHeader className="pt-0">
            <CardTitle className="text-sm">Categories</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {['Policy', 'OBE', 'Curriculum', 'Faculty', 'Infrastructure', 'Placement'].map((cat) => (
              <Button
                key={cat}
                variant={selectedType.toLowerCase() === cat.toLowerCase() ? 'secondary' : 'ghost'}
                className="w-full justify-between"
                onClick={() => setSelectedType(selectedType.toLowerCase() === cat.toLowerCase() ? 'all' : cat)}
              >
                <span>{cat}</span>
                <Badge variant="secondary">
                  {fileList.filter(f => f.category?.toLowerCase() === cat.toLowerCase()).length}
                </Badge>
              </Button>
            ))}
          </CardContent>
        </Card>

        {/* Main File Browser */}
        <Card className="lg:col-span-3">
          <CardHeader>
            <div className="flex flex-col gap-4">
              {/* Breadcrumb */}
              <Breadcrumb>
                <BreadcrumbList>
                  {currentPath.map((path, index) => (
                    <div key={index} className="flex items-center">
                      {index > 0 && <BreadcrumbSeparator />}
                      <BreadcrumbItem>
                        <BreadcrumbLink href="#" onClick={() => setCurrentPath(currentPath.slice(0, index + 1))}>
                          {path}
                        </BreadcrumbLink>
                      </BreadcrumbItem>
                    </div>
                  ))}
                </BreadcrumbList>
              </Breadcrumb>

              {/* Toolbar */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search documents..."
                      className="pl-8 w-64"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </div>
                  <Select value={selectedType} onValueChange={setSelectedType}>
                    <SelectTrigger className="w-40">
                      <SelectValue placeholder="Category" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Categories</SelectItem>
                      <SelectItem value="Policy">Policy</SelectItem>
                      <SelectItem value="OBE">OBE</SelectItem>
                      <SelectItem value="Curriculum">Curriculum</SelectItem>
                      <SelectItem value="Faculty">Faculty</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant={viewMode === 'grid' ? 'secondary' : 'ghost'} size="icon" onClick={() => setViewMode('grid')}>
                    <Grid className="h-4 w-4" />
                  </Button>
                  <Button variant={viewMode === 'list' ? 'secondary' : 'ghost'} size="icon" onClick={() => setViewMode('list')}>
                    <List className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {/* Folders */}
            <div className="mb-4">
              <h3 className="text-sm font-medium mb-2 text-muted-foreground">Folders</h3>
              {folderList.length === 0 ? (
                <div className="p-4 border border-dashed rounded-lg text-center text-xs text-muted-foreground">
                  No evidence folders created yet. Click &quot;New Folder&quot; to organize criterion documents.
                </div>
              ) : viewMode === 'grid' ? (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {folderList.map((folder) => (
                    <div
                      key={folder.id}
                      className="flex items-center gap-3 rounded-lg border p-3 hover:bg-muted/50 cursor-pointer transition-colors"
                      onClick={() => setCurrentPath([...currentPath, folder.name])}
                    >
                      <FolderOpen className="h-8 w-8 text-warning" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{folder.name}</p>
                        <p className="text-xs text-muted-foreground">{folder.modified}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="space-y-1">
                  {folderList.map((folder) => (
                    <div
                      key={folder.id}
                      className="flex items-center gap-3 rounded-lg border p-2 hover:bg-muted/50 cursor-pointer transition-colors"
                      onClick={() => setCurrentPath([...currentPath, folder.name])}
                    >
                      <FolderOpen className="h-6 w-6 text-warning shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{folder.name}</p>
                      </div>
                      <span className="text-xs text-muted-foreground">{folder.modified}</span>
                      <Badge variant="secondary" className="shrink-0">{folder.uploadedBy}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Files */}
            <div>
              <h3 className="text-sm font-medium mb-2 text-muted-foreground">Files</h3>
              {filteredFiles.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center text-muted-foreground border-2 border-dashed rounded-lg p-6">
                  <FileText className="h-12 w-12 mb-3 text-muted-foreground/40" />
                  <h3 className="text-base font-semibold text-foreground mb-1">No Evidence Uploaded</h3>
                  <p className="text-sm max-w-md mb-5 text-muted-foreground">
                    No evidence uploaded for this criterion. Upload genuine institutional documents to begin.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <Button variant="default" onClick={() => setUploadDialogOpen(true)}>
                      <Upload className="mr-2 h-4 w-4" />
                      Upload Evidence File
                    </Button>
                    <Button variant="outline" asChild>
                      <Link href="/import?type=evidence">
                        <Upload className="mr-2 h-4 w-4" />
                        Import Evidence Metadata
                      </Link>
                    </Button>
                  </div>
                </div>
              ) : viewMode === 'grid' ? (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {filteredFiles.map((file) => (
                    <div
                      key={file.id}
                      className="rounded-lg border p-3 hover:bg-muted/50 cursor-pointer transition-colors"
                      onClick={() => {
                        setPreviewDoc(file);
                        setPreviewDialogOpen(true);
                      }}
                    >
                      <div className="flex items-center justify-between mb-2">
                        {getFileIcon(file.mimeType)}
                        <Badge
                          variant={file.status === 'verified' ? 'success' : 'warning'}
                          className="text-xs"
                        >
                          {file.status}
                        </Badge>
                      </div>
                      <p className="text-sm font-medium truncate">{file.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatBytes(file.size || 0)}
                      </p>
                      <div className="flex items-center gap-1 mt-2 flex-wrap">
                        {file.tags?.slice(0, 2).map((tag) => (
                          <Badge key={tag} variant="outline" className="text-xs">
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Criterion</TableHead>
                      <TableHead>Size</TableHead>
                      <TableHead>Modified</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredFiles.map((file) => (
                      <TableRow key={file.id} className="hover:bg-muted/50">
                        <TableCell>
                          <div className="flex items-center gap-2">
                            {getFileIcon(file.mimeType)}
                            <div>
                              <p className="font-medium">{file.name}</p>
                              <p className="text-xs text-muted-foreground">
                                v{file.version || 1} by {file.uploadedBy}
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{file.category}</Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary">{file.criterion}</Badge>
                        </TableCell>
                        <TableCell>{formatBytes(file.size || 0)}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {file.modified}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              file.status === 'verified'
                                ? 'success'
                                : file.status === 'pending'
                                ? 'warning'
                                : 'destructive'
                            }
                          >
                            {file.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon">
                                <MoreVertical className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => handleOpenPreview(file)}>
                                <Eye className="mr-2 h-4 w-4" />Preview & Versions
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handleDownloadFile(file)}>
                                <Download className="mr-2 h-4 w-4" />Download
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handleShareFile(file)}>
                                <Share2 className="mr-2 h-4 w-4" />Share Link
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handleToggleVerify(file.id)}>
                                <CheckCircle2 className="mr-2 h-4 w-4 text-success" />
                                {file.status === 'verified' ? 'Mark Pending' : 'Verify'}
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                className="text-destructive"
                                onClick={() => handleDeleteFile(file.id)}
                              >
                                <Trash2 className="mr-2 h-4 w-4" />Delete
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Upload Dialog */}
      <Dialog open={uploadDialogOpen} onOpenChange={setUploadDialogOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Upload Documents</DialogTitle>
            <DialogDescription>
              Upload evidence documents for NBA accreditation criteria
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUploadSubmit} className="space-y-4 py-2">
            <div className="flex items-center justify-center w-full">
              <label className="flex flex-col items-center justify-center w-full h-36 border-2 border-dashed rounded-lg cursor-pointer hover:bg-muted/50 transition-colors">
                <div className="flex flex-col items-center justify-center pt-5 pb-6">
                  <Upload className="w-8 h-8 mb-2 text-muted-foreground" />
                  <p className="mb-1 text-sm font-medium">
                    {selectedUploadFile ? selectedUploadFile.name : 'Click to select file or drag and drop'}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    PDF, DOCX, XLSX, CSV, PNG, JPG, ZIP up to 20MB (Private Storage)
                  </p>
                </div>
                <input
                  type="file"
                  className="hidden"
                  onChange={(e) => setSelectedUploadFile(e.target.files?.[0] || null)}
                />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Category</Label>
                <Select value={uploadCategory} onValueChange={setUploadCategory}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Policy">Policy</SelectItem>
                    <SelectItem value="OBE">OBE</SelectItem>
                    <SelectItem value="Curriculum">Curriculum</SelectItem>
                    <SelectItem value="Faculty">Faculty</SelectItem>
                    <SelectItem value="Infrastructure">Infrastructure</SelectItem>
                    <SelectItem value="Placement">Placement</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Criterion</Label>
                <Select value={uploadCriterion} onValueChange={setUploadCriterion}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[...Array(9)].map((_, i) => (
                      <SelectItem key={i} value={`C${i + 1}`}>
                        Criterion {i + 1} (C{i + 1})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => setUploadDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isUploading || !selectedUploadFile}>
                {isUploading ? 'Encrypting & Uploading...' : 'Upload to Private Vault'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* New Folder Dialog */}
      <Dialog open={newFolderDialogOpen} onOpenChange={setNewFolderDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Create New Folder</DialogTitle>
            <DialogDescription>Organize documents into categorized folders</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateFolder} className="space-y-4 py-2">
            <div className="space-y-1">
              <Label htmlFor="folder-name">Folder Name</Label>
              <Input
                id="folder-name"
                placeholder="e.g. Criterion 5 - Faculty Publications"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                required
              />
            </div>
            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => setNewFolderDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">
                Create Folder
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Preview Dialog */}
      <Dialog open={previewDialogOpen} onOpenChange={setPreviewDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-primary" />
              Document Preview
            </DialogTitle>
            <DialogDescription>Institutional evidence metadata and verification</DialogDescription>
          </DialogHeader>
          {previewDoc && (
            <div className="space-y-4 py-2">
              <div className="p-3 rounded-lg border bg-muted/40 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Document:</span>
                  <span className="font-semibold text-foreground truncate max-w-xs">{previewDoc.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Criterion:</span>
                  <Badge variant="outline">{previewDoc.criterion || 'General'}</Badge>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Category:</span>
                  <span>{previewDoc.category}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Uploaded By:</span>
                  <span>{previewDoc.uploadedBy}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Last Modified:</span>
                  <span>{previewDoc.modified}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Status:</span>
                  <Badge variant={previewDoc.status === 'verified' ? 'success' : 'warning'}>
                    {previewDoc.status.toUpperCase()}
                  </Badge>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Version:</span>
                  <span className="font-mono">v{previewDoc.version || 1}</span>
                </div>
                {previewDoc.checksumSha256 && (
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">SHA-256:</span>
                    <span className="font-mono text-[11px] truncate max-w-[200px]">{previewDoc.checksumSha256}</span>
                  </div>
                )}
              </div>

              <div className="space-y-1.5 border rounded-lg p-2.5 text-xs">
                <div className="flex items-center justify-between font-semibold">
                  <span>Document Versions ({previewVersions.length || 1})</span>
                  <label className="text-primary cursor-pointer hover:underline">
                    + Upload New Version
                    <input
                      type="file"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f && previewDoc) handleUploadNewVersion(previewDoc, f);
                      }}
                    />
                  </label>
                </div>
                {previewVersions.length > 0 && (
                  <div className="space-y-1 max-h-24 overflow-y-auto">
                    {previewVersions.map((ver) => (
                      <div key={ver.id} className="flex items-center justify-between text-[11px] border-t pt-1">
                        <span>
                          v{ver.version_number} — {ver.file_name}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-6 px-2 text-[11px]"
                          onClick={() =>
                            handleDownloadFile({
                              ...previewDoc,
                              id: ver.id,
                              storagePath: ver.storage_path,
                              name: ver.file_name,
                            })
                          }
                        >
                          Signed URL
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {previewAuditLogs.length > 0 && (
                <div className="space-y-1 border rounded-lg p-2.5 text-[11px] max-h-28 overflow-y-auto">
                  <div className="font-semibold text-xs mb-1">Recent Access Audit Trail</div>
                  {previewAuditLogs.slice(0, 6).map((entry) => (
                    <div key={entry.id} className="flex justify-between text-muted-foreground border-t pt-1">
                      <span className="capitalize">{entry.action.replace('_', ' ')} ({entry.actor_name || 'User'})</span>
                      <span>{new Date(entry.created_at).toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              )}

              <DialogFooter className="pt-2">
                <Button variant="outline" onClick={() => setPreviewDialogOpen(false)}>
                  Close
                </Button>
                <Button onClick={() => handleDownloadFile(previewDoc, 'download')}>
                  <Download className="mr-2 h-4 w-4" />
                  Signed Download
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
