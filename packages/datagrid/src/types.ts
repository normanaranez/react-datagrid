import type { ComponentType, ReactNode } from 'react';
import type {
  Cell,
  Column,
  ColumnDef,
  Header,
  Row,
  RowData,
} from '@tanstack/react-table';
import type { GridFeatures } from './core/features';
import type { GridLocale } from './features/i18n/locales/en';
import type { ThemeInput } from './theme/tokens';

export type { GridFeatures } from './core/features';
export type { GridLocale, ShortcutLabel } from './features/i18n/locales/en';
export type { GridTheme, ThemeInput } from './theme/tokens';

/* -------------------------------------------------------------------------- */
/* Primitive types                                                            */
/* -------------------------------------------------------------------------- */

export type Align = 'left' | 'center' | 'right';
export type Density = 'compact' | 'standard' | 'comfortable';
export type ColorMode = 'light' | 'dark';
export type PinSide = 'left' | 'right';
export type FilterType = 'text' | 'number' | 'date' | 'set';
export type SelectionMode = 'none' | 'single' | 'multiple';
export type SidebarTab = 'columns' | 'filters' | 'views';

/**
 * A function type that is checked bivariantly, so a callback written for a
 * specific row type (`(row: Person) => boolean`) can be stored in column meta,
 * which is shared by every row type.
 */
export type BivariantFn<TArgs extends unknown[], TReturn> = {
  bivarianceHack(...args: TArgs): TReturn;
}['bivarianceHack'];

export type ExportCellValue = string | number | boolean | Date | null;

export type AggregationKind = 'sum' | 'avg' | 'min' | 'max' | 'count';

/** Where focus goes after an edit is committed: like Enter (`down`), Shift+Enter (`up`), Tab (`next`), Shift+Tab (`previous`), or nowhere. */
export type EditMove = 'down' | 'up' | 'next' | 'previous' | 'none';

/** Props passed to a custom cell editor (`meta.editor` set to a component). */
export interface CellEditorProps {
  /** The current draft value. */
  value: unknown;
  /** The app's source row object, without edits applied. */
  row: unknown;
  columnId: string;
  /** Updates the draft value. */
  onChange: (value: unknown) => void;
  /** Commits the current draft. `move` says where focus goes next, as Enter or Tab would. */
  onCommit: (move?: EditMove) => void;
  /** Discards the draft and closes the editor. */
  onCancel: () => void;
  /** Validation or save error to show. */
  error?: string;
  /** `meta.editorOptions`, for select-like editors. */
  options?: ReadonlyArray<{ label: string; value: unknown }>;
  /** Accessible name for the input, e.g. "Edit Price". Put it on the focusable element. */
  ariaLabel: string;
  /** Text that started the edit when the user typed a character; the editor should start with it. */
  initialText?: string;
}

/* -------------------------------------------------------------------------- */
/* Column definitions                                                         */
/* -------------------------------------------------------------------------- */

/** Extra options a grid column understands, stored on `columnDef.meta`. */
export interface GridColumnMeta {
  /** Cell content alignment. Numbers default to right, text to left. */
  align?: Align;
  /** Header label alignment. Independent from `align` and from parent groups. */
  headerAlign?: Align;
  /** Plain-text label used in menus, the sidebar and exports when `header` is a function. */
  label?: string;
  pinnable?: boolean;
  movable?: boolean;
  resizable?: boolean;
  sortable?: boolean;
  filterable?: boolean;
  filterType?: FilterType;
  /** Static options for the set filter. Client grids derive them from data when omitted. */
  filterOptions?: ReadonlyArray<string>;
  hideable?: boolean;
  /** Keeps the column at its position: it cannot be dragged and others cannot be dropped past it. */
  lockPosition?: boolean;
  exportable?: boolean;
  /** Formats the value for display, copy and export. */
  valueFormatter?: BivariantFn<[value: unknown, row: unknown], string>;
  /** Overrides the value written to CSV/Excel. */
  exportValue?: BivariantFn<[value: unknown, row: unknown], ExportCellValue>;
  /** Marks the value as numeric for default alignment, filters and Excel output. */
  dataType?: 'text' | 'number' | 'date' | 'boolean';
  /**
   * Lets users edit this column's cells. A function decides per row (it gets the app's source row). Group rows,
   * auto-created tree parents and server group rows are never editable.
   */
  editable?: boolean | BivariantFn<[row: unknown], boolean>;
  /**
   * Built-in editor, or your own component. Default: from `dataType` (number → 'number', date → 'date',
   * boolean → 'checkbox', otherwise 'text').
   */
  editor?: 'text' | 'number' | 'select' | 'date' | 'checkbox' | ComponentType<CellEditorProps>;
  /** Choices for the 'select' editor (also passed to custom editors as `options`). */
  editorOptions?: ReadonlyArray<{ label: string; value: unknown }>;
  /** Returns an error message to block an edit, or null/undefined to accept it. Runs on commit and for each pasted value. */
  validate?: BivariantFn<[value: unknown, row: unknown], string | null | undefined>;
  /** Turns pasted or typed text into the column's value. Default: by editor type (numbers accept `1234.5` and the locale's format). */
  valueParser?: BivariantFn<[text: string, row: unknown], unknown>;
  aggregation?: AggregationKind | BivariantFn<[values: unknown[]], unknown>;
}

