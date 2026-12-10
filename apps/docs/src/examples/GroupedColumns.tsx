import { DataGrid } from '@normanaranez/react-gridwise';
import { groupedPersonColumns } from './columns';
import { people } from './mockApi';

const data = people(300);

// Columns with `columns: [...]` become header groups. Drag a child header:
// it only moves among its siblings. Drag a group header: the whole group moves.
export default function GroupedColumns() {
  return <DataGrid columns={groupedPersonColumns} data={data} getRowId={(r) => r.id} height={420} aria-label="Employees" />;
}
