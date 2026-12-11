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
import type { ColumnFilterValue } from './features/filter/filterFns';
import type { ThemeInput } from './theme/tokens';

export type { GridFeatures } from './core/features';
export type { GridLocale, ShortcutLabel } from './features/i18n/locales/en';
export type { GridTheme, ThemeInput } from './theme/tokens';

/* -------------------------------------------------------------------------- */
/* Primitive types                                                            */
/* -------------------------------------------------------------------------- */

/** Horizontal alignment of cell or header content. */
export type Align = 'left' | 'center' | 'right';
/** Row and header spacing. Each density has its own row and header height in the theme. */
export type Density = 'compact' | 'standard' | 'comfortable';
/** Which of the theme's color palettes the grid uses. */
export type ColorMode = 'light' | 'dark';
/** The side a column is pinned to. */
export type PinSide = 'left' | 'right';
/** The kind of column filter: free text, number comparison, date comparison, or a list of values to pick from. */
export type FilterType = 'text' | 'number' | 'date' | 'set';
/** How many rows the user can select: none, one at a time, or many. */
export type SelectionMode = 'none' | 'single' | 'multiple';
/** A tab of the sidebar: column list, filters, or saved views. */
export type SidebarTab = 'columns' | 'filters' | 'views';

/**
 * A function type that is checked bivariantly, so a callback written for a
 * specific row type (`(row: Person) => boolean`) can be stored in column meta,
 * which is shared by every row type.
 */
export type BivariantFn<TArgs extends unknown[], TReturn> = {
  bivarianceHack(...args: TArgs): TReturn;
}['bivarianceHack'];

/** A value written to one cell of a CSV or Excel export. */
export type ExportCellValue = string | number | boolean | Date | null;

/** A built-in aggregation for group rows and footer totals. Non-numeric values are ignored, except by `count`. */
export type AggregationKind = 'sum' | 'avg' | 'min' | 'max' | 'count';

/** Where focus goes after an edit is committed: like Enter (`down`), Shift+Enter (`up`), Tab (`next`), Shift+Tab (`previous`), or nowhere. */
export type EditMove = 'down' | 'up' | 'next' | 'previous' | 'none';

/** Props passed to a custom cell editor (`meta.editor` set to a component). */
export interface CellEditorProps {
  /** The current draft value. */
  value: unknown;
  /** The app's source row object, without edits applied. */
  row: unknown;
  /** Id of the column being edited. */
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
  /** Set to `false` to stop users pinning the column (header menu, sidebar, shortcut, or dragging it into a pinned area). @default true */
  pinnable?: boolean;
  /** Set to `false` to stop users dragging the column to a new position. Others can still be dropped next to it; use `lockPosition` to prevent that too. @default true */
  movable?: boolean;
  /** Set to `false` to stop users resizing or autosizing the column. @default true */
  resizable?: boolean;
  /** Set to `false` to stop users sorting by the column. @default true */
  sortable?: boolean;
  /** Set to `false` to hide the column's filter. @default true */
  filterable?: boolean;
  /** Which filter the column shows. Default: `'number'` or `'date'` from `dataType`, otherwise `'text'`. */
  filterType?: FilterType;
  /** Static options for the set filter. Client grids derive them from data when omitted. */
  filterOptions?: ReadonlyArray<string>;
  /** Set to `false` to stop users hiding the column. @default true */
  hideable?: boolean;
  /** Keeps the column at its position: it cannot be dragged and others cannot be dropped past it. */
  lockPosition?: boolean;
  /** Set to `false` to leave the column out of CSV/Excel exports and copied rows. @default true */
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
  /**
   * How the column is summarized in group rows, tree parents and footer totals (`showFooterTotals`): a built-in
   * kind, or a function that gets the values and returns the summary.
   */
  aggregation?: AggregationKind | BivariantFn<[values: unknown[]], unknown>;
}

/** A TanStack Table v9 column definition typed for the grid's feature set. */
export type GridColumnDef<TData extends RowData, TValue = unknown> = ColumnDef<
  GridFeatures,
  TData,
  TValue
