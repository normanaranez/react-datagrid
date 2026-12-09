import type { CellSelectionBounds } from '@tanstack/react-table';

/** Merges several ranges into the bounding rectangle used for copy. */
export function mergeBounds(bounds: ReadonlyArray<CellSelectionBounds>): CellSelectionBounds | null {
  if (bounds.length === 0) return null;
  return bounds.reduce((acc, b) => ({
    minRowIndex: Math.min(acc.minRowIndex, b.minRowIndex),
    maxRowIndex: Math.max(acc.maxRowIndex, b.maxRowIndex),
    minColumnIndex: Math.min(acc.minColumnIndex, b.minColumnIndex),
    maxColumnIndex: Math.max(acc.maxColumnIndex, b.maxColumnIndex),
  }));
}

/**
 * Builds the copied matrix from a range: `getValue(rowIndex, columnIndex)` must
 * return the display value. Optionally prepends the header labels.
 */
export function rangeToMatrix(
  bounds: CellSelectionBounds,
  getValue: (rowIndex: number, columnIndex: number) => unknown,
  getHeader?: (columnIndex: number) => string,
): unknown[][] {
  const out: unknown[][] = [];
  if (getHeader) {
    const header: string[] = [];
    for (let c = bounds.minColumnIndex; c <= bounds.maxColumnIndex; c++) header.push(getHeader(c));
    out.push(header);
  }
  for (let r = bounds.minRowIndex; r <= bounds.maxRowIndex; r++) {
    const row: unknown[] = [];
    for (let c = bounds.minColumnIndex; c <= bounds.maxColumnIndex; c++) row.push(getValue(r, c));
    out.push(row);
  }
  return out;
}
