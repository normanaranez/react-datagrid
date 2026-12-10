import { DataGrid, type GridColumnDef } from '@normanaranez/react-gridwise';
import { currency, fetchPeople, mockFetchGroups, type Person } from './mockApi';

const usd = currency();

// On the server, a group row shows the `aggregates` its `fetchGroups` result carries,
// keyed by column id. Here the "server" sends `salary` (sum) and `age` (avg).
const columns: GridColumnDef<Person>[] = [
  { accessorKey: 'firstName', header: 'First name', size: 140 },
  { accessorKey: 'lastName', header: 'Last name', size: 140 },
  { accessorKey: 'country', header: 'Country', meta: { filterType: 'set' } },
  { accessorKey: 'department', header: 'Department', meta: { filterType: 'set' } },
  { accessorKey: 'title', header: 'Title' },
  { accessorKey: 'age', header: 'Age (avg)', size: 110, meta: { dataType: 'number', aggregation: 'avg', valueFormatter: (v) => Number(v).toFixed(1) } },
  {
    accessorKey: 'salary',
    header: 'Salary (sum)',
    size: 150,
    meta: { dataType: 'number', aggregation: 'sum', valueFormatter: (v) => usd.format(Number(v)) },
  },
];

// 100,000 rows that never reach the browser at once: each level of groups is one
// `fetchGroups` request, and a group's rows load through `fetchPage` when it opens.
export default function ServerGroupingGrid() {
  return (
    <DataGrid
      columns={columns}
      fetchPage={fetchPeople}
      fetchGroups={mockFetchGroups}
      getRowId={(r) => r.id}
      height={480}
      showGroupPanel
      showFooterTotals
      groupDefaultExpanded={1}
      initialConfig={{ grouping: ['country', 'department'] }}
    />
  );
}
