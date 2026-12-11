'use client';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useDebouncedCallback, useThrottledCallback } from '@tanstack/react-pacer';
import {
  functionalUpdate,
  useTable,
  type CellSelectionState,
  type ColumnFiltersState,
  type ColumnPinningState,
  type ColumnSizingState,
  type ColumnVisibilityState,
  type ExpandedState,
  type GroupingState,
  type ReactTable,
  type RowData,
  type SortingState,
  type Updater,
  type columnResizingState,
} from '@tanstack/react-table';
import type {
  Align,
  AlignmentConfig,
  DataGridProps,
  Density,
  FilterItem,
  GridColumnDef,
  GridConfig,
  GridRow,
  PinSide,
} from '../types';
import { gridFeatures, type GridFeatures } from './features';
import {
  buildTreeFromDefs,
  getDefaultAlignment,
  indexColumnDefs,
  isSystemColumn,
  asShape,
  prepareColumnDefs,
  type ColumnInfo,
} from './columns';
import {
  getLeafIds,
  getPinSide,
  getRootId,
  indexTree,
  moveColumn as moveColumnInTree,
  orderTree,
  pinColumn as pinColumnInTree,
  type ColumnNode,
} from './columnTree';
import { CONFIG_VERSION, type ConfigDefaults } from '../features/persistence/config';
import { useGridConfig, type GridConfigApi } from '../features/persistence/useGridConfig';
import { useViews, type ViewsApi } from '../features/persistence/views';
import { useInfiniteRows, type DataQuery, type InfiniteStatus } from '../features/infinite/useInfiniteRows';
import { useRowSelection, countSelected, setRowsSelected, type RowSelectionApi } from '../features/selection/useRowSelection';
import { groupCheckState, groupLeafIds } from '../features/grouping/groupSelection';
import { useServerGroups, type ServerGroupsApi } from '../features/grouping/useServerGroups';
import { isServerNode } from '../features/grouping/serverGroups';
import { useWarnOnce } from './warnOnce';
import { mergeLocale } from '../features/i18n/LocaleProvider';
import type { GridLocale } from '../features/i18n/locales/en';
import { isFilterEmpty } from '../features/filter/filterFns';
import { useTreeColumns, useTreeModel, type TreeState } from '../features/tree/useTreeData';
import { setTreeRowSelected, treeCheckState } from '../features/tree/treeData';
import type { GridEditingApi, GridHistory, SelectionState } from '../types';
import type { ColumnFilterValue } from '../features/filter/filterFns';
import { createOverlayStore, type OverlayEntry } from '../features/editing/overlay';
import { useCellEditing, type EditingInternal, type RangeContext } from '../features/editing/useCellEditing';
import { mergeBounds } from '../features/range/useCellRange';
import { valuesEqual } from '../features/editing/parse';

/** Props only the styled `<DataGrid>` reads: with `useDataGrid` you render (and size, and wire up) your own markup. */
export type DataGridUiProps =
  | 'theme'
  | 'colorMode'
  | 'classNames'
  | 'height'
  | 'showToolbar'
  | 'toolbar'
  | 'sidebar'
  | 'showGroupPanel'
  | 'showFooterTotals'
  | 'floatingFilters'
  | 'checkboxSelection'
  | 'copyHeaders'
  | 'hotkeys'
  | 'loadingState'
  | 'emptyState'
  | 'errorState'
  | 'getContextMenuItems'
  | 'getFilterOptions'
  | 'onExport'
  | 'onRenderError'
  | 'onRowClick'
  | 'onRowDoubleClick'
  | 'onCellClick'
  | 'onCellContextMenu'
  | 'onScrollEnd'
  | 'loadMoreThreshold'
  | 'threshold'
  | 'detailHeight'
  | 'detailExpandMode'
  | 'expandMode'
  | 'onDetailExpandedChange'
  | 'onDetailToggle';

export type UseDataGridOptions<TData extends RowData> = Omit<DataGridProps<TData>, DataGridUiProps> & {
  /** Display-only columns prepended and pinned to the start (e.g. the checkbox column). */
  systemColumns?: GridColumnDef<TData>[];
};

/** Loading state of the grid's rows, the same shape for client, server and external data (`grid.data`). */
export interface DataState {
  /** `'loading'` for the first page, `'loadingMore'` for later ones, `'error'` after a failure. Client data is always `'success'`. */
  status: InfiniteStatus;
  /** The last loading error, or a falsy value. */
  error: unknown;
  /** Whether more rows can be loaded. Always `false` for client data. */
  hasNextPage: boolean;
  /** A request is in flight. */
  isFetching: boolean;
  /** Total rows if known: the data length on the client, the server's `totalCount` otherwise. */
  totalCount: number | undefined;
  /** The rows come from `fetchPage` or `dataSource`. */
  isServer: boolean;
  /** Loads the next page. Does nothing for client data. */
  fetchNextPage: () => void;
  /** Loads again after an error. */
  retry: () => void;
  /** Reloads the server rows from the first page. Does nothing for client data. */
  refresh: () => void;
}

/** Layout actions for headless UIs (`grid.actions`). Each change goes through the config, so it can be undone. */
export interface GridActions {
  /**
   * Moves a column (or column group) to where `overId` is. Returns `false` when the move isn't allowed (a locked or
   * unmovable column, or a different parent group).
   */
  moveColumn: (activeId: string, overId: string) => boolean;
  /** Whether the user may drag this column (`movable` isn't `false` and it isn't `lockPosition`). */
  canMoveColumn: (id: string) => boolean;
  /** Pins a column (or group) to a side, or unpins it with `false`. */
  pinColumn: (id: string, side: PinSide | false) => void;
  /** Steps a column's pinning: unpinned → left → right → unpinned. */
  cyclePin: (id: string) => void;
  /** The side a column is pinned to, or `false`. */
  getPinSide: (id: string) => PinSide | false;
  /** Sets a column's cell or header alignment. */
  setAlign: (id: string, target: 'cell' | 'header', align: Align) => void;
  /** A column's current cell and header alignment, including defaults. */
  getAlign: (id: string) => Required<AlignmentConfig>;
  /** Shows or hides columns. Groups apply to their leaf columns; columns with `hideable: false` aren't hidden. */
  setVisibility: (ids: string[], visible: boolean) => void;
  /** Sets a column's filter; `undefined` clears it. */
  setColumnFilter: (id: string, value: ColumnFilterValue | undefined) => void;
  /** Clears every column filter and the quick search. */
  clearFilters: () => void;
  /** Sets the quick search text. */
  setGlobalFilter: (value: string) => void;
  /** Replaces the sorting. */
  setSorting: (sorting: SortingState) => void;
  /** Opens or closes the sidebar; toggles it when `open` is omitted. Not recorded for undo. */
  toggleSidebar: (open?: boolean) => void;
  /** Sets the row density. */
  setDensity: (density: Density) => void;
  /** Sets the grouped column ids, outermost first; `[]` ungroups. */
  setGrouping: (grouping: string[]) => void;
  /** Sets the width of the given columns, in pixels. Other columns keep theirs. */
  setColumnSizes: (sizes: Record<string, number>) => void;
  /** Resets a column's (or group's) width, visibility, alignment and pinning to the defaults. */
  resetColumn: (id: string) => void;
  /** Resets the whole layout, like `ref.resetConfig()`. */
  resetColumns: () => void;
}

