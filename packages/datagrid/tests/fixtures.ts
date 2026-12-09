import type { GridColumnDef } from '../src';
import { buildColumnTree, type ColumnLike } from '../src/core/columnTree';
import { CONFIG_VERSION, type ConfigDefaults } from '../src/features/persistence/config';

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

/* -------------------------------------------------------------------------- */
/* Column tree fixtures for the pure column helpers                            */
/* -------------------------------------------------------------------------- */

/** Short-hand to build a `ColumnLike` (the TanStack column shape the tree needs). */
export function col(id: string, children: ColumnLike[] = [], depth = 0): ColumnLike {
  const withDepth = (c: ColumnLike, d: number): ColumnLike => ({
    id: c.id,
    depth: d,
    columns: c.columns.map((child) => withDepth(child, d + 1)),
  });
  return withDepth({ id, depth, columns: children }, depth);
}

/**
 * The same hierarchy as `groupedColumns`:
 *   name    → firstName, lastName
 *   details → age, city
 *   joined
 */
export const groupedColumnLikes: ColumnLike[] = [
  col('name', [col('firstName'), col('lastName')]),
  col('details', [col('age'), col('city')]),
  col('joined'),
];

export const groupedLeafOrder = ['firstName', 'lastName', 'age', 'city', 'joined'];

/** Config defaults for the grouped column tree. */
export const makeDefaults = (overrides: Partial<ConfigDefaults> = {}): ConfigDefaults => ({
  tree: buildColumnTree(groupedColumnLikes),
  alignment: {},
  columnVisibility: {},
  density: 'standard',
  sidebarOpen: false,
  version: CONFIG_VERSION,
  ...overrides,
});
