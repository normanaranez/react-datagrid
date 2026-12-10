import { DataGrid, localStorageAdapter } from '@normanaranez/react-gridwise';
import { groupedPersonColumns } from './columns';
import { fetchAllPeople, fetchPeople, getFilterOptions } from './mockApi';

const storage = localStorageAdapter('docs');

// Everything on: 100k rows from a paged "server", grouped headers, pinning,
// floating filters, checkbox selection, cell ranges, sidebar and persistence.
export default function KitchenSink() {
  return (
    <DataGrid
      aria-label="Employees"
      columns={groupedPersonColumns}
      fetchPage={fetchPeople}
      fetchAllForExport={fetchAllPeople}
      getFilterOptions={getFilterOptions}
      getRowId={(r) => r.id}
      height={560}
      selectionMode="multiple"
      checkboxSelection
      enableCellSelection
      floatingFilters
      storage={storage}
      storageKey="kitchen-sink"
      initialConfig={{ columnPinning: { left: ['name'], right: [] } }}
    />
  );
}
