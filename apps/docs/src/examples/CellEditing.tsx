import { useRef, useState } from 'react';
import { DataGrid, type CellEditParams, type GridColumnDef } from '@normanaranez/react-gridwise';
import { currency, people, savePerson, type Person } from './mockApi';

const usd = currency();
const DEPARTMENTS = ['Design', 'Engineering', 'Finance', 'Legal', 'Marketing', 'Operations', 'Sales', 'Support'];

const columns: GridColumnDef<Person>[] = [
  {
    accessorKey: 'firstName',
    header: 'First name',
    meta: { editable: true, validate: (v) => (String(v ?? '').trim() ? null : 'First name is required') },
  },
  { accessorKey: 'lastName', header: 'Last name', meta: { editable: true } },
  { accessorKey: 'email', header: 'Email', size: 260, meta: { editable: true } },
  {
    accessorKey: 'age',
    header: 'Age',
    size: 90,
    meta: { dataType: 'number', editable: true, validate: (v) => (typeof v === 'number' && v >= 18 && v <= 99 ? null : 'Age must be 18–99') },
  },
  {
    accessorKey: 'department',
    header: 'Department',
    meta: { editable: true, editor: 'select', editorOptions: DEPARTMENTS.map((d) => ({ label: d, value: d })) },
  },
  {
    accessorKey: 'salary',
    header: 'Salary',
    meta: { dataType: 'number', editable: true, valueFormatter: (v) => (v === null || v === undefined || v === '' ? '' : usd.format(Number(v))) },
  },
  { accessorKey: 'joined', header: 'Joined', meta: { dataType: 'date', editable: true } },
  { accessorKey: 'city', header: 'City (read-only)' },
];

// Double-click, press Enter or F2, or just start typing to edit. Enter saves and moves down,
// Tab saves and moves right, Escape cancels. The save is async: a salary over $250,000 or an
// email without "@" is rejected by the fake server, and the cell shows the error.
export default function CellEditing() {
  const [rows, setRows] = useState(() => people(200));
  // The newest edit per cell, so a slow older save never overwrites a newer value.
  const latest = useRef(new Map<string, number>());

  const onCellEdit = async ({ rowId, columnId, newValue }: CellEditParams<Person>) => {
    const key = `${rowId}:${columnId}`;
    const n = (latest.current.get(key) ?? 0) + 1;
    latest.current.set(key, n);
    await savePerson(rowId, columnId, newValue);
    // Saved: put the value in your own state. The grid shows the edit until then.
    if (latest.current.get(key) === n) setRows((prev) => prev.map((r) => (r.id === rowId ? { ...r, [columnId]: newValue } : r)));
  };

  return <DataGrid columns={columns} data={rows} getRowId={(r) => r.id} height={420} onCellEdit={onCellEdit} />;
}
