import { useState } from 'react';
import { DataGrid, type SelectionState } from '@normanaranez/react-datagrid';
import { personColumns } from './columns';
import { fetchPeople } from './mockApi';

// "Select all" on an infinite grid selects every row on the server, not only the
// loaded ones. The selection is stored as "all, except these ids".
export default function SelectAcrossPages() {
  const [selection, setSelection] = useState<SelectionState | null>(null);
  return (
    <div>
      <DataGrid
        columns={personColumns}
        fetchPage={fetchPeople}
        getRowId={(r) => r.id}
        height={400}
        selectionMode="multiple"
        checkboxSelection
        onSelectionChange={(state) => setSelection(state)}
      />
      <pre className="mt-2 overflow-x-auto rounded bg-zinc-100 p-2 text-xs dark:bg-zinc-900">
        {JSON.stringify(selection, null, 2)}
      </pre>
    </div>
  );
}
