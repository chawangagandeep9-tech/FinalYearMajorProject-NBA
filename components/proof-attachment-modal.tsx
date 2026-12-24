'use client';

import { useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { getStorageData, insertStorageRecord, deleteStorageRecord, updateStorageRecord } from '@/lib/storage';
import { registerCentralEvidence, deleteCentralEvidenceItem } from '@/lib/evidence-repository';
import { NBACriterionCode } from '@/lib/faculty-types';
import { useToast } from '@/hooks/use-toast';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  FileText,
  Upload,
  Paperclip,
  CheckCircle2,
  Clock,
  Trash2,
  Download,
  Eye,
  ShieldCheck,
  Plus,
} from 'lucide-react';

export interface ProofRecord {
  id: string;
  referenceId: string; // Course ID, Faculty ID, Project ID, etc.
  criterionNo: number;
  tableReference?: string;
  title: string;
  documentType: string;
  description?: string;
  fileName: string;
  fileSizeKb: number;
  fileUrl?: string;
  uploadedBy: string;
  uploaderRole: string;
  uploadedAt: string;
  verified: boolean;
  verifiedBy?: string;
  verifiedAt?: string;
  auditNotes?: string;
}

interface ProofAttachmentModalProps {
  referenceId: string;
  criterionNo: number;
  tableReference?: string;
  recordTitle: string;
  trigger?: React.ReactNode;
}

