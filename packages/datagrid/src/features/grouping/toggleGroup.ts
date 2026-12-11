import type { ExpandedState, RowData, TableFeature } from '@tanstack/react-table';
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

type ExpandPrototype = {
  toggleExpanded: (this: GridRow<RowData>, expanded?: boolean) => void;
  getToggleExpandedHandler: (this: GridRow<RowData>) => () => void;
};

/**
 * Sends TanStack's own `row.toggleExpanded()` (and its click handler) for server group rows through `toggleGroupRow`,
 * so headless code that calls them works under "Expand all" too. Listed after `rowExpandingFeature`, whose methods it wraps.
 */
export const serverGroupExpandingFeature: TableFeature = {
  assignRowPrototype: (prototype) => {
    const p = prototype as ExpandPrototype;
    const base = p.toggleExpanded;
    p.toggleExpanded = function (expanded) {
      // A "load more" row has nothing to open; TanStack's own toggle would still rewrite "Expand all" as a list of ids.
      if (!isServerNode(this.original)) base.call(this, expanded);
      else if (this.original.__dgServer === 'group') toggleGroupRow(this, expanded);
    };
    p.getToggleExpandedHandler = function () {
      return () => this.getCanExpand() && this.toggleExpanded();
    };
  },
};
