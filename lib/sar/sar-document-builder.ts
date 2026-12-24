/**
 * Genuine Multi-Format SAR Document Builder
 * Generates:
 *   1. Authentic Office Open XML `.docx` archive (PK ZIP container + OOXML word/document.xml)
 *   2. Multi-page PDF 1.4 binary (`%PDF-1.4`) without browser print pop-up dependencies
 *   3. Consolidated & Criterion-wise Excel workbooks (`.xlsx`) covering C1-C9, Validation, & Evidence Index
 */

import * as XLSX from 'xlsx';
import { NBA_TOTAL_MAX_MARKS } from '../nba-math-engine';
import { generateAIDraftedSARNarrative } from '../sar-reporting-engine';
import type { NBACriterionCode } from '../faculty-types';
import type { VerifiedSARDataset } from './sar-data-collector';
import type { SARValidationReport } from './sar-validation';
import { buildEvidenceIndexExcelWorkbook, type SAREvidenceIndex } from './sar-evidence-index';

// ─── PURE TYPESCRIPT ZIP (STORE) FOR GENUINE .DOCX FILES ───────────────────────

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    t[i] = c >>> 0;
  }
  return t;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function encodeUtf8(str: string): Uint8Array {
  return new TextEncoder().encode(str);
}

function xmlEscape(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildZipStore(files: Array<{ path: string; data: Uint8Array }>): Uint8Array {
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = encodeUtf8(file.path);
    const data = file.data;
    const crc = crc32(data);

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8
    lv.setUint16(8, 0, true); // STORE
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0x5421, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, data);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5421, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + data.length;
  }

  const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalSize = offset + centralSize + eocd.length;
  const result = new Uint8Array(totalSize);
  let pos = 0;
  for (const p of localParts) {
    result.set(p, pos);
    pos += p.length;
  }
  for (const p of centralParts) {
    result.set(p, pos);
    pos += p.length;
  }
  result.set(eocd, pos);
  return result;
}

function docParagraph(text: string, bold = false, sizeHalfPts = 22): string {
  const rPr = bold
    ? `<w:rPr><w:b/><w:sz w:val="${sizeHalfPts}"/></w:rPr>`
    : `<w:rPr><w:sz w:val="${sizeHalfPts}"/></w:rPr>`;
  return `<w:p><w:r>${rPr}<w:t xml:space="preserve">${xmlEscape(text)}</w:t></w:r></w:p>`;
}

function docTable(headers: string[], rows: string[][]): string {
  const headerXml = `<w:tr>${headers
    .map(
      (h) =>
        `<w:tc><w:tcPr><w:shd w:val="clear" w:color="auto" w:fill="E2E8F0"/></w:tcPr>${docParagraph(h, true, 18)}</w:tc>`
    )
    .join('')}</w:tr>`;
  const bodyXml = rows
    .map(
      (row) =>
        `<w:tr>${row.map((cell) => `<w:tc>${docParagraph(cell, false, 18)}</w:tc>`).join('')}</w:tr>`
    )
    .join('');
  return `<w:tbl><w:tblPr><w:tblBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/><w:left w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/><w:right w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/><w:insideH w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/><w:insideV w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/></w:tblBorders></w:tblPr>${headerXml}${bodyXml}</w:tbl>`;
}

/**
 * Generates an authentic binary Office Open XML (.docx) SAR document.
 */
