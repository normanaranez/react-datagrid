'use client';
import { useEffect, useRef } from 'react';
import type { CellContext, RowData } from '@tanstack/react-table';
import type { GridFeatures } from '../../core/features';
import type { GridColumnDef } from '../../types';
import { useGridUi } from '../../components/GridContext';
import { SELECT_COLUMN_ID } from '../../core/columns';

function Checkbox({
  checked,
  indeterminate,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  indeterminate?: boolean;
  onChange: (e: React.MouseEvent<HTMLInputElement>) => void;
  label: string;
  disabled?: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = !!indeterminate;
  }, [indeterminate]);
  return (
    <input
      ref={ref}
      type="checkbox"
      className="size-4 cursor-pointer accent-[var(--dg-accent)]"
      checked={checked}
      disabled={disabled}
      aria-label={label}
      readOnly
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        onChange(e);
      }}
    />
  );
}

function SelectAllCheckbox() {
  const { grid } = useGridUi();
  const { selection, rows, locale } = grid;
  if (grid.options.selectionMode !== 'multiple') return null;
  const loadedIds = rows.map((r) => r.id);
  const selectedLoaded = loadedIds.filter((id) => selection.isSelected(id)).length;
  const all = loadedIds.length > 0 && selectedLoaded === loadedIds.length;
  return (
    <Checkbox
      checked={all}
      indeterminate={selectedLoaded > 0 && !all}
      label={locale.selectAllRows}
      onChange={() => {
        if (all) selection.clear();
        else selection.setRows(loadedIds, true);
      }}
    />
  );
}

function RowCheckbox<TData extends RowData>({ ctx }: { ctx: CellContext<GridFeatures, TData, unknown> }) {
  const { grid } = useGridUi<TData>();
  const { row } = ctx;
  const selectable = grid.options.isRowSelectable ? grid.options.isRowSelectable(row.original) : true;
  return (
    <Checkbox
      checked={grid.selection.isSelected(row.id)}
      disabled={!selectable}
      label={grid.locale.selectRow}
      onChange={(e) => grid.selection.toggle(row.id, row.index, e.shiftKey)}
    />
  );
}

/** The checkbox column, pinned to the start edge. */
export function createSelectionColumn<TData extends RowData>(): GridColumnDef<TData> {
  return {
    id: SELECT_COLUMN_ID,
    size: 44,
    minSize: 44,
    maxSize: 44,
    enableSorting: false,
    enableColumnFilter: false,
    enableGlobalFilter: false,
    enableResizing: false,
    enableHiding: false,
    enableCellSelection: false,
    header: () => <SelectAllCheckbox />,
    cell: (ctx) => <RowCheckbox ctx={ctx} />,
    meta: { label: 'Selection', align: 'center', headerAlign: 'center', exportable: false, movable: false },
  } as GridColumnDef<TData>;
}
