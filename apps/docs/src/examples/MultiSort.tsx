import { DataGrid } from '@normanaranez/react-datagrid';
import { personColumns } from './columns';
import { people } from './mockApi';

const data = people(1000);

// Click a header to sort; Shift+click (or Shift+Enter) adds a secondary sort.
// The small numbers next to the arrows show the sort order.
export default function MultiSort() {
  return (
    <DataGrid
      columns={personColumns}
      data={data}
      getRowId={(r) => r.id}
      height={420}
      initialConfig={{ sorting: [{ id: 'department', desc: false }, { id: 'salary', desc: true }] }}
    />
  );
}
