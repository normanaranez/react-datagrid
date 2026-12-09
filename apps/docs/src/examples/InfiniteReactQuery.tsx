import { DataGrid } from '@normanaranez/react-datagrid';
import { useGridInfiniteQuery } from '@normanaranez/react-datagrid/react-query';
import { personColumns } from './columns';
import { fetchPeople } from './mockApi';

// With React Query the pages live in the query cache: leave the page and come
// back, and the rows are still there.
export default function InfiniteReactQuery() {
  const { dataSource, gridProps } = useGridInfiniteQuery({
    queryKey: ['people'],
    fetchPage: fetchPeople,
    pageSize: 100,
    staleTime: 60_000,
  });
  return <DataGrid columns={personColumns} dataSource={dataSource} {...gridProps} getRowId={(r) => r.id} height={460} />;
}
