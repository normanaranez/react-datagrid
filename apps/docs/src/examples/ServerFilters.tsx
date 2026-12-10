import { DataGrid } from '@normanaranez/react-gridwise';
import { personColumns } from './columns';
import { fetchPeople, getFilterOptions } from './mockApi';

// With `fetchPage`, filtering and sorting are manual: the grid sends them to the
// server. Set filters load their options from the server too.
export default function ServerFilters() {
  return (
    <DataGrid
      columns={personColumns}
      fetchPage={fetchPeople}
      getFilterOptions={getFilterOptions}
      getRowId={(r) => r.id}
      height={460}
      floatingFilters
    />
  );
}
