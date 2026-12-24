/**
 * Private Institutional Document Storage Layer
 * Enforces private Supabase Storage (`evidence-documents`), institution-prefixed paths,
 * strict MIME & size validation, SHA-256 digests, and time-limited signed URLs.
 * Never generates public URLs.
 */

import { supabase } from '../supabase';
import { getSupabaseCollegeId, isSupabaseConfigured } from '../storage';

export const EVIDENCE_STORAGE_BUCKET = 'evidence-documents';
export const MAX_EVIDENCE_FILE_SIZE_BYTES = 20 * 1024 * 1024; // 20 MB
export const DEFAULT_SIGNED_URL_EXPIRY_SECONDS = 300; // 5 minutes
export const MAX_SIGNED_URL_EXPIRY_SECONDS = 3600; // 1 hour max

export const ALLOWED_EVIDENCE_MIME_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/csv',
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/zip',
  'application/x-zip-compressed',
  'text/plain',
] as const;

const ALLOWED_EXTENSION_TO_MIME: Record<string, string> = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  csv: 'text/csv',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  zip: 'application/zip',
  txt: 'text/plain',
};

const BLOCKED_EXECUTABLE_EXTENSIONS = new Set([
  'exe',
  'bat',
  'cmd',
  'sh',
  'ps1',
  'msi',
  'dll',
  'js',
  'mjs',
  'cjs',
  'html',
  'htm',
  'svg',
  'php',
  'py',
  'rb',
]);

export interface FileValidationInput {
  name: string;
  size: number;
  type?: string;
}

export interface FileValidationResult {
  valid: boolean;
  error?: string;
  resolvedMimeType: string;
  sanitizedFileName: string;
  extension: string;
}

export function sanitizeStorageFileName(fileName: string): string {
  const trimmed = String(fileName || 'document.pdf').trim();
  const base = trimmed.split(/[/\\]/).pop() || 'document.pdf';
  return base.replace(/[^a-zA-Z0-9._-]+/g, '_').replace(/^_+/, '') || `evidence_${Date.now()}.pdf`;
}

/**
 * Validates file size, extension, and MIME type before any storage upload attempt.
 */
export function validateEvidenceFile(file: FileValidationInput): FileValidationResult {
  const sanitizedFileName = sanitizeStorageFileName(file?.name || '');
  const parts = sanitizedFileName.split('.');
  const extension = parts.length > 1 ? parts.pop()!.toLowerCase() : '';

  if (!file || !file.name) {
    return {
      valid: false,
      error: 'A valid file is required for upload.',
      resolvedMimeType: '',
      sanitizedFileName,
      extension,
    };
  }

  if (BLOCKED_EXECUTABLE_EXTENSIONS.has(extension)) {
    return {
      valid: false,
      error: `File type ".${extension}" is blocked by institutional security policy.`,
      resolvedMimeType: file.type || '',
      sanitizedFileName,
      extension,
    };
  }

  const mappedMime = ALLOWED_EXTENSION_TO_MIME[extension];
  const rawMime = (file.type || '').trim().toLowerCase();
  const resolvedMimeType = rawMime || mappedMime || '';

  const isAllowedMime = (ALLOWED_EVIDENCE_MIME_TYPES as readonly string[]).includes(resolvedMimeType);
  if (!isAllowedMime || !mappedMime) {
    return {
      valid: false,
      error: `Unsupported file format (${resolvedMimeType || `.${extension}` || 'unknown'}). Allowed: PDF, DOCX, XLSX, CSV, PNG, JPG, WEBP, ZIP, TXT.`,
      resolvedMimeType,
      sanitizedFileName,
      extension,
    };
  }

  if (!Number.isFinite(file.size) || file.size <= 0) {
    return {
      valid: false,
      error: 'File appears to be empty (0 bytes) and cannot be uploaded.',
      resolvedMimeType,
      sanitizedFileName,
      extension,
    };
  }

  if (file.size > MAX_EVIDENCE_FILE_SIZE_BYTES) {
    const mb = (file.size / (1024 * 1024)).toFixed(2);
    return {
      valid: false,
      error: `File size (${mb} MB) exceeds the 20 MB institutional evidence limit.`,
      resolvedMimeType,
      sanitizedFileName,
      extension,
    };
  }

  return {
    valid: true,
    resolvedMimeType,
    sanitizedFileName,
    extension,
  };
}

/**
 * Computes SHA-256 hex checksum of an uploaded File/Blob/ArrayBuffer.
 */
export async function computeFileSha256(file: Blob | ArrayBuffer): Promise<string> {
  const buffer = file instanceof ArrayBuffer ? file : await file.arrayBuffer();
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', buffer);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return `len-${buffer.byteLength}`;
}

/**
 * Builds an institution-isolated private object key `<college_id>/<scope>/<ay>_v<ver>_<uid>_<filename>`.
 * storage.objects RLS verifies folder index [1] equals get_user_college_id().
 */
