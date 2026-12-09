'use client';
import { memo, type MouseEvent } from 'react';
import { FlexRender, type RowData } from '@tanstack/react-table';
import type { GridCell } from '../../types';
import { useGridUi } from '../GridContext';
import { CellErrorBoundary } from './CellErrorBoundary';
import { formatValue } from '../../core/format';
import { isSystemColumn } from '../../core/columns';

const justify = { left: 'justify-start', center: 'justify-center', right: 'justify-end' } as const;
const textAlign = { left: 'text-start', center: 'text-center', right: 'text-end' } as const;

export interface CellProps<TData extends RowData> {
  cell: GridCell<TData>;
  /** Alignment comes in as a prop so the cell re-renders only when it changes. */
  align: 'left' | 'center' | 'right';
  ariaColIndex: number | undefined;
  selected: boolean;
  focused: boolean;
  edges: { top: boolean; bottom: boolean; left: boolean; right: boolean } | null;
  rowHeight: number | undefined;
  /** Width as a prop so memoized cells update on resize. */
  width: number;
}

function CellInner<TData extends RowData>({ cell, align, ariaColIndex, selected, focused, edges, rowHeight, width }: CellProps<TData>) {
  const ui = useGridUi<TData>();
  const { grid } = ui;
  const column = cell.column;
  const info = grid.getColumnInfo(column.id);
  const hasRenderer = isSystemColumn(column.id) || (info?.def as { cell?: unknown } | undefined)?.cell !== undefined;
  const value = cell.getValue();

  const content = hasRenderer ? (
    <CellErrorBoundary
      resetKey={value}
      onError={(error) => ui.onRenderError?.(error, { rowId: cell.row.id, columnId: column.id })}
      fallback={
        <span className="text-dg-danger" role="img" aria-label={grid.locale.renderError} title={grid.locale.renderError}>
          ⚠ {grid.locale.renderError}
        </span>
      }
    >
      <FlexRender cell={cell} />
    </CellErrorBoundary>
  ) : (
    formatValue(value, cell.row.original, column.columnDef.meta, grid.locale.code)
  );

  const onMouseDown = (e: MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0 || isSystemColumn(column.id)) return;
    cell.getSelectionStartHandler()(e);
  };

  return (
    <div
      role="gridcell"
      aria-colindex={ariaColIndex}
      aria-selected={selected || undefined}
      data-col-id={column.id}
      data-range={selected || undefined}
      data-focused={focused || undefined}
      data-edge-top={edges?.top || undefined}
      data-edge-bottom={edges?.bottom || undefined}
      data-edge-start={edges?.left || undefined}
      data-edge-end={edges?.right || undefined}
      tabIndex={focused ? 0 : -1}
      onMouseDown={onMouseDown}
      onMouseEnter={(e) => {
        if (grid.table._isSelectingCells) cell.getSelectionExtendHandler()(e);
      }}
      onClick={(e) => grid.options.onCellClick?.({ row: cell.row, columnId: column.id, value, event: e })}
      onContextMenu={(e) => {
        if (grid.options.onCellContextMenu) {
          e.preventDefault();
          grid.options.onCellContextMenu({ row: cell.row, columnId: column.id, value, event: e });
        }
      }}
      className={`dg-cell flex shrink-0 items-center overflow-hidden border-e border-b border-dg-border ${justify[align]} ${ui.classNames.cell ?? ''}`}
      style={{ width, minHeight: rowHeight }}
    >
      <div className={`dg-cell-content min-w-0 truncate ${textAlign[align]}`}>{content}</div>
    </div>
  );
}

export const Cell = memo(CellInner) as typeof CellInner;
