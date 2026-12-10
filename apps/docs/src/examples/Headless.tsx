import { useDataGrid } from '@normanaranez/react-gridwise/headless';
import { personColumns } from './columns';
import { people } from './mockApi';

const data = people(20);

// `useDataGrid` gives you the same state, persistence, sorting and filtering
// with your own markup. Here: a plain <table>.
export default function Headless() {
  const grid = useDataGrid({ columns: personColumns.slice(0, 6), data, getRowId: (r) => r.id, storageKey: 'headless' });
  const leaves = grid.table.getVisibleLeafColumns();
  return (
    <div className="overflow-x-auto">
      <input
        type="search"
        placeholder="Search…"
        aria-label="Search"
        className="mb-2 rounded-md border border-zinc-300 px-2 py-1 text-sm dark:border-zinc-700 dark:bg-zinc-900"
        value={grid.config.globalFilter ?? ''}
        onChange={(e) => grid.actions.setGlobalFilter(e.target.value)}
      />
      <table className="w-full text-sm">
        <thead>
          <tr>
            {leaves.map((col) => {
              const sorted = col.getIsSorted();
              return (
                <th key={col.id} className="border-b p-2 text-start" aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : 'none'}>
                  <button type="button" onClick={col.getToggleSortingHandler()}>
                    {grid.getLabel(col.id)} {sorted === 'asc' ? '▲' : sorted === 'desc' ? '▼' : ''}
                  </button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {grid.rows.map((row) => (
            <tr key={row.id} className="odd:bg-zinc-50 dark:odd:bg-zinc-900">
              {row.getVisibleCells().map((cell) => (
                <td key={cell.id} className="p-2">
                  {String(cell.getValue() ?? '')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