export function buildInstitutionStoragePath(params: {
  collegeId: string;
  scope?: 'repository' | 'faculty' | 'criteria' | 'sar';
  academicYear?: string;
  versionNumber?: number;
  fileName: string;
}): string {
  const collegeUuid = getSupabaseCollegeId(params.collegeId);
  if (!collegeUuid) {
    throw new Error('Cannot construct private storage path without a valid institutional college_id UUID.');
  }
  const scope = (params.scope || 'repository').replace(/[^a-z0-9_-]/gi, '');
  const ay = String(params.academicYear || '2025-26').replace(/[^a-zA-Z0-9_-]/g, '');
  const version = Math.max(1, Math.floor(params.versionNumber || 1));
  const uniqueToken = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const cleanName = sanitizeStorageFileName(params.fileName);
  return `${collegeUuid}/${scope}/${ay}_v${version}_${uniqueToken}_${cleanName}`;
}

export interface PrivateUploadResult {
  bucket: string;
  storagePath: string;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  checksumSha256: string;
  versionNumber: number;
}

/**
 * Uploads an authenticated File/Blob directly into the private `evidence-documents` bucket.
 * Fails visibly on validation error, missing institution scope, unconfigured backend, or storage error.
 */
export async function uploadPrivateEvidenceFile(params: {
  file: File;
  collegeId: string;
  scope?: 'repository' | 'faculty' | 'criteria' | 'sar';
  academicYear?: string;
  versionNumber?: number;
}): Promise<PrivateUploadResult> {
  const validation = validateEvidenceFile({
    name: params.file.name,
    size: params.file.size,
    type: params.file.type,
  });
  if (!validation.valid) {
    throw new Error(validation.error || 'Invalid evidence file.');
  }

  if (!isSupabaseConfigured()) {
    throw new Error('Private document storage requires a configured Supabase backend.');
  }

  const versionNumber = Math.max(1, Math.floor(params.versionNumber || 1));
  const storagePath = buildInstitutionStoragePath({
    collegeId: params.collegeId,
    scope: params.scope || 'repository',
    academicYear: params.academicYear,
    versionNumber,
    fileName: validation.sanitizedFileName,
  });

  const checksumSha256 = await computeFileSha256(params.file);

  const { error } = await supabase.storage
    .from(EVIDENCE_STORAGE_BUCKET)
    .upload(storagePath, params.file, {
      contentType: validation.resolvedMimeType,
      cacheControl: '3600',
      upsert: false,
    });

  if (error) {
    throw new Error(`Private storage upload failed: ${error.message}`);
  }

  return {
    bucket: EVIDENCE_STORAGE_BUCKET,
    storagePath,
    fileName: validation.sanitizedFileName,
    mimeType: validation.resolvedMimeType,
    fileSizeBytes: params.file.size,
    checksumSha256,
    versionNumber,
  };
}

/**
 * Generates a short-lived signed URL for private document preview or download.
 * Verifies the storage path starts with the caller's active institution prefix.
 */
export async function createSignedEvidenceUrl(params: {
  storagePath: string;
  collegeId: string;
  expiresInSeconds?: number;
  downloadFileName?: string;
}): Promise<{ signedUrl: string; expiresAt: string; expiresInSeconds: number }> {
  const collegeUuid = getSupabaseCollegeId(params.collegeId);
  if (!collegeUuid) {
    throw new Error('Valid institution college_id UUID is required to generate a signed download URL.');
  }
  if (!params.storagePath || !params.storagePath.startsWith(`${collegeUuid}/`)) {
    throw new Error('Cross-tenant storage path access denied.');
  }
  if (!isSupabaseConfigured()) {
    throw new Error('Private signed URLs require a configured Supabase backend.');
  }

  const ttl = Math.min(
    MAX_SIGNED_URL_EXPIRY_SECONDS,
    Math.max(60, Math.floor(params.expiresInSeconds || DEFAULT_SIGNED_URL_EXPIRY_SECONDS))
  );

  const options = params.downloadFileName ? { download: params.downloadFileName } : undefined;
  const { data, error } = await supabase.storage
    .from(EVIDENCE_STORAGE_BUCKET)
    .createSignedUrl(params.storagePath, ttl, options);

  if (error || !data?.signedUrl) {
    throw new Error(`Unable to create signed document URL: ${error?.message || 'Empty response'}`);
  }

  return {
    signedUrl: data.signedUrl,
    expiresInSeconds: ttl,
    expiresAt: new Date(Date.now() + ttl * 1000).toISOString(),
  };
}

/**
 * Deletes a private object from Supabase Storage within the institution prefix.
 */
export async function deletePrivateEvidenceFile(
  storagePath: string,
  collegeId: string
): Promise<void> {
  const collegeUuid = getSupabaseCollegeId(collegeId);
  if (!collegeUuid) {
    throw new Error('Valid institution college_id UUID is required to delete private evidence files.');
  }
  if (!storagePath || !storagePath.startsWith(`${collegeUuid}/`)) {
    throw new Error('Cross-tenant storage deletion denied.');
  }
  if (!isSupabaseConfigured()) {
    throw new Error('Private storage delete requires a configured Supabase backend.');
  }

  const { error } = await supabase.storage.from(EVIDENCE_STORAGE_BUCKET).remove([storagePath]);
  if (error) {
    throw new Error(`Private storage removal failed: ${error.message}`);
  }
}
