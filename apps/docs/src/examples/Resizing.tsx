import { useRef } from 'react';
import { DataGrid, type DataGridRef } from '@normanaranez/react-datagrid';
import { groupedPersonColumns } from './columns';
import { people, type Person } from './mockApi';

const data = people(300);

// Drag a header's edge to resize. Double-click the edge to fit the content.
// Resizing a group spreads the change over its children.
export default function Resizing() {
  const grid = useRef<DataGridRef<Person>>(null);
  return (
    <div>
      <button
        type="button"
        className="mb-2 rounded-md border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700"
        onClick={() => grid.current?.autosizeColumns()}
      >
        Autosize all columns
      </button>
      <DataGrid ref={grid} columns={groupedPersonColumns} data={data} getRowId={(r) => r.id} height={400} />
    </div>
  );
}
