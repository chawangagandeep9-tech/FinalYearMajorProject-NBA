// @ts-nocheck
'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/hooks/use-toast';
import {
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Download,
  ArrowRight,
  ArrowLeft,
  RefreshCw,
  Database,
  History,
  FileCheck,
  Building,
  Users,
  GraduationCap,
  BookOpen,
  Award,
  FlaskConical,
  Layers,
  HelpCircle,
  Eye,
} from 'lucide-react';
import {
  IMPORT_SCHEMAS,
  parseUploadedFile,
  suggestColumnMapping,
  validateDatasetAgainstDatabase,
  saveImportDraft,
  clearImportDraft,
  commitImport,
  generateTemplateFile,
  type CommitImportReceipt,
  type EntityImportSchema,
  type ValidatedRow,
  type ValidationResult,
} from '@/lib/dataset-importer';
import { getImportAuditLogs, isSupabaseConfigured, purgeDemoData } from '@/lib/storage';
import { useAuth } from '@/lib/auth-context';
import { supabase } from '@/lib/supabase';

export function ImportContent() {
  const { toast } = useToast();
  const { profile, user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Stepper state: 1 = Select & Upload, 2 = Map Columns, 3 = Validate & Preview, 4 = Result
  const [step, setStep] = useState<number>(1);
  const [selectedEntityId, setSelectedEntityId] = useState<string>('faculty');
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [parsedHeaders, setParsedHeaders] = useState<string[]>([]);
  const [parsedRows, setParsedRows] = useState<Record<string, any>[]>([]);
  const [columnMapping, setColumnMapping] = useState<Record<string, string>>({});
  const [validationResult, setValidationResult] = useState<ValidationResult | null>(null);
  const [conflictResolution, setConflictResolution] = useState<'skip' | 'update'>('skip');
  const [isValidating, setIsValidating] = useState<boolean>(false);
  const [isCommitting, setIsCommitting] = useState<boolean>(false);
  const [importReceipt, setImportReceipt] = useState<CommitImportReceipt | null>(null);
  const [activeTab, setActiveTab] = useState<'import' | 'history'>('import');
  const [filterValidOnly, setFilterValidOnly] = useState<'all' | 'valid' | 'invalid'>('all');
  const [dbAuditLogs, setDbAuditLogs] = useState<any[]>([]);

  const currentSchema: EntityImportSchema = IMPORT_SCHEMAS[selectedEntityId] || IMPORT_SCHEMAS.faculty;
  const auditLogs = dbAuditLogs.length > 0 ? dbAuditLogs : getImportAuditLogs();

  useEffect(() => {
    if (!isSupabaseConfigured() || !profile?.college_id) return;
    supabase
      .from('dataset_import_logs')
      .select('*')
      .eq('college_id', profile.college_id)
      .order('created_at', { ascending: false })
      .limit(50)
      .then(({ data }) => {
        if (data && data.length > 0) {
          setDbAuditLogs(
            data.map((row: any) => ({
              id: row.id,
              entityType: row.entity_type,
              fileName: row.file_name,
              fileFormat: row.file_format,
              totalRows: row.total_rows,
              importedRows: row.imported_rows,
              skippedRows: row.skipped_rows,
              errorCount: row.error_count,
              errorDetails: row.error_details,
              importedBy: row.imported_by || 'Authenticated User',
              timestamp: row.created_at,
              status: row.error_count === 0 ? 'success' : row.imported_rows > 0 ? 'partial' : 'failed',
            }))
          );
        }
      });
  }, [profile?.college_id, importReceipt]);

  // Handle template download
  const handleDownloadTemplate = (format: 'csv' | 'xlsx') => {
    try {
      const blob = generateTemplateFile(currentSchema, format);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${currentSchema.id}_import_template.${format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast({
        title: 'Template Downloaded',
        description: `Blank official template for ${currentSchema.title} ready for your institutional data.`,
      });
    } catch (err) {
      toast({
        title: 'Download Failed',
        description: 'Could not generate template file.',
        variant: 'destructive',
      });
    }
  };

  // Handle file selection
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploadedFile(file);
      const parsed = await parseUploadedFile(file);
      setParsedHeaders(parsed.headers);
      setParsedRows(parsed.rows);

      // Auto-suggest column mappings
      const suggested = suggestColumnMapping(parsed.headers, currentSchema);
      setColumnMapping(suggested);

      setStep(2);
      toast({
        title: 'File Parsed Successfully',
        description: `Detected ${parsed.rows.length} rows and ${parsed.headers.length} columns in ${file.name}.`,
      });
    } catch (err: any) {
      toast({
        title: 'Failed to Parse File',
        description: err.message || 'Please upload a valid CSV or Excel file.',
        variant: 'destructive',
      });
    }
  };

  // Run live database validation + duplicate detection and advance to Step 3
  const handleProceedToValidation = async () => {
    const requiredUnmapped = currentSchema.fields.filter(
      (f) => f.required && !columnMapping[f.key]
    );

    if (requiredUnmapped.length > 0) {
      toast({
        title: 'Mandatory Fields Missing',
        description: `Please map the required field(s): ${requiredUnmapped.map((f) => f.label).join(', ')}`,
        variant: 'destructive',
      });
      return;
    }

    setIsValidating(true);
    try {
      saveImportDraft(
        {
          entityId: currentSchema.id,
          fileName: uploadedFile?.name || 'dataset.xlsx',
          columnMapping,
          conflictResolution,
        },
        profile?.college_id || undefined
      );

      const res = await validateDatasetAgainstDatabase(
        parsedRows,
        columnMapping,
        currentSchema,
        profile?.college_id || undefined
      );
      if (res.dbLookupWarning) {
        toast({
          title: 'Database Duplicate Check Warning',
          description: res.dbLookupWarning,
          variant: 'destructive',
        });
      }
      setValidationResult(res);
      setStep(3);
    } finally {
      setIsValidating(false);
    }
  };

  // Download error report
  const handleDownloadErrorReport = () => {
    if (!validationResult || validationResult.invalidRows.length === 0) return;

    const errorRows = validationResult.invalidRows.map((r) => ({
      'Row Number': r.rowNumber,
      'Errors': r.errors.map((e) => `${e.field}: ${e.message}`).join('; '),
      ...r.data,
    }));

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [
        Object.keys(errorRows[0]).join(','),
        ...errorRows.map((row) =>
          Object.values(row)
            .map((v) => `"${String(v).replace(/"/g, '""')}"`)
            .join(',')
        ),
      ].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `${currentSchema.id}_import_errors.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Commit valid records
  const handleConfirmImport = async () => {
    if (!validationResult || validationResult.validRows.length === 0) {
      toast({
        title: 'No Valid Records',
        description: 'No valid rows are available to import. Please correct errors and try again.',
        variant: 'destructive',
      });
      return;
    }

    setIsCommitting(true);
    try {
      const allRowsToProcess = [...validationResult.validRows, ...validationResult.invalidRows].sort(
        (a, b) => a.rowNumber - b.rowNumber
      );

      const receipt = await commitImport(allRowsToProcess, currentSchema, conflictResolution, {
        fileName: uploadedFile?.name || 'dataset.xlsx',
        fileFormat: uploadedFile?.name.split('.').pop() || 'xlsx',
        importedBy: profile?.full_name || user?.email || 'Authenticated User',
        importedByUserId: user?.id,
        collegeId: profile?.college_id || undefined,
        institutionName: profile?.college_name || undefined,
      });

      setImportReceipt(receipt);
      setStep(4);

      if (receipt.status === 'failed' || !receipt.databaseConfirmed) {
        toast({
          title: 'Database Import Failed',
          description:
            receipt.errorDetails?.[0]?.message ||
            'PostgreSQL rejected the import. Review error details below; no fake local records were saved.',
          variant: 'destructive',
        });
      } else if (receipt.status === 'partial') {
        toast({
          title: 'Import Completed With Warnings',
          description: `Saved ${receipt.importedRows} record(s) to PostgreSQL (${receipt.errorCount} error/skipped notice).`,
          variant: 'destructive',
        });
      } else {
        toast({
          title: 'Database Import Confirmed',
          description: `Saved ${receipt.importedRows} record(s) to PostgreSQL and refreshed ${receipt.refreshedCriteria?.length || 0} NBA criteria.`,
        });
      }
    } catch (err: any) {
      toast({
        title: 'Import Failed',
        description: err.message || 'Error writing records to database.',
        variant: 'destructive',
      });
    } finally {
      setIsCommitting(false);
    }
  };

  // Reset workflow
  const handleReset = () => {
    clearImportDraft(currentSchema.id, profile?.college_id || undefined);
    setStep(1);
    setUploadedFile(null);
    setParsedHeaders([]);
    setParsedRows([]);
    setColumnMapping({});
    setValidationResult(null);
    setImportReceipt(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Institutional Dataset Import
            </h1>
            <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/30">
              Real Data Only
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Import authentic Excel, CSV, or JSON datasets from your institution with automated column mapping,
            row-level validation, duplicate detection, and audit logging.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              const res = purgeDemoData(true);
              toast({
                title: 'Demo Cache Purged',
                description: `Cleared ${res.count} synthetic demo keys from storage. Workspace is authentic.`,
              });
            }}
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            Purge Demo Cache
          </Button>
          <Link href="/onboarding">
            <Button variant="default" size="sm">
              <Layers className="h-4 w-4 mr-2" />
              Onboarding Checklist
            </Button>
          </Link>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={(v: any) => setActiveTab(v)}>
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="import" className="flex items-center gap-2">
            <Upload className="h-4 w-4" />
            Import Real Datasets
          </TabsTrigger>
          <TabsTrigger value="history" className="flex items-center gap-2">
            <History className="h-4 w-4" />
            Import History & Audit ({auditLogs.length})
          </TabsTrigger>
        </TabsList>

        {/* ─── IMPORT WORKFLOW TAB ───────────────────────────────────────── */}
        <TabsContent value="import" className="space-y-6 pt-4">
          {/* Stepper Indicator */}
          <div className="grid grid-cols-4 gap-2 text-center text-xs font-medium">
            <div
              className={`p-2.5 rounded-lg border transition-all ${
                step === 1 ? 'border-primary bg-primary/10 text-primary font-semibold' : 'border-border bg-card text-muted-foreground'
              }`}
            >
              1. Select & Upload File
            </div>
            <div
              className={`p-2.5 rounded-lg border transition-all ${
                step === 2 ? 'border-primary bg-primary/10 text-primary font-semibold' : 'border-border bg-card text-muted-foreground'
              }`}
            >
              2. Map Columns
            </div>
            <div
              className={`p-2.5 rounded-lg border transition-all ${
                step === 3 ? 'border-primary bg-primary/10 text-primary font-semibold' : 'border-border bg-card text-muted-foreground'
              }`}
            >
              3. Validate & Preview
            </div>
            <div
              className={`p-2.5 rounded-lg border transition-all ${
                step === 4 ? 'border-emerald-500 bg-emerald-500/10 text-emerald-600 font-semibold' : 'border-border bg-card text-muted-foreground'
              }`}
            >
              4. Complete & Audit
            </div>
          </div>

          {/* STEP 1: Select Entity & Upload File */}
          {step === 1 && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Left Column: Choose Entity */}
              <Card className="lg:col-span-1 shadow-sm">
                <CardHeader>
                  <CardTitle className="text-base">1. Choose Institutional Entity</CardTitle>
                  <CardDescription>Select the dataset module you wish to populate</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {Object.values(IMPORT_SCHEMAS).map((s) => (
                    <button
                      key={s.id}
                      onClick={() => setSelectedEntityId(s.id)}
                      className={`w-full text-left p-3 rounded-lg border text-sm transition-all flex items-start justify-between ${
                        selectedEntityId === s.id
                          ? 'border-primary bg-primary/5 ring-1 ring-primary'
                          : 'border-border hover:bg-muted/50'
                      }`}
                    >
                      <div>
                        <div className="font-medium text-foreground">{s.title}</div>
                        <div className="text-xs text-muted-foreground line-clamp-1">{s.description}</div>
                      </div>
                      <Badge variant="secondary" className="text-[10px] uppercase ml-2">
                        {s.fields.filter((f) => f.required).length} req.
                      </Badge>
                    </button>
                  ))}
                </CardContent>
              </Card>

              {/* Right Column: Upload Area & Templates */}
              <Card className="lg:col-span-2 shadow-sm">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-base">Upload {currentSchema.title} File</CardTitle>
                      <CardDescription>{currentSchema.description}</CardDescription>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" onClick={() => handleDownloadTemplate('csv')}>
                        <Download className="h-3.5 w-3.5 mr-1.5" />
                        CSV Template
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => handleDownloadTemplate('xlsx')}>
                        <Download className="h-3.5 w-3.5 mr-1.5" />
                        Excel Template
                      </Button>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-6">
                  {/* File Upload Drop Area */}
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="border-2 border-dashed border-border hover:border-primary/60 rounded-xl p-8 text-center cursor-pointer transition-all hover:bg-muted/30 flex flex-col items-center justify-center gap-3"
                  >
                    <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                      <FileSpreadsheet className="h-6 w-6" />
                    </div>
                    <div>
                      <div className="font-medium text-foreground text-sm">
                        Select your institution&apos;s CSV, XLS, or XLSX file
                      </div>
                      <div className="text-xs text-muted-foreground mt-1">
                        Files are parsed locally and verified against mandatory schemas before database persistence.
                      </div>
                    </div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".csv, .xlsx, .xls, .json"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                    <Button variant="secondary" size="sm" type="button">
                      Browse Files
                    </Button>
                  </div>

                  {/* Schema Requirements */}
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                      Expected Columns for {currentSchema.title}
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {currentSchema.fields.map((f) => (
                        <div key={f.key} className="p-2 rounded border bg-card text-xs flex flex-col justify-between">
                          <div className="flex items-center justify-between">
                            <span className="font-mono font-medium text-foreground">{f.key}</span>
                            {f.required ? (
                              <Badge variant="destructive" className="text-[9px] px-1 py-0 h-4">
                                Required
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="text-[9px] px-1 py-0 h-4 text-muted-foreground">
                                Optional
                              </Badge>
                            )}
                          </div>
                          <span className="text-[11px] text-muted-foreground mt-1 truncate">{f.label}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* STEP 2: Map Columns */}
          {step === 2 && (
            <Card className="shadow-sm">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-base">Match Uploaded Columns</CardTitle>
                    <CardDescription>
                      File: <span className="font-semibold text-foreground">{uploadedFile?.name}</span> ({parsedRows.length} rows detected)
                    </CardDescription>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => setStep(1)}>
                    <ArrowLeft className="h-4 w-4 mr-1.5" />
                    Choose Different File
                  </Button>
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                <Alert className="bg-blue-500/10 border-blue-500/20 text-blue-700 dark:text-blue-300">
                  <HelpCircle className="h-4 w-4" />
                  <AlertTitle className="text-xs font-semibold">Automatic Matching Applied</AlertTitle>
                  <AlertDescription className="text-xs">
                    We automatically matched columns where headers resemble schema names. Review and adjust any unmapped fields below.
                  </AlertDescription>
                </Alert>

                <div className="border rounded-lg overflow-hidden">
                  <Table>
                    <TableHeader className="bg-muted/40">
                      <TableRow>
                        <TableHead className="w-1/3">Target Database Field</TableHead>
                        <TableHead className="w-1/4">Field Requirement</TableHead>
                        <TableHead className="w-5/12">Uploaded File Column</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {currentSchema.fields.map((field) => {
                        const currentMapped = columnMapping[field.key] || '';
                        return (
                          <TableRow key={field.key}>
                            <TableCell>
                              <div className="font-medium text-sm text-foreground">{field.label}</div>
                              <div className="text-xs text-muted-foreground font-mono">{field.key} ({field.type})</div>
                            </TableCell>
                            <TableCell>
                              {field.required ? (
                                <Badge variant="destructive" className="text-xs">
                                  Mandatory
                                </Badge>
                              ) : (
                                <Badge variant="secondary" className="text-xs">
                                  Optional
                                </Badge>
                              )}
                            </TableCell>
                            <TableCell>
                              <Select
                                value={currentMapped}
                                onValueChange={(val) => {
                                  setColumnMapping((prev) => ({
                                    ...prev,
                                    [field.key]: val === '__unmapped__' ? '' : val,
                                  }));
                                }}
                              >
                                <SelectTrigger className="w-full">
                                  <SelectValue placeholder="Select column..." />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="__unmapped__">-- Not Mapped (Ignore) --</SelectItem>
                                  {parsedHeaders.map((header) => (
                                    <SelectItem key={header} value={header}>
                                      {header}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>

              <CardFooter className="flex justify-between border-t pt-4">
                <Button variant="outline" onClick={() => setStep(1)}>
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Back
                </Button>
                <Button onClick={handleProceedToValidation}>
                  Validate & Preview Records
                  <ArrowRight className="h-4 w-4 ml-2" />
                </Button>
              </CardFooter>
            </Card>
          )}

          {/* STEP 3: Validate & Preview */}
          {step === 3 && validationResult && (
            <Card className="shadow-sm space-y-4">
              <CardHeader>
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <CardTitle className="text-base">Pre-Import Inspection & Validation</CardTitle>
                    <CardDescription>
                      Review row-level results before committing records to the authoritative database.
                    </CardDescription>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" onClick={() => setStep(2)}>
                      <ArrowLeft className="h-4 w-4 mr-1.5" />
                      Adjust Mapping
                    </Button>
                    {validationResult.invalidRows.length > 0 && (
                      <Button variant="destructive" size="sm" onClick={handleDownloadErrorReport}>
                        <Download className="h-4 w-4 mr-1.5" />
                        Download Error Report ({validationResult.invalidRows.length})
                      </Button>
                    )}
                  </div>
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                {/* Metric Summary Cards */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="p-3 rounded-lg border bg-card">
                    <div className="text-xs text-muted-foreground font-medium">Total Rows</div>
                    <div className="text-xl font-bold text-foreground mt-1">{validationResult.totalRows}</div>
                  </div>
                  <div className="p-3 rounded-lg border bg-emerald-500/10 border-emerald-500/30">
                    <div className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">Valid Ready to Save</div>
                    <div className="text-xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                      {validationResult.validRows.length}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg border bg-destructive/10 border-destructive/30">
                    <div className="text-xs text-destructive font-medium">Rows with Errors</div>
                    <div className="text-xl font-bold text-destructive mt-1">
                      {validationResult.invalidRows.length}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg border bg-amber-500/10 border-amber-500/30">
                    <div className="text-xs text-amber-600 dark:text-amber-400 font-medium">Existing Duplicates</div>
                    <div className="text-xl font-bold text-amber-600 dark:text-amber-400 mt-1">
                      {validationResult.duplicateCount}
                    </div>
                  </div>
                </div>

                {/* Filter and Conflict Resolution */}
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3 bg-muted/40 rounded-lg border">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-muted-foreground">Filter Table:</span>
                    <Button
                      variant={filterValidOnly === 'all' ? 'default' : 'outline'}
                      size="sm"
                      className="h-7 text-xs"
                      onClick={() => setFilterValidOnly('all')}
                    >
                      All ({validationResult.totalRows})
                    </Button>
                    <Button
                      variant={filterValidOnly === 'valid' ? 'default' : 'outline'}
                      size="sm"
                      className="h-7 text-xs"
                      onClick={() => setFilterValidOnly('valid')}
                    >
                      Valid ({validationResult.validRows.length})
                    </Button>
                    <Button
                      variant={filterValidOnly === 'invalid' ? 'default' : 'outline'}
                      size="sm"
                      className="h-7 text-xs"
                      onClick={() => setFilterValidOnly('invalid')}
                    >
                      Errors ({validationResult.invalidRows.length})
                    </Button>
                  </div>

                  <div className="flex items-center gap-2">
                    <Label htmlFor="conflict-select" className="text-xs font-medium">
                      If record already exists:
                    </Label>
                    <Select value={conflictResolution} onValueChange={(v: any) => setConflictResolution(v)}>
                      <SelectTrigger id="conflict-select" className="h-8 w-44 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="skip">Skip (Keep existing)</SelectItem>
                        <SelectItem value="update">Update (Overwrite with file)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Preview Table */}
                <div className="border rounded-lg overflow-hidden">
                  <ScrollArea className="h-96">
                    <Table>
                      <TableHeader className="bg-muted/40 sticky top-0 z-10">
                        <TableRow>
                          <TableHead className="w-16">Row</TableHead>
                          <TableHead className="w-24">Status</TableHead>
                          {currentSchema.fields.map((f) => (
                            <TableHead key={f.key} className="min-w-[120px]">
                              {f.label}
                            </TableHead>
                          ))}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {[...validationResult.validRows, ...validationResult.invalidRows]
                          .sort((a, b) => a.rowNumber - b.rowNumber)
                          .filter((r) => {
                            if (filterValidOnly === 'valid') return r.isValid;
                            if (filterValidOnly === 'invalid') return !r.isValid;
                            return true;
                          })
                          .slice(0, 100)
                          .map((row) => (
                            <TableRow key={row.rowNumber} className={!row.isValid ? 'bg-destructive/5' : ''}>
                              <TableCell className="font-mono text-xs">{row.rowNumber}</TableCell>
                              <TableCell>
                                {row.isValid ? (
                                  <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/30 text-[10px]">
                                    Valid
                                  </Badge>
                                ) : (
                                  <Badge variant="destructive" className="text-[10px]">
                                    Error ({row.errors.length})
                                  </Badge>
                                )}
                              </TableCell>
                              {currentSchema.fields.map((f) => {
                                const val = row.data[f.key];
                                const hasError = row.errors.some((e) => e.field.includes(f.key));
                                return (
                                  <TableCell key={f.key} className={`text-xs ${hasError ? 'text-destructive font-semibold' : ''}`}>
                                    {val !== null && val !== undefined ? String(val) : <span className="text-muted-foreground italic">-</span>}
                                    {hasError && (
                                      <div className="text-[10px] text-destructive mt-0.5">
                                        {row.errors.find((e) => e.field.includes(f.key))?.message}
                                      </div>
                                    )}
                                  </TableCell>
                                );
                              })}
                            </TableRow>
                          ))}
                      </TableBody>
                    </Table>
                  </ScrollArea>
                </div>
              </CardContent>

              <CardFooter className="flex justify-between border-t pt-4">
                <Button variant="outline" onClick={() => setStep(2)}>
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Back to Mapping
                </Button>
                <Button
                  onClick={handleConfirmImport}
                  disabled={isCommitting || validationResult.validRows.length === 0}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  {isCommitting ? (
                    <>
                      <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                      Persisting to Database...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4 mr-2" />
                      Confirm & Import {validationResult.validRows.length} Valid Records
                    </>
                  )}
                </Button>
              </CardFooter>
            </Card>
          )}

          {/* STEP 4: Import Complete Receipt */}
          {step === 4 && importReceipt && (
            <Card className="shadow-sm text-center py-8">
              <CardContent className="space-y-4 max-w-xl mx-auto">
                {importReceipt.status === 'failed' || !importReceipt.databaseConfirmed ? (
                  <>
                    <div className="h-16 w-16 rounded-full bg-destructive/15 text-destructive flex items-center justify-center mx-auto">
                      <XCircle className="h-8 w-8" />
                    </div>
                    <div>
                      <h2 className="text-xl font-bold text-destructive">PostgreSQL Import Failed</h2>
                      <p className="text-sm text-muted-foreground mt-1">
                        The database transaction did not confirm this import. No synthetic or cached local fallback records were committed.
                      </p>
                    </div>
                  </>
                ) : (
                  <>
                    <div className={`h-16 w-16 rounded-full flex items-center justify-center mx-auto ${importReceipt.status === 'partial' ? 'bg-amber-500/20 text-amber-600' : 'bg-emerald-500/20 text-emerald-600'}`}>
                      <CheckCircle2 className="h-8 w-8" />
                    </div>
                    <div>
                      <h2 className="text-xl font-bold text-foreground">
                        {importReceipt.status === 'partial'
                          ? 'Database Import Completed with Warnings'
                          : 'Import Confirmed in PostgreSQL'}
                      </h2>
                      <p className="text-sm text-muted-foreground mt-1">
                        Records were committed to PostgreSQL under your institution scope and audit-logged.
                      </p>
                    </div>
                  </>
                )}

                <div className="grid grid-cols-3 gap-2 border rounded-lg p-3 bg-muted/30 text-center">
                  <div>
                    <div className="text-xs text-muted-foreground">Committed</div>
                    <div className="text-lg font-bold text-emerald-600">{importReceipt.importedRows}</div>
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground">Skipped</div>
                    <div className="text-lg font-bold text-muted-foreground">{importReceipt.skippedRows}</div>
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground">Errors</div>
                    <div className="text-lg font-bold text-destructive">{importReceipt.errorCount}</div>
                  </div>
                </div>

                {importReceipt.refreshedCriteria && importReceipt.refreshedCriteria.length > 0 && (
                  <div className="text-xs bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-3 text-left">
                    <div className="font-semibold text-emerald-700 dark:text-emerald-300 mb-1">
                      Dashboard & Criteria Refreshed Automatically:
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {importReceipt.refreshedCriteria.map((code: string) => (
                        <Badge key={code} variant="outline" className="bg-background text-emerald-700 border-emerald-500/40">
                          {code}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {importReceipt.syncWarning && (
                  <Alert>
                    <AlertTriangle className="h-4 w-4" />
                    <AlertTitle>Score Refresh Notice</AlertTitle>
                    <AlertDescription className="text-xs">{importReceipt.syncWarning}</AlertDescription>
                  </Alert>
                )}

                {importReceipt.errorDetails && importReceipt.errorDetails.length > 0 && (
                  <Alert variant="destructive" className="text-left">
                    <XCircle className="h-4 w-4" />
                    <AlertTitle>Database / Validation Errors ({importReceipt.errorDetails.length})</AlertTitle>
                    <AlertDescription className="text-xs space-y-1 max-h-36 overflow-y-auto mt-1">
                      {importReceipt.errorDetails.slice(0, 8).map((err: any, i: number) => (
                        <div key={i}>
                          Row {err.row} ({err.field}): {err.message}
                        </div>
                      ))}
                    </AlertDescription>
                  </Alert>
                )}

                <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-4">
                  <Button variant="outline" onClick={handleReset}>
                    Import Another Dataset
                  </Button>
                  <Link href={`/${currentSchema.id === 'marks' || currentSchema.id === 'course_outcomes' || currentSchema.id === 'po_pso' ? 'obe' : currentSchema.id === 'laboratories' ? 'criterion6' : currentSchema.id === 'batch_metrics' ? 'criterion4' : currentSchema.id === 'evidence' ? 'documents' : currentSchema.id}`}>
                    <Button variant="default">
                      View {currentSchema.title}
                      <ArrowRight className="h-4 w-4 ml-2" />
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* ─── HISTORY & AUDIT TAB ───────────────────────────────────────── */}
        <TabsContent value="history" className="space-y-4 pt-4">
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle className="text-base">Institutional Import Audit Logs</CardTitle>
              <CardDescription>
                Chronological traceability of all imported datasets, row counts, user authorization, and timestamps.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {auditLogs.length === 0 ? (
                <div className="py-12 text-center text-muted-foreground">
                  <History className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p className="text-sm font-medium">No import records found yet.</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Upload an authentic CSV or Excel file to record your first dataset import.
                  </p>
                </div>
              ) : (
                <div className="border rounded-lg overflow-hidden">
                  <Table>
                    <TableHeader className="bg-muted/40">
                      <TableRow>
                        <TableHead>Timestamp</TableHead>
                        <TableHead>Entity</TableHead>
                        <TableHead>File Name</TableHead>
                        <TableHead className="text-right">Total</TableHead>
                        <TableHead className="text-right">Imported</TableHead>
                        <TableHead className="text-right">Skipped</TableHead>
                        <TableHead className="text-right">Errors</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {auditLogs.map((log) => (
                        <TableRow key={log.id}>
                          <TableCell className="font-mono text-xs">
                            {new Date(log.timestamp).toLocaleString()}
                          </TableCell>
                          <TableCell className="font-medium text-xs capitalize">
                            {log.entityType.replace('_', ' ')}
                          </TableCell>
                          <TableCell className="text-xs font-mono">{log.fileName}</TableCell>
                          <TableCell className="text-right text-xs">{log.totalRows}</TableCell>
                          <TableCell className="text-right text-xs font-semibold text-emerald-600">
                            {log.importedRows}
                          </TableCell>
                          <TableCell className="text-right text-xs text-muted-foreground">
                            {log.skippedRows}
                          </TableCell>
                          <TableCell className="text-right text-xs text-destructive">
                            {log.errorCount}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className={
                                log.status === 'success'
                                  ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/30'
                                  : log.status === 'partial'
                                  ? 'bg-amber-500/10 text-amber-600 border-amber-500/30'
                                  : 'bg-destructive/10 text-destructive border-destructive/30'
                              }
                            >
                              {log.status}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
