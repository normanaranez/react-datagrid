import { useState } from 'react';
import { DataGrid, type CellEditParams, type GridColumnDef } from '@normanaranez/react-gridwise';
import { people, type Person } from './mockApi';

const STATUSES = [
  { label: 'Active', value: 'active' },
  { label: 'On leave', value: 'on-leave' },
  { label: 'Inactive', value: 'inactive' },
];

const columns: GridColumnDef<Person>[] = [
  {
    accessorKey: 'firstName',
    header: 'First name',
    meta: { editable: true, validate: (v) => (String(v ?? '').trim() ? null : 'First name is required') },
  },
  { accessorKey: 'lastName', header: 'Last name', meta: { editable: true } },
  { accessorKey: 'title', header: 'Title', meta: { editable: true } },
  { accessorKey: 'status', header: 'Status', meta: { editable: true, editor: 'select', editorOptions: STATUSES } },
  { accessorKey: 'joined', header: 'Joined', meta: { dataType: 'date', editable: true } },
];

// Row editing: every editable cell of the row opens at once. Tab moves between them without
// saving, Enter saves the whole row as one batch, Escape discards it. Leaving the row saves it.
export default function RowEditing() {
  const [rows, setRows] = useState(() => people(50));
  const [last, setLast] = useState<string>('');

  const onCellsEdit = (edits: CellEditParams<Person>[]) => {
    setRows((prev) =>
      prev.map((r) => {
        const mine = edits.filter((e) => e.rowId === r.id);
        return mine.length ? mine.reduce((acc, e) => ({ ...acc, [e.columnId]: e.newValue }), r) : r;
      }),
    );
    setLast(edits.map((e) => `${e.columnId}: ${String(e.oldValue)} → ${String(e.newValue)}`).join(', '));
  };

  return (
    <div style={{ display: 'grid', gap: 8 }}>
      <DataGrid columns={columns} data={rows} getRowId={(r) => r.id} height={380} editMode="row" onCellsEdit={onCellsEdit} />
      <p style={{ margin: 0, fontSize: 13 }} aria-live="polite">
        {last ? `Last saved row: ${last}` : 'Edit a row and press Enter to save it.'}
      </p>
    </div>
  );
}