/** A TanStack Table v9 column definition typed for the grid's feature set. */
export type GridColumnDef<TData extends RowData, TValue = unknown> = ColumnDef<
  GridFeatures,
  TData,
  TValue
>;

export type GridColumn<TData extends RowData> = Column<GridFeatures, TData, unknown>;
export type GridRow<TData extends RowData> = Row<GridFeatures, TData>;
export type GridCell<TData extends RowData> = Cell<GridFeatures, TData, unknown>;
export type GridHeader<TData extends RowData> = Header<GridFeatures, TData, unknown>;

/* -------------------------------------------------------------------------- */
/* Config                                                                     */
/* -------------------------------------------------------------------------- */

export interface SortItem {
  id: string;
  desc: boolean;
}

export interface FilterItem {
  id: string;
  value: unknown;
}

export interface AlignmentConfig {
  align?: Align;
  headerAlign?: Align;
}

/** Serializable grid layout: everything a user can change about the grid. */
export interface GridConfig {
  /** Your app's config version (`configVersion`); a stored config with an older one goes through `migrate`. */
  version: number;
  /**
   * The grid's own format version, set by the grid. Stored configs without it are read as version 1 and upgraded
   * automatically, so a grid update never needs your `migrate`. Leave it out when you build a config by hand.
   */
  schemaVersion?: number;
  columnOrder: string[];
  columnSizing: Record<string, number>;
  columnVisibility: Record<string, boolean>;
  columnPinning: { left: string[]; right: string[] };
  sorting: SortItem[];
  columnFilters: FilterItem[];
  globalFilter?: string;
  alignment: Record<string, AlignmentConfig>;
  grouping?: string[];
  sidebarOpen?: boolean;
  density?: Density;
}

/** Describes one change to the config, for auditing or analytics. */
export type ConfigChangeMeta =
  | { type: 'order'; columnId: string; from: number; to: number }
  | { type: 'resize'; columnIds: string[] }
  | { type: 'visibility'; columnIds: string[]; visible: boolean }
  | { type: 'pin'; columnIds: string[]; from: PinSide | false; to: PinSide | false }
  | { type: 'sort'; sorting: SortItem[] }
  | { type: 'filter'; columnId: string | null; value: unknown }
  | { type: 'globalFilter'; value: string }
  | { type: 'align'; columnId: string; target: 'cell' | 'header'; from: Align | undefined; to: Align | undefined }
  | { type: 'grouping'; grouping: string[] }
  | { type: 'sidebar'; open: boolean }
  | { type: 'density'; density: Density }
  | { type: 'reset'; columnId?: string }
  | { type: 'set'; source: 'api' | 'view' | 'import' | 'undo' | 'redo' | 'storage' };

/** Key-value storage used for config and saved views. May be sync or async. */
export interface StorageAdapter {
  get(key: string): string | null | Promise<string | null>;
  set(key: string, value: string): void | Promise<void>;
  remove(key: string): void | Promise<void>;
}

export interface GridView {
  id: string;
  name: string;
  config: GridConfig;
  /** Built-in views passed through the `views` prop are read-only. */
  readOnly?: boolean;
}

export interface ViewsState {
  views: GridView[];
  activeViewId: string | null;
  defaultViewId: string | null;
}

/* -------------------------------------------------------------------------- */
/* Data                                                                       */
/* -------------------------------------------------------------------------- */

export interface FetchPageParams<TCursor = unknown> {
  /** `undefined` for the first page, then the previous page's `nextCursor`. */
  pageParam: TCursor | undefined;
  pageSize: number;
  sorting: SortItem[];
  columnFilters: FilterItem[];
  globalFilter: string;
  grouping: string[];
  /**
   * Server grouping: the path of the opened group whose rows are wanted, e.g. `['France', 'Sales']`.
   * `[]` when the grid isn't grouped on the server.
   */
  groupKeys: string[];
  signal: AbortSignal;
}

