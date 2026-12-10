import { DataGrid, type GridColumnDef } from '@normanaranez/react-gridwise';
import { allPeople, METRIC_COUNT, type Person } from './mockApi';
import { personColumns } from './columns';

// 100,000 rows × 49 columns. Only the visible rows *and* columns are rendered.
const metricColumns: GridColumnDef<Person>[] = Array.from({ length: METRIC_COUNT }, (_, i) => ({
  id: `m${i + 1}`,
  accessorFn: (row: Person) => row[`m${i + 1}`],
  header: `Metric ${i + 1}`,
  size: 110,
  meta: { dataType: 'number' as const },
}));

const columns = [...personColumns, ...metricColumns];
const data = allPeople();

export default function Virtualization() {
  return (
    <DataGrid
      columns={columns}
      data={data}
      getRowId={(r) => r.id}
      height={520}
      initialConfig={{ columnPinning: { left: ['firstName'], right: [] } }}
    />
  );
}
