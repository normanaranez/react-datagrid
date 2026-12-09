import { DataGrid } from '@normanaranez/react-datagrid';
import { personColumns } from './columns';
import { people } from './mockApi';

const data = people(500);

// Drag across cells (or Shift+arrows) to select a range, then Ctrl/Cmd+C.
// The copy is tab-separated, so it pastes straight into Excel or Sheets.
export default function CellRange() {
  return <DataGrid columns={personColumns} data={data} getRowId={(r) => r.id} height={420} enableCellSelection copyHeaders />;
}