>;

/** A TanStack Table column, typed for the grid's feature set. */
export type GridColumn<TData extends RowData> = Column<GridFeatures, TData, unknown>;
/** A TanStack Table row, typed for the grid's feature set. `row.original` is your data object. */
export type GridRow<TData extends RowData> = Row<GridFeatures, TData>;
/** A TanStack Table cell, typed for the grid's feature set. */
export type GridCell<TData extends RowData> = Cell<GridFeatures, TData, unknown>;
/** A TanStack Table header, typed for the grid's feature set. */
export type GridHeader<TData extends RowData> = Header<GridFeatures, TData, unknown>;

/* -------------------------------------------------------------------------- */
/* Config                                                                     */
/* -------------------------------------------------------------------------- */

/** One sorted column. The order of items in a sort list is the sort priority. */
export interface SortItem {
  /** The column id. */
  id: string;
  /** `true` sorts descending, `false` ascending. */
  desc: boolean;
}

/** One column filter: the column id and its filter value. */
export interface FilterItem {
  /** The column id. */
  id: string;
  /** The filter, e.g. `{ kind: 'text', op: 'contains', value: 'ada' }`. */
  value: ColumnFilterValue;
}

/** A column's alignment as the user set it, overriding the column definition. */
export interface AlignmentConfig {
  /** Cell content alignment. */
  align?: Align;
  /** Header label alignment. */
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
  /** Leaf column ids in display order. */
  columnOrder: string[];
  /** Column id → width in pixels, for columns the user resized. */
  columnSizing: Record<string, number>;
  /** Column id → whether it's shown. Columns not listed are shown. */
  columnVisibility: Record<string, boolean>;
  /** Column ids pinned to each side. */
  columnPinning: { left: string[]; right: string[] };
  /** Sorted columns, in priority order. */
  sorting: SortItem[];
  /** Active column filters. */
  columnFilters: FilterItem[];
  /** The quick search text; `''` when empty. */
  globalFilter: string;
  /** Column id → alignment the user chose. */
  alignment: Record<string, AlignmentConfig>;
  /** Grouped column ids, outermost first. */
  grouping: string[];
  /** Whether the sidebar is open. */
  sidebarOpen: boolean;
  /** Row spacing. */
  density: Density;
}

/**
 * A config you pass to the grid (`config`, a built-in view): like `GridConfig`, but the fields the grid can fill in
 * itself may be left out.
 */
export type GridConfigInput = Omit<GridConfig, 'globalFilter' | 'grouping' | 'sidebarOpen' | 'density'> &
  Partial<Pick<GridConfig, 'globalFilter' | 'grouping' | 'sidebarOpen' | 'density'>>;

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
  /** Returns the stored string, or `null` when there is none. */
  get(key: string): string | null | Promise<string | null>;
  /** Stores a string under `key`. */
  set(key: string, value: string): void | Promise<void>;
  /** Deletes `key`. */
  remove(key: string): void | Promise<void>;
}

/** A saved view: a named grid layout the user can switch to. */
export interface GridView {
  /** Unique id. */
  id: string;
  /** Name shown in the views list. */
  name: string;
  /** The layout applied when the view is chosen. */
  config: GridConfigInput;
  /** Built-in views passed through the `views` prop are read-only. */
  readOnly?: boolean;
}

/** Saved views and which one is in use. */
export interface ViewsState {
  /** Built-in views first, then the user's own. */
  views: GridView[];
  /** The view currently applied, or null. */
  activeViewId: string | null;
  /** The view applied when the grid loads, or null. */
  defaultViewId: string | null;
}

/* -------------------------------------------------------------------------- */
/* Data                                                                       */
/* -------------------------------------------------------------------------- */

