import { DataGrid } from '@normanaranez/react-gridwise';
import { personColumns } from './columns';
import { fetchPeople } from './mockApi';

// `fetchPage` receives the cursor, page size, sorting, filters and an AbortSignal.
// Sorting and filtering are sent to the "server"; the grid refetches from page 1.
export default function InfiniteScroll() {
  return (
    <DataGrid
      columns={personColumns}
      fetchPage={fetchPeople}
      pageSize={100}
      loadMoreThreshold={20}
      getRowId={(r) => r.id}
      height={460}
    />
  );
}
