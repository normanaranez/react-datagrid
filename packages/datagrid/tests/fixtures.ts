import type { GridColumnDef } from '../src';

export interface Person {
  id: string;
  firstName: string;
  lastName: string;
  age: number;
  city: string;
  joined: string;
}

const cities = ['Paris', 'Berlin', 'Tokyo', 'Lima'];
export function makePeople(n: number): Person[] {
  return Array.from({ length: n }, (_, i) => ({
    id: String(i + 1),
    firstName: `First${i + 1}`,
    lastName: `Last${i + 1}`,
    age: 20 + (i % 40),
    city: cities[i % cities.length] as string,
    joined: `2024-0${(i % 9) + 1}-1${i % 9}`,
  }));
}

export const flatColumns: GridColumnDef<Person>[] = [
  { accessorKey: 'firstName', header: 'First name' },
  { accessorKey: 'lastName', header: 'Last name' },
  { accessorKey: 'age', header: 'Age', meta: { dataType: 'number' } },
  { accessorKey: 'city', header: 'City', meta: { filterType: 'set' } },
];

export const groupedColumns: GridColumnDef<Person>[] = [
  {
    id: 'name',
    header: 'Name',
    columns: [
      { accessorKey: 'firstName', header: 'First name' },
      { accessorKey: 'lastName', header: 'Last name' },
    ],
  },
  {
    id: 'details',
    header: 'Details',
    columns: [
      { accessorKey: 'age', header: 'Age', meta: { dataType: 'number' } },
      { accessorKey: 'city', header: 'City' },
    ],
  },
  { accessorKey: 'joined', header: 'Joined', meta: { dataType: 'date' } },
];