/** What `fetchPage` receives: which page to load and the grid's current sort, filters and grouping. */
export interface FetchPageParams<TCursor = unknown> {
  /** `undefined` for the first page, then the previous page's `nextCursor`. */
  pageParam: TCursor | undefined;
  /** How many rows to return (the `pageSize` prop). */
  pageSize: number;
  /** Sorted columns, in priority order. */
  sorting: SortItem[];
  /** Active column filters. */
  columnFilters: FilterItem[];
  /** The quick search text; `''` when empty. */
  globalFilter: string;
  /** Grouped column ids, outermost first. */
  grouping: string[];
  /**
   * Server grouping: the path of the opened group whose rows are wanted, e.g. `['France', 'Sales']`.
   * `[]` when the grid isn't grouped on the server.
   */
  groupKeys: string[];
  /** Aborted when the request is no longer needed (for example, the sort or filters changed). */
  signal: AbortSignal;
}

/** What `fetchPage` returns: one page of rows and the cursor for the next one. */
export interface FetchPageResult<TData, TCursor = unknown> {
  /** The page's rows. */
  rows: TData[];
  /** `null` or `undefined` means there are no more pages. */
  nextCursor?: TCursor | null;
  /** Total rows matching the current filters, if known. Shown in the footer and used to count "select all" across pages. */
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

/** What `fetchGroups` receives: which level and page of groups to load, plus the current sort and filters. */
export interface FetchGroupsParams<TCursor = unknown> {
  /** Every grouped column id, in order. */
  grouping: string[];
  /** Path of the parent group; `[]` for the top level. */
  groupKeys: string[];
  /** `undefined` for the first page of groups, then the previous page's `nextCursor`. */
  pageParam: TCursor | undefined;
  /** How many groups to return (the `pageSize` prop). */
  pageSize: number;
  /** Sorted columns, in priority order. */
  sorting: SortItem[];
  /** Active column filters. */
  columnFilters: FilterItem[];
  /** The quick search text; `''` when empty. */
  globalFilter: string;
  /** Aborted when the request is no longer needed. */
  signal: AbortSignal;
}

/** What `fetchGroups` returns: one page of groups at the requested level. */
export interface FetchGroupsResult<TCursor = unknown> {
  /** The groups on this page. */
  groups: GroupResult[];
  /** More groups at this level. `null` or `undefined` means there are no more. */
  nextCursor?: TCursor | null;
}

/**
 * Server grouping: returns one level of groups, page by page. Checked bivariantly, so a
 * `FetchGroups<number>` (a typed cursor) can be passed to the grid's `fetchGroups` prop.
 */
export type FetchGroups<TCursor = unknown> = BivariantFn<[params: FetchGroupsParams<TCursor>], Promise<FetchGroupsResult<TCursor>>>;

/** What `fetchAllForExport` receives: the current sort and filters, plus a way to report progress. */
export interface FetchAllParams {
  /** Sorted columns, in priority order. */
  sorting: SortItem[];
  /** Active column filters. */
  columnFilters: FilterItem[];
  /** The quick search text; `''` when empty. */
  globalFilter: string;
  /** Aborted when the user cancels the export. */
  signal: AbortSignal;
  /** Call as rows arrive to update the export progress shown to the user. */
  onProgress: (loaded: number, total?: number) => void;
}

/**
 * Rows supplied by an external loader such as React Query's `useInfiniteQuery`.
 * See `useGridInfiniteQuery` in the `react-query` entry.
 */
export interface ExternalDataSource<TData> {
  /** Every loaded row, in order. */
  rows: TData[];
  /** Whether there are more rows to load when the user scrolls near the end. */
  hasNextPage: boolean;
  /** A request is in flight (shows the loading-more rows). */
  isFetching: boolean;
  /** The first page is loading (shows the loading state). */
  isLoading: boolean;
  /** The last error, or a falsy value. A truthy value shows the error state. */
  error: unknown;
  /** Loads the next page. Called when the user scrolls near the end. */
  fetchNextPage: () => void;
  /** Reloads after an error; also used by `ref.refresh()`. */
  retry: () => void;
  /** Total rows on the server, if known. */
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

/** What `onCellClick` and `onCellContextMenu` receive. */
export interface CellEventParams<TData extends RowData> {
  /** The row of the cell. */
  row: GridRow<TData>;
  /** The column id of the cell. */
  columnId: string;
  /** The cell's value. */
  value: unknown;
  /** The original mouse event. */
  event: React.MouseEvent<HTMLElement>;
}

/** One entry of a column menu, as `getContextMenuItems` receives and returns it. */
export interface ContextMenuItem {
  /** Unique id. Built-in items keep their icon and checked state when you return them with the same id. */
  id: string;
  /** Text shown in the menu. */
  label: string;
  /** Runs when the user chooses the item. */
  onSelect: () => void;
  /** Shows the item but stops it being chosen. */
  disabled?: boolean;
  /** Keyboard shortcut text shown next to the label (display only). */
  shortcut?: string;
  /** Draws a separator line above the item. */
  separatorBefore?: boolean;
}

/** What `getContextMenuItems` receives. */
export interface ContextMenuParams<TData extends RowData> {
  /** Which menu is opening. The grid currently calls it for the column header menu (`'header'`). */
  kind: 'header' | 'cell';
  /** The column the menu belongs to. */
  columnId: string;
  /** The row, for a cell menu. */
  row?: GridRow<TData>;
  /** The cell's value, for a cell menu. */
  value?: unknown;
  /** The grid's own items. Return them (filtered, reordered or extended) to keep them. */
  defaultItems: ContextMenuItem[];
}

/** File format of an export. */
export type ExportFormat = 'csv' | 'xlsx';
/**
 * Which rows an export includes: the selected rows, the rows loaded so far, or every row (on the server, through
 * `fetchAllForExport`).
 */
export type ExportScope = 'selected' | 'loaded' | 'all';

/** Options for `ref.exportData`, also passed to `onExport`. */
export interface ExportOptions {
  /** File format. */
  format: ExportFormat;
  /** Which rows to export. Default: `'all'` for client data, `'loaded'` for server data. */
  scope?: ExportScope;
  /** File name without the extension. @default 'export' */
  fileName?: string;
  /** Whether the file starts with the column headers. @default true */
  includeHeaders?: boolean;
}

/** One changed cell, as `onCellEdit` and `onCellsEdit` receive it. */
export interface CellEditParams<TData> {
  /** The app's source row object, without edits applied. */
  row: TData;
  /** The row's id (from `getRowId`). */
  rowId: string;
  /** The edited column's id. */
  columnId: string;
  /** The value before the edit. */
  oldValue: unknown;
  /** The value after the edit. */
  newValue: unknown;
  /** What caused the edit. */
  source: 'editor' | 'paste' | 'clear' | 'undo' | 'redo' | 'row';
}

/* -------------------------------------------------------------------------- */
/* Component props                                                            */
/* -------------------------------------------------------------------------- */

/** Keyboard shortcut settings (the `hotkeys` prop). */
export interface HotkeysOptions {
  /** Set to `false` to turn off the grid's keyboard handling: shortcuts and arrow-key navigation. @default true */
  enabled?: boolean;
  /** Override or disable (`null`) individual shortcuts by action id. */
  bindings?: Partial<Record<GridHotkeyAction, string | null>>;
}

/** Names of the configurable keyboard shortcuts, used as keys of `hotkeys.bindings`. */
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

/** Sidebar settings (the `sidebar` prop). */
export interface SidebarOptions {
  /** Whether the sidebar (and its toolbar toggle) is available. It starts closed unless `initialConfig.sidebarOpen` is true. @default true */
  enabled?: boolean;
  /** Which side of the grid the sidebar opens on. @default 'right' */
  position?: 'left' | 'right';
  /** Which tabs to show, in order. @default ['columns', 'filters', 'views'] */
  tabs?: SidebarTab[];
  /** The tab shown first. Default: the first of `tabs`. */
  defaultTab?: SidebarTab;
}

/** Parts of the grid that `classNames` can style. `filterRow` is the deprecated name of `filterCell` (removed in 1.0). */
export type ClassNameSlot =
  | 'root'
  | 'toolbar'
  | 'header'
  | 'headerCell'
  /** Each cell of the floating filter row. */
  | 'filterCell'
  | 'filterRow'
  | 'body'
  | 'row'
  | 'cell'
  | 'sidebar'
  | 'menu'
  | 'overlay'
  /** The built-in cell editor's input or select. */
  | 'editor';

/** Props of `<DataGrid>`. Also the options of `useDataGrid`, minus the display-only ones. */
export interface DataGridProps<TData extends RowData> {
  /** Column definitions. Nest `columns` inside a definition to make a header group. */
  columns: ReadonlyArray<GridColumnDef<TData>>;
  /** Client-side rows. Mutually exclusive with `fetchPage` and `dataSource`. */
  data?: ReadonlyArray<TData>;
  /** Server-side infinite loading. */
  fetchPage?: FetchPage<TData>;
  /** Rows loaded by an external loader such as React Query. */
  dataSource?: ExternalDataSource<TData>;
  /**
   * Server data: loads every row matching the current sort and filters for an `'all'` export. Without it, an `'all'`
   * export of server data includes only the loaded rows.
   */
  fetchAllForExport?: (params: FetchAllParams) => Promise<TData[]>;
  /**
   * Server data: the distinct values a set filter offers for a column. Called when the filter opens. `signal` aborts
   * when it closes; `columnFilters` are the *other* columns' filters (so a user can still re-pick values this column's
   * own filter hides) and `globalFilter` is the quick search. One-argument functions still work.
   */
  getFilterOptions?: (
    columnId: string,
    context: { signal: AbortSignal; columnFilters: FilterItem[]; globalFilter: string },
  ) => Promise<string[]> | string[];
  /** Server data: rows per `fetchPage` request, and groups per `fetchGroups` request. @default 100 */
  pageSize?: number;
  /** Infinite loading: how many rows before the end the next page is requested. @default 10 */
  loadMoreThreshold?: number;
  /** @deprecated Use `loadMoreThreshold`; removed in 1.0. */
  threshold?: number;
  /** Returns a stable, unique id for a row. Selection, expansion and edits are kept by this id. */
  getRowId: (row: TData, index: number) => string;
  /** Sorting runs on the server. Defaults to `true` when `fetchPage` or `dataSource` is set. */
  manualSorting?: boolean;
  /** Filtering runs on the server. Defaults to `true` when `fetchPage` or `dataSource` is set. */
  manualFiltering?: boolean;

