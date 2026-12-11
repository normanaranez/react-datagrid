/**
 * Headless entry: all of the grid's logic with no markup or styles. Render your own UI with `useDataGrid`, and use the
 * filter matchers, selection helpers, TSV/CSV writers, `configsEqual` and storage adapters below.
 */
export { useDataGrid } from './core/useDataGrid';
export type { DataGridInstance, GridActions, DataState, UseDataGridOptions } from './core/useDataGrid';
export type * from './publicTypes';

export { matchFilter, matchText, matchNumber, matchDate, matchSet, matchGlobal } from './features/filter/filterFns';
export type * from './features/filter/filterFns';
export {
  isRowSelected,
  toggleRow,
  setRowsSelected,
  selectAllAcrossPages,
  countSelected,
} from './features/selection/useRowSelection';
export { toTsv, parseTsv } from './features/range/clipboard';
export { toCsv } from './features/export/exportCsv';
export { configsEqual, CONFIG_VERSION } from './features/persistence/config';
export {
  localStorageAdapter,
  sessionStorageAdapter,
  noopStorageAdapter,
  memoryStorageAdapter,
} from './features/persistence/storageAdapters';
export { en } from './features/i18n/locales/en';
export { TREE_COLUMN_ID } from './features/tree/treeData';
export type * from './types';

