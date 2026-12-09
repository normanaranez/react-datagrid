import type { ExportCellValue } from '../../types';

export interface ExportHeaderCell {
  label: string;
  /** Number of leaf columns this header spans. */
  span: number;
}

export interface ExportColumn {
  id: string;
  label: string;
  width: number;
  dataType?: 'text' | 'number' | 'date' | 'boolean';
}

/** A grid flattened for export: header rows (outer groups first), leaf columns and values. */
export interface ExportTable {
  headerRows: ExportHeaderCell[][];
  columns: ExportColumn[];
  rows: ExportCellValue[][];
}

export function downloadBlob(blob: Blob, fileName: string): void {
  if (typeof document === 'undefined') return;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
