import { expect, test } from 'vitest';
import * as main from '../../src';
import * as headless from '../../src/headless';
// Every type that appears on the instance or the ref must be importable, or users can't name it.
import type {
  ColumnInfo,
  ColumnNode,
  GridConfigApi,
  GridHistory,
  InfiniteStatus,
  RowSelectionApi,
  ServerGroupsApi,
  ServerNode,
  TreeState,
  UpdateOptions,
  ViewsApi,
} from '../../src';
import type { GridConfigApi as HeadlessConfigApi, ServerNode as HeadlessServerNode } from '../../src/headless';

type Named = [ColumnInfo, ColumnNode, GridConfigApi, GridHistory, InfiniteStatus, RowSelectionApi, ServerGroupsApi<unknown>, ServerNode, TreeState<unknown>, UpdateOptions, ViewsApi, HeadlessConfigApi, HeadlessServerNode];

test('the main entry exports the documented runtime API', () => {
  const names: Named | null = null;
  expect(names).toBeNull();
  expect(Object.keys(main).sort()).toEqual(
    [
      'CONFIG_VERSION', 'DataGrid', 'DataGridThemeProvider', 'TREE_COLUMN_ID', 'aggregations', 'antdTheme', 'bootstrapTheme',
      'chakraTheme', 'configsEqual', 'defaultDensity', 'defaultHotkeys', 'defaultTheme', 'en', 'localStorageAdapter',
      'materialTheme', 'matchFilter', 'memoryStorageAdapter', 'mergeLocale', 'noopStorageAdapter', 'sessionStorageAdapter',
      'shadcnTheme', 'themes', 'useDataGrid',
      // Deprecated in 0.5, removed in 1.0.
      'LocaleProvider', 'gridFeatures', 'resolveTheme', 'sanitizeConfig', 'themeToCssVars', 'tokenVar', 'useLocale',
    ].sort(),
  );
});

test('the headless entry keeps its deprecated helpers until 1.0', () => {
  for (const name of ['moveColumn', 'buildTree', 'useViews', 'useGridConfig', 'useGridVirtualizer', 'migrateConfig']) {
    expect(headless).toHaveProperty(name);
  }
});

test('the exported ServerGroupsApi type matches the instance (no internal tree)', () => {
  // @ts-expect-error `tree` is internal
  const tree: ServerGroupsApi<unknown>['tree'] | undefined = undefined;
  expect(tree).toBeUndefined();
});