export function ProofAttachmentModal({
  referenceId,
  criterionNo,
  tableReference,
  recordTitle,
  trigger,
}: ProofAttachmentModalProps) {
  const { profile, hasPermission } = useAuth();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);

  const [proofs, setProofs] = useState<ProofRecord[]>(() => {
    const all = getStorageData<ProofRecord>('proof_documents', []);
    return all.filter((p) => p.referenceId === referenceId);
  });

  const [newTitle, setNewTitle] = useState('');
  const [docType, setDocType] = useState('Sanction Letter');
  const [description, setDescription] = useState('');
  const [mockFileName, setMockFileName] = useState('');
  const [isUploading, setIsUploading] = useState(false);

  const refreshProofs = () => {
    const all = getStorageData<ProofRecord>('proof_documents', []);
    setProofs(all.filter((p) => p.referenceId === referenceId));
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setMockFileName(file.name);
      if (!newTitle) {
        setNewTitle(file.name.replace(/\.[^/.]+$/, ''));
      }
    }
  };

  const handleAddProof = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !mockFileName) {
      toast({
        title: 'Validation Error',
        description: 'Please provide document title and select a file to attach.',
        variant: 'destructive',
      });
      return;
    }

    setIsUploading(true);
    setTimeout(() => {
      const record: ProofRecord = {
        id: `proof_${Date.now()}`,
        referenceId,
        criterionNo,
        tableReference: tableReference || `Criterion ${criterionNo}`,
        title: newTitle.trim(),
        documentType: docType,
        description: description.trim() || undefined,
        fileName: mockFileName,
        fileSizeKb: Math.floor(Math.random() * 800) + 120,
        fileUrl: `#mock-file-view-${Date.now()}`,
        uploadedBy: profile?.full_name || 'Faculty Member',
        uploaderRole: profile?.role || 'faculty',
        uploadedAt: new Date().toISOString(),
        verified: false,
      };

      insertStorageRecord('proof_documents', record);
      const critCode = (`C${Math.min(9, Math.max(1, Number(criterionNo || 1)))}`) as NBACriterionCode;
      registerCentralEvidence({
        title: record.title,
        file_name: record.fileName,
        file_url: record.fileUrl,
        mime_type: 'application/pdf',
        file_size_bytes: record.fileSizeKb * 1024,
        source_module: 'repository',
        source_record_id: referenceId,
        academic_year: '2025-26',
        criteria_tags: [critCode],
        table_reference: record.tableReference,
        uploaded_by: record.uploadedBy,
      }).catch(() => {});
      refreshProofs();
      setIsUploading(false);
      setNewTitle('');
      setDescription('');
      setMockFileName('');

      toast({
        title: 'Proof Document Attached',
        description: `"${record.title}" is saved and linked to ${recordTitle}.`,
      });
    }, 400);
  };

  const handleDelete = (id: string) => {
    deleteStorageRecord('proof_documents', id);
    deleteCentralEvidenceItem(id).catch(() => {});
    refreshProofs();
    toast({
      title: 'Attachment Removed',
      description: 'Document proof record has been deleted.',
    });
  };

  const handleVerify = (id: string, currentStatus: boolean) => {
    const verified = !currentStatus;
    updateStorageRecord<ProofRecord>('proof_documents', id, {
      verified,
      verifiedBy: verified ? profile?.full_name : undefined,
      verifiedAt: verified ? new Date().toISOString() : undefined,
    });
    refreshProofs();
    toast({
      title: verified ? 'Document Verified' : 'Verification Revoked',
      description: verified
        ? `Auditor verification timestamped by ${profile?.full_name || 'Auditor'}.`
        : 'Status set back to pending review.',
    });
  };

  const canVerify =
    profile?.role === 'super_admin' ||
    profile?.role === 'auditor' ||
    profile?.role === 'nba_coordinator';

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button variant="outline" size="sm" className="h-8 gap-1 text-xs">
            <Paperclip className="h-3.5 w-3.5 text-muted-foreground" />
            Proofs ({proofs.length})
          </Button>
        )}
      </DialogTrigger>

      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-xs bg-primary/10 text-primary">
              Criterion {criterionNo}
            </Badge>
            {tableReference && (
              <Badge variant="secondary" className="text-xs">
                {tableReference}
              </Badge>
            )}
          </div>
          <DialogTitle className="text-lg">Supporting Proof Attachments</DialogTitle>
          <DialogDescription>
            Attach formal verification documents, sanction letters, bills, or rubrics for:{' '}
            <span className="font-semibold text-foreground">{recordTitle}</span>
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 my-2">
          {/* List of existing attachments */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground uppercase tracking-wide">
              <span>Attached Documents ({proofs.length})</span>
              <span>Audit Status</span>
            </div>

            {proofs.length === 0 ? (
              <div className="border border-dashed rounded-lg p-6 text-center text-muted-foreground text-sm">
                <FileText className="h-8 w-8 mx-auto mb-2 opacity-50" />
                No proof documents attached yet. Upload certificates, letters, or bills below.
              </div>
            ) : (
              <div className="space-y-2">
                {proofs.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between p-3 rounded-lg border bg-card/60 hover:bg-card transition-colors text-sm"
                  >
                    <div className="flex items-start gap-3">
                      <div className="p-2 rounded bg-primary/10 text-primary mt-0.5">
                        <FileText className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="font-medium text-foreground flex items-center gap-2">
                          {p.title}
                          <Badge variant="outline" className="text-[10px] py-0">
                            {p.documentType}
                          </Badge>
                        </div>
                        <div className="text-xs text-muted-foreground flex items-center gap-2 mt-0.5">
                          <span>{p.fileName}</span>
                          <span>•</span>
                          <span>{p.fileSizeKb} KB</span>
                          <span>•</span>
                          <span>By {p.uploadedBy}</span>
                        </div>
                        {p.description && (
                          <p className="text-xs text-muted-foreground mt-1 italic">
                            {p.description}
                          </p>
                        )}
                        {p.verified && p.verifiedBy && (
                          <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1 mt-1">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            Verified by {p.verifiedBy}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {p.verified ? (
                        <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 text-xs">
                          <CheckCircle2 className="h-3 w-3 mr-1" />
                          Verified
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="text-xs text-amber-700 dark:text-amber-400 bg-amber-500/15 border-amber-500/30">
                          <Clock className="h-3 w-3 mr-1" />
                          Pending Audit
                        </Badge>
                      )}

                      {canVerify && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 text-xs"
                          onClick={() => handleVerify(p.id, p.verified)}
                        >
                          {p.verified ? 'Revoke' : 'Verify'}
                        </Button>
                      )}

                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 text-xs text-destructive hover:text-destructive"
                        onClick={() => handleDelete(p.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Form to attach new proof */}
          <form onSubmit={handleAddProof} className="border rounded-lg p-4 bg-muted/20 space-y-3">
            <div className="text-xs font-semibold text-foreground uppercase tracking-wide flex items-center gap-1.5">
              <Plus className="h-3.5 w-3.5 text-primary" />
              Attach New Supporting Evidence
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="proof-title" className="text-xs">Document Title *</Label>
                <Input
                  id="proof-title"
                  placeholder="e.g. DST Sanction Order Ref 2024"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="h-8 text-xs"
                  required
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="proof-type" className="text-xs">Evidence Category</Label>
                <Select value={docType} onValueChange={setDocType}>
                  <SelectTrigger id="proof-type" className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Sanction Letter">Sanction Letter / Grant Order</SelectItem>
                    <SelectItem value="Syllabus & Curriculum">Syllabus & BOS Minutes</SelectItem>
                    <SelectItem value="Rubrics & Assessments">Assessment Rubrics</SelectItem>
                    <SelectItem value="FDP Certificate">FDP / STTP Certificate</SelectItem>
                    <SelectItem value="Financial Bill">Purchase Order / Utilization Bill</SelectItem>
                    <SelectItem value="Patent Filing">Patent Filing / Grant Certificate</SelectItem>
                    <SelectItem value="Placement Offer">Placement Offer / Higher Studies</SelectItem>
                    <SelectItem value="Audit Report">Internal / External Audit Report</SelectItem>
                    <SelectItem value="Other">Other Supporting Document</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="proof-desc" className="text-xs">Remarks / Compliance Context</Label>
              <Input
                id="proof-desc"
                placeholder="Optional notes for NBA evaluation committee"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="h-8 text-xs"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="proof-file" className="text-xs">Select Document (PDF, Image, Excel) *</Label>
              <div className="flex items-center gap-2">
                <Input
                  id="proof-file"
                  type="file"
                  onChange={handleFileUpload}
                  className="h-8 text-xs"
                  accept=".pdf,.png,.jpg,.jpeg,.xlsx,.xls,.docx"
                />
                <Button
                  type="submit"
                  size="sm"
                  disabled={isUploading || !mockFileName}
                  className="h-8 gap-1 text-xs px-3"
                >
                  <Upload className="h-3 w-3" />
                  {isUploading ? 'Uploading...' : 'Upload & Attach'}
                </Button>
              </div>
              {mockFileName && (
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Selected file: <span className="font-mono text-foreground">{mockFileName}</span>
                </p>
              )}
            </div>
          </form>
        </div>

        <DialogFooter>
          <Button variant="outline" size="sm" onClick={() => setOpen(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
