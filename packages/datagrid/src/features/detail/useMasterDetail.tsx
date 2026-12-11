'use client';
import type { RowData } from '@tanstack/react-table';
import type { GridColumnDef } from '../../types';
import { useGridUi } from '../../components/GridContext';
import { IconChevronDown, IconChevronRight } from '../../components/Icons';
import { EXPAND_COLUMN_ID } from '../../core/columns';
import type { GridRow } from '../../types';

function ExpandToggle<TData extends RowData>({ row }: { row: GridRow<TData> }) {
  const { props: uiProps, grid } = useGridUi<TData>();
  // `hasDetail` said no: an empty cell.
  if (!row.getCanExpand()) return null;
  const expanded = row.getIsExpanded();
  return (
    <button
      type="button"
      aria-label={expanded ? grid.locale.collapseRow : grid.locale.expandRow}
      aria-expanded={expanded}
      // The grid keeps one tab stop (the focused cell); keyboard users toggle with the toggleExpand hotkey (Alt+Enter).
      tabIndex={-1}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        setDetail(grid.table, row, !expanded, detailModeOf(uiProps), detailToggleOf(uiProps));
      }}
      className="rounded p-0.5 hover:bg-dg-hover"
    >
      {expanded ? <IconChevronDown /> : <IconChevronRight />}
    </button>
  );
}

function DetailHeader() {
  const { grid } = useGridUi();
  return <span className="dg-sr">{grid.locale.detailColumn}</span>;
}

/** The table methods master-detail needs (kept small so the helpers are easy to test and type). */
export interface DetailTable<TData extends RowData> {
  setExpanded: (updater: Record<string, boolean>) => void;
  getCoreRowModel: () => { rows: GridRow<TData>[]; rowsById: Record<string, GridRow<TData>> };
}
interface DetailOptions<TData> {
  detailExpandMode?: 'single' | 'multiple' | undefined;
  expandMode?: 'single' | 'multiple' | undefined;
  onDetailExpandedChange?: ((row: TData, expanded: boolean) => void) | undefined;
  onDetailToggle?: ((row: TData, expanded: boolean) => void) | undefined;
}
/** The detail expand mode, from the current prop or its deprecated name. */
export const detailModeOf = (o: DetailOptions<never>): 'single' | 'multiple' => o.detailExpandMode ?? o.expandMode ?? 'multiple';
/** Calls `onDetailExpandedChange` and the deprecated `onDetailToggle`. */
export function detailToggleOf<TData>(o: DetailOptions<TData>): OnToggle<TData> {
  if (!o.onDetailExpandedChange && !o.onDetailToggle) return undefined;
  return (row, expanded) => {
    o.onDetailExpandedChange?.(row, expanded);
    o.onDetailToggle?.(row, expanded);
  };
}
type OnToggle<TData> = ((row: TData, expanded: boolean) => void) | undefined;

// From the rows, not the state: it can be `true` (all) and keep ids of rows that are gone. Runs per click, not per render.
const openIds = <TData extends RowData>(table: DetailTable<TData>): string[] =>
  table.getCoreRowModel().rows.filter((r) => r.getIsExpanded()).map((r) => r.id);

/**
 * Opens or closes a row's detail panel: the expand button, the hotkey and the ref all come here, so `hasDetail`,
 * `detailExpandMode` and `onDetailExpandedChange` apply the same way. In `single` mode opening one closes the others.
 */
export function setDetail<TData extends RowData>(
  table: DetailTable<TData>,
  row: GridRow<TData>,
  expanded: boolean,
  mode: 'single' | 'multiple',
  onToggle: OnToggle<TData>,
): void {
  // Closing always works, even for a row whose `hasDetail` turned false while it was open.
  if ((expanded && !row.getCanExpand()) || row.getIsExpanded() === expanded) return;
  const open = openIds(table);
  if (expanded && mode === 'single') {
    const byId = table.getCoreRowModel().rowsById;
    table.setExpanded({ [row.id]: true });
    for (const id of open) {
      const other = byId[id];
      if (other) onToggle?.(other.original, false);
    }
  } else {
    const next = Object.fromEntries(open.map((id) => [id, true]));
    if (expanded) next[row.id] = true;
    else delete next[row.id];
    table.setExpanded(next);
  }
  onToggle?.(row.original, expanded);
}

/** Opens every panel that has a detail (`multiple` mode only) or closes them all. */
export function setAllDetails<TData extends RowData>(
  table: DetailTable<TData>,
  expanded: boolean,
  mode: 'single' | 'multiple',
  onToggle: OnToggle<TData>,
): void {
  if (expanded && mode === 'single') return;
  const open = new Set(openIds(table));
  const rows = table.getCoreRowModel().rows.filter((r) => r.getCanExpand());
  const changed = rows.filter((r) => open.has(r.id) !== expanded);
  table.setExpanded(expanded ? Object.fromEntries(rows.map((r) => [r.id, true])) : {});
  for (const r of changed) onToggle?.(r.original, expanded);
}

export function createExpandColumn<TData extends RowData>(): GridColumnDef<TData> {
  return {
    id: EXPAND_COLUMN_ID,
    size: 40,
    minSize: 40,
    maxSize: 40,
    enableSorting: false,
    enableColumnFilter: false,
    enableGlobalFilter: false,
    enableResizing: false,
    enableHiding: false,
    enableCellSelection: false,
    header: () => <DetailHeader />,
    cell: (ctx) => <ExpandToggle row={ctx.row} />,
    meta: { label: 'Expand', align: 'center', exportable: false, movable: false },
  } as GridColumnDef<TData>;
}
