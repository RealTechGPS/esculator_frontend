import { format } from 'date-fns';

export type ExportFormat = 'csv' | 'xlsx' | 'pdf';

export type ExportCellValue = string | number | boolean | null | undefined;

export interface ExportColumn<T> {
  header: string;
  accessor: (row: T) => ExportCellValue;
  /** Keep numeric values typed as numbers in Excel instead of text. */
  isNumber?: boolean;
}

export interface ExportResult<T> {
  rows: T[];
  truncated: boolean;
}

export const DEFAULT_EXPORT_MAX_ROWS = 2000;
const EXPORT_PAGE_SIZE = 100;

/**
 * Neutralizes spreadsheet formula injection for string values starting with
 * =, +, -, @, tab, or carriage return.
 */
export function sanitizeCellText(value: ExportCellValue): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  const raw = String(value);
  return /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
}

function formatPlainCell(value: ExportCellValue): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return String(value);
}

function csvCell(value: ExportCellValue): string {
  const safe = sanitizeCellText(value);
  return `"${safe.replace(/"/g, '""')}"`;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function buildExportFileName(base: string, ext: ExportFormat): string {
  const slug = base
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'export';
  const stamp = format(new Date(), 'yyyy-MM-dd');
  return `${slug}-${stamp}.${ext}`;
}

/**
 * Fetches paginated rows matching active filters across pages, capped safely
 * at maxRows (default 2,000).
 */
export async function fetchAllPaginatedRows<T>(
  fetchPage: (page: number, limit: number) => Promise<{ items: T[]; totalPages: number }>,
  maxRows = DEFAULT_EXPORT_MAX_ROWS
): Promise<ExportResult<T>> {
  const rows: T[] = [];
  let page = 1;
  let totalPages = 1;
  let truncated = false;

  do {
    const res = await fetchPage(page, EXPORT_PAGE_SIZE);
    rows.push(...(res.items ?? []));
    totalPages = Math.max(1, res.totalPages || 1);
    page += 1;

    if (rows.length >= maxRows) {
      if (rows.length > maxRows || page <= totalPages) {
        truncated = true;
      }
      rows.length = Math.min(rows.length, maxRows);
      break;
    }
  } while (page <= totalPages);

  return { rows, truncated };
}

export interface TableExportPayload<T> {
  fileBase: string;
  title: string;
  subtitle?: string;
  sheetName?: string;
  columns: ExportColumn<T>[];
  rows: T[];
}

export function exportToCsv<T>({ fileBase, columns, rows }: TableExportPayload<T>): void {
  const headerLine = columns.map((c) => csvCell(c.header)).join(',');
  const bodyLines = rows.map((row) => columns.map((c) => csvCell(c.accessor(row))).join(','));
  const csv = `\uFEFF${[headerLine, ...bodyLines].join('\r\n')}`;
  triggerBlobDownload(
    new Blob([csv], { type: 'text/csv;charset=utf-8;' }),
    buildExportFileName(fileBase, 'csv')
  );
}

export async function exportToExcel<T>({
  fileBase,
  title,
  subtitle,
  sheetName = 'Export',
  columns,
  rows,
}: TableExportPayload<T>): Promise<void> {
  const excelMod = await import('exceljs');
  const ExcelJS = excelMod.default ?? excelMod;

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'AI Escalator';
  workbook.created = new Date();

  const safeSheetName = sheetName.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31).trim() || 'Export';
  const sheet = workbook.addWorksheet(safeSheetName);

  const colCount = Math.max(1, columns.length);
  const generatedLabel = `Generated: ${format(new Date(), 'dd MMM yyyy, HH:mm')}`;
  const subtitleText = [subtitle, generatedLabel, `Rows: ${rows.length}`]
    .filter(Boolean)
    .join('  •  ');

  // Row 1: Title banner
  sheet.mergeCells(1, 1, 1, colCount);
  const titleCell = sheet.getCell(1, 1);
  titleCell.value = title;
  titleCell.font = { bold: true, size: 14, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF123B32' },
  };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  sheet.getRow(1).height = 28;

  // Row 2: Subtitle / timestamp
  sheet.mergeCells(2, 1, 2, colCount);
  const subCell = sheet.getCell(2, 1);
  subCell.value = subtitleText;
  subCell.font = { size: 10, color: { argb: 'FF475569' } };
  subCell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFF1F5F9' },
  };
  subCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  sheet.getRow(2).height = 20;

  // Row 3: Column headers
  const headerRow = sheet.getRow(3);
  columns.forEach((col, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.value = col.header;
    cell.font = { bold: true, size: 11, color: { argb: 'FFFFFFFF' } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF16A36A' },
    };
    cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
    cell.border = {
      bottom: { style: 'thin', color: { argb: 'FF123B32' } },
    };
  });
  headerRow.height = 24;

  // Data rows starting at row 4
  const maxWidths = columns.map((c) => c.header.length);
  rows.forEach((row, rIdx) => {
    const excelRow = sheet.getRow(rIdx + 4);
    const isAlt = rIdx % 2 === 1;
    columns.forEach((col, cIdx) => {
      const rawVal = col.accessor(row);
      const cell = excelRow.getCell(cIdx + 1);
      if (col.isNumber && typeof rawVal === 'number' && Number.isFinite(rawVal)) {
        cell.value = rawVal;
        maxWidths[cIdx] = Math.max(maxWidths[cIdx], String(rawVal).length);
      } else {
        const safeText = sanitizeCellText(rawVal);
        cell.value = safeText;
        maxWidths[cIdx] = Math.max(maxWidths[cIdx], safeText.length);
      }
      cell.font = { size: 10, color: { argb: 'FF0F172A' } };
      cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: false };
      if (isAlt) {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFF8FAFC' },
        };
      }
      cell.border = {
        bottom: { style: 'hair', color: { argb: 'FFE2E8F0' } },
      };
    });
  });

  columns.forEach((_col, idx) => {
    const column = sheet.getColumn(idx + 1);
    column.width = Math.min(48, Math.max(12, maxWidths[idx] + 4));
  });

  sheet.views = [{ state: 'frozen', ySplit: 3 }];

  const buffer = await workbook.xlsx.writeBuffer();
  triggerBlobDownload(
    new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    buildExportFileName(fileBase, 'xlsx')
  );
}

