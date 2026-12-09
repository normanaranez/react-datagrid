'use client';
import type { RowData } from '@tanstack/react-table';
import type { GridColumnDef } from '../../types';
import { useGridUi } from '../../components/GridContext';
import { IconChevronDown, IconChevronRight } from '../../components/Icons';
import { EXPAND_COLUMN_ID } from '../../core/columns';
import type { GridRow } from '../../types';

function ExpandToggle<TData extends RowData>({ row }: { row: GridRow<TData> }) {
  const { grid } = useGridUi<TData>();
  const expanded = row.getIsExpanded();
  return (
    <button
      type="button"
      aria-label={expanded ? grid.locale.collapseRow : grid.locale.expandRow}
      aria-expanded={expanded}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        toggleDetail(grid.table, row, grid.options.expandMode ?? 'multiple');
      }}
      className="rounded p-0.5 hover:bg-dg-hover"
    >
      {expanded ? <IconChevronDown /> : <IconChevronRight />}
    </button>
  );
}

/** Expands a row's detail panel; in `single` mode other rows collapse first. */
export function toggleDetail<TData extends RowData>(
  table: { setExpanded: (updater: Record<string, boolean>) => void },
  row: GridRow<TData>,
  mode: 'single' | 'multiple',
): void {
  const next = !row.getIsExpanded();
  if (mode === 'single') table.setExpanded(next ? { [row.id]: true } : {});
  else row.toggleExpanded(next);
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
    header: () => null,
    cell: (ctx) => <ExpandToggle row={ctx.row} />,
    meta: { label: 'Expand', align: 'center', exportable: false, movable: false },
  } as GridColumnDef<TData>;
}
