/**
 * Minimal reproduction for @normanaranez/react-gridwise.
 *
 * Edit this file until it shows the bug, then remove everything that isn't
 * needed to trigger it. See README.md for how to share it.
 */
import { DataGrid, type GridColumnDef } from '@normanaranez/react-gridwise';

interface Person {
  id: string;
  name: string;
  email: string;
  age: number;
  department: string;
  joined: string;
}

// Keep columns outside the component (or memoize them) so they stay stable.
const columns: GridColumnDef<Person>[] = [
  { accessorKey: 'name', header: 'Name' },
  { accessorKey: 'email', header: 'Email', size: 240 },
  { accessorKey: 'age', header: 'Age', size: 90, meta: { dataType: 'number' } },
  { accessorKey: 'department', header: 'Department', meta: { filterType: 'set' } },
  { accessorKey: 'joined', header: 'Joined', meta: { dataType: 'date' } },
];

const data: Person[] = [
  { id: '1', name: 'Ada Lovelace', email: 'ada@example.com', age: 36, department: 'Engineering', joined: '2019-03-14' },
  { id: '2', name: 'Grace Hopper', email: 'grace@example.com', age: 45, department: 'Engineering', joined: '2017-07-01' },
  { id: '3', name: 'Alan Turing', email: 'alan@example.com', age: 41, department: 'Research', joined: '2020-11-23' },
  { id: '4', name: 'Katherine Johnson', email: 'katherine@example.com', age: 52, department: 'Research', joined: '2015-02-09' },
  { id: '5', name: 'Linus Torvalds', email: 'linus@example.com', age: 33, department: 'Operations', joined: '2022-05-30' },
  { id: '6', name: 'Margaret Hamilton', email: 'margaret@example.com', age: 48, department: 'Operations', joined: '2016-09-12' },
];

export default function App() {
  return (
    <main style={{ padding: 24, fontFamily: 'system-ui, sans-serif' }}>
      <h1 style={{ fontSize: 18 }}>DataGrid reproduction</h1>
      <p>Describe the bug here: what to click, what you expected, what happened.</p>
      <DataGrid
        columns={columns}
        data={data}
        getRowId={(row) => row.id}
        height={360}
        aria-label="People"
      />
    </main>
  );
}
