import { DataGrid, localStorageAdapter } from '@normanaranez/react-datagrid';
import { personColumns } from './columns';
import { people } from './mockApi';

const data = people(300);
const storage = localStorageAdapter('docs');

// Move, resize, sort or filter, then reload the page: the layout comes back.
// Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z undo and redo layout changes.
export default function Persistence() {
  return <DataGrid columns={personColumns} data={data} getRowId={(r) => r.id} height={420} storage={storage} storageKey="persistence-example" />;
}