  /** Row height in pixels. Default: the theme's height for the current density. */
  rowHeight?: number;
  /** Measure each row's real height (variable row heights). */
  dynamicRowHeight?: boolean;
  /** Rows rendered above and below the visible area, for smoother scrolling. @default 8 */
  overscan?: number;
  /** Columns rendered beyond each side of the visible area. @default 2 */
  columnOverscan?: number;
  /** Grid height: a number in pixels or any CSS length (e.g. `'100%'`). @default 480 */
  height?: number | string;
  /** Options applied to every column; each column's own definition overrides them. */
  defaultColumn?: Partial<GridColumnDef<TData>>;

  /** Row selection: none, one row, or many rows. @default 'none' */
  selectionMode?: SelectionMode;
  /**
   * Adds a checkbox column for selecting rows. When set to `true`, clicking a row no longer selects it. Left unset, the
   * checkbox column shows when `selectionMode` is `'multiple'` and clicking a row still selects it.
   */
  checkboxSelection?: boolean;
  /** Return `false` for rows the user can't select; their checkbox is disabled. Default: every row. */
  isRowSelectable?: (row: TData) => boolean;
  /** Cell range selection (click and drag, Shift+click, Shift+arrows) and copying it. @default true */
  cellSelection?: boolean;
  /** @deprecated Use `cellSelection`; removed in 1.0. */
  enableCellSelection?: boolean;
  /** Copying cells or rows puts the column headers on the first line. @default false */
  copyHeaders?: boolean;
  /** Shows a row of filters under the column headers. @default false */
  floatingFilters?: boolean;
  /** Shows the toolbar above the grid (search, views, undo/redo, density, export and the sidebar toggle). @default true */
  showToolbar?: boolean;

