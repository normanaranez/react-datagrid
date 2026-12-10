import { DataGrid } from '@normanaranez/react-gridwise';
import { personColumns } from './columns';
import { fetchAllPeople, fetchPeople } from './mockApi';

// With infinite loading only some rows are in memory. "All rows" calls
// `fetchAllForExport`, shows progress and can be cancelled.
export default function ExportAll() {
  return (
    <DataGrid
      columns={personColumns}
      fetchPage={fetchPeople}
      fetchAllForExport={fetchAllPeople}
      getRowId={(r) => r.id}
      height={420}
    />
  );
}
