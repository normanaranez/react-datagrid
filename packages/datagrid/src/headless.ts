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

// Deprecated in 0.5.0, removed in 1.0.0: internal helpers that were exported by accident.
import { gridFeatures as gridFeaturesImpl } from './core/features';
import { useGridVirtualizer as useGridVirtualizerImpl } from './features/virtual/useGridVirtualizer';
import { buildColumnTree as buildColumnTreeImpl, normalizeOrder as normalizeOrderImpl, moveColumn as moveColumnImpl, pinColumn as pinColumnImpl, getPinSide as getPinSideImpl, distributeResize as distributeResizeImpl, getLeafIds as getLeafIdsImpl } from './core/columnTree';
import { writeClipboard as writeClipboardImpl } from './features/range/clipboard';
import { buildExportHeaderRows as buildExportHeaderRowsImpl, getExportValue as getExportValueImpl } from './features/export/buildExportTable';
import { createDefaultConfig as createDefaultConfigImpl, sanitizeConfig as sanitizeConfigImpl, migrateConfig as migrateConfigImpl } from './features/persistence/config';
import { useGridConfig as useGridConfigImpl } from './features/persistence/useGridConfig';
import { useViews as useViewsImpl } from './features/persistence/views';
import { useInfiniteRows as useInfiniteRowsImpl } from './features/infinite/useInfiniteRows';
import { formatValue as formatValueImpl } from './core/format';
import { buildTree as buildTreeImpl, filterTree as filterTreeImpl, descendantsOf as descendantsOfImpl, leafDescendantsOf as leafDescendantsOfImpl, setTreeRowSelected as setTreeRowSelectedImpl, treeCheckState as treeCheckStateImpl, defaultExpandedIds as defaultExpandedIdsImpl } from './features/tree/treeData';

/** @deprecated Internal helper, removed in 1.0. Not covered by semver. */
export const gridFeatures = gridFeaturesImpl;
/** @deprecated Internal helper, removed in 1.0. Not covered by semver. */
export const useGridVirtualizer = useGridVirtualizerImpl;
/** @deprecated Internal helper, removed in 1.0. Not covered by semver. */
export const buildColumnTree = buildColumnTreeImpl;
/** @deprecated Internal helper, removed in 1.0. Not covered by semver. */
export const normalizeOrder = normalizeOrderImpl;
/** @deprecated Internal helper, removed in 1.0. Not covered by semver. */
export const moveColumn = moveColumnImpl;
/** @deprecated Internal helper, removed in 1.0. Not covered by semver. */
export const pinColumn = pinColumnImpl;
/** @deprecated Internal helper, removed in 1.0. Not covered by semver. */
export const getPinSide = getPinSideImpl;
/** @deprecated Internal helper, removed in 1.0. Not covered by semver. */
export const distributeResize = distributeResizeImpl;
/** @deprecated Internal helper, removed in 1.0. Not covered by semver. */
export const getLeafIds = getLeafIdsImpl;
/** @deprecated Internal helper, removed in 1.0. Not covered by semver. */
export const writeClipboard = writeClipboardImpl;
/** @deprecated Internal helper, removed in 1.0. Not covered by semver. */
export const buildExportHeaderRows = buildExportHeaderRowsImpl;
/** @deprecated Internal helper, removed in 1.0. Not covered by semver. */
export const getExportValue = getExportValueImpl;
/** @deprecated Internal helper, removed in 1.0. Not covered by semver. */
export const createDefaultConfig = createDefaultConfigImpl;
/** @deprecated Internal helper, removed in 1.0. Not covered by semver. */
export const sanitizeConfig = sanitizeConfigImpl;
/** @deprecated Internal helper, removed in 1.0. Not covered by semver. */
export const migrateConfig = migrateConfigImpl;
/** @deprecated Internal helper, removed in 1.0. Not covered by semver. */
export const useGridConfig = useGridConfigImpl;
/** @deprecated Internal helper, removed in 1.0. Not covered by semver. */
export const useViews = useViewsImpl;
/** @deprecated Internal helper, removed in 1.0. Not covered by semver. */
export const useInfiniteRows = useInfiniteRowsImpl;
/** @deprecated Internal helper, removed in 1.0. Not covered by semver. */
export const formatValue = formatValueImpl;
/** @deprecated Internal helper, removed in 1.0. Not covered by semver. */
export const buildTree = buildTreeImpl;
/** @deprecated Internal helper, removed in 1.0. Not covered by semver. */
export const filterTree = filterTreeImpl;
/** @deprecated Internal helper, removed in 1.0. Not covered by semver. */
export const descendantsOf = descendantsOfImpl;
/** @deprecated Internal helper, removed in 1.0. Not covered by semver. */
export const leafDescendantsOf = leafDescendantsOfImpl;
/** @deprecated Internal helper, removed in 1.0. Not covered by semver. */
export const setTreeRowSelected = setTreeRowSelectedImpl;
/** @deprecated Internal helper, removed in 1.0. Not covered by semver. */
export const treeCheckState = treeCheckStateImpl;
/** @deprecated Internal helper, removed in 1.0. Not covered by semver. */
export const defaultExpandedIds = defaultExpandedIdsImpl;

/** @deprecated Types of deprecated helpers, removed in 1.0. */
export type { GridVirtualizerOptions } from './features/virtual/useGridVirtualizer';
export type { MoveRules, PinState } from './core/columnTree';
export type { DataQuery } from './features/infinite/useInfiniteRows';
export type { TreeModel, TreeSource, VisibleTree } from './features/tree/treeData';
