import { expect, test } from 'vitest';
import type { DataGridProps, FetchPage, FetchPageParams, FilterItem, GridActions, GridConfig, GridView, UseDataGridOptions } from '../../src';
import type { UseGridInfiniteQueryOptions } from '../../src/reactQuery';

interface Item {
  id: string;
}

// Compile-time checks: `pnpm typecheck` fails if these stop being accepted.
test('fetchPage accepts a function with a typed cursor', () => {
  const byOffset: FetchPage<Item, number> = async (p: FetchPageParams<number>) => ({ rows: [], nextCursor: (p.pageParam ?? 0) + 1 });
  const props: Pick<DataGridProps<Item>, 'fetchPage'> = { fetchPage: byOffset };
  const query: Pick<UseGridInfiniteQueryOptions<Item>, 'fetchPage'> = { fetchPage: byOffset };
  expect(props.fetchPage).toBe(query.fetchPage);
});

test('filter values are typed, so a bare string is a type error', () => {
  const ok: FilterItem = { id: 'age', value: { kind: 'number', op: 'greaterThan', value: 3 } };
  // @ts-expect-error a bare string filters nothing
  const bad: FilterItem = { id: 'age', value: 'x' };
  const setFilter: GridActions['setColumnFilter'] = () => undefined;
  // @ts-expect-error same for the action
  setFilter('age', 'x');
  expect([ok, bad].length).toBe(2);
});

test('useDataGrid options leave out props only the styled grid reads', () => {
  type Options = UseDataGridOptions<Item>;
  // @ts-expect-error UI-only: render your own toolbar
  const toolbar: Options['showToolbar'] = undefined;
  // @ts-expect-error UI-only: you set the height of your own markup
  const height: Options['height'] = undefined;
  const data: Options['data'] = [];
  expect([toolbar, height, data]).toHaveLength(3);
});

test('configs from the grid have every field; configs you pass in may leave some out', () => {
  const fromGrid = (c: GridConfig) => {
    const search: string = c.globalFilter;
    const grouping: string[] = c.grouping;
    const open: boolean = c.sidebarOpen;
    return [search, grouping, open, c.density];
  };
  const handBuilt: NonNullable<DataGridProps<Item>['config']> = {
    version: 1,
    columnOrder: [],
    columnSizing: {},
    columnVisibility: {},
    columnPinning: { left: [], right: [] },
    sorting: [],
    columnFilters: [],
    alignment: {},
  };
  const view: GridView = { id: 'v', name: 'View', config: handBuilt };
  expect([fromGrid, view]).toHaveLength(2);
});

test('defaultHotkeys and aggregations are read-only', async () => {
  const { defaultHotkeys, aggregations } = await import('../../src');
  const write = () => {
    // @ts-expect-error the shared default bindings can't be reassigned
    defaultHotkeys.copy = 'Mod+X';
    // @ts-expect-error the shared aggregation table can't be reassigned
    aggregations.sum = () => 0;
  };
  expect(typeof write).toBe('function');
});

test('1.0 removed the deprecated prop names and filter ops', () => {
  const props: Partial<DataGridProps<{ id: string }>>[] = [
    // @ts-expect-error renamed to loadMoreThreshold
    { threshold: 5 },
    // @ts-expect-error renamed to cellSelection
    { enableCellSelection: true },
    // @ts-expect-error renamed to onColumnOrderChange
    { onColumnMove: () => undefined },
    // @ts-expect-error renamed to onColumnSizingChange
    { onColumnResize: () => undefined },
    // @ts-expect-error renamed to onColumnPinningChange
    { onColumnPin: () => undefined },
    // @ts-expect-error renamed to detailExpandMode
    { expandMode: 'single' },
    // @ts-expect-error renamed to onDetailExpandedChange
    { onDetailToggle: () => undefined },
    // @ts-expect-error renamed to filterCell
    { classNames: { filterRow: 'x' } },
  ];
  // @ts-expect-error short number ops are gone
  const item: FilterItem = { id: 'n', value: { kind: 'number', op: 'gte', value: 1 } };
  const ref = {} as import('../../src').DataGridRef<{ id: string }>;
  // @ts-expect-error selectAll takes an options object
  const call = () => ref.selectAll(true);
  expect([props.length, typeof item, typeof call]).toEqual([8, 'object', 'function']);
});

test('1.0 no longer exports the internal helpers deprecated in 0.5', async () => {
  const main = await import('../../src');
  const headless = await import('../../src/headless');
  for (const name of ['gridFeatures', 'resolveTheme', 'themeToCssVars', 'tokenVar', 'LocaleProvider', 'useLocale', 'sanitizeConfig']) {
    expect(name in main, name).toBe(false);
  }
  for (const name of ['gridFeatures', 'useGridVirtualizer', 'buildColumnTree', 'moveColumn', 'useGridConfig', 'useViews', 'useInfiniteRows', 'formatValue', 'buildTree', 'defaultExpandedIds']) {
    expect(name in headless, name).toBe(false);
  }
});