export async function exportToPdf<T>({
  fileBase,
  title,
  subtitle,
  columns,
  rows,
}: TableExportPayload<T>): Promise<void> {
  const [{ jsPDF }, autoTableMod] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  const autoTable = autoTableMod.default;

  const orientation = columns.length > 5 ? 'landscape' : 'portrait';
  const doc = new jsPDF({ orientation, unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const generatedLabel = `Generated: ${format(new Date(), 'dd MMM yyyy, HH:mm')}`;
  const metaLine = [subtitle, generatedLabel, `Rows: ${rows.length}`].filter(Boolean).join('  •  ');

  // Branded header banner
  doc.setFillColor(18, 59, 50); // #123B32
  doc.rect(0, 0, pageWidth, 56, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text(title, 28, 28);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(209, 250, 229);
  doc.text(metaLine, 28, 44);

  autoTable(doc, {
    startY: 70,
    head: [columns.map((c) => c.header)],
    body: rows.map((row) => columns.map((c) => formatPlainCell(c.accessor(row)))),
    margin: { left: 28, right: 28, bottom: 34, top: 70 },
    styles: {
      font: 'helvetica',
      fontSize: columns.length > 8 ? 7 : 8,
      cellPadding: 4.5,
      textColor: [15, 23, 42],
      lineColor: [226, 232, 240],
      lineWidth: 0.4,
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: [18, 59, 50],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: columns.length > 8 ? 7.5 : 8.5,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    didDrawPage: (data) => {
      if (data.pageNumber > 1) {
        doc.setFillColor(18, 59, 50);
        doc.rect(0, 0, pageWidth, 44, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(12);
        doc.text(title, 28, 27);
      }
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text('AI Escalator', 28, pageHeight - 14);
      doc.text(
        `Page ${data.pageNumber}`,
        pageWidth - 28,
        pageHeight - 14,
        { align: 'right' }
      );
    },
  });

  // Patch total page count ("Page X of Y") across all pages
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i += 1) {
    doc.setPage(i);
    doc.setFillColor(255, 255, 255);
    doc.rect(pageWidth - 110, pageHeight - 24, 90, 14, 'F');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - 28, pageHeight - 14, { align: 'right' });
  }

  doc.save(buildExportFileName(fileBase, 'pdf'));
}

export async function runTableExport<T>(
  fmt: ExportFormat,
  payload: TableExportPayload<T>
): Promise<void> {
  if (fmt === 'csv') {
    exportToCsv(payload);
    return;
  }
  if (fmt === 'xlsx') {
    await exportToExcel(payload);
    return;
  }
  await exportToPdf(payload);
}
