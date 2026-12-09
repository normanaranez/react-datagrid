import type { GridColumnDef } from '@normanaranez/react-datagrid';
import { currency, type Person } from './mockApi';

const usd = currency();

/** Flat person columns shared by several examples. */
export const personColumns: GridColumnDef<Person>[] = [
  { accessorKey: 'firstName', header: 'First name' },
  { accessorKey: 'lastName', header: 'Last name' },
  { accessorKey: 'email', header: 'Email', size: 260 },
  { accessorKey: 'age', header: 'Age', size: 90, meta: { dataType: 'number' } },
  { accessorKey: 'department', header: 'Department', meta: { filterType: 'set' } },
  { accessorKey: 'title', header: 'Title' },
  { accessorKey: 'city', header: 'City' },
  { accessorKey: 'country', header: 'Country', meta: { filterType: 'set' } },
  {
    accessorKey: 'salary',
    header: 'Salary',
    meta: { dataType: 'number', valueFormatter: (v) => usd.format(Number(v)), exportValue: (v) => Number(v) },
  },
  { accessorKey: 'status', header: 'Status', size: 120, meta: { filterType: 'set' } },
  { accessorKey: 'joined', header: 'Joined', meta: { dataType: 'date' } },
];

/** The same fields arranged in two-level header groups. */
export const groupedPersonColumns: GridColumnDef<Person>[] = [
  {
    id: 'name',
    header: 'Name',
    columns: [
      { accessorKey: 'firstName', header: 'First name' },
      { accessorKey: 'lastName', header: 'Last name' },
    ],
  },
  { accessorKey: 'email', header: 'Email', size: 260 },
  {
    id: 'work',
    header: 'Work',
    columns: [
      { accessorKey: 'department', header: 'Department', meta: { filterType: 'set' } },
      { accessorKey: 'title', header: 'Title' },
      {
        accessorKey: 'salary',
        header: 'Salary',
        meta: { dataType: 'number', valueFormatter: (v) => usd.format(Number(v)), exportValue: (v) => Number(v) },
      },
    ],
  },
  {
    id: 'location',
    header: 'Location',
    columns: [
      { accessorKey: 'city', header: 'City' },
      { accessorKey: 'country', header: 'Country', meta: { filterType: 'set' } },
    ],
  },
  { accessorKey: 'joined', header: 'Joined', meta: { dataType: 'date' } },
];
