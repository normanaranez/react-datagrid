import type { RowData } from '@tanstack/react-table';
import type { GridColumn, GridRow } from '../../types';
import { aggregate } from './aggregations';

/** Aggregated value of `column` over the leaf rows below a group row (or all rows). */
export function getAggregatedValue<TData extends RowData>(
  rows: ReadonlyArray<GridRow<TData>>,
  column: GridColumn<TData>,
): unknown {
  const kind = column.columnDef.meta?.aggregation;
  if (!kind) return undefined;
  const values = rows.map((r) => r.getValue(column.id));
  return aggregate(kind, values);
}

/** Leaf rows under a row, or the row itself. */
export function leafRowsOf<TData extends RowData>(row: GridRow<TData>): GridRow<TData>[] {
  return row.getIsGrouped() ? row.getLeafRows().filter((r) => !r.getIsGrouped()) : [row];
}
