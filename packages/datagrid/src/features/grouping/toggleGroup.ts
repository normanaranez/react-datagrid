import type { ExpandedState, RowData } from '@tanstack/react-table';
import type { GridRow } from '../../types';
import { EXPAND_ALL_KEY, isServerNode } from './serverGroups';

/**
 * Opens or closes a group row. TanStack's `row.toggleExpanded` treats `expanded === true` ("Expand all") as every row
 * being open, but a last-level server group stays closed then (opening it would load its rows), so a click on it would
 * do nothing. This works from what each row reports instead.
 */
export function toggleGroupRow<TData extends RowData>(row: GridRow<TData>, open = !row.getIsExpanded()): void {
  if (open === row.getIsExpanded()) return;
  row.table.setExpanded((old: ExpandedState) => {
    // Server groups keep "Expand all" and record this group as an exception, so groups that load later still open.
    if (isServerNode(row.original) && (old === true || old[EXPAND_ALL_KEY])) {
      return { ...(old === true ? { [EXPAND_ALL_KEY]: true } : old), [row.id]: open };
    }
    const next: Record<string, boolean> = {};
    if (old === true) {
      for (const r of Object.values(row.table.getRowModel().rowsById)) if (r.getIsExpanded()) next[r.id] = true;
    } else Object.assign(next, old);
    if (open) next[row.id] = true;
    else delete next[row.id];
    return next;
  });
}