export interface FetchPageResult<TData, TCursor = unknown> {
  rows: TData[];
  /** `null` or `undefined` means there are no more pages. */
  nextCursor?: TCursor | null;
  totalCount?: number;
}

/**
 * Loads one page of server rows. Bivariant, so a function written for a typed cursor (`FetchPage<Row, number>`) can be
 * passed where the grid expects `FetchPage<Row>`.
 */
export type FetchPage<TData, TCursor = unknown> = BivariantFn<[params: FetchPageParams<TCursor>], Promise<FetchPageResult<TData, TCursor>>>;

/** One group returned by `fetchGroups`. */
export interface GroupResult {
  /** Stable and unique among its siblings; sent back in `groupKeys` when the group is opened. */
  key: string;
  /** Shown in the group row, formatted by the grouped column. Defaults to `key`. */
  value?: unknown;
  /** Rows in the group, shown as "(n)". */
  count: number;
  /** Column id → aggregated value, shown in that column of the group row. */
  aggregates?: Record<string, unknown>;
}

export interface FetchGroupsParams<TCursor = unknown> {
  /** Every grouped column id, in order. */
  grouping: string[];
  /** Path of the parent group; `[]` for the top level. */
  groupKeys: string[];
  /** `undefined` for the first page of groups, then the previous page's `nextCursor`. */
  pageParam: TCursor | undefined;
  pageSize: number;
  sorting: SortItem[];
  columnFilters: FilterItem[];
  globalFilter: string;
  signal: AbortSignal;
}

export interface FetchGroupsResult<TCursor = unknown> {
  groups: GroupResult[];
  /** More groups at this level. `null` or `undefined` means there are no more. */
  nextCursor?: TCursor | null;
}

/**
 * Server grouping: returns one level of groups, page by page. Checked bivariantly, so a
 * `FetchGroups<number>` (a typed cursor) can be passed to the grid's `fetchGroups` prop.
 */
export type FetchGroups<TCursor = unknown> = BivariantFn<[params: FetchGroupsParams<TCursor>], Promise<FetchGroupsResult<TCursor>>>;

export interface FetchAllParams {
  sorting: SortItem[];
  columnFilters: FilterItem[];
  globalFilter: string;
  signal: AbortSignal;
  onProgress: (loaded: number, total?: number) => void;
}

/**
 * Rows supplied by an external loader such as React Query's `useInfiniteQuery`.
 * See `useInfiniteQueryDataSource` in the `react-query` entry.
 */
export interface ExternalDataSource<TData> {
  rows: TData[];
  hasNextPage: boolean;
  isFetching: boolean;
  isLoading: boolean;
  error: unknown;
  fetchNextPage: () => void;
  retry: () => void;
  totalCount?: number;
}

/* -------------------------------------------------------------------------- */
/* Selection                                                                  */
/* -------------------------------------------------------------------------- */

/**
 * Row selection keyed by row id. `mode: 'all'` means every row on the server is
 * selected except `excludedIds`, so selecting across pages never loads them.
 */
export type SelectionState =
  | { mode: 'some'; selectedIds: string[] }
  | { mode: 'all'; excludedIds: string[] };

/* -------------------------------------------------------------------------- */
/* Events & extensibility                                                     */
/* -------------------------------------------------------------------------- */

export interface CellEventParams<TData extends RowData> {
  row: GridRow<TData>;
  columnId: string;
  value: unknown;
  event: React.MouseEvent<HTMLElement>;
}

export interface ContextMenuItem {
  id: string;
  label: string;
  onSelect: () => void;
  disabled?: boolean;
  shortcut?: string;
  separatorBefore?: boolean;
}

export interface ContextMenuParams<TData extends RowData> {
  kind: 'header' | 'cell';
  columnId: string;
  row?: GridRow<TData>;
  value?: unknown;
  defaultItems: ContextMenuItem[];
}

export type ExportFormat = 'csv' | 'xlsx';
export type ExportScope = 'selected' | 'loaded' | 'all';

export interface ExportOptions {
  format: ExportFormat;
  scope?: ExportScope;
  fileName?: string;
  includeHeaders?: boolean;
}

