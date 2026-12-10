'use client';
import type { RowData } from '@tanstack/react-table';
import type { GridColumn } from '../../types';
import { useGridUi } from '../../components/GridContext';
import { formatValue } from '../../core/format';
import { getAggregatedValue, leafRowsOf } from './useRowGrouping';
import { combineAggregates } from './serverGroups';

const justify = { left: 'justify-start', center: 'justify-center', right: 'justify-end' } as const;

/** Pinned footer with `meta.aggregation` totals over every loaded (filtered) row. */
export function FooterTotals<TData extends RowData>() {
  const { grid, layout, rowHeight } = useGridUi<TData>();
  const leaves = grid.rows.flatMap(leafRowsOf);
  const first = layout.displayColumns.find((c) => !c.id.startsWith('__'))?.id;
  const cell = (c: GridColumn<TData>) => {
    const agg = c.columnDef.meta?.aggregation;
    const content =
      c.id === first && !agg
        ? grid.locale.total
        : agg
          ? formatValue(
              grid.serverGroups ? combineAggregates(agg, grid.serverGroups.topGroups, c.id) : getAggregatedValue(leaves, c),
              undefined,
              c.columnDef.meta,
              grid.locale.code,
            )
          : '';
    return (
      <div
        key={c.id}
        role="gridcell"
        className={`dg-cell flex shrink-0 items-center border-e border-dg-border font-semibold ${justify[grid.actions.getAlign(c.id).align]}`}
        style={{ width: c.getSize(), height: rowHeight }}
      >
        {content}
      </div>
    );
  };
  return (
    <div role="rowgroup" className="sticky bottom-0 z-20 border-t-2 border-dg-border bg-dg-header" style={{ width: layout.totalWidth }}>
      <div role="row" className="flex">
        {layout.start.length ? (
          <div className="dg-pinned-start sticky start-0 z-10 flex bg-dg-header" style={{ width: layout.startWidth }}>
            {layout.start.map(cell)}
          </div>
        ) : null}
        <div className="flex" style={{ width: layout.centerWidth }}>
          <div aria-hidden className="shrink-0" style={{ width: layout.centerOffset }} />
          {layout.visibleCenter.map(cell)}
        </div>
        {layout.end.length ? (
          <div className="dg-pinned-end sticky end-0 z-10 flex bg-dg-header" style={{ width: layout.endWidth }}>
            {layout.end.map(cell)}
          </div>
        ) : null}
      </div>
    </div>
  );
}
