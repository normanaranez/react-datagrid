'use client';
import type { RowData } from '@tanstack/react-table';
import type { GridRow } from '../../types';
import { useGridUi } from '../../components/GridContext';
import { CellErrorBoundary } from '../../components/Body/CellErrorBoundary';

/**
 * Detail panel under an expanded row. It stays pinned to the visible width of
 * the grid while the row scrolls horizontally, and its height is measured.
 */
export function DetailRow<TData extends RowData>({ row }: { row: GridRow<TData> }) {
  const { grid, scrollRef } = useGridUi<TData>();
  const { renderDetail, detailHeight = 'auto' } = grid.options;
  if (!renderDetail) return null;
  const width = scrollRef.current?.clientWidth;
  return (
    <div
      role="region"
      aria-label={`${grid.locale.expandRow} ${row.id}`}
      className="sticky start-0 overflow-auto border-b border-dg-border bg-dg-bg p-3"
      style={{ width, height: detailHeight === 'auto' ? undefined : detailHeight }}
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <CellErrorBoundary fallback={<span className="text-dg-danger">{grid.locale.renderError}</span>}>
        {renderDetail(row)}
      </CellErrorBoundary>
    </div>
  );
}
