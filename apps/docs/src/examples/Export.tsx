import { useRef } from 'react';
import { DataGrid, type DataGridRef } from '@normanaranez/react-gridwise';
import { groupedPersonColumns } from './columns';
import { people, type Person } from './mockApi';

const data = people(1000);
const button = 'rounded-md border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800';

// Exports use the current column order, visibility, sorting and filters.
// Grouped headers become merged cells in Excel. Use the toolbar's Export menu
// or call `exportData` on the ref.
export default function Export() {
  const grid = useRef<DataGridRef<Person>>(null);
  return (
    <div>
      <div className="mb-2 flex gap-2">
        <button type="button" className={button} onClick={() => void grid.current?.exportData({ format: 'csv', fileName: 'people' })}>
          Download CSV
        </button>
        <button type="button" className={button} onClick={() => void grid.current?.exportData({ format: 'xlsx', fileName: 'people' })}>
          Download Excel
        </button>
      </div>
      <DataGrid ref={grid} columns={groupedPersonColumns} data={data} getRowId={(r) => r.id} height={400} selectionMode="multiple" />
    </div>
  );
}