/** What `useDataGrid` returns: the grid's state and actions, for rendering your own markup. */
export interface DataGridInstance<TData extends RowData> {
  /** The underlying TanStack Table instance. */
  table: ReactTable<GridFeatures, TData>;
  /** The rows to render, in display order: data rows plus group rows when grouped. Collapsed rows are left out. */
  rows: GridRow<TData>[];
  /** The current layout. */
  config: GridConfig;
  /** Layout state and actions. Undo and redo are in `history`. */
  configApi: GridConfigApi;
  /** Undo and redo for edits and layout changes, on one timeline. */
  history: GridHistory;
  /** Column hierarchy in the current display order. */
  columnTree: ColumnNode[];
  /** Every column and column group by id, as nodes of `columnTree`. */
  columnIndex: Map<string, ColumnNode>;
  /** A column's definition details (label, meta, parent group), or undefined for an unknown id. */
  getColumnInfo: (id: string) => ColumnInfo | undefined;
  /** A column's plain-text label: `meta.label`, else a string `header`, else the id. */
  getLabel: (id: string) => string;
  /** Loading state and actions for the rows. */
  data: DataState;
  /** Row selection state and actions. */
  selection: RowSelectionApi & {
    /** How many rows are selected; undefined when every row is selected and the server total is unknown. */
    count: number | undefined;
    /** The selected rows' data (on the server, only the loaded rows). */
    selectedRows: () => TData[];
    /** Checkbox state; with tree data a parent is `mixed` when some of its rows are selected. */
    checkState: (id: string) => 'checked' | 'mixed' | 'unchecked';
  };
  /** Tree data state, or null when `treeData` isn't set. */
  tree: (TreeState<TData> & { expandAll: () => void; collapseAll: () => void }) | null;
  /** Every selectable data row id: all tree nodes, all filtered rows when grouped (collapsed ones too), else the rows. */
  allRowIds: string[];
  /** True for a group header row. */
  isGroupRow: (row: GridRow<TData>) => boolean;
  /** Server grouping state (`fetchGroups` + `fetchPage` while grouped), else null. */
  serverGroups: Omit<ServerGroupsApi<TData>, 'tree'> | null;
  /** Row grouping is available (off with `treeData` or `renderDetail`). */
  groupingEnabled: boolean;
  /** Rows are currently grouped. */
  grouped: boolean;
  /** Layout actions: move, pin, align, hide, filter, sort, group and reset columns. */
  actions: GridActions;
  /** Saved views: the list, the active one, and actions to apply, save, rename or delete them. */
  views: ViewsApi;
  /** The UI text in use: English merged with the `locale` option. */
  locale: GridLocale;
  /** The options `useDataGrid` was called with. */
  options: UseDataGridOptions<TData>;
  /** Cell editing state and actions. */
  editing: GridEditingApi<TData>;
}

const EMPTY: never[] = [];
const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;
const noop = () => undefined;

/**
 * The grid's logic without any markup: column model and rules, config with
 * undo/redo and persistence, data loading, sorting, filtering, selection and
 * saved views. `DataGrid` renders this; the headless entry exports it as is.
 */
