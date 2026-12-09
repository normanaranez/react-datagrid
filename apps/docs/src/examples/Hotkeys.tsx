import { DataGrid } from '@normanaranez/react-datagrid';
import { personColumns } from './columns';
import { people } from './mockApi';

const data = people(300);

// Rebind or disable any shortcut. Press ? inside the grid to see the list.
export default function Hotkeys() {
  return (
    <DataGrid
      columns={personColumns}
      data={data}
      getRowId={(r) => r.id}
      height={420}
      enableCellSelection
      hotkeys={{ bindings: { toggleSidebar: 'Mod+Shift+S', export: null } }}
    />
  );
}