/** One changed cell, as `onCellEdit` and `onCellsEdit` receive it. */
export interface CellEditParams<TData> {
  /** The app's source row object, without edits applied. */
  row: TData;
  rowId: string;
  columnId: string;
  oldValue: unknown;
  newValue: unknown;
  /** What caused the edit. */
  source: 'editor' | 'paste' | 'clear' | 'undo' | 'redo' | 'row';
}

/* -------------------------------------------------------------------------- */
/* Component props                                                            */
/* -------------------------------------------------------------------------- */

export interface HotkeysOptions {
  enabled?: boolean;
  /** Override or disable (`null`) individual shortcuts by action id. */
  bindings?: Partial<Record<GridHotkeyAction, string | null>>;
}

export type GridHotkeyAction =
  | 'copy'
  | 'selectAll'
  | 'toggleRowSelection'
  | 'focusSearch'
  | 'openFilter'
  | 'alignLeft'
  | 'alignCenter'
  | 'alignRight'
  | 'cyclePin'
  | 'toggleSidebar'
  | 'undo'
  | 'redo'
  | 'export'
  | 'help'
  | 'paste'
  | 'toggleExpand'
  | 'clearCells';

export interface SidebarOptions {
  /** Whether the sidebar (and its toolbar toggle) is available. It starts closed unless `initialConfig.sidebarOpen` is true. @default true */
  enabled?: boolean;
  position?: 'left' | 'right';
  tabs?: SidebarTab[];
  defaultTab?: SidebarTab;
}

export type ClassNameSlot =
  | 'root'
  | 'toolbar'
  | 'header'
  | 'headerCell'
  | 'filterRow'
  | 'body'
  | 'row'
  | 'cell'
  | 'sidebar'
  | 'menu'
  | 'overlay'
  /** The built-in cell editor's input or select. */
  | 'editor';

export interface DataGridProps<TData extends RowData> {
  columns: ReadonlyArray<GridColumnDef<TData>>;
  /** Client-side rows. Mutually exclusive with `fetchPage` and `dataSource`. */
  data?: ReadonlyArray<TData>;
  /** Server-side infinite loading. */
  fetchPage?: FetchPage<TData>;
  /** Rows loaded by an external loader such as React Query. */
  dataSource?: ExternalDataSource<TData>;
  fetchAllForExport?: (params: FetchAllParams) => Promise<TData[]>;
  getFilterOptions?: (columnId: string) => Promise<string[]> | string[];
  pageSize?: number;
  /** Rows from the end at which the next page is requested. Default 10. */
  threshold?: number;
  getRowId: (row: TData, index: number) => string;
  /** Sorting runs on the server. Defaults to `true` when `fetchPage` or `dataSource` is set. */
  manualSorting?: boolean;
  /** Filtering runs on the server. Defaults to `true` when `fetchPage` or `dataSource` is set. */
  manualFiltering?: boolean;

  rowHeight?: number;
  /** Measure each row's real height (variable row heights). */
  dynamicRowHeight?: boolean;
  overscan?: number;
  columnOverscan?: number;
  height?: number | string;
  defaultColumn?: Partial<GridColumnDef<TData>>;

  selectionMode?: SelectionMode;
  checkboxSelection?: boolean;
  isRowSelectable?: (row: TData) => boolean;
  enableCellSelection?: boolean;
  copyHeaders?: boolean;
  floatingFilters?: boolean;
  showToolbar?: boolean;

  theme?: ThemeInput;
  colorMode?: ColorMode;
  locale?: Partial<GridLocale>;
  dir?: 'ltr' | 'rtl';
  classNames?: Partial<Record<ClassNameSlot, string>>;
  sidebar?: SidebarOptions;

  initialConfig?: Partial<GridConfig>;
  config?: GridConfig;
  onConfigChange?: (config: GridConfig, change: ConfigChangeMeta) => void;
  storage?: StorageAdapter;
  storageKey?: string;
  configVersion?: number;
  migrate?: (config: Record<string, unknown>, fromVersion: number) => Partial<GridConfig>;
  views?: GridView[];

  hotkeys?: HotkeysOptions;

