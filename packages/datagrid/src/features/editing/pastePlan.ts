import type { CellSelectionBounds } from '@tanstack/react-table';

export interface PasteTarget {
  rowIndex: number;
  columnIndex: number;
  text: string;
}

export interface PlanPasteArgs {
  /** Parsed clipboard text (`parseTsv`). */
  matrix: string[][];
  /** The selected range, if any. Indexes are rendered rows and data columns, as copy uses them. */
  bounds: CellSelectionBounds | null;
  focused: { rowIndex: number; columnIndex: number } | null;
  rowCount: number;
  columnCount: number;
}

/**
 * Where each pasted value goes. One value with a multi-cell range fills the range; otherwise the matrix starts at
 * the range's top-left (or the focused cell) and is clipped at the grid's edges.
 */
export function planPaste({ matrix, bounds, focused, rowCount, columnCount }: PlanPasteArgs): { cells: PasteTarget[] } {
  const cells: PasteTarget[] = [];
  const first = matrix[0];
  if (!first || first.length === 0) return { cells };
  const inside = (r: number, c: number) => r >= 0 && c >= 0 && r < rowCount && c < columnCount;

  const single = matrix.length === 1 && first.length === 1;
  const multiRange = !!bounds && (bounds.maxRowIndex > bounds.minRowIndex || bounds.maxColumnIndex > bounds.minColumnIndex);
  if (single && bounds && multiRange) {
    const text = first[0] as string;
    for (let r = bounds.minRowIndex; r <= bounds.maxRowIndex; r++)
      for (let c = bounds.minColumnIndex; c <= bounds.maxColumnIndex; c++) if (inside(r, c)) cells.push({ rowIndex: r, columnIndex: c, text });
    return { cells };
  }

  const start = bounds ? { rowIndex: bounds.minRowIndex, columnIndex: bounds.minColumnIndex } : focused;
  if (!start) return { cells };
  matrix.forEach((line, i) =>
    line.forEach((text, j) => {
      const r = start.rowIndex + i;
      const c = start.columnIndex + j;
      if (inside(r, c)) cells.push({ rowIndex: r, columnIndex: c, text });
    }),
  );
  return { cells };
}
