import type { Cell, Row } from 'write-excel-file/browser';
import type { ExportCellValue } from '../../types';
import { downloadBlob, type ExportTable } from './exportModel';

function toCell(value: ExportCellValue): Cell {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') return { value, type: Number };
  if (typeof value === 'boolean') return { value, type: Boolean };
  if (value instanceof Date) return { value, type: Date, format: 'yyyy-mm-dd' };
  return { value: String(value), type: String };
}

/** Rows for the sheet: grouped headers become merged (column-spanning) cells. */
export function toExcelRows(table: ExportTable, includeHeaders = true): Row[] {
  const rows: Row[] = [];
  if (includeHeaders) {
    for (const headerRow of table.headerRows) {
      const row: Row = [];
      for (const h of headerRow) {
        row.push({ value: h.label, type: String, fontWeight: 'bold', columnSpan: h.span, align: h.span > 1 ? 'center' : 'left' });
        for (let i = 1; i < h.span; i++) row.push(null);
      }
      rows.push(row);
    }
  }
  for (const r of table.rows) rows.push(r.map(toCell));
  return rows;
}

/** Writes an .xlsx file. The Excel writer is loaded on first use. */
export async function exportExcel(table: ExportTable, fileName: string, includeHeaders = true): Promise<void> {
  const { default: writeXlsxFile } = await import('write-excel-file/browser');
  const blob = await writeXlsxFile(toExcelRows(table, includeHeaders), {
    columns: table.columns.map((c) => ({ width: Math.max(8, Math.round(c.width / 7)) })),
    stickyRowsCount: includeHeaders ? table.headerRows.length : 0,
  }).toBlob();
  downloadBlob(blob, fileName.endsWith('.xlsx') ? fileName : `${fileName}.xlsx`);
}
