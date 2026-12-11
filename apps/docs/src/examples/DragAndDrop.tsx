import { DataGrid, type GridColumnDef } from '@normanaranez/react-gridwise';
import { groupedPersonColumns } from './columns';
import { people, type Person } from './mockApi';

const data = people(300);

// "ID" is locked: it can't be moved and nothing can be dropped before it.
// Keyboard: focus a header, press Space, move with the arrows, Space to drop.
const columns: GridColumnDef<Person>[] = [
  { accessorKey: 'id', header: 'ID', size: 90, meta: { lockPosition: true } },
  ...groupedPersonColumns,
];

export default function DragAndDrop() {
  return (
    <DataGrid
      columns={columns}
      data={data}
      getRowId={(r) => r.id}
      height={420}
      onColumnOrderChange={(order, { columnId }) => console.info('moved', columnId, order)}
    />
  );
}
