import type { RowData } from '@tanstack/react-table';
import type { GridRow } from '../../types';

/** Ids of the data rows under a group row, at any depth (group rows themselves excluded). */
export function groupLeafIds<TData extends RowData>(row: GridRow<TData>): string[] {
  return row
    .getLeafRows()
    .filter((r) => !r.getIsGrouped())
    .map((r) => r.id);
}

/** A group's checkbox state from its rows: checked when all are selected, mixed when some are. */
export function groupCheckState(leafIds: readonly string[], isSelected: (id: string) => boolean): 'checked' | 'mixed' | 'unchecked' {
  let selected = 0;
  for (const id of leafIds) if (isSelected(id)) selected++;
  if (selected === 0) return 'unchecked';
  return selected === leafIds.length ? 'checked' : 'mixed';
}
