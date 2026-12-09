import type { ExportCellValue, GridColumnMeta } from '../../types';
import type { ExportHeaderCell } from './exportModel';

export interface ExportLeaf {
  id: string;
  /** Ancestors from the top-level group down to the leaf itself. */
  path: { id: string; label: string }[];
}

/**
 * Header rows for grouped columns, top row first. Groups are top-aligned and
 * consecutive leaves under the same group are merged into one spanning cell;
 * leaf labels always sit in the last row.
 */
export function buildExportHeaderRows(leaves: ReadonlyArray<ExportLeaf>): ExportHeaderCell[][] {
  const depth = Math.max(1, ...leaves.map((l) => l.path.length));
  const rows: ExportHeaderCell[][] = [];
  for (let r = 0; r < depth; r++) {
    const row: (ExportHeaderCell & { key: string })[] = [];
    for (const leaf of leaves) {
      const isLast = r === depth - 1;
      const groupLevel = r < leaf.path.length - 1;
      const node = isLast ? leaf.path[leaf.path.length - 1] : groupLevel ? leaf.path[r] : undefined;
      const key = node && !isLast ? `g:${node.id}` : `leaf:${leaf.id}:${r}`;
      const prev = row[row.length - 1];
      if (prev && node && !isLast && prev.key === key) prev.span += 1;
      else row.push({ key, label: node?.label ?? '', span: 1 });
    }
    rows.push(row.map(({ label, span }) => ({ label, span })));
  }
  return rows;
}

/**
 * Value written to CSV/Excel: `exportValue` wins; raw numbers, booleans and
 * dates stay typed (so Excel can sum them); otherwise the formatted text.
 */
export function getExportValue(value: unknown, row: unknown, meta: GridColumnMeta | undefined): ExportCellValue {
  if (meta?.exportValue) return meta.exportValue(value, row);
  if (value === null || value === undefined) return null;
  if (typeof value === 'number' || typeof value === 'boolean' || value instanceof Date) return value;
  if (meta?.valueFormatter) return meta.valueFormatter(value, row);
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

/** Display value used for clipboard copy (always text, formatted). */
export function getCopyValue(value: unknown, row: unknown, meta: GridColumnMeta | undefined): string {
  if (meta?.valueFormatter) return meta.valueFormatter(value, row);
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}
