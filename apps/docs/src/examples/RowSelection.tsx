import { useState } from 'react';
import { DataGrid } from '@normanaranez/react-gridwise';
import { personColumns } from './columns';
import { people, type Person } from './mockApi';

const data = people(500);

// Click a row to select it, Ctrl/Cmd+click to toggle, Shift+click for a range.
// Inactive employees can't be selected.
export default function RowSelection() {
  const [selected, setSelected] = useState<Person[]>([]);
  return (
    <div>
      <DataGrid
        columns={personColumns}
        data={data}
        getRowId={(r) => r.id}
        height={400}
        selectionMode="multiple"
        checkboxSelection
        isRowSelectable={(r) => r.status !== 'inactive'}
        onSelectionChange={(_state, rows) => setSelected(rows)}
      />
      <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400" aria-live="polite">
        {selected.length} selected
        {selected.length > 0 ? `: ${selected.slice(0, 3).map((p) => p.firstName).join(', ')}${selected.length > 3 ? '…' : ''}` : ''}
      </p>
    </div>
  );
}