export function useDataGrid<TData extends RowData>(options: UseDataGridOptions<TData>): DataGridInstance<TData> {
  const {
    columns: userColumns,
    data: clientData,
    fetchPage,
    dataSource,
    pageSize = 100,
    getRowId,
    selectionMode = 'none',
    isRowSelectable,
    systemColumns,
    storage,
    storageKey = 'datagrid',
    configVersion = CONFIG_VERSION,
  } = options;
  const isServer = !!fetchPage || !!dataSource;
  const manualSorting = options.manualSorting ?? isServer;
  const manualFiltering = options.manualFiltering ?? isServer;
  const locale = useMemo(() => mergeLocale(options.locale), [options.locale]);
  // Edited values by row and column id; editable columns read through it.
  const [overlay] = useState(createOverlayStore);
  // Re-render on every overlay change (cell statuses); the row model only rebuilds when values change (below).
  useSyncExternalStore(overlay.subscribe, () => overlay.version, () => overlay.version);
  // Tree data adds its own column and wraps the others' accessors.
  const treeColumns = useTreeColumns(userColumns, options.treeData, locale);
  const columns = treeColumns.columns;

  /* ----------------------------- column model ----------------------------- */

  const shapes = useMemo(() => columns.map(asShape), [columns]);
  const tree = useMemo(() => buildTreeFromDefs(shapes), [shapes]);
  const columnInfo = useMemo(() => indexColumnDefs(shapes), [shapes]);
  // Built-in columns (checkbox, expand) aren't in the user's tree but still carry meta (e.g. align).
  const systemInfo = useMemo(() => indexColumnDefs((systemColumns ?? []).map(asShape)), [systemColumns]);
  const systemIds = useMemo(
    () => (systemColumns ?? []).map((c) => asShape(c).id ?? ''),
    [systemColumns],
  );

  const defaults: ConfigDefaults = useMemo(() => {
    const visibility: Record<string, boolean> = {};
    return {
      tree,
      alignment: {},
      columnVisibility: visibility,
      density: options.initialConfig?.density ?? 'standard',
      sidebarOpen: options.initialConfig?.sidebarOpen ?? false,
      version: configVersion,
    };
  }, [tree, configVersion, options.initialConfig?.density, options.initialConfig?.sidebarOpen]);

  // One counter orders layout and edit undo steps on a single timeline.
  const seqRef = useRef(0);
  const nextSeq = useCallback(() => ++seqRef.current, []);
  const clearEditRedo = useRef<(() => void) | null>(null);
  const configApi = useGridConfig({
    defaults,
    ...(options.initialConfig ? { initialConfig: options.initialConfig } : {}),
    ...(options.config ? { config: options.config } : {}),
    ...(options.onConfigChange ? { onConfigChange: options.onConfigChange } : {}),
    ...(storage ? { storage } : {}),
    storageKey,
    ...(options.migrate ? { migrate: options.migrate } : {}),
    nextSeq,
    onPush: () => clearEditRedo.current?.(),
  });
  const { config, update } = configApi;
  const configRef = useRef(config);
  configRef.current = config;

  const orderedTree = useMemo(() => orderTree(tree, config.columnOrder), [tree, config.columnOrder]);
  const columnIndex = useMemo(() => indexTree(orderedTree), [orderedTree]);

  /* ------------------------------- data ---------------------------------- */

  const groupingEnabled = !options.treeData && !options.renderDetail;
  const activeGrouping = useMemo(
    () => (groupingEnabled ? (config.grouping ?? EMPTY) : EMPTY) as string[],
    [groupingEnabled, config.grouping],
  );
  const activeGroupingRef = useRef(activeGrouping);
  activeGroupingRef.current = activeGrouping;

  const query: DataQuery = useMemo(
    () => ({
      sorting: config.sorting,
      columnFilters: config.columnFilters,
      globalFilter: config.globalFilter ?? '',
      grouping: activeGrouping,
    }),
    [config.sorting, config.columnFilters, config.globalFilter, activeGrouping],
  );
  const [expanded, setExpanded] = useState<ExpandedState>({});
  const expandedRef = useRef(expanded);
  expandedRef.current = expanded;
  const hasDetailRef = useRef(options.hasDetail);
  hasDetailRef.current = options.hasDetail;
  // Server grouping: lazy group levels from fetchGroups; without it, grouped server data groups the loaded rows.
  const serverGrouping = activeGrouping.length > 0 && !!options.fetchGroups && !!fetchPage;
  const serverGroups = useServerGroups<TData>({
    enabled: serverGrouping,
    fetchGroups: options.fetchGroups,
    fetchPage,
    grouping: activeGrouping,
    query,
    pageSize,
    defaultExpanded: options.groupDefaultExpanded ?? 0,
    expanded,
    setExpanded,
  });
  useWarnOnce(
    activeGrouping.length > 0 && !!fetchPage && !options.fetchGroups,
    '[react-gridwise] Grouping server data without `fetchGroups` groups only the loaded rows. Pass `fetchGroups` to group on the server.',
  );
  const infinite = useInfiniteRows<TData>({ fetchPage, pageSize, query, enabled: !serverGrouping });

  const rowsData: TData[] = useMemo(() => {
    if (dataSource) return dataSource.rows;
    if (fetchPage) return infinite.rows;
    return (clientData ?? EMPTY) as TData[];
  }, [dataSource, fetchPage, infinite.rows, clientData]);

  const data: DataState = useMemo(() => {
    if (dataSource) {
      return {
        status: dataSource.error ? 'error' : dataSource.isLoading ? 'loading' : dataSource.isFetching ? 'loadingMore' : 'success',
        error: dataSource.error,
        hasNextPage: dataSource.hasNextPage,
        isFetching: dataSource.isFetching,
        totalCount: dataSource.totalCount,
        isServer: true,
        fetchNextPage: dataSource.fetchNextPage,
        retry: dataSource.retry,
        refresh: dataSource.retry,
      };
    }
    if (serverGroups) {
      return {
        status: serverGroups.status,
        error: serverGroups.error,
        hasNextPage: false,
        isFetching: serverGroups.isFetching,
        totalCount: serverGroups.totalCount,
        isServer: true,
        fetchNextPage: noop,
        retry: () => serverGroups.retry(),
        refresh: () => serverGroups.retry(),
      };
    }
    if (fetchPage) {
      return {
        status: infinite.status,
        error: infinite.error,
        hasNextPage: infinite.hasNextPage,
        isFetching: infinite.isFetching,
        totalCount: infinite.totalCount,
        isServer: true,
        fetchNextPage: infinite.fetchNextPage,
        retry: infinite.retry,
        refresh: infinite.refresh,
      };
    }
    return {
      status: 'success',
      error: null,
      hasNextPage: false,
      isFetching: false,
      totalCount: clientData?.length,
      isServer: false,
      fetchNextPage: noop,
      retry: noop,
      refresh: noop,
    };
  }, [dataSource, fetchPage, infinite, clientData, serverGroups]);

  /* --------------------------- transient state --------------------------- */

  const [columnResizing, setColumnResizing] = useState<columnResizingState>({
    columnSizingStart: [],
    deltaOffset: null,
    deltaPercentage: null,
    isResizingColumn: false,
    startOffset: null,
    startSize: null,
  });
  const [cellSelection, setCellSelection] = useState<CellSelectionState>([]);

  /* ------------------------------ tree data ------------------------------ */

  const treeState = useTreeModel<TData>({
    kind: treeColumns.kind,
    data: rowsData,
    optionsRef: treeColumns.optionsRef,
    treeRef: treeColumns.treeRef,
    getRowId,
    columns,
    clientFiltering: !manualFiltering,
    columnFilters: config.columnFilters,
    globalFilter: config.globalFilter ?? '',
    setExpanded,
  });
  const treeStateRef = useRef(treeState);
  treeStateRef.current = treeState;
  const serverGroupsRef = useRef(serverGroups);
  serverGroupsRef.current = serverGroups;

  /* ------------------------------ handlers ------------------------------- */

  const stripSystem = useCallback((ids: string[]) => ids.filter((id) => !isSystemColumn(id)), []);

  const onSortChange = options.onSortChange;
  const onFilterChange = options.onFilterChange;
  const onColumnVisibilityChange = options.onColumnVisibilityChange;
  const { onColumnPin, onColumnMove, onColumnPinningChange, onColumnOrderChange } = options;

  const setSortingConfig = useCallback(
    (updater: Updater<SortingState>) => {
      const next = functionalUpdate(updater, configRef.current.sorting);
      update((c) => ({ ...c, sorting: next }), { type: 'sort', sorting: next });
      onSortChange?.(next);
    },
    [update, onSortChange],
  );

  const setFiltersConfig = useCallback(
    (updater: Updater<ColumnFiltersState>) => {
      const prev = configRef.current.columnFilters;
      // isFilterEmpty is true for anything that isn't a ColumnFilterValue, so what's left is a FilterItem.
      const next = functionalUpdate(updater, prev).filter((f): f is FilterItem => !isFilterEmpty(f.value));
      const changed =
        next.find((f) => prev.find((p) => p.id === f.id)?.value !== f.value) ??
        prev.find((p) => !next.some((f) => f.id === p.id));
      update((c) => ({ ...c, columnFilters: next }), {
        type: 'filter',
        columnId: changed?.id ?? null,
        value: changed ? next.find((f) => f.id === changed.id)?.value : undefined,
      });
      onFilterChange?.(next, configRef.current.globalFilter ?? '');
    },
    [update, onFilterChange],
  );

  const setGlobalFilterConfig = useCallback(
    (updater: Updater<unknown>) => {
      const raw = functionalUpdate(updater, configRef.current.globalFilter ?? '');
      const next = typeof raw === 'string' ? raw : '';
      if (next === (configRef.current.globalFilter ?? '')) return;
      update((c) => ({ ...c, globalFilter: next }), { type: 'globalFilter', value: next }, { coalesceKey: 'search' });
      onFilterChange?.(configRef.current.columnFilters, next);
    },
    [update, onFilterChange],
  );

  const emitResize = useDebouncedCallback(
    (sizing: Record<string, number>) => {
      options.onColumnSizingChange?.(sizing);
      options.onColumnResize?.(sizing);
    },
    { wait: 200 },
  );
  const commitSizing = useCallback(
    (next: ColumnSizingState) => {
      const ids = Object.keys(next).filter((id) => next[id] !== configRef.current.columnSizing[id]);
      update((c) => ({ ...c, columnSizing: next }), { type: 'resize', columnIds: ids }, { coalesceKey: 'resize' });
      emitResize(next);
    },
    [update, emitResize],
  );
  // Resizing fires on every pointer move: throttle commits to one per frame.
  const throttledSizing = useThrottledCallback(commitSizing, { wait: 16, leading: true, trailing: true });
  const setSizingConfig = useCallback(
    (updater: Updater<ColumnSizingState>) => throttledSizing(functionalUpdate(updater, configRef.current.columnSizing)),
    [throttledSizing],
  );

  const setVisibilityConfig = useCallback(
    (updater: Updater<ColumnVisibilityState>) => {
      const prev = configRef.current.columnVisibility;
      const next = functionalUpdate(updater, prev);
      const changed = Object.keys(next).filter((id) => (next[id] ?? true) !== (prev[id] ?? true));
      if (changed.length === 0) return;
      const visible = next[changed[0] as string] ?? true;
      update((c) => ({ ...c, columnVisibility: next }), { type: 'visibility', columnIds: changed, visible });
      onColumnVisibilityChange?.(next);
    },
    [update, onColumnVisibilityChange],
  );

  const setOrderConfig = useCallback(
    (updater: Updater<string[]>) => {
      const next = stripSystem(functionalUpdate(updater, configRef.current.columnOrder));
      update((c) => ({ ...c, columnOrder: next }), { type: 'order', columnId: '', from: -1, to: -1 });
    },
    [update, stripSystem],
  );

  const setPinningConfig = useCallback(
    (updater: Updater<ColumnPinningState>) => {
      const prev = configRef.current.columnPinning;
      const next = functionalUpdate(updater, { start: [...systemIds, ...prev.left], end: prev.right });
      const pinning = { left: stripSystem(next.start), right: stripSystem(next.end) };
      update((c) => ({ ...c, columnPinning: pinning }), { type: 'pin', columnIds: [], from: false, to: false });
    },
    [update, stripSystem, systemIds],
  );

  const setGroupingConfig = useCallback(
    (updater: Updater<GroupingState>) => {
      const next = functionalUpdate(updater, configRef.current.grouping ?? []);
      update((c) => ({ ...c, grouping: next }), { type: 'grouping', grouping: next });
    },
    [update],
  );

  /* ------------------------------- table --------------------------------- */

  const preparedColumns = useMemo(
    () => [...(systemColumns ?? []), ...prepareColumnDefs(columns, overlay)],
    [columns, systemColumns, overlay],
  );

  const tableColumnOrder = useMemo(() => [...systemIds, ...config.columnOrder], [systemIds, config.columnOrder]);
  const tablePinning = useMemo<ColumnPinningState>(
    () => ({ start: [...systemIds, ...config.columnPinning.left], end: config.columnPinning.right }),
    [systemIds, config.columnPinning],
  );

  const tableRowId = (row: TData, index: number) => {
    if (isServerNode(row)) return row.id;
    const t = treeStateRef.current;
    return t ? (t.idOf(row) || getRowId(row, index)) : getRowId(row, index);
  };
  overlay.idOf = tableRowId as (row: unknown, index: number) => string;
  const baseData = serverGroups ? (serverGroups.tree.roots as TData[]) : treeState ? treeState.visible.roots : rowsData;
  // A new array whenever the overlay changes, so TanStack rebuilds the row model (and its cached values) once per edit.
  const overlayValues = overlay.valueVersion;
  const tableData = useMemo(() => (overlayValues ? [...baseData] : baseData), [baseData, overlayValues]);

  const table = useTable<GridFeatures, TData>({
    features: gridFeatures,
    columns: preparedColumns,
    data: tableData,
    getRowId: tableRowId,
    ...(treeState ? { getSubRows: (row: TData) => treeStateRef.current?.visible.children.get(row) } : {}),
    ...(serverGroups
      ? {
          getSubRows: (row: TData) => serverGroupsRef.current?.tree.children.get(row) as TData[] | undefined,
          getRowCanExpand: (row: GridRow<TData>) => isServerNode(row.original) && row.original.__dgServer === 'group',
        }
      : {}),
    state: {
      columnOrder: tableColumnOrder,
      columnSizing: config.columnSizing,
      columnVisibility: config.columnVisibility,
      columnPinning: tablePinning,
      sorting: config.sorting,
      columnFilters: config.columnFilters,
      globalFilter: config.globalFilter ?? '',
      grouping: activeGrouping,
      columnResizing,
      cellSelection,
      expanded,
    },
    onSortingChange: setSortingConfig,
    onColumnFiltersChange: setFiltersConfig,
    onGlobalFilterChange: setGlobalFilterConfig,
    onColumnSizingChange: setSizingConfig,
    onColumnVisibilityChange: setVisibilityConfig,
    onColumnOrderChange: setOrderConfig,
    onColumnPinningChange: setPinningConfig,
    onGroupingChange: setGroupingConfig,
    onColumnResizingChange: setColumnResizing,
    onCellSelectionChange: setCellSelection,
    onExpandedChange: setExpanded,
    manualSorting,
    // With tree data the grid filters the tree itself (keeping ancestors of matches).
    manualFiltering: manualFiltering || !!treeState,
    ...(options.renderDetail && !treeState
      ? { getRowCanExpand: (row: GridRow<TData>) => !hasDetailRef.current || !!hasDetailRef.current(row.original) }
      : {}),
    manualGrouping: serverGrouping,
    // "Expand all" never opens a last-level server group (that would load its rows), so it mustn't report itself open.
    ...(serverGrouping
      ? {
          getIsRowExpanded: (row: GridRow<TData>) => {
            const e = expandedRef.current;
            const n = row.original;
            if (e !== true) return !!e[row.id];
            return !(isServerNode(n) && n.__dgServer === 'group' && n.path.length >= activeGroupingRef.current.length);
          },
        }
      : {}),
    globalFilterFn: 'gridGlobal',
    columnResizeMode: 'onChange',
    columnResizeDirection: options.dir === 'rtl' ? 'rtl' : 'ltr',
    enableCellSelection: options.cellSelection ?? options.enableCellSelection ?? true,
    enableCellRangeSelection: true,
    enableCellSelectionDrag: true,
    enableMultiSort: true,
    sortDescFirst: false,
    isMultiSortEvent: (e: unknown) => typeof e === 'object' && e !== null && 'shiftKey' in e && e.shiftKey === true,
    autoResetCellSelection: false,
    // New data (live updates, a loaded server group) must not collapse what the user opened.
    autoResetExpanded: false,
    defaultColumn: {
      size: 150,
      minSize: 48,
      maxSize: 1000,
      ...options.defaultColumn,
    },
  });

  const rows = table.getRowModel().rows;
  const rowsRef = useRef(rows);
  rowsRef.current = rows;

  // Data rows, without group rows. When grouped on the client, rows inside collapsed groups count too.
  const grouped = activeGrouping.length > 0;
  const clientGrouped = grouped && !table.options.manualGrouping;

  // groupDefaultExpanded: open groups above that depth (-1 = all) the first time they appear,
  // so a group the user collapsed stays collapsed when the data changes.
  const groupDefaultExpanded = options.groupDefaultExpanded ?? 0;
  const seenGroups = useRef(new Set<string>());
  const groupedFlatRows = clientGrouped ? table.getGroupedRowModel().flatRows : EMPTY;
  useIsomorphicLayoutEffect(() => {
    if (!groupDefaultExpanded) return;
    const open: Record<string, boolean> = {};
    let any = false;
    for (const r of groupedFlatRows as GridRow<TData>[]) {
      if (!r.getIsGrouped() || seenGroups.current.has(r.id)) continue;
      seenGroups.current.add(r.id);
      if (groupDefaultExpanded < 0 || r.depth < groupDefaultExpanded) {
        open[r.id] = true;
        any = true;
      }
    }
    if (any) setExpanded((prev) => (prev === true ? prev : { ...prev, ...open }));
  }, [groupedFlatRows, groupDefaultExpanded]);
  const filteredRows = table.getFilteredRowModel().rows;
  const leafRows = useMemo(
    () => (clientGrouped ? filteredRows : serverGroups ? rows.filter((r) => !isServerNode(r.original)) : rows),
    [clientGrouped, filteredRows, serverGroups, rows],
  );
  const leafById = useMemo(() => new Map(leafRows.map((r) => [r.id, r])), [leafRows]);
  const leafByIdRef = useRef(leafById);
  leafByIdRef.current = leafById;
  const allRowIds = useMemo(
    () => (treeState ? treeState.allIds : leafRows.map((r) => r.id)),
    [treeState, leafRows],
  );
  const isGroupRow = useCallback(
    (row: GridRow<TData>) => row.getIsGrouped() || (isServerNode(row.original) && row.original.__dgServer === 'group'),
    [],
  );
  // Every checkbox asks on each render whether its row is a group, so look group rows up by id
  // (an empty map when the grid isn't grouped) instead of scanning the rows.
  const groupRows = useMemo(
    () => (grouped ? new Map(rows.filter(isGroupRow).map((r) => [r.id, r])) : new Map<string, GridRow<TData>>()),
    [grouped, rows, isGroupRow],
  );
  const groupRowsRef = useRef(groupRows);
  groupRowsRef.current = groupRows;
  const groupRowById = useCallback((id: string) => groupRowsRef.current.get(id), []);
  /** Ids of a group's data rows: all of them on the client, the loaded ones on the server. */
  const groupRowLeafIds = useCallback(
    (row: GridRow<TData>): string[] => {
      const node = row.original;
      if (isServerNode(node)) {
        if (node.__dgServer !== 'group') return [];
        return (serverGroupsRef.current?.loadedRows(node.path) ?? []).map((r, i) => getRowId(r, i));
      }
      return groupLeafIds(row);
    },
    [getRowId],
  );

  /* ------------------------------ selection ------------------------------ */

  // Server groups: loaded rows of a collapsed group aren't in the row model, but selecting the group still selects them.
  const serverLoadedRows = serverGroups?.loadedRows;
  const serverRowById = useMemo(
    () => (serverLoadedRows && isRowSelectable ? new Map(serverLoadedRows().map((r, i) => [getRowId(r, i), r])) : null),
    [serverLoadedRows, isRowSelectable, getRowId],
  );
  const serverRowByIdRef = useRef(serverRowById);
  serverRowByIdRef.current = serverRowById;
  const selectableFn = useCallback(
    (id: string) => {
      if (!isRowSelectable) return true;
      const loaded = serverRowByIdRef.current?.get(id);
      if (loaded !== undefined) return isRowSelectable(loaded);
      const t = treeStateRef.current;
      if (t) {
        // Tree rows may be collapsed (not in `rows`); filler rows have no data to check.
        const node = t.nodeById.get(id);
        return node === undefined || t.model.fillers.has(node) ? true : isRowSelectable(node);
      }
      const row = leafByIdRef.current.get(id);
      return row ? isRowSelectable(row.original) : true;
    },
    [isRowSelectable],
  );
  /** Selected data rows: with tree data, every node (expanded or not), fillers excluded. */
  const selectedData = useCallback((state: SelectionState): TData[] => {
    const set = new Set(state.mode === 'all' ? state.excludedIds : state.selectedIds);
    const has = (id: string) => (state.mode === 'all' ? !set.has(id) : set.has(id));
    const t = treeStateRef.current;
    if (t) return t.model.all.filter((n) => !t.model.fillers.has(n) && has(t.idOf(n)));
    const server = serverGroupsRef.current;
    if (server) return server.loadedRows().filter((r, i) => has(getRowId(r, i)));
    const out: TData[] = [];
    for (const r of leafByIdRef.current.values()) if (has(r.id)) out.push(r.original);
    return out;
  }, [getRowId]);
  const onSelectionChange = options.onSelectionChange;
  const selectionBase = useRowSelection({
    mode: selectionMode,
    getRowIdsAt: (i) => {
      const row = rowsRef.current[i];
      if (!row) return [];
      // A collapsed group stands for its rows; an open group's rows are in the range themselves.
      if (isGroupRow(row)) return row.getIsExpanded() ? [] : groupRowLeafIds(row);
      if (isServerNode(row.original)) return [];
      return [row.id];
    },
    isSelectable: selectableFn,
    onChange: (state) => onSelectionChange?.(state, selectedData(state)),
  });

  // Tree data: selecting a parent selects its descendants, and parents follow their children.
  const selectDescendants = !!treeState && selectionMode === 'multiple' && options.treeData?.selectDescendants !== false;
  const selection = useMemo(() => {
    const t = treeState;
    const nodeSelectable = (n: TData) => (t ? selectableFn(t.idOf(n)) : true);
    const setTree = (base: SelectionState, id: string, value: boolean): boolean => {
      const node = t?.nodeById.get(id);
      if (!t || node === undefined || !selectableFn(id)) return false;
      selectionBase.setState(setTreeRowSelected(base, t.model, node, value, t.idOf, nodeSelectable));
      return true;
    };
    const groupLeaves = (id: string) => {
      const group = groupRowById(id);
      return group ? groupRowLeafIds(group).filter(selectableFn) : undefined;
    };
    const checkState = (id: string): 'checked' | 'mixed' | 'unchecked' => {
      const leaves = groupLeaves(id);
      if (leaves) return groupCheckState(leaves, selectionBase.isSelected);
      const node = t?.nodeById.get(id);
      if (selectDescendants && t && node !== undefined) {
        return treeCheckState(selectionBase.state, t.model, node, t.idOf, nodeSelectable);
      }
      return selectionBase.isSelected(id) ? 'checked' : 'unchecked';
    };
    const toggle: RowSelectionApi['toggle'] = (id, index, shiftKey) => {
      const leaves = !shiftKey ? groupLeaves(id) : undefined;
      if (leaves) {
        // A group selects or deselects all its rows, and anchors Shift-click ranges.
        selectionBase.setRows(leaves, checkState(id) !== 'checked');
        if (index !== undefined) selectionBase.setAnchor(index);
        return;
      }
      if (selectDescendants && !shiftKey && setTree(selectionBase.state, id, checkState(id) !== 'checked')) return;
      selectionBase.toggle(id, index, shiftKey);
    };
    const handleRowClick: RowSelectionApi['handleRowClick'] = (id, index, event) => {
      const leaves = !event.shiftKey ? groupLeaves(id) : undefined;
      if (leaves && selectionMode === 'multiple') {
        const additive = event.metaKey || event.ctrlKey;
        const base: SelectionState = additive ? selectionBase.state : { mode: 'some', selectedIds: [] };
        selectionBase.setState(setRowsSelected(base, leaves, additive ? checkState(id) !== 'checked' : true));
        selectionBase.setAnchor(index);
        return;
      }
      if (leaves) return; // single selection: a group isn't a row to select
      if (selectDescendants && !event.shiftKey) {
        const additive = event.metaKey || event.ctrlKey;
        const base: SelectionState = additive ? selectionBase.state : { mode: 'some', selectedIds: [] };
        if (setTree(base, id, additive ? checkState(id) !== 'checked' : true)) return;
      }
      selectionBase.handleRowClick(id, index, event);
    };
    const totalRows = t ? t.model.all.length - t.model.fillers.size : leafByIdRef.current.size;
    return {
      ...selectionBase,
      toggle,
      handleRowClick,
      checkState,
      count: t
        ? selectedData(selectionBase.state).length
        : countSelected(selectionBase.state, data.totalCount ?? (data.isServer ? undefined : totalRows)),
      selectedRows: () => selectedData(selectionBase.state),
    };
  }, [selectionBase, data.totalCount, data.isServer, treeState, selectDescendants, selectableFn, selectedData, groupRowById, groupRowLeafIds, selectionMode, leafById]);

  /* ------------------------------- actions ------------------------------- */

  const getColumnInfo = useCallback((id: string) => columnInfo.get(id), [columnInfo]);

  /* ------------------------------- editing ------------------------------- */

  const getAnyRow = useCallback(
    (id: string): GridRow<TData> | undefined =>
      (table.getPrePaginatedRowModel().rowsById[id] ?? table.getCoreRowModel().rowsById[id]) as GridRow<TData> | undefined,
    [table],
  );
  const leafColumnIds = useMemo(() => [...columnInfo.values()].filter((c) => !c.isGroup).map((c) => c.id), [columnInfo]);
  const editing: EditingInternal<TData> = useCellEditing<TData>({
    store: overlay,
    getColumnInfo,
    columnIds: leafColumnIds,
    getRow: getAnyRow,
    getSourceRow: (id) => {
      const t = treeStateRef.current;
      if (t) {
        const node = t.nodeById.get(id);
        return { row: node, gone: node === undefined };
      }
      const server = serverGroupsRef.current;
      if (server) return { row: server.loadedRows().find((r, i) => getRowId(r, i) === id), gone: false };
      if (options.fetchPage || options.dataSource) return { row: undefined, gone: false };
      const row = rowsData.find((r, i) => getRowId(r, i) === id);
      return { row, gone: row === undefined };
    },
    isGroupRow,
    isFiller: (original) => !!treeStateRef.current?.model.fillers.has(original),
    isServerNode,
    mode: options.editMode ?? 'cell',
    onCellEdit: options.onCellEdit,
    onCellsEdit: options.onCellsEdit,
    locale,
    nextSeq,
    configHistory: configApi,
    getRangeContext: () => {
      const rows = table.getRowModel().rows;
      // Same column positions as copy: range indexes without the system columns.
      const ordered = Object.entries(table.getCellSelectionColumnIndexes()).sort((x, y) => x[1] - y[1]);
      const data = ordered.filter(([id]) => !isSystemColumn(id));
      const columnIds = data.map(([id]) => id);
      let bounds: RangeContext<TData>['bounds'] = null;
      const merged = table.getSelectedCellCount() > 1 ? mergeBounds(table.getCellSelectionBounds()) : null;
      if (merged) {
        const min = data.findIndex(([, i]) => i >= merged.minColumnIndex);
        let max = -1;
        data.forEach(([, i], k) => {
          if (i <= merged.maxColumnIndex) max = k;
        });
        if (min !== -1 && max >= min) bounds = { ...merged, minColumnIndex: min, maxColumnIndex: max };
      }
      const f = table.getFocusedCell();
      const rowIndex = f ? rows.findIndex((r) => r.id === f.row.id) : -1;
      const columnIndex = f ? columnIds.indexOf(f.column.id) : -1;
      return { rows, columnIds, bounds, focused: rowIndex >= 0 && columnIndex >= 0 ? { rowIndex, columnIndex } : null };
    },
  });
  clearEditRedo.current = editing.clearRedo;

  // The public layout API leaves out the config's own timeline: `history` merges it with edits.
  const { defaultConfig, setConfig: setLayout, reset: resetLayout, hydrated } = configApi;
  const publicConfigApi = useMemo<GridConfigApi>(
    () => ({ config, defaultConfig, update, setConfig: setLayout, reset: resetLayout, hydrated }),
    [config, defaultConfig, update, setLayout, resetLayout, hydrated],
  );
  const history = useMemo<GridHistory>(
    () => ({ undo: editing.undo, redo: editing.redo, canUndo: editing.canUndo, canRedo: editing.canRedo }),
    [editing.undo, editing.redo, editing.canUndo, editing.canRedo],
  );

  // Master-detail: forget panels of rows that are gone (client data) or no longer have a detail (`hasDetail` turned false), so a
  // row that comes back starts closed. Not while server data is reloading (a refresh replaces the rows but keeps their ids).
  useEffect(() => {
    if (!options.renderDetail || treeState || data.isFetching || expanded === true) return;
    const byId = table.getCoreRowModel().rowsById;
    // Server data only holds the loaded pages (and nothing after a failed refresh): a missing id isn't a gone row.
    const server = !!(options.fetchPage || options.dataSource);
    const gone = new Set(Object.keys(expanded).filter((id) => (byId[id] ? !byId[id].getCanExpand() : !server)));
    if (gone.size) setExpanded((prev) => (prev === true ? prev : Object.fromEntries(Object.entries(prev).filter(([id]) => !gone.has(id)))));
  }, [baseData, data.isFetching, options.renderDetail, options.fetchPage, options.dataSource, treeState, expanded, table]);

  // Drop overlay entries once the data has the edited value (or something newer), or the row is gone.
  // Runs after the data changes, never during render.
  useEffect(() => {
    if (overlay.isEmpty()) return;
    const stale: [string, string][] = [];
    const rebased: [string, string, OverlayEntry][] = [];
    overlay.forEach((rowId, columnId, entry) => {
      const row = getAnyRow(rowId);
      const read = overlay.readers.get(columnId);
      if (!row || !read) return void stale.push([rowId, columnId]);
      const source = read(row.original, row.index);
      if (valuesEqual(source, entry.base)) return;
      // Still saving: the app wrote an older save's value. The newer edit stays on screen, based on the new source.
      if (entry.status === 'saving' && !valuesEqual(source, entry.value)) rebased.push([rowId, columnId, { ...entry, base: source }]);
      else stale.push([rowId, columnId]);
    });
    for (const [rowId, columnId] of stale) overlay.delete(rowId, columnId);
    for (const [rowId, columnId, entry] of rebased) overlay.set(rowId, columnId, entry);
  }, [baseData, overlay, getAnyRow]);
  const getLabel = useCallback((id: string) => columnInfo.get(id)?.label ?? id, [columnInfo]);

  const actions: GridActions = useMemo(() => {
    const meta = (id: string) => columnInfo.get(id)?.meta ?? {};
    const canMove = (id: string) => meta(id).movable !== false && !meta(id).lockPosition;
    const sortByOrder = (ids: string[], order: string[]) => {
      const pos = new Map(order.map((c, i) => [c, i]));
      return [...ids].sort((a, b) => (pos.get(a) ?? 0) - (pos.get(b) ?? 0));
    };
    const pinSideOf = (id: string): PinSide | false => {
      const node = columnIndex.get(getRootId(columnIndex, id));
      return node ? getPinSide(configRef.current.columnPinning, getLeafIds(node)) : false;
    };
    const pin = (id: string, side: PinSide | false) => {
      if (meta(getRootId(columnIndex, id)).pinnable === false) return;
      const c = configRef.current;
      const from = pinSideOf(id);
      if (from === side) return;
      const next = pinColumnInTree(tree, c.columnOrder, c.columnPinning, id, side);
      const root = columnIndex.get(getRootId(columnIndex, id));
      const ids = root ? getLeafIds(root) : [id];
      update((cfg) => ({ ...cfg, columnPinning: next }), { type: 'pin', columnIds: ids, from, to: side });
      onColumnPinningChange?.(next, { columnIds: ids, side });
      onColumnPin?.(ids, side);
    };
    const getAlign = (id: string) => ({
      ...getDefaultAlignment(columnInfo.get(id) ?? systemInfo.get(id)),
      ...configRef.current.alignment[id],
    });

    return {
      canMoveColumn: canMove,
      moveColumn: (activeId, overId) => {
        const c = configRef.current;
        const a = columnIndex.get(activeId);
        const o = columnIndex.get(overId);
        if (!a || !o || !canMove(activeId)) return false;
        let pinning = c.columnPinning;
        let pinChange: { from: PinSide | false; to: PinSide | false } | null = null;
        // Top-level columns may cross pin zones; their pin state follows the drop target.
        if (a.parentId === null && o.parentId === null) {
          const from = getPinSide(pinning, getLeafIds(a));
          const to = getPinSide(pinning, getLeafIds(o));
          if (from !== to) {
            if (meta(activeId).pinnable === false) return false;
            pinning = pinColumnInTree(tree, c.columnOrder, pinning, activeId, to);
            pinChange = { from, to };
          }
        }
        const order = moveColumnInTree(tree, c.columnOrder, activeId, overId, {
          canMove,
          isLocked: (id) => !!meta(id).lockPosition,
        });
        if (!order) return false;
        pinning = { left: sortByOrder(pinning.left, order), right: sortByOrder(pinning.right, order) };
        const from = c.columnOrder.indexOf(getLeafIds(a)[0] ?? activeId);
        const to = order.indexOf(getLeafIds(a)[0] ?? activeId);
        update((cfg) => ({ ...cfg, columnOrder: order, columnPinning: pinning }), {
          type: 'order',
          columnId: activeId,
          from,
          to,
        });
        if (pinChange) {
          onColumnPinningChange?.(pinning, { columnIds: getLeafIds(a), side: pinChange.to });
          onColumnPin?.(getLeafIds(a), pinChange.to);
        }
        onColumnOrderChange?.(order, { columnId: activeId });
        onColumnMove?.(activeId, order);
        return true;
      },
      pinColumn: pin,
      cyclePin: (id) => {
        const side = pinSideOf(id);
        pin(id, side === false ? 'left' : side === 'left' ? 'right' : false);
      },
      getPinSide: pinSideOf,
      getAlign,
      setAlign: (id, target, align) => {
        const prev = getAlign(id);
        const key = target === 'cell' ? 'align' : 'headerAlign';
        if (prev[key] === align) return;
        update(
          (c) => ({ ...c, alignment: { ...c.alignment, [id]: { ...c.alignment[id], [key]: align } } }),
          { type: 'align', columnId: id, target, from: prev[key], to: align },
        );
      },
      setVisibility: (ids, visible) => {
        const leafIds = ids.flatMap((id) => {
          const node = columnIndex.get(id);
          return node ? getLeafIds(node) : [id];
        });
        const hideable = leafIds.filter((id) => visible || meta(id).hideable !== false);
        setVisibilityConfig((prev) => {
          const next = { ...prev };
          for (const id of hideable) next[id] = visible;
          return next;
        });
      },
      setColumnFilter: (id, value) =>
        setFiltersConfig((prev) => {
          const rest = prev.filter((f) => f.id !== id);
          return value === undefined || isFilterEmpty(value) ? rest : [...rest, { id, value }];
        }),
      clearFilters: () => {
        update((c) => ({ ...c, columnFilters: [], globalFilter: '' }), { type: 'filter', columnId: null, value: undefined });
        onFilterChange?.([], '');
      },
      setGlobalFilter: (value) => setGlobalFilterConfig(value),
      setSorting: (sorting) => setSortingConfig(sorting),
      toggleSidebar: (open) => {
        const next = open ?? !configRef.current.sidebarOpen;
        update((c) => ({ ...c, sidebarOpen: next }), { type: 'sidebar', open: next }, { history: false });
      },
      setDensity: (density) => update((c) => ({ ...c, density }), { type: 'density', density }),
      setGrouping: (grouping) => setGroupingConfig(grouping),
      setColumnSizes: (sizes) =>
        update((c) => ({ ...c, columnSizing: { ...c.columnSizing, ...sizes } }), {
          type: 'resize',
          columnIds: Object.keys(sizes),
        }),
      resetColumn: (id) => {
        const node = columnIndex.get(id);
        const ids = node ? [...new Set([id, ...getLeafIds(node)])] : [id];
        update(
          (c) => {
            const sizing = { ...c.columnSizing };
            const visibility = { ...c.columnVisibility };
            const alignment = { ...c.alignment };
            for (const x of ids) {
              delete sizing[x];
              delete visibility[x];
              delete alignment[x];
            }
            return {
              ...c,
              columnSizing: sizing,
              columnVisibility: visibility,
              alignment,
              columnPinning: {
                left: c.columnPinning.left.filter((x) => !ids.includes(x)),
                right: c.columnPinning.right.filter((x) => !ids.includes(x)),
              },
            };
          },
          { type: 'reset', columnId: id },
        );
      },
      resetColumns: () => configApi.reset(),
    };
  }, [
    columnInfo,
    systemInfo,
    columnIndex,
    tree,
    update,
    configApi,
    setVisibilityConfig,
    setFiltersConfig,
    setGlobalFilterConfig,
    setSortingConfig,
    setGroupingConfig,
    onColumnPin,
    onColumnMove,
    onColumnPinningChange,
    onColumnOrderChange,
    onFilterChange,
  ]);

  /* -------------------------------- views -------------------------------- */

  const views = useViews({
    ...(options.views ? { builtIn: options.views } : {}),
    ...(storage ? { storage } : {}),
    storageKey,
    config,
    applyConfig: (c) => configApi.setConfig(c, 'view'),
    copySuffix: locale.copySuffix,
  });

  const treeApi = useMemo(
    () =>
      treeState
        ? {
            ...treeState,
            expandAll: () => setExpanded(Object.fromEntries(treeState.allIds.filter((id) => {
              const node = treeState.nodeById.get(id);
              return node !== undefined && (treeState.model.children.get(node)?.length ?? 0) > 0;
            }).map((id) => [id, true]))),
            collapseAll: () => setExpanded({}),
          }
        : null,
    [treeState],
  );

  return {
    table,
    rows,
    tree: treeApi,
    allRowIds,
    isGroupRow,
    groupingEnabled,
    grouped,
    serverGroups,
    config,
    configApi: publicConfigApi,
    history,
    columnTree: orderedTree,
    columnIndex,
    getColumnInfo,
    getLabel,
    data,
    selection,
    actions,
    views,
    locale,
    options,
    editing,
  };
}

