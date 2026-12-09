'use client';
import { memo, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { FlexRender, type RowData } from '@tanstack/react-table';
import type { GridHeader } from '../../types';
import { useGridUi } from '../GridContext';
import { HeaderMenu } from './HeaderMenu';
import { Popover } from '../Menu/Popover';
import { ColumnFilter } from '../../features/filter/ColumnFilter';
import { ResizeHandle } from '../../features/resize/ResizeHandle';
import { SortIndicator } from '../../features/sort/SortIndicator';
import { IconFilter, IconMenu } from '../Icons';
import { isSystemColumn } from '../../core/columns';

const justify = { left: 'justify-start', center: 'justify-center', right: 'justify-end' } as const;
const textAlign = { left: 'text-start', center: 'text-center', right: 'text-end' } as const;

export interface HeaderCellProps<TData extends RowData> {
  header: GridHeader<TData>;
  /** Number of header rows this cell spans (leaf columns span the remaining rows). */
  rowSpan: number;
  ariaColIndex: number | undefined;
  /** Sibling-group drag & drop is disabled while the column is locked or not movable. */
  dragDisabled: boolean;
  parentId: string | null;
}

function HeaderCellInner<TData extends RowData>({ header, ariaColIndex, dragDisabled, parentId }: HeaderCellProps<TData>) {
  const ui = useGridUi<TData>();
  const { grid } = ui;
  const column = header.column;
  const id = column.id;
  const isGroup = header.subHeaders.length > 0 || column.columns.length > 0;
  const isSystem = isSystemColumn(id);
  const label = grid.getLabel(id);
  const { headerAlign } = grid.actions.getAlign(id);
  const menuRef = useRef<HTMLButtonElement>(null);
  const filterRef = useRef<HTMLButtonElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const filterOpen = ui.filterOpenFor === id;

  const sortable = useSortable({
    id,
    disabled: dragDisabled || isSystem,
    data: { parentId, kind: 'header' },
    attributes: { role: 'columnheader', roleDescription: 'sortable column header', tabIndex: 0 },
  });

  const sorted = column.getIsSorted();
  const canSort = !isGroup && column.getCanSort();
  const canFilter = !isGroup && !isSystem && column.getCanFilter();
  const filtered = !isGroup && column.getIsFiltered();
  const sortIndex = column.getSortIndex();
  const multiSort = grid.config.sorting.length > 1;

  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    if (!canSort) return;
    column.getToggleSortingHandler()?.(e);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    // dnd-kit's keyboard sensor (Space picks the column up).
    if (!isSystem) sortable.listeners?.onKeyDown?.(e);
    if (e.defaultPrevented) return;
    if (e.key === 'Enter' && canSort) {
      e.preventDefault();
      column.toggleSorting(undefined, e.shiftKey);
    } else if (e.key === 'ArrowDown' && e.altKey && canFilter) {
      e.preventDefault();
      ui.setFilterOpenFor(id);
    } else if ((e.key === 'F10' && e.shiftKey) || e.key === 'ContextMenu') {
      e.preventDefault();
      setMenuOpen(true);
    }
  };

  const style: CSSProperties = {
    width: header.getSize(),
    transform: CSS.Translate.toString(sortable.transform),
    transition: sortable.transition,
    opacity: sortable.isDragging ? 0.5 : 1,
  };
  const over = sortable.isOver && !sortable.isDragging;

  return (
    <div
      ref={sortable.setNodeRef}
      {...(isSystem ? {} : sortable.attributes)}
      {...(isSystem ? {} : sortable.listeners)}
      role="columnheader"
      tabIndex={0}
      aria-colindex={ariaColIndex}
      aria-colspan={isGroup ? header.colSpan : undefined}
      aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : canSort ? 'none' : undefined}
      data-col-id={id}
      data-header-group={isGroup || undefined}
      onClick={onClick}
      onKeyDown={onKeyDown}
      onContextMenu={(e) => {
        if (isSystem) return;
        e.preventDefault();
        setMenuOpen(true);
      }}
      className={`dg-cell group/header relative flex h-full shrink-0 items-center gap-1 border-e border-b border-dg-border bg-dg-header text-dg-header-text select-none ${canSort ? 'cursor-pointer' : ''} ${over ? 'bg-dg-hover' : ''} ${ui.classNames.headerCell ?? ''}`}
      style={{ ...style, fontWeight: 'var(--dg-header-font-weight)' as CSSProperties['fontWeight'] }}
    >
      {over ? <span aria-hidden className="absolute inset-y-1 start-0 w-0.5 rounded bg-dg-accent" /> : null}
      <div className={`flex min-w-0 flex-1 items-center gap-1 ${justify[headerAlign]}`}>
        <span className={`truncate ${textAlign[headerAlign]}`}>
          {header.isPlaceholder ? null : <FlexRender header={header} />}
        </span>
        <SortIndicator direction={sorted} index={sortIndex} multi={multiSort} />
      </div>
      {filtered ? (
        <span className="shrink-0 text-dg-accent" role="img" aria-label={grid.locale.activeFilters}>
          <IconFilter fill="currentColor" width={12} height={12} />
        </span>
      ) : null}
      {canFilter || !isSystem ? (
        <span
          className={`absolute inset-y-0 end-1.5 flex items-center gap-0.5 bg-dg-header ps-1 opacity-0 group-hover/header:opacity-100 focus-within:opacity-100 ${menuOpen || filterOpen ? 'opacity-100' : ''}`}
        >
          {canFilter ? (
            <button
              ref={filterRef}
              type="button"
              aria-label={`${grid.locale.filter} ${label}`}
              aria-haspopup="dialog"
              aria-expanded={filterOpen}
              onPointerDown={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                ui.setFilterOpenFor(filterOpen ? null : id);
              }}
              className={`rounded p-0.5 hover:bg-dg-hover ${filtered ? 'text-dg-accent' : 'text-dg-muted'}`}
            >
              <IconFilter fill={filtered ? 'currentColor' : 'none'} />
            </button>
          ) : null}
          {!isSystem ? (
            <button
              ref={menuRef}
              type="button"
              aria-label={grid.locale.columnMenu(label)}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onPointerDown={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                setMenuOpen((o) => !o);
              }}
              className="rounded p-0.5 text-dg-muted hover:bg-dg-hover"
            >
              <IconMenu />
            </button>
          ) : null}
        </span>
      ) : null}
      {column.getCanResize() && !isSystem ? (
        <ResizeHandle header={header} label={grid.locale.resizeColumn(label)} onAutosize={() => ui.autosize(header.getLeafHeaders().map((h) => h.column.id))} />
      ) : null}
      {menuOpen ? (
        <HeaderMenu column={column} isGroup={isGroup} anchor={menuRef.current} open onClose={() => setMenuOpen(false)} />
      ) : null}
      {filterOpen ? (
        <Popover
          open
          anchor={filterRef.current}
          container={ui.portal}
          onClose={() => ui.setFilterOpenFor(null)}
          label={`${grid.locale.filter} ${label}`}
        >
          <ColumnFilter column={column} />
        </Popover>
      ) : null}
    </div>
  );
}

export const HeaderCell = memo(HeaderCellInner) as typeof HeaderCellInner;

export function PlaceholderHeaderCell({ width }: { width: number }) {
  return <div aria-hidden className="h-full shrink-0 border-e border-dg-border bg-dg-header" style={{ width }} />;
}
