'use client';
import { useEffect, useState } from 'react';
import { useDebouncedCallback } from '@tanstack/react-pacer';
import type { RowData } from '@tanstack/react-table';
import type { GridColumn } from '../../types';
import { useGridUi } from '../GridContext';
import { getFilterType } from '../../features/filter/ColumnFilter';
import { isColumnFilterValue, type ColumnFilterValue } from '../../features/filter/filterFns';
import { isSystemColumn } from '../../core/columns';
import { IconFilter } from '../Icons';

function toText(v: ColumnFilterValue | undefined): string {
  if (!v) return '';
  if (v.kind === 'text') return v.value ?? '';
  if (v.kind === 'number') return v.value === undefined ? '' : String(v.value);
  if (v.kind === 'date') return v.value ?? '';
  return v.values.join(', ');
}

/** A compact filter input under each column header ("floating filter"). */
function FloatingFilter<TData extends RowData>({ column }: { column: GridColumn<TData> }) {
  const ui = useGridUi<TData>();
  const { grid } = ui;
  const type = getFilterType(column.columnDef.meta);
  const raw = grid.config.columnFilters.find((f) => f.id === column.id)?.value;
  const value = isColumnFilterValue(raw) ? raw : undefined;
  const [text, setText] = useState(toText(value));
  useEffect(() => setText(toText(value)), [value]);

  const commit = useDebouncedCallback(
    (s: string) => {
      if (type === 'number') {
        const n = s.trim() === '' ? undefined : Number(s);
        const op = value?.kind === 'number' ? value.op : 'equals';
        grid.actions.setColumnFilter(column.id, n === undefined ? undefined : { kind: 'number', op, value: n });
      } else if (type === 'date') {
        grid.actions.setColumnFilter(column.id, s ? { kind: 'date', op: value?.kind === 'date' ? value.op : 'on', value: s } : undefined);
      } else {
        grid.actions.setColumnFilter(column.id, s ? { kind: 'text', op: value?.kind === 'text' ? value.op : 'contains', value: s } : undefined);
      }
    },
    { wait: 250 },
  );

  const label = `${grid.locale.filter} ${grid.getLabel(column.id)}`;
  if (isSystemColumn(column.id) || !column.getCanFilter()) {
    return <div role="gridcell" className="h-full shrink-0 border-e border-b border-dg-border bg-dg-header" style={{ width: column.getSize() }} />;
  }
  return (
    <div
      role="gridcell"
      className={`flex h-full shrink-0 items-center gap-1 border-e border-b border-dg-border bg-dg-header px-1 ${ui.classNames.filterCell ?? ui.classNames.filterRow ?? ''}`}
      style={{ width: column.getSize() }}
    >
      {type === 'set' ? (
        <button
          type="button"
          className="flex h-6 w-full items-center gap-1 truncate rounded-dg border border-dg-input-border bg-dg-input px-1.5 text-start text-dg-muted"
          aria-label={label}
          onClick={() => ui.setFilterOpenFor(column.id)}
        >
          <IconFilter />
          <span className="truncate">{toText(value)}</span>
        </button>
      ) : (
        <input
          type={type === 'number' ? 'number' : type === 'date' ? 'date' : 'text'}
          aria-label={label}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            commit(e.target.value);
          }}
          onKeyDown={(e) => e.stopPropagation()}
          className="h-6 w-full min-w-0 rounded-dg border border-dg-input-border bg-dg-input px-1.5 text-dg-text outline-none focus-visible:border-dg-accent"
        />
      )}
    </div>
  );
}

export function FilterRow<TData extends RowData>() {
  const { layout, rowHeight, grid } = useGridUi<TData>();
  return (
    <div role="row" aria-rowindex={grid.table.getHeaderGroups().length + 1} className="flex" style={{ height: Math.max(32, rowHeight), width: layout.totalWidth }}>
      {layout.start.length ? (
        <div className="dg-pinned-start sticky start-0 z-20 flex" style={{ width: layout.startWidth }}>
          {layout.start.map((c) => <FloatingFilter key={c.id} column={c} />)}
        </div>
      ) : null}
      <div className="flex" style={{ width: layout.centerWidth }}>
        <div aria-hidden className="shrink-0" style={{ width: layout.centerOffset }} />
        {layout.visibleCenter.map((c) => <FloatingFilter key={c.id} column={c} />)}
      </div>
      {layout.end.length ? (
        <div className="dg-pinned-end sticky end-0 z-20 flex" style={{ width: layout.endWidth }}>
          {layout.end.map((c) => <FloatingFilter key={c.id} column={c} />)}
        </div>
      ) : null}
    </div>
  );
}
