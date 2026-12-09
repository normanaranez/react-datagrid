'use client';
import { useGridUi } from '../GridContext';
import { ColumnFilter } from '../../features/filter/ColumnFilter';
import { isSystemColumn } from '../../core/columns';

/** Every filterable column with its filter editor. */
export function FiltersPanel() {
  const { grid } = useGridUi();
  const columns = grid.table.getAllLeafColumns().filter((c) => !isSystemColumn(c.id) && c.getCanFilter());
  if (columns.length === 0) return <p className="p-2 text-dg-muted">{grid.locale.noFilterableColumns}</p>;
  return (
    <div className="flex flex-col">
      {columns.map((c) => (
        <details key={c.id} className="border-b border-dg-border" open={c.getIsFiltered()}>
          <summary className="cursor-pointer px-2 py-1.5 font-medium">
            {grid.getLabel(c.id)}
            {c.getIsFiltered() ? <span className="ms-1.5 inline-block size-2 rounded-full bg-dg-accent" aria-label={grid.locale.activeFilters} /> : null}
          </summary>
          <ColumnFilter column={c} />
        </details>
      ))}
    </div>
  );
}