  /** Theme overrides for this grid. Takes precedence over a surrounding `ThemeProvider`. */
  theme?: ThemeInput;
  /** Light or dark colors. Default: the surrounding `ThemeProvider`'s mode, otherwise `'light'`. */
  colorMode?: ColorMode;
  /** Replaces some or all of the built-in English UI text. */
  locale?: Partial<GridLocale>;
  /** Text direction. `'rtl'` mirrors the layout and the arrow keys. */
  dir?: 'ltr' | 'rtl';
  /** Extra CSS classes for parts of the grid. */
  classNames?: Partial<Record<ClassNameSlot, string>>;
  /** Sidebar settings: whether it's available, its side and its tabs. */
  sidebar?: SidebarOptions;

  /** Starting layout when the grid manages its own config. A config loaded from `storage` replaces it. */
  initialConfig?: Partial<GridConfig>;
  /** Controlled layout. The grid shows this config and reports every change through `onConfigChange`; update it there. */
  config?: GridConfigInput;
  /** Called after every layout change (and when a stored config loads), with the new config and what changed. */
  onConfigChange?: (config: GridConfig, change: ConfigChangeMeta) => void;
  /** Saves the layout and the user's views, and loads them on mount. Use it to keep the layout between visits. */
  storage?: StorageAdapter;
  /** Prefix of the storage keys (`<key>:config`, `<key>:views`). Give each grid its own. @default 'datagrid' */
  storageKey?: string;
  /** Your app's config version. Raise it when stored configs need `migrate`. @default 1 */
  configVersion?: number;
  /** Upgrades a stored config saved under an older `configVersion`. Returns the fields to change. */
  migrate?: (config: Record<string, unknown>, fromVersion: number) => Partial<GridConfig>;
  /** Built-in saved views, listed before the user's own. They are read-only. */
  views?: GridView[];