  onRowClick?: (row: GridRow<TData>, event: React.MouseEvent<HTMLElement>) => void;
  onRowDoubleClick?: (row: GridRow<TData>, event: React.MouseEvent<HTMLElement>) => void;
  onCellClick?: (params: CellEventParams<TData>) => void;
  onCellContextMenu?: (params: CellEventParams<TData>) => void;
  onSortChange?: (sorting: SortItem[]) => void;
  onFilterChange?: (filters: FilterItem[], globalFilter: string) => void;
  onColumnMove?: (columnId: string, columnOrder: string[]) => void;
  onColumnResize?: (columnSizing: Record<string, number>) => void;
  onColumnPin?: (columnIds: string[], side: PinSide | false) => void;
  onColumnVisibilityChange?: (visibility: Record<string, boolean>) => void;
  onSelectionChange?: (selection: SelectionState, selectedRows: TData[]) => void;
  onScrollEnd?: () => void;
  onExport?: (options: ExportOptions) => void;
  onRenderError?: (error: unknown, info: { rowId: string; columnId: string }) => void;

  getContextMenuItems?: (params: ContextMenuParams<TData>) => ContextMenuItem[];
  emptyState?: ReactNode;
  loadingState?: ReactNode;
  errorState?: (error: unknown, retry: () => void) => ReactNode;
  toolbar?: (defaultToolbar: ReactNode) => ReactNode;

  /**
   * Called once per changed cell. Return a Promise to show a saving state; reject to undo the change in the grid and
   * show an error (the Error's message, or the locale's `editSaveFailed`).
   */
  onCellEdit?: (params: CellEditParams<TData>) => Promise<void> | void;
  /**
   * Called once for a batch: a paste, a range clear, an undo/redo, or a saved row. When omitted, batches call
   * `onCellEdit` once per cell. Rejecting fails the whole batch.
   */
  onCellsEdit?: (edits: CellEditParams<TData>[]) => Promise<void> | void;
  /** 'cell' edits one cell at a time; 'row' edits every editable cell of a row together and saves them as one batch. @default 'cell' */
  editMode?: 'cell' | 'row';
  /**
   * Renders a detail panel under a row when it's expanded (master-detail). Adds an expand column. Ignored with
   * `treeData`, and turns row grouping off.
   */
  renderDetail?: (row: GridRow<TData>) => ReactNode;
  /** Which rows have a detail panel. Other rows get no expand arrow and can't be expanded. Default: every row. */
  hasDetail?: BivariantFn<[row: TData], boolean>;
  /** Detail panel height: `'auto'` fits the content; a number fixes the height and the panel scrolls. @default 'auto' */
  detailHeight?: 'auto' | number;
  /** `'single'` keeps at most one detail panel open. @default 'multiple' */
  expandMode?: 'single' | 'multiple';
  /** Called when a detail panel opens or closes, by the user or from code. */
  onDetailToggle?: BivariantFn<[row: TData, expanded: boolean], void>;
  showGroupPanel?: boolean;
  showFooterTotals?: boolean;
  /**
   * Server grouping: loads groups level by level. With `fetchPage`, opened last-level groups load their rows
   * through `fetchPage` with `groupKeys`. Without it, grouping a server grid groups only the loaded rows.
   */
  fetchGroups?: FetchGroups;
  /** Levels of groups open at first: 0 none (default), n levels, -1 all. On the server, last-level groups never open by themselves. */
  groupDefaultExpanded?: number;

  /**
   * Show rows as a tree (like AG Grid's tree data). Give one of `getDataPath`,
   * `getChildren` or `getParentId`. Not combined with `renderDetail` or row grouping.
   */
  treeData?: TreeDataOptions<TData>;

  'aria-label'?: string;
}

/* -------------------------------------------------------------------------- */
/* Tree data                                                                  */
/* -------------------------------------------------------------------------- */

/** Options shared by every way of describing a tree. */
export interface TreeDataCommonOptions<TData extends RowData> {
  /** The automatic tree column (id `dg-tree`). */
  column?: {
    /** Header text. Default: the locale's `treeColumn` ("Group"). */
    header?: string;
    size?: number;
    minSize?: number;
    /** Show the number of children after a parent's label. */
    showChildCount?: boolean;
    /** Custom label content; indentation and the expand button are added around it. */
    renderLabel?: (row: GridRow<TData>, label: string) => ReactNode;
  };
  /** How many levels start expanded: 0 = none (default), 1 = top level, -1 = all. */
  defaultExpanded?: number;
  /** Decide per row whether it starts expanded. Overrides `defaultExpanded`. */
  isOpenByDefault?: (row: TData, depth: number) => boolean;
  /**
   * By default, when a parent matches a filter all of its children are shown.
   * Set this to show only the children that match too (ancestors of matches are always kept).
   */
  excludeChildrenWhenFiltering?: boolean;
  /** Selecting a parent selects all its descendants. Default true. */
  selectDescendants?: boolean;
}

