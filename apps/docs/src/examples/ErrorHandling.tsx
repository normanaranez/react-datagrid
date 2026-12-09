import { DataGrid, type GridColumnDef } from '@normanaranez/react-datagrid';
import { personColumns } from './columns';
import { createFetchPeople, type Person } from './mockApi';

// Half of the requests fail. Failed pages show a retry button; a broken cell
// renderer only breaks its own cell.
const flakyFetch = createFetchPeople({ failureRate: 0.5 });

const columns: GridColumnDef<Person>[] = [
  ...personColumns,
  {
    id: 'fragile',
    header: 'Fragile cell',
    cell: ({ row }) => {
      if (row.original.rating < 2) throw new Error('Cannot render low ratings');
      return `★ ${row.original.rating}`;
    },
  },
];

export default function ErrorHandling() {
  return (
    <DataGrid
      columns={columns}
      fetchPage={flakyFetch}
      getRowId={(r) => r.id}
      height={420}
      onRenderError={(error, info) => console.warn('cell failed', info, error)}
      errorState={(error, retry) => (
        <div role="alert" className="text-center">
          <p className="mb-2">{error instanceof Error ? error.message : 'Something went wrong.'}</p>
          <button type="button" className="rounded-md border px-3 py-1" onClick={retry}>
            Try again
          </button>
        </div>
      )}
    />
  );
}