  /** Keyboard shortcut settings: turn them off, or change or disable single shortcuts. */
  hotkeys?: HotkeysOptions;

  /** Called when a row is clicked. */
  onRowClick?: (row: GridRow<TData>, event: React.MouseEvent<HTMLElement>) => void;
  /** Called when a row is double-clicked. */
  onRowDoubleClick?: (row: GridRow<TData>, event: React.MouseEvent<HTMLElement>) => void;
  /** Called when a cell is clicked. */
  onCellClick?: (params: CellEventParams<TData>) => void;
  /** Called when a cell is right-clicked. When set, the browser's own context menu is suppressed. */
  onCellContextMenu?: (params: CellEventParams<TData>) => void;
  /** Called when the sorting changes, with the sorted columns in priority order. */
  onSortChange?: (sorting: SortItem[]) => void;
  /** Called when a column filter or the quick search changes, with all column filters and the search text. */
  onFilterChange?: (filters: FilterItem[], globalFilter: string) => void;
  /** Called after a column is moved, with the new order of every leaf column id. */
  onColumnOrderChange?: (columnOrder: string[], meta: { columnId: string }) => void;
  /** Called (debounced) after columns are resized, with every column's width. */
  onColumnSizingChange?: (columnSizing: Record<string, number>) => void;
  /** Called after a column is pinned or unpinned, with the whole pinning and what changed. */
  onColumnPinningChange?: (
    columnPinning: { left: string[]; right: string[] },
    meta: { columnIds: string[]; side: PinSide | false },
  ) => void;
  /** @deprecated Use `onColumnOrderChange`; removed in 1.0. */
  onColumnMove?: (columnId: string, columnOrder: string[]) => void;
  /** @deprecated Use `onColumnSizingChange`; removed in 1.0. */
  onColumnResize?: (columnSizing: Record<string, number>) => void;
  /** @deprecated Use `onColumnPinningChange`; removed in 1.0. */
  onColumnPin?: (columnIds: string[], side: PinSide | false) => void;
  /** Called when columns are shown or hidden, with every column's visibility. */
  onColumnVisibilityChange?: (visibility: Record<string, boolean>) => void;
  /**
   * Called when the selection changes, with the selection state and the selected rows. With `mode: 'all'` on the
   * server, `selectedRows` holds only the loaded ones.
   */
  onSelectionChange?: (selection: SelectionState, selectedRows: TData[]) => void;
  /** Called once when the user scrolls to the last row and there are no more pages to load. */
  onScrollEnd?: () => void;
  /** Called after an export file is written, with the options used (including the resolved `scope`). */
  onExport?: (options: ExportOptions) => void;
  /** Called when a custom cell renderer throws. The cell shows an error mark instead; the rest of the grid keeps working. */
  onRenderError?: (error: unknown, info: { rowId: string; columnId: string }) => void;

