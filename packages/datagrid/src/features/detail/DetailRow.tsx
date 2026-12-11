'use client';
import type { RowData } from '@tanstack/react-table';
import type { GridRow } from '../../types';
import { useGridUi } from '../../components/GridContext';
import { CellErrorBoundary } from '../../components/Body/CellErrorBoundary';
import { isSystemColumn } from '../../core/columns';

/**
 * Detail panel under an expanded row. It stays pinned to the visible width of
 * the grid while the row scrolls horizontally, and its height is measured.
 */
export function DetailRow<TData extends RowData>({ row, index }: { row: GridRow<TData>; index: number }) {
  const ui = useGridUi<TData>();
  const { grid, scrollRef } = ui;
  const { renderDetail, detailHeight = 'auto' } = grid.options;
  if (!renderDetail) return null;
  const width = scrollRef.current?.clientWidth;
  // The number a screen reader announces for the row itself (Row's aria-rowindex counts the header rows).
  const rowNumber = ui.headerRowCount + index + 1;
  // A row may only contain cells: the panel sits in one cell spanning the row, pinned to the visible width.
  return (
    <div role="gridcell" aria-colspan={row.getVisibleCells().length} data-dg-detail="" className="sticky start-0" style={{ width }}>
      <div
        role="region"
        aria-label={grid.locale.detailPanel(rowNumber)}
        className="overflow-auto border-b border-dg-border bg-dg-bg p-3"
        style={{ height: detailHeight === 'auto' ? undefined : detailHeight }}
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          // No stopPropagation here: hotkeys listen on the document, so stopping the key would also silence a
          // nested grid's shortcuts. The grid ignores panel keys itself (useGridHotkeys `run`, isGridTarget).
          // Escape goes back to the row, unless something in the panel used it (a menu, a nested editor).
          if (e.key !== 'Escape' || e.defaultPrevented) return;
          // A portaled popup (date picker, dropdown) bubbles through React to here; its Escape is its own.
          // So is the Escape of an open combobox or menu button, which closes its popup.
          const target = e.target as Element;
          if (!e.currentTarget.contains(target)) return;
          const open = target.closest('[aria-expanded="true"]');
          if (open && e.currentTarget.contains(open)) return;
          e.preventDefault();
          const focused = grid.table.getFocusedCell();
          const columnId =
            focused?.row.id === row.id
              ? focused.column.id
              : row.getVisibleCells().find((c) => !isSystemColumn(c.column.id))?.column.id;
          if (columnId) ui.focusCell(row.id, columnId);
        }}
      >
        <CellErrorBoundary fallback={<span className="text-dg-danger">{grid.locale.renderError}</span>}>
          {renderDetail(row)}
        </CellErrorBoundary>
      </div>
    </div>
  );
}
