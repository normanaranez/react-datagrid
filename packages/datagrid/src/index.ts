/**
 * @normanaranez/react-gridwise — an AG Grid-style data grid for React.
 *
 * Main entry: the `DataGrid` component, theming, locales, storage adapters and
 * every public type. Import `@normanaranez/react-gridwise/styles.css` once in your app.
 */
export { DataGrid } from './DataGrid';
export { useDataGrid } from './core/useDataGrid';
export type { DataGridInstance, GridActions, DataState, UseDataGridOptions } from './core/useDataGrid';
export { gridFeatures } from './core/features';

export { DataGridThemeProvider } from './theme/ThemeProvider';
export { themes, defaultTheme, materialTheme, antdTheme, bootstrapTheme, chakraTheme, shadcnTheme } from './theme/presets';
export type { ThemeName } from './theme/presets';
export { resolveTheme, themeToCssVars, tokenVar, defaultDensity } from './theme/tokens';
export type { GridTokens, DensityTokens, ThemeOverrides } from './theme/tokens';

export { en } from './features/i18n/locales/en';
export { LocaleProvider, mergeLocale, useLocale } from './features/i18n/LocaleProvider';

export {
  localStorageAdapter,
  sessionStorageAdapter,
  noopStorageAdapter,
  memoryStorageAdapter,
} from './features/persistence/storageAdapters';
export { CONFIG_VERSION, sanitizeConfig, configsEqual } from './features/persistence/config';

export { defaultHotkeys } from './features/hotkeys/useGridHotkeys';
export { aggregations } from './features/grouping/aggregations';
export type {
  TextFilterValue,
  NumberFilterValue,
  DateFilterValue,
  SetFilterValue,
  ColumnFilterValue,
} from './features/filter/filterFns';
export { matchFilter } from './features/filter/filterFns';
export { TREE_COLUMN_ID } from './features/tree/treeData';

export type * from './types';
