'use client';
import { SortableContext, horizontalListSortingStrategy } from '@dnd-kit/sortable';
import type { RowData } from '@tanstack/react-table';
import { useGridUi } from '../GridContext';
import { HeaderGroupRow } from './HeaderGroupRow';
import { FilterRow } from './FilterRow';

/**
 * Sticky header: grouped header rows and the optional floating filter row.
 * The drag & drop context is provided by `DataGrid` so headers can also be
 * dropped on the group panel.
 */
export function Header<TData extends RowData>() {
  const ui = useGridUi<TData>();
  const { grid } = ui;
  const start = grid.table.getStartHeaderGroups();
  const center = grid.table.getCenterHeaderGroups();
  const end = grid.table.getEndHeaderGroups();
  const levels = Math.max(start.length, center.length, end.length);
  const topLevelIds = grid.columnTree.map((n) => n.id);

  return (
    <div role="rowgroup" className={`sticky top-0 z-30 bg-dg-header ${ui.classNames.header ?? ''}`} style={{ width: ui.layout.totalWidth }}>
        <SortableContext id="siblings:root" items={topLevelIds} strategy={horizontalListSortingStrategy}>
          {Array.from({ length: levels }, (_, level) => (
            <HeaderGroupRow
              key={level}
              level={level}
              start={start[level]}
              center={center[level]}
              end={end[level]}
            />
          ))}
        </SortableContext>
      {ui.floatingFilters ? <FilterRow /> : null}
    </div>
  );
}