  /** Changes the items of a column's header menu. Gets the built-in items and returns the items to show. */
  getContextMenuItems?: (params: ContextMenuParams<TData>) => ContextMenuItem[];
  /** Shown when there are no rows to display. */
  emptyState?: ReactNode;
  /** Shown instead of the built-in loading state while the first rows load. */
  loadingState?: ReactNode;
  /** Renders the error state when loading fails. `retry` loads again. */
  errorState?: (error: unknown, retry: () => void) => ReactNode;
  /** Renders the toolbar. Gets the built-in toolbar, so you can wrap it, add to it or replace it. */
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
  detailExpandMode?: 'single' | 'multiple';
  /** Called when a detail panel opens or closes, by the user or from code. */
  onDetailExpandedChange?: BivariantFn<[row: TData, expanded: boolean], void>;
  /** @deprecated Use `detailExpandMode`; removed in 1.0. */
  expandMode?: 'single' | 'multiple';
  /** @deprecated Use `onDetailExpandedChange`; removed in 1.0. */
  onDetailToggle?: BivariantFn<[row: TData, expanded: boolean], void>;
  /** Shows the group panel above the headers, where users drop columns to group rows by them. */
  showGroupPanel?: boolean;
  /** Shows a footer row with each column's `meta.aggregation` total over the loaded, filtered rows. */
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

