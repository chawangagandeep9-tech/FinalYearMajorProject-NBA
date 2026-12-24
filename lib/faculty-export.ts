/**
 * Faculty Table 5A & Criterion-Wise Multi-Format Exports (Excel, CSV, Word, PDF)
 * Split out of `lib/faculty-service.ts` to separate reporting/export logic from database CRUD.
 */

import * as XLSX from 'xlsx';
import {
  calculateInstituteExperience,
  maskPan,
  NBA_CRITERIA_METADATA,
  type FacultyCriterionMapping,
  type FacultyDocument,
  type FacultyMasterRecord,
  type NBACriterionCode,
} from './faculty-types';

/**
 * Formats records strictly conforming to NBA Tier-II Criterion 5, Table No. 5A.
 */
export function formatRecordsForTable5A(
  records: FacultyMasterRecord[],
  maskSensitive: boolean = false
) {
  return records.map((f, index) => {
    const exp = calculateInstituteExperience(f.joining_date_institute);
    return {
      'S.N.': index + 1,
      'Faculty ID': f.faculty_id || f.employee_id || `FAC-${index + 1}`,
      'Name of the Faculty': f.name,
      'PAN No.': maskSensitive ? maskPan(f.pan_no) : f.pan_no || '—',
      'APAAR Faculty ID': f.apaar_id || '—',
      'Highest Degree': f.highest_degree,
      University: f.university,
      'Area of Specialization': f.specialization,
      'Date of Joining in this Institution': f.joining_date_institute,
      'Date of Joining in the Department':
        f.joining_date_department || f.joining_date_institute,
      'Experience in Years in Current Institute': exp.totalYearsDecimal,
      'Designation at Time of Joining': f.designation_joining,
      'Present Designation': f.present_designation,
      'Date Designated as Professor/Associate Professor':
        f.date_designated_prof || '—',
      'Nature of Association': f.nature_of_association,
      'Contractual Employment Type': f.contract_type || 'N/A',
      'Currently Associated': f.currently_associated ? 'Yes' : 'No',
      'Date of Leaving': f.currently_associated ? '—' : f.date_of_leaving || '—',
      Department: f.department,
    };
  });
}

export function exportFacultyMasterToExcel(
  records: FacultyMasterRecord[],
  fileName: string = 'NBA_Table_5A_Faculty_Master.xlsx'
) {
  const tableData = formatRecordsForTable5A(records, false);
  const worksheet = XLSX.utils.json_to_sheet(tableData);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Table 5A Faculty Details');
  XLSX.writeFile(workbook, fileName);
}

export function exportFacultyMasterToCsv(
  records: FacultyMasterRecord[],
  fileName: string = 'NBA_Table_5A_Faculty_Master.csv'
) {
  const tableData = formatRecordsForTable5A(records, false);
  const worksheet = XLSX.utils.json_to_sheet(tableData);
  const csv = XLSX.utils.sheet_to_csv(worksheet);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadFacultyMasterTemplate() {
  const sampleHeaders = [
    {
      'S.N.': 1,
      'Faculty ID': 'FAC-2024-001',
      'Name of the Faculty': 'Dr. Ramesh Kumar',
      'PAN No.': 'ABCDE1234F',
      'APAAR Faculty ID': 'APAAR-98765432',
      'Highest Degree': 'Ph.D in Computer Science & Engineering',
      University: 'Visvesvaraya Technological University',
      'Area of Specialization': 'Artificial Intelligence & Machine Learning',
      'Date of Joining in this Institution': '2016-08-01',
      'Date of Joining in the Department': '2016-08-01',
      'Designation at Time of Joining': 'Assistant Professor',
      'Present Designation': 'Professor',
      'Date Designated as Professor/Associate Professor': '2021-07-01',
      'Nature of Association': 'Regular',
      'Contractual Employment Type': 'Full-time',
      'Currently Associated': 'Yes',
      'Date of Leaving': '',
      Department: 'Computer Science',
      'Email Address': 'ramesh.kumar@institution.edu.in',
      'Phone Number': '+91 98450 12345',
    },
  ];

  const worksheet = XLSX.utils.json_to_sheet(sampleHeaders);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'NBA_Table_5A_Template');
  XLSX.writeFile(workbook, 'NBA_Table_5A_Faculty_Master_Template.xlsx');
}

function escapeHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function exportCriterionReportToExcel(
  criterionCode: NBACriterionCode,
  facultyList: FacultyMasterRecord[],
  mappings: FacultyCriterionMapping[],
  documents: FacultyDocument[]
) {
  const meta = NBA_CRITERIA_METADATA[criterionCode];
  const critMappings = mappings.filter((m) => m.criterion_code === criterionCode);

  const reportData = critMappings.map((m, idx) => {
    const fac = facultyList.find((f) => f.id === m.faculty_id);
    const linkedDocs = documents.filter(
      (d) => d.faculty_id === m.faculty_id && d.reusable_criteria.includes(criterionCode)
    );
    return {
      'S.N.': idx + 1,
      'Faculty ID': fac?.faculty_id || 'FAC-N/A',
      'Faculty Name': fac?.name || 'Unknown',
      Designation: fac?.present_designation || 'Assistant Professor',
      Criterion: `${criterionCode}: ${meta.title}`,
      'Sub-Criterion': m.sub_criterion || '—',
      'Academic Year': m.academic_year,
      'Role / Responsibility': m.role_title,
      Scope: m.responsibility_scope,
      'Mapping Type': m.mapping_type,
      'Verified Supporting Evidence':
        linkedDocs.map((d) => d.document_title).join('; ') || 'None attached',
    };
  });

  const worksheet = XLSX.utils.json_to_sheet(reportData);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, `${criterionCode}_Report`);
  XLSX.writeFile(
    workbook,
    `NBA_${criterionCode}_${meta.title.replace(/[^a-zA-Z0-9]/g, '_')}_Report.xlsx`
  );
}

