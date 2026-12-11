import { useState } from 'react';
import { DataGrid, type CellEditorProps, type CellEditParams, type GridColumnDef } from '@normanaranez/react-gridwise';
import { people, type Person } from './mockApi';

/** A 0–5 rating slider. Enter saves, Escape cancels, Tab saves and moves on. */
function RatingEditor({ value, onChange, onCommit, onCancel, ariaLabel }: CellEditorProps) {
  const rating = typeof value === 'number' ? value : 0;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, width: '100%', padding: '0 6px' }}>
      <input
        type="range"
        min={0}
        max={5}
        step={0.5}
        value={rating}
        aria-label={ariaLabel}
        autoFocus
        style={{ flex: 1 }}
        onChange={(e) => onChange(Number(e.target.value))}
        onKeyDown={(e) => {
          if (e.key === 'Enter') onCommit('down');
          else if (e.key === 'Escape') onCancel();
          else if (e.key === 'Tab') {
            e.preventDefault();
            onCommit(e.shiftKey ? 'previous' : 'next');
          }
        }}
      />
      <output style={{ width: 28, textAlign: 'right' }}>{rating.toFixed(1)}</output>
    </div>
  );
}

const columns: GridColumnDef<Person>[] = [
  { accessorKey: 'firstName', header: 'First name' },
  { accessorKey: 'lastName', header: 'Last name' },
  {
    accessorKey: 'rating',
    header: 'Rating',
    size: 200,
    meta: {
      dataType: 'number',
      editable: true,
      editor: RatingEditor,
      valueFormatter: (v) => `${'★'.repeat(Math.round(Number(v)))}${'☆'.repeat(5 - Math.round(Number(v)))} ${Number(v).toFixed(1)}`,
    },
  },
  { accessorKey: 'title', header: 'Title' },
];

// meta.editor accepts your own component. It gets the draft value and onChange/onCommit/onCancel.
export default function CustomEditor() {
  const [rows, setRows] = useState(() => people(50));
  const onCellEdit = ({ rowId, columnId, newValue }: CellEditParams<Person>) =>
    setRows((prev) => prev.map((r) => (r.id === rowId ? { ...r, [columnId]: newValue } : r)));
  return <DataGrid columns={columns} data={rows} getRowId={(r) => r.id} height={380} onCellEdit={onCellEdit} />;
}
