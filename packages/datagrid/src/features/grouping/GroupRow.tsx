'use client';
import type { RowData } from '@tanstack/react-table';
import type { GridColumn, GridRow } from '../../types';
import { toggleGroupRow } from './toggleGroup';
import { useGridUi } from '../../components/GridContext';
import { Row } from '../../components/Body/Row';
import { IconChevronDown, IconChevronRight } from '../../components/Icons';
import { formatValue } from '../../core/format';
import { getAggregatedValue, leafRowsOf } from './useRowGrouping';
import { Checkbox } from '../selection/SelectionColumn';
import { SELECT_COLUMN_ID, isBlankGroupValue } from '../../core/columns';
import { isServerNode } from './serverGroups';

const justify = { left: 'justify-start', center: 'justify-center', right: 'justify-end' } as const;

function GroupCells<TData extends RowData>({ row, columns, first }: { row: GridRow<TData>; columns: GridColumn<TData>[]; first: string | undefined }) {
  const { grid, rowHeight } = useGridUi<TData>();
  const leaves = leafRowsOf(row);
  // Server grouping: the row is a group node from fetchGroups.
  const node = isServerNode(row.original) && row.original.__dgServer === 'group' ? row.original : null;
  const groupColumnId = node ? node.columnId : row.groupingColumnId;
  const groupValue = node ? ('value' in node.group ? node.group.value : node.group.key) : row.groupingValue;
  const count = node ? node.group.count : leaves.length;
  const focused = grid.table.getFocusedCell();
  const focusedColumn = focused?.row.id === row.id ? focused.column.id : undefined;
  return (
    <>
      {columns.map((column) => {
        const isLabelCell = column.id === first;
        const align = grid.actions.getAlign(column.id).align;
        let content: React.ReactNode = null;
        if (isLabelCell) {
          const expanded = row.getIsExpanded();
          content = (
            <span className="flex min-w-0 items-center gap-1" style={{ paddingInlineStart: row.depth * 16 }}>
              <button
                type="button"
                aria-label={expanded ? grid.locale.collapseRow : grid.locale.expandRow}
                aria-expanded={expanded}
                onClick={(e) => {
                  e.stopPropagation();
                  toggleGroupRow(row);
                }}
                className="rounded p-0.5 hover:bg-dg-hover"
              >
                {expanded ? <IconChevronDown /> : <IconChevronRight />}
              </button>
              <span className="truncate font-semibold">
                {groupColumnId ? `${grid.getLabel(groupColumnId)}: ` : ''}
                {isBlankGroupValue(groupValue)
                  ? grid.locale.groupBlank
                  : formatValue(groupValue, node ? undefined : row.original, groupColumnId ? grid.getColumnInfo(groupColumnId)?.meta : undefined, grid.locale.code)}
              </span>
              <span className="text-dg-muted">{grid.locale.groupRowCount(count)}</span>
            </span>
          );
        } else if (column.id === SELECT_COLUMN_ID && grid.options.selectionMode === 'multiple') {
          const state = grid.selection.checkState(row.id);
          content = (
            <Checkbox
              disabled={!!node && !grid.serverGroups?.loadedRows(node.path).length}
              checked={state === 'checked'}
              indeterminate={state === 'mixed'}
              label={`${grid.locale.selectRow} ${String(groupValue ?? '')}`.trim()}
              onChange={(e) => grid.selection.toggle(row.id, grid.rows.findIndex((r) => r.id === row.id), e.shiftKey)}
            />
          );
        } else if (node) {
          const value = node.group.aggregates?.[column.id];
          content = value === undefined ? null : formatValue(value, undefined, column.columnDef.meta, grid.locale.code);
        } else if (column.columnDef.meta?.aggregation) {
          content = formatValue(getAggregatedValue(leaves, column), undefined, column.columnDef.meta, grid.locale.code);
        }
        return (
          <div
            key={column.id}
            role="gridcell"
            data-col-id={column.id}
            data-focused={focusedColumn === column.id || undefined}
            tabIndex={focusedColumn === column.id ? 0 : -1}
            onMouseDown={(e) => {
              if (e.button === 0 && column.id !== SELECT_COLUMN_ID) grid.table.setFocusedCell(row.id, column.id);
            }}
            className={`dg-cell flex shrink-0 items-center overflow-hidden border-e border-b border-dg-border bg-dg-header ${justify[isLabelCell ? 'left' : column.id === SELECT_COLUMN_ID ? 'center' : align]}`}
            style={{ width: column.getSize(), height: rowHeight }}
          >
            {content}
          </div>
        );
      })}
    </>
  );
}

/** A group header row: expand toggle, group value, row count and aggregations. */
export function GroupRow<TData extends RowData>({ row, index, start }: { row: GridRow<TData>; index: number; start: number }) {
  const { layout } = useGridUi<TData>();
  const first = layout.displayColumns.find((c) => !c.id.startsWith('__'))?.id;
  return (
    <Row row={row} index={index} start={start} selected={false}>
      {layout.start.length ? (
        <div className="sticky start-0 z-10 flex" style={{ width: layout.startWidth }}>
          <GroupCells row={row} columns={layout.start} first={first} />
        </div>
      ) : null}
      <div className="flex" style={{ width: layout.centerWidth }}>
        <div aria-hidden className="shrink-0 bg-dg-header" style={{ width: layout.centerOffset }} />
        <GroupCells row={row} columns={layout.visibleCenter} first={first} />
      </div>
      {layout.end.length ? (
        <div className="sticky end-0 z-10 flex" style={{ width: layout.endWidth }}>
          <GroupCells row={row} columns={layout.end} first={first} />
        </div>
      ) : null}
    </Row>
  );
}