/**
 * How the grid finds each row's place in the tree:
 * - `getDataPath`: flat rows with a path, e.g. `['Documents', 'Work', 'report.pdf']`.
 *   Missing parents are created automatically ("filler" rows with no data).
 * - `getChildren`: nested rows, e.g. `(row) => row.children`.
 * - `getParentId`: flat rows pointing at their parent's row id (`null` for top level).
 * With `getChildren` and `getParentId`, `getLabel` gives the tree column's text.
 */
export type TreeDataOptions<TData extends RowData> = TreeDataCommonOptions<TData> &
  (
    | {
        getDataPath: (row: TData) => readonly string[];
        /** Tree column text. Default: the last path segment. */
        getLabel?: (row: TData) => string;
        getChildren?: never;
        getParentId?: never;
      }
    | {
        getChildren: (row: TData) => readonly TData[] | null | undefined;
        getLabel: (row: TData) => string;
        getDataPath?: never;
        getParentId?: never;
      }
    | {
        getParentId: (row: TData) => string | null | undefined;
        getLabel: (row: TData) => string;
        getDataPath?: never;
        getChildren?: never;
      }
  );

/** The grid's undo timeline: cell edits and layout changes in the order they happened (`grid.history`). */
export interface GridHistory {
  /** Undoes the latest step, an edit or a layout change. */
  undo: () => void;
  /** Redoes the latest undone step. */
  redo: () => void;
  /** Whether there is a step to undo. */
  canUndo: boolean;
  /** Whether there is a step to redo. */
  canRedo: boolean;
}

/** Imperative API available through `ref`. */
export interface DataGridRef<TData extends RowData> {
  getConfig: () => GridConfig;
  setConfig: (config: Partial<GridConfig>) => void;
  resetConfig: () => void;
  exportConfig: () => string;
  importConfig: (json: string) => void;
  /** Undoes the latest edit or layout change. */
  undo: () => void;
  /** Redoes the latest undone step. */
  redo: () => void;
  /** Whether `undo` has a step to undo, as of the last render (call it after React has re-rendered). */
  canUndo: () => boolean;
  /** Whether `redo` has a step to redo, as of the last render. */
  canRedo: () => boolean;
  getSelectedRows: () => TData[];
  getSelectionState: () => SelectionState;
  clearSelection: () => void;
  selectAll: (acrossPages?: boolean) => void;
  exportData: (options: ExportOptions) => Promise<void>;
  copySelection: () => Promise<string>;
  autosizeColumns: (columnIds?: string[]) => void;
  scrollToRow: (index: number) => void;
  refresh: () => void;
  focus: () => void;
  /** Tree data: expands every parent row. Master-detail: opens every detail panel (`expandMode: 'multiple'` only). */
  expandAll: () => void;
  /** Tree data: collapses every parent row. Master-detail: closes every detail panel. */
  collapseAll: () => void;
  /** Master-detail: opens or closes a row's detail panel. Respects `hasDetail` and `expandMode`. */
  setDetailExpanded: (rowId: string, expanded: boolean) => void;
  /** Opens the editor on a cell (cell mode) or on the cell's row (row mode). No-op when the cell isn't editable. */
  startEditing: (rowId: string, columnId: string) => void;
  /** Closes the open editor: commits by default, or discards with `{ cancel: true }`. */
  stopEditing: (options?: { cancel?: boolean }) => void;
}

/** Editing state and actions, returned by `useDataGrid` as `grid.editing` for headless editors. */
export interface GridEditingApi<TData extends RowData> {
  mode: 'cell' | 'row';
  /** The cell whose editor has focus, or null. */
  active: { rowId: string; columnId: string } | null;
  /** Row mode: the row being edited, or null. */
  activeRowId: string | null;
  isEditable: (row: GridRow<TData>, columnId: string) => boolean;
  start: (rowId: string, columnId: string, initialText?: string) => void;
  stop: (options?: { cancel?: boolean }) => void;
  commit: (move?: EditMove) => void;
  getDraft: (rowId: string, columnId: string) => unknown;
  setDraft: (rowId: string, columnId: string, value: unknown) => void;
  /** Validation or save error for a cell, if any. */
  getError: (rowId: string, columnId: string) => string | undefined;
  getStatus: (rowId: string, columnId: string) => 'saving' | 'saved' | undefined;
  /** Pastes TSV text at the range or focused cell, as the paste event does. */
  paste: (text: string) => void;
  /** Clears the range or focused cell, as Delete does. */
  clear: () => void;
}