export function buildSARDocxBytes(
  dataset: VerifiedSARDataset,
  validation: SARValidationReport,
  evidenceIndex: SAREvidenceIndex,
  customNarrativeMarkdown?: string
): Uint8Array {
  const narrative = customNarrativeMarkdown || generateAIDraftedSARNarrative(dataset, 'all').markdown;
  const paragraphs: string[] = [
    docParagraph('NATIONAL BOARD OF ACCREDITATION (NBA) — SELF ASSESSMENT REPORT (SAR)', true, 30),
    docParagraph('Undergraduate Engineering Program — Tier II (GAPC V4.0, 1000-Point Model)', true, 24),
    docParagraph(`Institution: ${dataset.institutionName} (${dataset.institutionCode})`),
    docParagraph(`University Affiliation: ${dataset.affiliatedUniversity}`),
    docParagraph(`Program: ${dataset.programName} | Department: ${dataset.departmentName}`),
    docParagraph(`Academic Assessment Year: ${dataset.academicYear} | Principal: ${dataset.principalName} | HOD: ${dataset.hodName} | NBA Coordinator: ${dataset.nbaCoordinator}`),
    docParagraph(`Generated: ${new Date(dataset.generatedAt).toLocaleString()} | Data Source: ${dataset.dataOrigin.toUpperCase()}`),
    docParagraph('1. CONSOLIDATED GAPC V4.0 SCORECARD SUMMARY', true, 26),
    docTable(
      ['Criterion', 'Criterion Scope', 'Max Marks', 'Earned', 'Score %', 'Verified Evidence', 'Sign-Off'],
      [
        ...dataset.criteriaReadiness.map((c) => [
          c.code,
          c.title,
          String(c.maxMarks),
          String(c.earnedMarks),
          `${c.scorePercent}%`,
          `${c.verifiedEvidenceCount}/${c.evidenceCount}`,
          c.approvalStatus.toUpperCase(),
        ]),
        [
          'TOTAL',
          'Composite NBA Tier-II Readiness Score',
          String(NBA_TOTAL_MAX_MARKS),
          String(dataset.aggregate.totalEarned),
          `${dataset.aggregate.percentage}%`,
          `${evidenceIndex.verifiedCount}/${evidenceIndex.totalItems}`,
          `${dataset.approvedCriteriaCount}/9 APPROVED`,
        ],
      ]
    ),
    docParagraph(`Readiness Estimate: ${dataset.aggregate.readinessEstimate}`, true, 22),
    docParagraph(`Disclaimer: ${dataset.aggregate.disclaimer}`, false, 18),
    docParagraph('2. CENTRAL FACULTY MASTER (TABLE 5A) & INSTITUTIONAL MASTERS SUMMARY', true, 26),
    docTable(
      ['Metric', 'Verified Count', 'Governance / Scope Notes'],
      [
        ['Active Regular & Contract Faculty', String(dataset.facultySummary.activeFaculty), `${dataset.facultySummary.professors} Prof / ${dataset.facultySummary.associateProfessors} Assoc / ${dataset.facultySummary.assistantProfessors} Asst / ${dataset.facultySummary.phdHolders} Ph.D.`],
        ['HOD-Verified & Approved Faculty', String(dataset.facultySummary.verifiedEvidenceEligibleCount), `${dataset.facultySummary.hodVerifiedCount} HOD verified, ${dataset.facultySummary.approvedProfileCount} profile approved`],
        ['Enrolled Students / Placements', `${dataset.centralOverview.studentCount} / ${dataset.centralOverview.placedStudentsCount}`, `${dataset.batchMetricsCount} batch metrics sheets recorded`],
        ['Curriculum Courses Mapped', String(dataset.centralOverview.courseCount), `${dataset.centralOverview.coDefinedCoursesCount} CO-defined courses`],
        ['Laboratories & C7 Evidence', String(dataset.laboratoriesCount), `${dataset.c7EvidenceCount} laboratory proof records`],
      ]
    ),
    docParagraph('3. DATA VALIDATION REPORT', true, 26),
    docParagraph(`Validation Gate: ${validation.readinessGate} (${validation.errorCount} Errors, ${validation.warningCount} Warnings)`),
    ...(validation.issues.length > 0
      ? [
          docTable(
            ['Severity', 'Scope', 'Issue', 'Remediation'],
            validation.issues.slice(0, 40).map((i) => [
              i.severity.toUpperCase(),
              i.scope,
              i.title,
              i.remediation,
            ])
          ),
        ]
      : [docParagraph('All validation rules passed cleanly with zero errors or warnings.')]),
    docParagraph('4. SAR EVIDENCE ANNEXURE INDEX', true, 26),
    ...(evidenceIndex.entries.length > 0
      ? [
          docTable(
            ['Annexure Code', 'Criterion', 'Title / File', 'Storage', 'Version', 'Verification'],
            evidenceIndex.entries.slice(0, 60).map((e) => [
              e.annexureCode,
              e.criterionCode,
              `${e.title} (${e.fileName})`,
              e.storageMode,
              `v${e.versionNumber}`,
              e.verificationStatus.toUpperCase(),
            ])
          ),
        ]
      : [docParagraph('No evidence annexures uploaded yet.')]),
    docParagraph('5. GROUNDED CRITERION NARRATIVE & SYNTHESIS', true, 26),
    ...narrative
      .split(/\r?\n/)
      .filter((line) => line.trim().length > 0)
      .slice(0, 120)
      .map((line) => docParagraph(line.replace(/^#+\s*/, ''), line.startsWith('#'), line.startsWith('#') ? 22 : 20)),
  ];

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${paragraphs.join('\n    ')}
    <w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1080" w:right="1080" w:bottom="1080" w:left="1080"/></w:sectPr>
  </w:body>
</w:document>`;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  return buildZipStore([
    { path: '[Content_Types].xml', data: encodeUtf8(contentTypesXml) },
    { path: '_rels/.rels', data: encodeUtf8(rootRelsXml) },
    { path: 'word/document.xml', data: encodeUtf8(documentXml) },
  ]);
}

// ─── PURE TYPESCRIPT MULTI-PAGE PDF 1.4 BUILDER ─────────────────────────────────

function pdfEscape(str: string): string {
  return String(str || '')
    .replace(/[^\x20-\x7e]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapTextLines(text: string, maxChars = 88): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if ((current + ' ' + word).trim().length > maxChars) {
      if (current) lines.push(current);
      current = word;
    } else {
      current = current ? `${current} ${word}` : word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Generates an authentic multi-page %PDF-1.4 document bytes buffer.
 */
export function buildSARPdfBytes(
  dataset: VerifiedSARDataset,
  validation: SARValidationReport,
  evidenceIndex: SAREvidenceIndex,
  customNarrativeMarkdown?: string
): Uint8Array {
  const narrative = customNarrativeMarkdown || generateAIDraftedSARNarrative(dataset, 'all').markdown;

  interface PdfLine {
    text: string;
    bold?: boolean;
    size?: number;
  }

  const allLines: PdfLine[] = [
    { text: 'NATIONAL BOARD OF ACCREDITATION (NBA) - SELF ASSESSMENT REPORT', bold: true, size: 13 },
    { text: 'Tier-II Undergraduate Engineering Program (GAPC Version 4.0 - 1000 Marks)', bold: true, size: 10 },
    { text: `Institution: ${dataset.institutionName} (${dataset.institutionCode})`, size: 9.5 },
    { text: `Affiliated University: ${dataset.affiliatedUniversity}`, size: 9.5 },
    { text: `Program: ${dataset.programName} | Department: ${dataset.departmentName}`, size: 9.5 },
    { text: `Academic Year: ${dataset.academicYear} | Principal: ${dataset.principalName} | Coordinator: ${dataset.nbaCoordinator}`, size: 9.5 },
    { text: '-----------------------------------------------------------------------------------------', size: 9 },
    { text: '1. CONSOLIDATED C1-C9 SCORECARD & APPROVALS', bold: true, size: 11 },
    ...dataset.criteriaReadiness.map((c) => ({
      text: `${c.code} | ${c.title.slice(0, 38).padEnd(38, ' ')} | ${String(c.earnedMarks).padStart(5, ' ')}/${String(c.maxMarks).padEnd(3, ' ')} (${c.scorePercent}%) | Ev:${c.verifiedEvidenceCount}/${c.evidenceCount} | ${c.approvalStatus.toUpperCase()}`,
      size: 9,
    })),
    { text: `TOTAL COMPOSITE: ${dataset.aggregate.totalEarned} / ${NBA_TOTAL_MAX_MARKS} (${dataset.aggregate.percentage}%) | ${dataset.aggregate.readinessEstimate}`, bold: true, size: 10 },
    { text: `Validation Gate: ${validation.readinessGate} (Errors: ${validation.errorCount}, Warnings: ${validation.warningCount})`, bold: true, size: 9.5 },
    { text: '-----------------------------------------------------------------------------------------', size: 9 },
    { text: '2. CENTRAL MASTERS & TABLE 5A FACULTY GOVERNANCE', bold: true, size: 11 },
    { text: `Active Faculty: ${dataset.facultySummary.activeFaculty} (${dataset.facultySummary.professors} Prof, ${dataset.facultySummary.associateProfessors} Assoc, ${dataset.facultySummary.assistantProfessors} Asst, ${dataset.facultySummary.phdHolders} Ph.D.)`, size: 9 },
    { text: `HOD Verified & Approved Profiles: ${dataset.facultySummary.verifiedEvidenceEligibleCount} / ${dataset.facultySummary.activeFaculty}`, size: 9 },
    { text: `Students: ${dataset.centralOverview.studentCount} | Placed: ${dataset.centralOverview.placedStudentsCount} | Courses: ${dataset.centralOverview.courseCount} | Labs: ${dataset.laboratoriesCount}`, size: 9 },
    { text: '-----------------------------------------------------------------------------------------', size: 9 },
    { text: `3. VALIDATION FINDINGS (${validation.issues.length})`, bold: true, size: 11 },
    ...(validation.issues.length > 0
      ? validation.issues.slice(0, 30).flatMap((iss) =>
          wrapTextLines(`[${iss.severity.toUpperCase()}][${iss.scope}] ${iss.title} - ${iss.remediation}`).map((l) => ({
            text: l,
            size: 8.5,
          }))
        )
      : [{ text: 'No validation errors or warnings found.', size: 9 }]),
    { text: '-----------------------------------------------------------------------------------------', size: 9 },
    { text: `4. EVIDENCE ANNEXURE INDEX (${evidenceIndex.totalItems} ITEMS, ${evidenceIndex.verifiedCount} VERIFIED)`, bold: true, size: 11 },
    ...(evidenceIndex.entries.length > 0
      ? evidenceIndex.entries.slice(0, 45).flatMap((ev) =>
          wrapTextLines(`${ev.annexureCode} | ${ev.title} (${ev.fileName}) | ${ev.storageMode} | v${ev.versionNumber} | ${ev.verificationStatus.toUpperCase()}`).map((l) => ({
            text: l,
            size: 8.5,
          }))
        )
      : [{ text: 'No evidence files uploaded yet.', size: 9 }]),
    { text: '-----------------------------------------------------------------------------------------', size: 9 },
    { text: '5. GROUNDED NARRATIVE SUMMARY', bold: true, size: 11 },
    ...narrative
      .split(/\r?\n/)
      .filter((l) => l.trim().length > 0)
      .slice(0, 80)
      .flatMap((line) =>
        wrapTextLines(line.replace(/^#+\s*/, ''), 92).map((wrapped) => ({
          text: wrapped,
          bold: line.startsWith('#'),
          size: line.startsWith('#') ? 9.5 : 8.5,
        }))
      ),
  ];

  // Paginate lines (approx 52 lines per A4 page)
  const linesPerPage = 52;
  const pages: PdfLine[][] = [];
  for (let i = 0; i < allLines.length; i += linesPerPage) {
    pages.push(allLines.slice(i, i + linesPerPage));
  }
  if (pages.length === 0) pages.push([{ text: 'Empty SAR Report' }]);

  const objects: string[] = [];
  const catalogObjId = 1;
  const pagesObjId = 2;
  const fontRegularId = 3;
  const fontBoldId = 4;

  const pageObjIds: number[] = [];
  let nextObjId = 5;

  const pageStreams: Array<{ pageId: number; contentId: number; stream: string }> = [];
  for (const pageLines of pages) {
    const pageId = nextObjId++;
    const contentId = nextObjId++;
    pageObjIds.push(pageId);

    const ops: string[] = ['BT'];
    let y = 800;
    for (const line of pageLines) {
      const fontRef = line.bold ? '/F2' : '/F1';
      const fontSize = line.size || 9.5;
      ops.push(`${fontRef} ${fontSize} Tf`);
      ops.push(`1 0 0 1 42 ${y} Tm`);
      ops.push(`(${pdfEscape(line.text)}) Tj`);
      y -= Math.round(fontSize + 4.5);
    }
    ops.push('ET');
    pageStreams.push({ pageId, contentId, stream: ops.join('\n') });
  }

  objects[catalogObjId] = `1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`;
  objects[pagesObjId] = `2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageObjIds.length} >>\nendobj\n`;
  objects[fontRegularId] = `3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n`;
  objects[fontBoldId] = `4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n`;

  for (const ps of pageStreams) {
    objects[ps.pageId] = `${ps.pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${ps.contentId} 0 R >>\nendobj\n`;
    objects[ps.contentId] = `${ps.contentId} 0 obj\n<< /Length ${encodeUtf8(ps.stream).length} >>\nstream\n${ps.stream}\nendstream\nendobj\n`;
  }

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (let id = 1; id < objects.length; id++) {
    offsets[id] = encodeUtf8(pdf).length;
    pdf += objects[id];
  }

  const xrefOffset = encodeUtf8(pdf).length;
  pdf += `xref\n0 ${objects.length}\n`;
  pdf += '0000000000 65535 f \n';
  for (let id = 1; id < objects.length; id++) {
    pdf += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  return encodeUtf8(pdf);
}

// ─── CONSOLIDATED & CRITERION-WISE EXCEL REPORTS ────────────────────────────────

export function buildConsolidatedSARExcelWorkbook(
  dataset: VerifiedSARDataset,
  validation: SARValidationReport,
  evidenceIndex: SAREvidenceIndex
): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();

  // 1. Final Consolidated Scorecard
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet([
      ...dataset.criteriaReadiness.map((c) => ({
        Criterion: c.code,
        Title: c.title,
        'Max Marks': c.maxMarks,
        'Earned Marks': c.earnedMarks,
        'Score %': `${c.scorePercent}%`,
        'Verified Evidence': `${c.verifiedEvidenceCount}/${c.evidenceCount}`,
        'Approval Status': c.approvalStatus.toUpperCase(),
        Blockers: c.blockers.join(' | ') || 'None',
      })),
      {
        Criterion: 'TOTAL',
        Title: `${dataset.institutionName} (${dataset.programName})`,
        'Max Marks': NBA_TOTAL_MAX_MARKS,
        'Earned Marks': dataset.aggregate.totalEarned,
        'Score %': `${dataset.aggregate.percentage}%`,
        'Verified Evidence': `${evidenceIndex.verifiedCount}/${evidenceIndex.totalItems}`,
        'Approval Status': `${dataset.approvedCriteriaCount}/9 APPROVED`,
        Blockers: dataset.aggregate.readinessEstimate,
      },
    ]),
    'Consolidated_Scorecard'
  );

  // 2. Data Validation Report
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      validation.issues.length > 0
        ? validation.issues.map((i) => ({
            Severity: i.severity.toUpperCase(),
            Scope: i.scope,
            Title: i.title,
            Detail: i.detail,
            Remediation: i.remediation,
          }))
        : [{ Gate: validation.readinessGate, Status: 'All validation checks passed.' }]
    ),
    'Validation_Report'
  );

  // 3. Evidence Annexure Index
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      evidenceIndex.entries.length > 0
        ? evidenceIndex.entries.map((e) => ({
            Annexure: e.annexureCode,
            Criterion: e.criterionCode,
            Reference: e.tableReference,
            Title: e.title,
            'File Name': e.fileName,
            Version: `v${e.versionNumber}`,
            Storage: e.storageMode,
            Status: e.verificationStatus.toUpperCase(),
            'Verified By': e.verifiedBy,
          }))
        : [{ Note: 'No evidence annexures uploaded yet.' }]
    ),
    'Evidence_Index'
  );

  // 4. Faculty Table 5A Snapshot
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      dataset.facultyRecords.length > 0
        ? dataset.facultyRecords.map((f, idx) => ({
            'S.No': idx + 1,
            'Faculty ID': f.faculty_id,
            Name: f.name,
            Designation: f.present_designation,
            'Highest Degree': f.highest_degree,
            Department: f.department,
            'HOD Verified': f.hod_verified ? 'Yes' : 'No',
            'Profile Approval': f.profile_approval_status || 'pending',
          }))
        : [{ Note: 'No Faculty Master records found.' }]
    ),
    'C5_Faculty_Table5A'
  );

  // 5. Criterion-specific sheets C1, C2, C3, C8, C9
  const sheetsData: Array<[string, Record<string, any>[]]> = [
    ['C1_Curriculum', dataset.c1Records],
    ['C2_TeachingLearning', dataset.c2Records],
    ['C3_Assessment', dataset.c3Records],
    ['C8_ContinuousImp', dataset.c8Records],
    ['C9_SupportGov', dataset.c9Records],
  ];
  for (const [sheetName, rows] of sheetsData) {
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(rows.length > 0 ? rows : [{ Note: `No records entered yet in ${sheetName}.` }]),
      sheetName
    );
  }

  return wb;
}

export function buildSingleCriterionExcelWorkbook(
  criterionCode: NBACriterionCode,
  dataset: VerifiedSARDataset,
  evidenceIndex: SAREvidenceIndex,
  validation: SARValidationReport
): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();
  const cMeta = dataset.criteriaReadiness.find((c) => c.code === criterionCode);
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet([
      {
        Criterion: criterionCode,
        Title: cMeta?.title || criterionCode,
        'Max Marks': cMeta?.maxMarks || 0,
        'Earned Marks': cMeta?.earnedMarks || 0,
        'Score %': `${cMeta?.scorePercent || 0}%`,
        'Approval Status': cMeta?.approvalStatus || 'incomplete',
        'Verified Evidence': cMeta ? `${cMeta.verifiedEvidenceCount}/${cMeta.evidenceCount}` : '0/0',
      },
    ]),
    `${criterionCode}_Summary`
  );

  const critEv = evidenceIndex.entries.filter((e) => e.criterionCode === criterionCode);
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(critEv.length > 0 ? critEv : [{ Note: `No evidence mapped to ${criterionCode}.` }]),
    `${criterionCode}_Evidence`
  );

  const critIssues = validation.issues.filter((i) => i.scope === criterionCode);
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(critIssues.length > 0 ? critIssues : [{ Status: `No open validation issues for ${criterionCode}.` }]),
    `${criterionCode}_Validation`
  );

  return wb;
}

function triggerBinaryDownload(bytes: Uint8Array, mimeType: string, fileName: string): void {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadSARDocx(
  dataset: VerifiedSARDataset,
  validation: SARValidationReport,
  evidenceIndex: SAREvidenceIndex,
  narrative?: string
): void {
  const bytes = buildSARDocxBytes(dataset, validation, evidenceIndex, narrative);
  triggerBinaryDownload(
    bytes,
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    `NBA_SAR_${dataset.institutionCode}_${dataset.academicYear}.docx`
  );
}

export function downloadSARPdf(
  dataset: VerifiedSARDataset,
  validation: SARValidationReport,
  evidenceIndex: SAREvidenceIndex,
  narrative?: string
): void {
  const bytes = buildSARPdfBytes(dataset, validation, evidenceIndex, narrative);
  triggerBinaryDownload(
    bytes,
    'application/pdf',
    `NBA_SAR_${dataset.institutionCode}_${dataset.academicYear}.pdf`
  );
}

export function downloadSARConsolidatedExcel(
  dataset: VerifiedSARDataset,
  validation: SARValidationReport,
  evidenceIndex: SAREvidenceIndex
): void {
  const wb = buildConsolidatedSARExcelWorkbook(dataset, validation, evidenceIndex);
  XLSX.writeFile(wb, `NBA_SAR_Consolidated_${dataset.institutionCode}_${dataset.academicYear}.xlsx`);
}

export function downloadCriterionExcelReport(
  criterionCode: NBACriterionCode,
  dataset: VerifiedSARDataset,
  evidenceIndex: SAREvidenceIndex,
  validation: SARValidationReport
): void {
  const wb = buildSingleCriterionExcelWorkbook(criterionCode, dataset, evidenceIndex, validation);
  XLSX.writeFile(wb, `NBA_${criterionCode}_Report_${dataset.institutionCode}_${dataset.academicYear}.xlsx`);
}

export function downloadSAREvidenceIndexExcel(index: SAREvidenceIndex): void {
  const wb = buildEvidenceIndexExcelWorkbook(index);
  XLSX.writeFile(wb, `NBA_SAR_Evidence_Index_${index.academicYear}.xlsx`);
}

export function downloadSARValidationExcel(report: SARValidationReport): void {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      report.issues.length > 0
        ? report.issues
        : [{ Gate: report.readinessGate, Status: 'All checks passed.' }]
    ),
    'Validation_Issues'
  );
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(report.criterionChecks), 'Criterion_Checks');
  XLSX.writeFile(wb, `NBA_SAR_Validation_Report_${report.academicYear}.xlsx`);
}
