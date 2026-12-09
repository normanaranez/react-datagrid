import {
  asShape,
  buildTreeFromDefs,
  getDefaultAlignment,
  indexColumnDefs,
  isSystemColumn,
  prepareColumnDefs,
  resolveColumnId,
  EXPAND_COLUMN_ID,
  SELECT_COLUMN_ID,
  type ColumnDefShape,
  type ColumnInfo,
} from '../../src/core/columns';
import type { GridColumnDef } from '../../src';
import { flatColumns, groupedColumns, type Person } from '../fixtures';

describe('resolveColumnId', () => {
  it('prefers an explicit id', () => {
    expect(resolveColumnId({ id: 'x', accessorKey: 'firstName', header: 'First' })).toBe('x');
  });

  it('falls back to accessorKey, replacing dots with underscores', () => {
    expect(resolveColumnId({ accessorKey: 'firstName', header: 'First' })).toBe('firstName');
    expect(resolveColumnId({ accessorKey: 'address.city.name' })).toBe('address_city_name');
  });

  it('stringifies non-string accessor keys', () => {
    expect(resolveColumnId({ accessorKey: 0 })).toBe('0');
  });

  it('falls back to a string header', () => {
    expect(resolveColumnId({ header: 'Total' })).toBe('Total');
  });

  it('throws when there is no id, accessorKey or string header', () => {
    expect(() => resolveColumnId({})).toThrow(/needs an `id`/);
    expect(() => resolveColumnId({ header: () => 'x' })).toThrow();
    expect(() => resolveColumnId({ id: '' })).toThrow();
  });
});

describe('isSystemColumn', () => {
  it('recognises the selection and expand columns only', () => {
    expect(isSystemColumn(SELECT_COLUMN_ID)).toBe(true);
    expect(isSystemColumn(EXPAND_COLUMN_ID)).toBe(true);
    expect(isSystemColumn('firstName')).toBe(false);
  });
});

describe('buildTreeFromDefs / indexColumnDefs', () => {
  it('builds the column tree from definitions', () => {
    const t = buildTreeFromDefs(groupedColumns.map(asShape));
    expect(t.map((n) => n.id)).toEqual(['name', 'details', 'joined']);
    expect(t[0]?.children.map((c) => [c.id, c.parentId, c.depth])).toEqual([
      ['firstName', 'name', 1],
      ['lastName', 'name', 1],
    ]);
  });

  it('indexes groups and leaves with labels', () => {
    const index = indexColumnDefs(groupedColumns.map(asShape));
    expect([...index.keys()]).toEqual(['name', 'firstName', 'lastName', 'details', 'age', 'city', 'joined']);
    expect(index.get('name')).toMatchObject({ label: 'Name', isGroup: true, parentId: null });
    expect(index.get('age')).toMatchObject({ label: 'Age', isGroup: false, parentId: 'details' });
  });

  it('uses meta.label, then string header, then id for labels', () => {
    const index = indexColumnDefs([
      { id: 'a', header: 'Header A', meta: { label: 'Meta A' } },
      { id: 'b', header: 'Header B' },
      { id: 'c', header: () => null },
    ]);
    expect(index.get('a')?.label).toBe('Meta A');
    expect(index.get('b')?.label).toBe('Header B');
    expect(index.get('c')?.label).toBe('c');
  });
});

describe('getDefaultAlignment', () => {
  const info = (meta: ColumnInfo['meta'], isGroup = false): ColumnInfo => ({
    id: 'x',
    label: 'x',
    meta,
    isGroup,
    parentId: null,
    def: {},
  });

  it('left-aligns text and right-aligns numbers', () => {
    expect(getDefaultAlignment(info({}))).toEqual({ align: 'left', headerAlign: 'left' });
    expect(getDefaultAlignment(info({ dataType: 'number' }))).toEqual({ align: 'right', headerAlign: 'right' });
    expect(getDefaultAlignment(info({ filterType: 'number' }))).toEqual({ align: 'right', headerAlign: 'right' });
  });

  it('uses meta.align and lets the header follow it by default', () => {
    expect(getDefaultAlignment(info({ align: 'center' }))).toEqual({ align: 'center', headerAlign: 'center' });
  });

  it('keeps an explicit headerAlign independent from align', () => {
    expect(getDefaultAlignment(info({ align: 'right', headerAlign: 'left' }))).toEqual({
      align: 'right',
      headerAlign: 'left',
    });
    expect(getDefaultAlignment(info({ headerAlign: 'center', dataType: 'number' }))).toEqual({
      align: 'right',
      headerAlign: 'center',
    });
  });

  it('centres group headers unless headerAlign is set', () => {
    expect(getDefaultAlignment(info({}, true)).headerAlign).toBe('center');
    expect(getDefaultAlignment(info({ headerAlign: 'right' }, true)).headerAlign).toBe('right');
  });

  it('defaults to left for an unknown column', () => {
    expect(getDefaultAlignment(undefined)).toEqual({ align: 'left', headerAlign: 'left' });
  });
});

describe('prepareColumnDefs', () => {
  const shapes = (defs: ReadonlyArray<GridColumnDef<Person>>): ColumnDefShape[] => prepareColumnDefs(defs).map(asShape);

  it('enables every feature by default and registers the grid filter on leaves', () => {
    const [first] = shapes(flatColumns);
    expect(first).toMatchObject({
      enableSorting: true,
      enableColumnFilter: true,
      enableResizing: true,
      enableHiding: true,
      enablePinning: true,
      filterFn: 'grid',
    });
  });

  it('derives enable flags from meta', () => {
    const [def] = shapes([
      {
        accessorKey: 'firstName',
        meta: { sortable: false, filterable: false, resizable: false, hideable: false, pinnable: false },
      },
    ]);
    expect(def).toMatchObject({
      enableSorting: false,
      enableColumnFilter: false,
      enableResizing: false,
      enableHiding: false,
      enablePinning: false,
    });
  });

  it('lets explicit TanStack options win over meta', () => {
    const [def] = shapes([{ accessorKey: 'firstName', enableSorting: true, meta: { sortable: false } }]);
    expect(def?.enableSorting).toBe(true);
  });

  it('keeps a custom filterFn', () => {
    const custom: GridColumnDef<Person>['filterFn'] = () => true;
    const [def] = shapes([{ accessorKey: 'firstName', filterFn: custom }]);
    expect(def?.filterFn).toBe(custom);
  });

  it('uses the datetime sort for date columns unless a sortFn is set', () => {
    const [a, b, c] = shapes([
      { accessorKey: 'joined', meta: { dataType: 'date' } },
      { accessorKey: 'joined', id: 'j2', meta: { filterType: 'date' } },
      { accessorKey: 'joined', id: 'j3', meta: { dataType: 'date' }, sortFn: 'text' },
    ]);
    expect(a?.sortFn).toBe('datetime');
    expect(b?.sortFn).toBe('datetime');
    expect(c?.sortFn).toBe('text');
  });

  it('prepares nested columns recursively and leaves groups without a filterFn', () => {
    const [name] = shapes(groupedColumns);
    expect(name?.filterFn).toBeUndefined();
    expect(name?.columns?.[0]).toMatchObject({ filterFn: 'grid', enableSorting: true });
  });

  it('does not mutate the input definitions', () => {
    const defs: GridColumnDef<Person>[] = [{ accessorKey: 'firstName' }];
    prepareColumnDefs(defs);
    expect(defs[0]).toEqual({ accessorKey: 'firstName' });
  });
});