export async function exportCriterionReportToWord(
  criterionCode: NBACriterionCode,
  facultyList: FacultyMasterRecord[],
  mappings: FacultyCriterionMapping[],
  documents: FacultyDocument[]
) {
  const meta = NBA_CRITERIA_METADATA[criterionCode];
  const critMappings = mappings.filter((m) => m.criterion_code === criterionCode);

  let rowsHtml = '';
  critMappings.forEach((m, idx) => {
    const fac = facultyList.find((f) => f.id === m.faculty_id);
    const linkedDocs = documents.filter(
      (d) => d.faculty_id === m.faculty_id && d.reusable_criteria.includes(criterionCode)
    );
    rowsHtml += `
      <tr>
        <td style="border:1px solid #ccc; padding:8px; text-align:center;">${idx + 1}</td>
        <td style="border:1px solid #ccc; padding:8px; font-weight:bold;">${escapeHtml(fac?.faculty_id || 'N/A')}</td>
        <td style="border:1px solid #ccc; padding:8px;">${escapeHtml(fac?.name || 'Unknown')}</td>
        <td style="border:1px solid #ccc; padding:8px;">${escapeHtml(fac?.present_designation || 'N/A')}</td>
        <td style="border:1px solid #ccc; padding:8px;">${escapeHtml(m.role_title)}</td>
        <td style="border:1px solid #ccc; padding:8px; text-align:center;">${escapeHtml(m.responsibility_scope)}</td>
        <td style="border:1px solid #ccc; padding:8px;">${escapeHtml(m.academic_year)}</td>
        <td style="border:1px solid #ccc; padding:8px;">${linkedDocs.map((d) => escapeHtml(d.document_title)).join('<br/>') || '<em>Pending upload</em>'}</td>
      </tr>
    `;
  });

  const wordContent = `
    <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
    <head>
      <meta charset="utf-8">
      <title>NBA Accreditation Report - ${escapeHtml(criterionCode)}</title>
      <style>
        body { font-family: 'Calibri', Arial, sans-serif; margin: 30px; }
        h1 { color: #1e3a8a; font-size: 20pt; margin-bottom: 4px; }
        h2 { color: #374151; font-size: 14pt; margin-top: 0; }
        p { font-size: 11pt; line-height: 1.5; color: #4b5563; }
        table { width: 100%; border-collapse: collapse; margin-top: 20px; font-size: 10pt; }
        th { background-color: #f3f4f6; color: #111827; border: 1px solid #ccc; padding: 10px; font-weight: bold; text-align: left; }
        .meta-box { background: #f8fafc; border: 1px solid #e2e8f0; padding: 16px; border-radius: 6px; margin-bottom: 20px; }
      </style>
    </head>
    <body>
      <div class="meta-box">
        <h1>NATIONAL BOARD OF ACCREDITATION (NBA) TIER-II</h1>
        <h2>Self Assessment Report (SAR) - GAPC V4.0</h2>
        <p><strong>Criterion ${escapeHtml(criterionCode)}:</strong> ${escapeHtml(meta.title)} (Max Marks: ${meta.maxMarks})</p>
        <p><strong>Description:</strong> ${escapeHtml(meta.description)}</p>
        <p><strong>Generated On:</strong> ${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })} | <strong>Module:</strong> Central Faculty Master Database</p>
      </div>
      <h3>Faculty Allocation &amp; Evidence Dossier</h3>
      <table>
        <thead>
          <tr>
            <th>S.N.</th>
            <th>Faculty ID</th>
            <th>Faculty Name</th>
            <th>Present Designation</th>
            <th>Role / Responsibility</th>
            <th>Scope</th>
            <th>Academic Year</th>
            <th>Verified Evidence Document</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml || '<tr><td colspan="8" style="text-align:center; padding:16px;">No faculty mappings found for this criterion.</td></tr>'}
        </tbody>
      </table>
    </body>
    </html>
  `;

  const blob = new Blob([wordContent], { type: 'application/msword;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `NBA_${criterionCode}_${meta.title.replace(/[^a-zA-Z0-9]/g, '_')}_Report.doc`;
  a.click();
  URL.revokeObjectURL(url);
}

export function printCriterionReportToPdf(
  criterionCode: NBACriterionCode,
  facultyList: FacultyMasterRecord[],
  mappings: FacultyCriterionMapping[],
  documents: FacultyDocument[]
) {
  const meta = NBA_CRITERIA_METADATA[criterionCode];
  const critMappings = mappings.filter((m) => m.criterion_code === criterionCode);

  const printWindow = window.open('', '_blank');
  if (!printWindow) return;

  let rowsHtml = '';
  critMappings.forEach((m, idx) => {
    const fac = facultyList.find((f) => f.id === m.faculty_id);
    const linkedDocs = documents.filter(
      (d) => d.faculty_id === m.faculty_id && d.reusable_criteria.includes(criterionCode)
    );
    rowsHtml += `
      <tr>
        <td style="border:1px solid #ddd; padding:6px; text-align:center;">${idx + 1}</td>
        <td style="border:1px solid #ddd; padding:6px; font-weight:600;">${escapeHtml(fac?.faculty_id || 'N/A')}</td>
        <td style="border:1px solid #ddd; padding:6px;">${escapeHtml(fac?.name || 'Unknown')}</td>
        <td style="border:1px solid #ddd; padding:6px;">${escapeHtml(fac?.present_designation || 'N/A')}</td>
        <td style="border:1px solid #ddd; padding:6px;">${escapeHtml(m.role_title)}</td>
        <td style="border:1px solid #ddd; padding:6px; text-align:center;">${escapeHtml(m.responsibility_scope)}</td>
        <td style="border:1px solid #ddd; padding:6px;">${linkedDocs.map((d) => escapeHtml(d.document_title)).join(', ') || 'None'}</td>
      </tr>
    `;
  });

  printWindow.document.write(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>NBA SAR - ${escapeHtml(criterionCode)} ${escapeHtml(meta.title)}</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; padding: 24px; color: #111; }
        .header { border-bottom: 2px solid #2563eb; padding-bottom: 12px; margin-bottom: 20px; }
        h1 { font-size: 20px; margin: 0 0 4px; color: #1e3a8a; }
        h2 { font-size: 15px; margin: 0; color: #4b5563; }
        table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 11px; }
        th { background: #f3f4f6; border: 1px solid #ddd; padding: 8px; text-align: left; }
        @media print { button { display: none; } body { padding: 0; } }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>NATIONAL BOARD OF ACCREDITATION (NBA) TIER-II REPORT</h1>
        <h2>Criterion ${escapeHtml(criterionCode)}: ${escapeHtml(meta.title)} (Max Marks: ${meta.maxMarks})</h2>
        <p style="font-size:12px; color:#6b7280; margin:4px 0 0;">AccrediSaaS Central Faculty Master Module • Generated: ${new Date().toLocaleString()}</p>
      </div>
      <table>
        <thead>
          <tr>
            <th>S.N.</th>
            <th>Faculty ID</th>
            <th>Name</th>
            <th>Designation</th>
            <th>Assigned NBA Role</th>
            <th>Scope</th>
            <th>Evidence Attached</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <script>window.onload = function() { window.print(); };</script>
    </body>
    </html>
  `);
  printWindow.document.close();
}
