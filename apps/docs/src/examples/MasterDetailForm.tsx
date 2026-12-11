import { useState } from 'react';
import { DataGrid, type GridColumnDef } from '@normanaranez/react-gridwise';
import { people, type Person } from './mockApi';

const columns: GridColumnDef<Person>[] = [
  { accessorKey: 'firstName', header: 'First name' },
  { accessorKey: 'lastName', header: 'Last name' },
  { accessorKey: 'title', header: 'Title' },
  { accessorKey: 'status', header: 'Status', size: 120 },
];

function EditPanel({ person, onSave }: { person: Person; onSave: (next: Person) => void }) {
  const [title, setTitle] = useState(person.title);
  const [status, setStatus] = useState(person.status);
  return (
    <form
      style={{ display: 'flex', gap: 12, alignItems: 'end', flexWrap: 'wrap', fontSize: 13 }}
      onSubmit={(e) => {
        e.preventDefault();
        onSave({ ...person, title, status });
      }}
    >
      <label style={{ display: 'grid', gap: 4 }}>
        Title
        <input value={title} onChange={(e) => setTitle(e.target.value)} style={{ padding: '4px 6px', border: '1px solid #94a3b8', borderRadius: 4 }} />
      </label>
      <label style={{ display: 'grid', gap: 4 }}>
        Status
        <select value={status} onChange={(e) => setStatus(e.target.value as Person['status'])} style={{ padding: '4px 6px' }}>
          <option value="active">Active</option>
          <option value="on-leave">On leave</option>
          <option value="inactive">Inactive</option>
        </select>
      </label>
      <button type="submit" style={{ padding: '4px 12px', border: '1px solid #94a3b8', borderRadius: 4 }}>
        Save
      </button>
    </form>
  );
}

// A form in the panel. Typing here never triggers grid shortcuts, and Escape returns to the row.
export default function MasterDetailForm() {
  const [rows, setRows] = useState(() => people(100));
  return (
    <DataGrid
      columns={columns}
      data={rows}
      getRowId={(r) => r.id}
      height={420}
      renderDetail={(row) => (
        <EditPanel person={row.original} onSave={(next) => setRows((prev) => prev.map((r) => (r.id === next.id ? next : r)))} />
      )}
    />
  );
}
