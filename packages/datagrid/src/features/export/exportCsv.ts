import type { ExportCellValue } from '../../types';
import { downloadBlob, type ExportTable } from './exportModel';

export function toCsvField(value: ExportCellValue | string): string {
  if (value === null || value === undefined) return '';
  let text = value instanceof Date ? value.toISOString() : String(value);
  // Spreadsheets run text starting with = + - @ (or a tab/CR) as a formula
  // ("CSV injection"); a leading apostrophe makes it plain text. Numbers are left alone.
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(value)) text = `'${text}`;
  return /[",\n\r]/.test(text) || /^\s|\s$/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/**
 * CSV text. Group header rows are flattened: a group label is repeated over
 * each column it spans, so every row has the same number of fields.
 */
export function toCsv(table: ExportTable, includeHeaders = true): string {
  const lines: string[] = [];
  if (includeHeaders) {
    for (const row of table.headerRows) {
      lines.push(row.flatMap((h) => Array.from({ length: h.span }, () => toCsvField(h.label))).join(','));
    }
  }
  for (const row of table.rows) lines.push(row.map(toCsvField).join(','));
  return lines.join('\r\n');
}

export function exportCsv(table: ExportTable, fileName: string, includeHeaders = true): void {
  // BOM so Excel opens UTF-8 correctly.
  const blob = new Blob(['﻿', toCsv(table, includeHeaders)], { type: 'text/csv;charset=utf-8' });
  downloadBlob(blob, fileName.endsWith('.csv') ? fileName : `${fileName}.csv`);
}
