import { DataGrid } from '@normanaranez/react-gridwise';
import { personColumns } from './columns';
import { people } from './mockApi';

const data = people(2000);

// Text, number, date and set filters are picked from `meta.filterType`
// or `meta.dataType`. Floating filters add a quick-filter row under the headers.
export default function Filtering() {
  return (
    <DataGrid
      columns={personColumns}
      data={data}
      getRowId={(r) => r.id}
      height={460}
      floatingFilters
      initialConfig={{ columnFilters: [{ id: 'age', value: { kind: 'number', op: 'greaterThanOrEqual', value: 40 } }] }}
    />
  );
}
