import type { RowData } from '@tanstack/react-table';
import type { GridColumn } from '../types';

/** Columns split into pin regions, plus the window of center columns being rendered. */
export interface ColumnLayout<TData extends RowData> {
  start: GridColumn<TData>[];
  center: GridColumn<TData>[];
  end: GridColumn<TData>[];
  startWidth: number;
  centerWidth: number;
  endWidth: number;
  totalWidth: number;
  /** Center columns currently rendered (column virtualization). */
  visibleCenter: GridColumn<TData>[];
  /** Pixel offset of the first rendered center column. */
  centerOffset: number;
  /** Rendered range in center-column space `[first, last]` pixels, for header groups. */
  centerRange: [number, number];
  /** Every visible leaf column in display order. */
  displayColumns: GridColumn<TData>[];
  /** 1-based `aria-colindex` by column id. */
  ariaColIndex: Map<string, number>;
}
