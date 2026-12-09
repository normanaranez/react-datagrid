import { DataGrid } from '@normanaranez/react-datagrid';
import { groupedPersonColumns } from './columns';
import { people } from './mockApi';

const data = people(300);

// The sidebar lists every column as a tree: show/hide, search, pin, align,
// and drag to reorder with the same rules as the headers.
export default function Sidebar() {
  return (
    <DataGrid
      columns={groupedPersonColumns}
      data={data}
      getRowId={(r) => r.id}
      height={460}
      sidebar={{ position: 'right', tabs: ['columns', 'filters'], defaultTab: 'columns' }}
      initialConfig={{ sidebarOpen: true }}
    />
  );
}