  /** Accessible name of the grid. Default: the locale's `grid` text. */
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
    /** Column width in pixels. */
    size?: number;
    /** Smallest width the user can resize the column to. */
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
        /** The row's path from the top of the tree, its own name last. */
        getDataPath: (row: TData) => readonly string[];
        /** Tree column text. Default: the last path segment. */
        getLabel?: (row: TData) => string;
        getChildren?: never;
        getParentId?: never;
      }
    | {
        /** The row's child rows, or nothing for a leaf. */
        getChildren: (row: TData) => readonly TData[] | null | undefined;
        /** Tree column text. */
        getLabel: (row: TData) => string;
        getDataPath?: never;
        getParentId?: never;
      }
    | {
        /** The parent's row id, or `null`/`undefined` for a top-level row. */
        getParentId: (row: TData) => string | null | undefined;
        /** Tree column text. */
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
  /** Returns the current layout. */
  getConfig: () => GridConfig;
  /** Applies the given layout fields; the others stay as they are. Can be undone. */
  setConfig: (config: Partial<GridConfig>) => void;
  /** Restores the starting layout (`initialConfig` and the column definitions). The sidebar stays open or closed. Can be undone. */
  resetConfig: () => void;
  /** Returns the current layout as a JSON string, e.g. to download or share. */
  exportConfig: () => string;
  /** Applies a layout from `exportConfig` JSON. Invalid JSON is ignored. */
  importConfig: (json: string) => void;
  /** Undoes the latest edit or layout change. */
  undo: () => void;
  /** Redoes the latest undone step. */
  redo: () => void;
  /** Whether `undo` has a step to undo, as of the last render (call it after React has re-rendered). */
  canUndo: () => boolean;
  /** Whether `redo` has a step to redo, as of the last render. */
  canRedo: () => boolean;
  /** Returns the selected rows' data. With server data, only the loaded rows. */
  getSelectedRows: () => TData[];
  /** Returns the selection by row id; `mode: 'all'` means every row except `excludedIds`. */
  getSelectionState: () => SelectionState;
  /** Deselects every row. */
  clearSelection: () => void;
  /**
   * Selects every row. `acrossPages` (server data) selects rows that aren't loaded yet too. Passing a boolean is
   * deprecated (removed in 1.0).
   */
  selectAll: (options?: { acrossPages?: boolean } | boolean) => void;
  /** Downloads a CSV or Excel file. Resolves when the file is written. */
  exportData: (options: ExportOptions) => Promise<void>;
  /**
   * Copies the selected cell range, or else the selected rows, or else the focused cell, as tab-separated text.
   * Resolves with the copied text (empty when there was nothing to copy).
   */
  copySelection: () => Promise<string>;
  /** Fits columns to their content. Default: every resizable column. */
  autosizeColumns: (columnIds?: string[]) => void;
  /** Scrolls so the row at this display index is at the top. */
  scrollToRow: (index: number) => void;
  /** Server data: reloads the rows from the first page. Does nothing for client data. */
  refresh: () => void;
  /** Moves keyboard focus to the grid. */
  focus: () => void;
  /** Opens every row group, tree parent, or detail panel (`detailExpandMode: 'multiple'` only). */
  expandAll: () => void;
  /** Closes every row group, tree parent, or detail panel. */
  collapseAll: () => void;
  /** Master-detail: opens or closes a row's detail panel. Respects `hasDetail` and `detailExpandMode`. */
  setDetailExpanded: (rowId: string, expanded: boolean) => void;
  /** Opens the editor on a cell (cell mode) or on the cell's row (row mode). No-op when the cell isn't editable. */
  startEditing: (rowId: string, columnId: string) => void;
  /** Closes the open editor: commits by default, or discards with `{ cancel: true }`. */
  stopEditing: (options?: { cancel?: boolean }) => void;
}

/** Editing state and actions, returned by `useDataGrid` as `grid.editing` for headless editors. */
export interface GridEditingApi<TData extends RowData> {
  /** The `editMode` in use. */
  mode: 'cell' | 'row';
  /** The cell whose editor has focus, or null. */
  active: { rowId: string; columnId: string } | null;
  /** Row mode: the row being edited, or null. */
  activeRowId: string | null;
  /** Whether the user may edit this cell (`meta.editable`; never group or filler rows). */
  isEditable: (row: GridRow<TData>, columnId: string) => boolean;
  /** Opens the editor on a cell (or its row in row mode). `initialText` starts the draft with typed text. */
  start: (rowId: string, columnId: string, initialText?: string) => void;
  /** Closes the editor: commits by default, or discards with `{ cancel: true }`. */
  stop: (options?: { cancel?: boolean }) => void;
  /** Commits the draft, then moves focus as Enter or Tab would (`move`). */
  commit: (move?: EditMove) => void;
  /** The draft value of a cell being edited. */
  getDraft: (rowId: string, columnId: string) => unknown;
  /** Updates the draft value of a cell being edited. */
  setDraft: (rowId: string, columnId: string, value: unknown) => void;
  /** Validation or save error for a cell, if any. */
  getError: (rowId: string, columnId: string) => string | undefined;
  /** Save state of a cell while `onCellEdit` runs (`'saving'`) and just after it succeeds (`'saved'`). */
  getStatus: (rowId: string, columnId: string) => 'saving' | 'saved' | undefined;
  /** Pastes TSV text at the range or focused cell, as the paste event does. */
  paste: (text: string) => void;
  /** Clears the range or focused cell, as Delete does. */
  clear: () => void;
}
