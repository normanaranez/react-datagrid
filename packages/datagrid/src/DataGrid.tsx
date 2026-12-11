'use client';
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ForwardedRef,
  type ReactElement,
  type Ref,
} from 'react';
import { useFormatForDisplay } from '@tanstack/react-hotkeys';
import type { RowData } from '@tanstack/react-table';
import type { DataGridProps, DataGridRef, ExportOptions, GridColumn, GridColumnDef, GridLocale } from './types';
import type { TreeState } from './features/tree/useTreeData';
import { useDataGrid } from './core/useDataGrid';
import { isSystemColumn } from './core/columns';
import { getLeafIds } from './core/columnTree';
import { GridUiContext, type GridUiContextValue } from './components/GridContext';
import type { ColumnLayout } from './components/layout';
import { Header } from './components/Header/Header';
import { VirtualBody, LOADING_MORE_ROWS } from './components/Body/VirtualBody';
import { Toolbar } from './components/Toolbar/Toolbar';
import { ColumnsSidebar } from './components/Sidebar/ColumnsSidebar';
import { Empty, ErrorState, Loading } from './components/Overlay/Overlays';
import { ShortcutsDialog } from './components/Overlay/ShortcutsDialog';
import { FilterChips } from './features/filter/FilterChips';
import { createSelectionColumn } from './features/selection/SelectionColumn';
import { createExpandColumn, detailModeOf, detailToggleOf, setAllDetails, setDetail, type DetailTable } from './features/detail/useMasterDetail';
import { TREE_COLUMN_ID, countVisible } from './features/tree/treeData';
import { useGridVirtualizer } from './features/virtual/useGridVirtualizer';
import { useGridHotkeys, resolveHotkeys, type NavigationKey } from './features/hotkeys/useGridHotkeys';
import { LocaleProvider } from './features/i18n/LocaleProvider';
import { mergeBounds, rangeToMatrix } from './features/range/useCellRange';
import { toTsv, writeClipboard } from './features/range/clipboard';
import { buildExportHeaderRows, getCopyValue, getExportValue } from './features/export/buildExportTable';
import type { ExportTable } from './features/export/exportModel';
import { exportCsv } from './features/export/exportCsv';
import { useThemeContext } from './theme/ThemeProvider';
import { resolveTheme, themeToCssVars } from './theme/tokens';
import { defaultTheme } from './theme/presets/default';
import { parseConfig } from './features/persistence/config';
import { GroupPanel, GROUP_PANEL_ID } from './features/grouping/GroupPanel';
import { isServerNode } from './features/grouping/serverGroups';
import { toggleGroupRow } from './features/grouping/toggleGroup';
import { useWarnOnce } from './core/warnOnce';
import { ColumnDndContext } from './features/dnd/HeaderDndContext';
import { FooterTotals } from './features/grouping/FooterTotals';
import { Announcer, type AnnouncerHandle } from './components/Announcer';
import type { EditingInternal } from './features/editing/useCellEditing';

/** Keys and pastes aimed at the grid or a cell, not at an editor or a control inside a cell, header or detail panel. */
const INTERACTIVE =
  '[data-dg-detail], .dg-editor-wrap, input, select, textarea, button, a[href], [contenteditable="true"], [tabindex]:not([role="gridcell"]):not([role="grid"]):not([role="treegrid"])';
function isGridTarget(target: EventTarget | null, grid: HTMLElement): boolean {
  if (!(target instanceof HTMLElement) || !grid.contains(target)) return false;
  const hit = target.closest(INTERACTIVE);
  return !hit || !grid.contains(hit);
}

function sumSizes<TData extends RowData>(cols: GridColumn<TData>[]): number {
  let s = 0;
  for (const c of cols) s += c.getSize();
  return s;
}

/**
 * Footer row count. In tree mode the visible rows (including folder rows and
 * excluding collapsed ones) don't compare with the data length, so count the
 * whole filtered tree against the whole tree instead.
 */
function footerCount<TData>(tree: TreeState<TData> | null, shown: number, total: number | undefined, locale: GridLocale): string {
  if (!tree) return locale.rowsCount(shown, total);
  const all = tree.model.all.length;
  const kept = countVisible(tree.visible);
  return kept === all ? locale.rowsCount(all, undefined) : locale.rowsCount(kept, all);
}

function DataGridInner<TData extends RowData>(props: DataGridProps<TData>, ref: ForwardedRef<DataGridRef<TData>>) {
  const {
    selectionMode = 'none',
    checkboxSelection = selectionMode === 'multiple',
    overscan = 8,
    columnOverscan = 2,
    loadMoreThreshold = props.threshold ?? 10,
    floatingFilters = false,
    showToolbar = true,
    copyHeaders = false,
    classNames = {},
    sidebar,
    height = 480,
  } = props;
  const sidebarEnabled = sidebar?.enabled ?? true;
  const isRtl = props.dir === 'rtl';

  /* ------------------------------ grid model ----------------------------- */

  const systemColumns = useMemo(() => {
    const cols: GridColumnDef<TData>[] = [];
    // Tree data uses row expansion itself, so it takes precedence over master-detail.
    if (props.renderDetail && !props.treeData) cols.push(createExpandColumn<TData>());
    if (checkboxSelection && selectionMode !== 'none') cols.push(createSelectionColumn<TData>());
    return cols;
  }, [checkboxSelection, selectionMode, props.renderDetail, props.treeData]);

  const grid = useDataGrid<TData>({ ...props, selectionMode, systemColumns });
  const { table, config, rows, data, locale } = grid;

  /* -------------------------------- theme -------------------------------- */

  const themeCtx = useThemeContext();
  const theme = useMemo(() => resolveTheme(props.theme ?? themeCtx.theme, defaultTheme), [props.theme, themeCtx.theme]);
  const colorMode = props.colorMode ?? themeCtx.colorMode ?? 'light';
  const density = config.density ?? themeCtx.density ?? 'standard';
  const cssVars = useMemo(() => themeToCssVars(theme, colorMode, density), [theme, colorMode, density]);
  const rowHeight = props.rowHeight ?? theme.density[density].rowHeight;
  const headerHeight = theme.density[density].headerHeight;

  /* -------------------------------- layout ------------------------------- */

  const rootRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [portal, setPortal] = useState<HTMLElement | null>(null);

  const start = table.getStartVisibleLeafColumns();
  const center = table.getCenterVisibleLeafColumns();
  const end = table.getEndVisibleLeafColumns();
  const startWidth = sumSizes(start);
  const centerWidth = sumSizes(center);
  const endWidth = sumSizes(end);
  const centerSizes = useMemo(() => center.map((c) => c.getSize()), [center]);

  const headerLevels = table.getHeaderGroups().length;
  const headerRowCount = headerLevels + (floatingFilters ? 1 : 0);
  const loadingMore = data.isServer && data.hasNextPage && rows.length > 0 && data.isFetching;
  const rowCount = rows.length + (loadingMore ? LOADING_MORE_ROWS : 0);

  const { rowVirtualizer, columnVirtualizer } = useGridVirtualizer({
    scrollRef,
    rowCount,
    rowHeight,
    getRowKey: (i) => rows[i]?.id ?? `__skeleton_${i}`,
    dynamicRowHeight: !!props.dynamicRowHeight || !!props.renderDetail,
    overscan,
    centerColumnSizes: centerSizes,
    startPinnedWidth: startWidth,
    endPinnedWidth: endWidth,
    columnOverscan,
    isRtl,
    headerHeight: headerHeight * headerRowCount,
  });

  const virtualColumns = columnVirtualizer.getVirtualItems();
  const layout: ColumnLayout<TData> = useMemo(() => {
    const first = virtualColumns[0]?.index ?? 0;
    const last = virtualColumns[virtualColumns.length - 1]?.index ?? center.length - 1;
    const visibleCenter = center.slice(first, last + 1);
    let offset = 0;
    for (let i = 0; i < first; i++) offset += center[i]?.getSize() ?? 0;
    const displayColumns = [...start, ...center, ...end];
    return {
      start,
      center,
      end,
      startWidth,
      centerWidth,
      endWidth,
      totalWidth: startWidth + centerWidth + endWidth,
      visibleCenter,
      centerOffset: offset,
      centerRange: [offset, offset + sumSizes(visibleCenter)],
      displayColumns,
      ariaColIndex: new Map(displayColumns.map((c, i) => [c.id, i + 1])),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [start, center, end, startWidth, centerWidth, endWidth, virtualColumns]);

  /* --------------------------- keyboard & focus -------------------------- */

  const keyboardNav = useRef(false);
  // The latest editing state, for focus code running in animation frames.
  const editingRef = useRef(grid.editing);
  editingRef.current = grid.editing;
  const rowsRef = useRef(rows);
  rowsRef.current = rows;
  const detailTable = table as unknown as DetailTable<TData>;
  const focused = table.getFocusedCell();
  const focusedKey = focused ? `${focused.row.id}::${focused.column.id}` : null;

  useEffect(() => {
    if (!focused || !keyboardNav.current) return;
    keyboardNav.current = false;
    const rowIndex = rows.findIndex((r) => r.id === focused.row.id);
    if (rowIndex >= 0) rowVirtualizer.scrollToIndex(rowIndex, { align: 'auto' });
    const centerIndex = center.findIndex((c) => c.id === focused.column.id);
    if (centerIndex >= 0) columnVirtualizer.scrollToIndex(centerIndex, { align: 'auto' });
    const id = requestAnimationFrame(() => {
      // An open editor keeps focus; the cell gets it back when the editor closes.
      if (editingRef.current.active) return;
      const el = scrollRef.current?.querySelector<HTMLElement>(
        `[data-row-id="${CSS.escape(focused.row.id)}"] [data-col-id="${CSS.escape(focused.column.id)}"]`,
      );
      el?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusedKey]);

  const navColumns = useMemo(() => layout.displayColumns.filter((c) => !isSystemColumn(c.id)), [layout.displayColumns]);

  /* ------------------------------- editing ------------------------------- */

  const editing = grid.editing as EditingInternal<TData>;
  const announcerRef = useRef<AnnouncerHandle>(null);

  /** Moves focus to a cell and puts DOM focus on it, even when it is already the focused cell. */
  /** Focuses a cell. When its row is gone by then (filtered out by the edit), the row now at `fallbackIndex` gets it. */
  const focusCell = useCallback(
    (rowId: string, columnId: string, fallbackIndex?: number) => {
      keyboardNav.current = true;
      table.setFocusedCell(rowId, columnId);
      requestAnimationFrame(() => {
        // An editor opened since (Tab, double-click): it keeps focus.
        if (editingRef.current.active) return;
        let id = rowId;
        const latest = rowsRef.current;
        if (fallbackIndex !== undefined && latest.length && !latest.some((r) => r.id === rowId)) {
          id = (latest[Math.min(fallbackIndex, latest.length - 1)] as (typeof latest)[number]).id;
          table.setFocusedCell(id, columnId);
        }
        const el = scrollRef.current?.querySelector<HTMLElement>(
          `[data-row-id="${CSS.escape(id)}"] [role="gridcell"][data-col-id="${CSS.escape(columnId)}"]`,
        );
        el?.focus({ preventScroll: true });
      });
    },
    [table],
  );

  /** The next or previous editable cell in display order, wrapping across rows; null at the grid's ends. */
  const nextEditable = useCallback(
    (rowId: string, columnId: string, dir: 1 | -1, sameRow: boolean) => {
      let r = rows.findIndex((x) => x.id === rowId);
      let c = navColumns.findIndex((x) => x.id === columnId);
      if (r < 0 || c < 0) return null;
      for (let guard = 0; guard < rows.length * navColumns.length; guard++) {
        c += dir;
        if (c < 0 || c >= navColumns.length) {
          if (sameRow) return null;
          r += dir;
          if (r < 0 || r >= rows.length) return null;
          c = dir > 0 ? 0 : navColumns.length - 1;
        }
        const row = rows[r];
        const col = navColumns[c];
        if (row && col && editing.isEditable(row, col.id) && editing.editorOf(col.id) !== 'checkbox') return { rowId: row.id, columnId: col.id };
      }
      return null;
    },
    [rows, navColumns, editing],
  );

  // After a commit closes an editor: move focus as Enter (down/up) or Tab (next/previous editable cell) would.
  useEffect(() => {
    editing.setAnnouncer((text) => announcerRef.current?.announce(text));
    editing.setMoveHandler((move, from) => {
      if (move === 'none') {
        // Closed from code (stopEditing) while the editor had focus: keep the user's place. A blur to elsewhere
        // leaves focus where the user put it.
        if (scrollRef.current?.contains(document.activeElement)) {
          focusCell(from.rowId, from.columnId, Math.max(0, rows.findIndex((x) => x.id === from.rowId)));
        }
        return;
      }
      if (move === 'down' || move === 'up') {
        const i = rows.findIndex((x) => x.id === from.rowId);
        const target = rows[i + (move === 'down' ? 1 : -1)];
        focusCell(target && !isServerNode(target.original) ? target.id : from.rowId, from.columnId);
        return;
      }
      const next = nextEditable(from.rowId, from.columnId, move === 'next' ? 1 : -1, false);
      if (!next) {
        focusCell(from.rowId, from.columnId);
        return;
      }
      keyboardNav.current = true;
      table.setFocusedCell(next.rowId, next.columnId);
      editing.start(next.rowId, next.columnId);
    });
    return () => {
      editing.setMoveHandler(null);
      editing.setAnnouncer(null);
    };
  }, [editing, rows, focusCell, nextEditable]);

  const moveRowEditor = useCallback(
    (rowId: string, columnId: string, move: 'next' | 'previous') => {
      const next = nextEditable(rowId, columnId, move === 'next' ? 1 : -1, true);
      if (!next) return;
      table.setFocusedCell(next.rowId, next.columnId);
      editing.start(next.rowId, next.columnId);
    },
    [nextEditable, table, editing],
  );

  // Typing a printable character on an editable cell starts editing with it. Capture phase, so it runs
  // before the grid's shortcuts (a key bound to a shortcut still types into the cell).
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !editing.hasEditableColumns) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key.length !== 1 || e.key === ' ' || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      // Only keys aimed at the grid or a cell: an open editor, detail panels and header controls keep theirs.
      if (!isGridTarget(e.target, el) || editingRef.current.active) return;
      const f = table.getFocusedCell();
      if (!f || !editing.isEditable(f.row, f.column.id)) return;
      const editor = editing.editorOf(f.column.id);
      if (editor === 'checkbox') return;
      e.preventDefault();
      e.stopPropagation();
      editing.start(f.row.id, f.column.id, editor === 'select' ? undefined : e.key);
    };
    el.addEventListener('keydown', onKeyDown, true);
    return () => el.removeEventListener('keydown', onKeyDown, true);
  }, [table, editing]);

  // Paste uses the browser's own paste event (Mod+V, Edit menu, context menu), so it needs no clipboard permission.
  // Its binding can only be turned off.
  const pasteBinding = props.hotkeys?.bindings?.paste;
  const pasteEnabled = props.hotkeys?.enabled !== false && pasteBinding !== null;
  useWarnOnce(
    pasteBinding !== undefined && pasteBinding !== null && pasteBinding !== 'Mod+V',
    '[DataGrid] hotkeys.bindings.paste can only be null (paste off). Paste follows the browser\'s paste shortcut.',
  );
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !editing.hasEditableColumns || !pasteEnabled) return;
    const onPaste = (e: ClipboardEvent) => {
      if (!isGridTarget(e.target, el) || editingRef.current.active) return;
      const text = e.clipboardData?.getData('text/plain');
      if (!text) return;
      e.preventDefault();
      editing.paste(text);
    };
    el.addEventListener('paste', onPaste);
    return () => el.removeEventListener('paste', onPaste);
  }, [editing, pasteEnabled]);

  const navigate = useCallback(
    (key: NavigationKey, extend: boolean) => {
      keyboardNav.current = true;
      const swap = (d: 'left' | 'right') => (isRtl ? (d === 'left' ? 'right' : 'left') : d);
      const focusedNow = table.getFocusedCell();
      if (key === 'activate' || key === 'edit' || key === 'editEmpty' || key === 'escape') {
        if (!focusedNow) return;
        const { row, column } = focusedNow;
        if (key === 'activate' && grid.isGroupRow(row)) {
          toggleGroupRow(row);
          return;
        }
        if (key === 'escape') {
          editing.clearError(row.id, column.id);
          return;
        }
        // Backspace with a multi-cell range clears it (Macs have no Delete key).
        if (key === 'editEmpty' && table.getSelectedCellCount() > 1) {
          editing.clear();
          return;
        }
        if (!editing.isEditable(row, column.id)) return;
        if (editing.editorOf(column.id) === 'checkbox') {
          if (key === 'activate') editing.toggle(row.id, column.id);
          return;
        }
        editing.start(row.id, column.id, key === 'editEmpty' ? '' : undefined);
        return;
      }
      // Grouped rows: on a group row (any column) → expands and ← collapses or goes to the parent group;
      // ← on a data row's first column focuses its group row.
      if (grid.grouped && !extend && focusedNow && (key === 'left' || key === 'right')) {
        const row = focusedNow.row;
        const forward = key === 'right';
        const parent = row.getParentRow();
        if (grid.isGroupRow(row)) {
          if (forward !== row.getIsExpanded()) {
            toggleGroupRow(row, forward);
            return;
          }
          if (!forward && parent) {
            table.setFocusedCell(parent.id, focusedNow.column.id);
            return;
          }
          if (!forward) return;
        } else if (!forward && parent && grid.isGroupRow(parent) && focusedNow.column.id === navColumns[0]?.id) {
          table.setFocusedCell(parent.id, focusedNow.column.id);
          return;
        }
      }
      if (key === 'up' || key === 'down' || key === 'left' || key === 'right') {
        const dir = key === 'left' || key === 'right' ? swap(key) : key;
        // Tree data: on the tree column, → expands and ← collapses (or goes to the parent).
        const focused = table.getFocusedCell();
        if (!extend && focused && focused.column.id === TREE_COLUMN_ID && (key === 'left' || key === 'right')) {
          const row = focused.row;
          const forward = key === 'right';
          if (forward && row.getCanExpand() && !row.getIsExpanded()) {
            row.toggleExpanded(true);
            return;
          }
          if (!forward && row.getCanExpand() && row.getIsExpanded()) {
            row.toggleExpanded(false);
            return;
          }
          const parent = row.getParentRow();
          if (!forward && parent) {
            table.setFocusedCell(parent.id, TREE_COLUMN_ID);
            return;
          }
        }
        if (!table.getFocusedCell()) {
          const r = rows[0];
          const c = navColumns[0];
          if (r && c) table.setFocusedCell(r.id, c.id);
          return;
        }
        if (extend) table.extendCellSelection(dir);
        else table.moveCellSelection(dir);
        return;
      }
      const cur = table.getFocusedCell();
      const rowIndex = cur ? rows.findIndex((r) => r.id === cur.row.id) : 0;
      const colId = cur?.column.id ?? navColumns[0]?.id;
      const page = Math.max(1, Math.floor((scrollRef.current?.clientHeight ?? 400) / rowHeight) - headerRowCount);
      let r = rowIndex;
      let c = colId;
      if (key === 'home') c = navColumns[0]?.id;
      else if (key === 'end') c = navColumns[navColumns.length - 1]?.id;
      else if (key === 'pageUp') r = Math.max(0, rowIndex - page);
      else if (key === 'pageDown') r = Math.min(rows.length - 1, rowIndex + page);
      else if (key === 'gridStart') {
        r = 0;
        c = navColumns[0]?.id;
      } else if (key === 'gridEnd') {
        r = rows.length - 1;
        c = navColumns[navColumns.length - 1]?.id;
      }
      const row = rows[r];
      if (row && c) table.setFocusedCell(row.id, c);
    },
    [table, rows, navColumns, isRtl, rowHeight, headerRowCount, grid.grouped, grid.isGroupRow],
  );

  /** Column the keyboard is on: the focused header or the focused cell. */
  const getFocusedColumnId = useCallback((): string | null => {
    const active = document.activeElement as HTMLElement | null;
    const header = active?.closest<HTMLElement>('[role="columnheader"][data-col-id]');
    if (header && rootRef.current?.contains(header)) return header.dataset.colId ?? null;
    return table.getFocusedCell()?.column.id ?? null;
  }, [table]);

  /**
   * Data rows in display order: a collapsed group stands for every row inside it, and group rows
   * and server placeholder rows are left out (they aren't data).
   */
  const dataRowsInOrder = useCallback(
    () =>
      table.getRowModel().rows.flatMap((r) => {
        if (isServerNode(r.original)) return [];
        if (!grid.isGroupRow(r)) return [r];
        if (r.getIsExpanded()) return [];
        return r.getLeafRows().filter((l) => !l.getIsGrouped() && !isServerNode(l.original));
      }),
    [table, grid],
  );

  /* ------------------------------ clipboard ------------------------------ */

  const copySelection = useCallback(async (): Promise<string> => {
    const bounds = mergeBounds(table.getCellSelectionBounds());
    const indexes = table.getCellSelectionColumnIndexes();
    const byIndex: string[] = [];
    for (const [id, i] of Object.entries(indexes)) byIndex[i] = id;
    const modelRows = table.getRowModel().rows;
    let text = '';
    if (bounds && table.getSelectedCellCount() > 1) {
      const cols: number[] = [];
      for (let c = bounds.minColumnIndex; c <= bounds.maxColumnIndex; c++) {
        const id = byIndex[c];
        if (id && !isSystemColumn(id)) cols.push(c);
      }
      const matrix = rangeToMatrix(
        { ...bounds, minColumnIndex: 0, maxColumnIndex: cols.length - 1 },
        (r, ci) => {
          const row = modelRows[r];
          const id = byIndex[cols[ci] as number] as string;
          return row ? getCopyValue(row.getValue(id), row.original, grid.getColumnInfo(id)?.meta) : '';
        },
        copyHeaders ? (ci) => grid.getLabel(byIndex[cols[ci] as number] as string) : undefined,
      );
      text = toTsv(matrix);
    } else {
      const selected = dataRowsInOrder().filter((r) => grid.selection.isSelected(r.id));
      const source = selected;
      if (source.length) {
        const cols = navColumns.filter((c) => c.columnDef.meta?.exportable !== false);
        const matrix: unknown[][] = source.map((row) =>
          cols.map((c) => getCopyValue(row.getValue(c.id), row.original, c.columnDef.meta)),
        );
        if (copyHeaders) matrix.unshift(cols.map((c) => grid.getLabel(c.id)));
        text = toTsv(matrix);
      } else {
        const f = table.getFocusedCell();
        if (f) text = toTsv([[getCopyValue(f.getValue(), f.row.original, f.column.columnDef.meta)]]);
      }
    }
    if (text) await writeClipboard(text);
    return text;
  }, [table, grid, navColumns, copyHeaders, dataRowsInOrder]);

  /* -------------------------------- export ------------------------------- */

  const [exportProgress, setExportProgress] = useState<{ loaded: number; total?: number } | null>(null);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const exportAbort = useRef<AbortController | null>(null);

  const exportData = useCallback(
    async (options: ExportOptions) => {
      const scope = options.scope ?? (data.isServer ? 'loaded' : 'all');
      const cols = navColumns.filter((c) => c.columnDef.meta?.exportable !== false);
      const leaves = cols.map((c) => {
        const node = grid.columnIndex.get(c.id);
        const path: { id: string; label: string }[] = [];
        let cur = node;
        while (cur) {
          path.unshift({ id: cur.id, label: grid.getLabel(cur.id) });
          cur = cur.parentId ? grid.columnIndex.get(cur.parentId) : undefined;
        }
        return { id: c.id, path };
      });
      const valueOf = (original: TData, index: number, col: GridColumn<TData>) =>
        getExportValue(col.accessorFn ? col.accessorFn(original, index) : undefined, original, col.columnDef.meta);

      let originals: TData[];
      if (scope === 'all' && data.isServer && props.fetchAllForExport) {
        const controller = new AbortController();
        exportAbort.current = controller;
        setExportProgress({ loaded: 0 });
        try {
          originals = await props.fetchAllForExport({
            sorting: config.sorting,
            columnFilters: config.columnFilters,
            globalFilter: config.globalFilter ?? '',
            signal: controller.signal,
            onProgress: (loaded, total) => setExportProgress(total === undefined ? { loaded } : { loaded, total }),
          });
        } finally {
          setExportProgress(null);
          exportAbort.current = null;
        }
        if (controller.signal.aborted) return;
        if (grid.selection.state.mode === 'all' && options.scope === 'selected') {
          const excluded = new Set(grid.selection.state.excludedIds);
          originals = originals.filter((o, i) => !excluded.has(props.getRowId(o, i)));
        }
      } else if (grid.serverGroups) {
        // Server grouping: loaded rows, whether their group is open or not.
        originals = scope === 'selected' ? grid.selection.selectedRows() : grid.serverGroups.loadedRows();
      } else if (scope === 'selected') {
        originals = dataRowsInOrder().filter((r) => grid.selection.isSelected(r.id)).map((r) => r.original);
      } else {
        originals = dataRowsInOrder().map((r) => r.original);
      }

      const exportTable: ExportTable = {
        headerRows: buildExportHeaderRows(leaves),
        columns: cols.map((c) => ({ id: c.id, label: grid.getLabel(c.id), width: c.getSize() })),
        rows: originals.map((o, i) => cols.map((c) => valueOf(o, i, c))),
      };
      const fileName = options.fileName ?? 'export';
      const includeHeaders = options.includeHeaders ?? true;
      if (options.format === 'xlsx') {
        const { exportExcel } = await import('./features/export/exportExcel');
        await exportExcel(exportTable, fileName, includeHeaders);
      } else {
        exportCsv(exportTable, fileName, includeHeaders);
      }
      props.onExport?.({ ...options, scope });
    },
    [navColumns, grid, data.isServer, props, config, dataRowsInOrder],
  );

  /* ------------------------------- autosize ------------------------------ */

  const autosize = useCallback(
    (columnIds?: string[]) => {
      const root = scrollRef.current;
      if (!root) return;
      const ids = columnIds ?? navColumns.map((c) => c.id);
      const sizes: Record<string, number> = {};
      for (const id of ids) {
        const col = table.getColumn(id);
        if (!col || isSystemColumn(id) || col.columnDef.meta?.resizable === false) continue;
        const selector = `[data-col-id="${CSS.escape(id)}"]`;
        let max = 0;
        root.querySelectorAll<HTMLElement>(`.dg-cell${selector} > .dg-cell-content`).forEach((el) => {
          max = Math.max(max, el.scrollWidth);
        });
        const header = root.querySelector<HTMLElement>(`[role="columnheader"]${selector}`);
        if (header) {
          const label = header.firstElementChild?.nextElementSibling ?? header.firstElementChild;
          max = Math.max(max, (label as HTMLElement | null)?.scrollWidth ?? 0, 0) + 48;
        }
        const padding = theme.density[density].cellPaddingX * 2 + 4;
        const min = col.columnDef.minSize ?? 48;
        const maxSize = col.columnDef.maxSize ?? 1000;
        sizes[id] = Math.round(Math.min(maxSize, Math.max(min, max + padding)));
      }
      if (Object.keys(sizes).length) grid.actions.setColumnSizes(sizes);
    },
    [navColumns, table, grid.actions, theme, density],
  );

  /* -------------------------------- hotkeys ------------------------------ */

  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [filterOpenFor, setFilterOpenFor] = useState<string | null>(null);
  const format = useFormatForDisplay();
  const bindings = useMemo(() => resolveHotkeys(props.hotkeys), [props.hotkeys]);
  const formatHotkey = useCallback(
    (action: string) => {
      const k = bindings[action as keyof typeof bindings];
      return k && props.hotkeys?.enabled !== false ? format(k as Parameters<typeof format>[0]) : undefined;
    },
    [bindings, format, props.hotkeys?.enabled],
  );

  const alignFocused = (align: 'left' | 'center' | 'right') => {
    const id = getFocusedColumnId();
    if (!id) return;
    const isHeader = !!(document.activeElement as HTMLElement | null)?.closest('[role="columnheader"]');
    const isGroup = (grid.columnIndex.get(id)?.children.length ?? 0) > 0;
    grid.actions.setAlign(id, isHeader && isGroup ? 'header' : 'cell', align);
  };

  useGridHotkeys(rootRef, scrollRef, props.hotkeys, {
    navigate,
    editable: editing.hasEditableColumns,
    actions: {
      copy: () => void copySelection(),
      ...(editing.hasEditableColumns ? { clearCells: () => editing.clear() } : {}),
      selectAll: () => table.selectAllCells(),
      toggleRowSelection: () => {
        const f = table.getFocusedCell();
        if (!f) return;
        // Space on an editable checkbox cell flips the value instead.
        if (editing.isEditable(f.row, f.column.id) && editing.editorOf(f.column.id) === 'checkbox') {
          editing.toggle(f.row.id, f.column.id);
          return;
        }
        grid.selection.toggle(f.row.id, rows.findIndex((r) => r.id === f.row.id));
      },
      focusSearch: () => searchRef.current?.focus(),
      openFilter: () => {
        const id = getFocusedColumnId();
        if (id) setFilterOpenFor(id);
      },
      alignLeft: () => alignFocused('left'),
      alignCenter: () => alignFocused('center'),
      alignRight: () => alignFocused('right'),
      cyclePin: () => {
        const id = getFocusedColumnId();
        if (id) grid.actions.cyclePin(id);
      },
      toggleSidebar: () => {
        if (sidebarEnabled) grid.actions.toggleSidebar();
      },
      undo: () => grid.history.undo(),
      redo: () => grid.history.redo(),
      export: () => setExportMenuOpen(true),
      help: () => setShortcutsOpen(true),
      toggleExpand: () => {
        const f = table.getFocusedCell();
        if (!f) return;
        if (grid.isGroupRow(f.row)) toggleGroupRow(f.row);
        else if (props.treeData && f.row.getCanExpand()) f.row.toggleExpanded();
        else if (props.renderDetail) setDetail(detailTable, f.row, !f.row.getIsExpanded(), detailModeOf(props), detailToggleOf(props));
      },
    },
  });

  /** Header drop: onto the group panel groups by the column, otherwise reorders. */
  const onHeaderDrop = useCallback(
    (activeId: string, overId: string) => {
      if (overId === GROUP_PANEL_ID) {
        const grouping = grid.config.grouping ?? [];
        const isLeaf = (grid.columnIndex.get(activeId)?.children.length ?? 0) === 0;
        if (!isLeaf || grouping.includes(activeId)) return false;
        grid.actions.setGrouping([...grouping, activeId]);
        return true;
      }
      return grid.actions.moveColumn(activeId, overId);
    },
    [grid],
  );

  /* ------------------------------ ref API -------------------------------- */

  useImperativeHandle(
    ref,
    (): DataGridRef<TData> => ({
      getConfig: () => grid.config,
      setConfig: (c) => grid.configApi.setConfig(c, 'api'),
      resetConfig: () => grid.configApi.reset(),
      exportConfig: () => JSON.stringify(grid.config, null, 2),
      importConfig: (json) => {
        const parsed = parseConfig(json);
        if (parsed && typeof parsed === 'object') grid.configApi.setConfig(parsed as Record<string, never>, 'import');
      },
      undo: () => grid.history.undo(),
      redo: () => grid.history.redo(),
      canUndo: () => editing.canUndoNow(),
      canRedo: () => editing.canRedoNow(),
      getSelectedRows: grid.selection.selectedRows,
      getSelectionState: () => grid.selection.state,
      clearSelection: grid.selection.clear,
      selectAll: (options) =>
        (typeof options === 'boolean' ? options : options?.acrossPages)
          ? grid.selection.selectAllAcrossPages()
          : grid.selection.setRows(grid.allRowIds, true),
      exportData,
      copySelection,
      autosizeColumns: autosize,
      scrollToRow: (index) => rowVirtualizer.scrollToIndex(index, { align: 'start' }),
      refresh: data.refresh,
      focus: () => scrollRef.current?.focus(),
      expandAll: () => {
        if (grid.tree) grid.tree.expandAll();
        else if (grid.grouped) table.toggleAllRowsExpanded(true);
        else if (props.renderDetail) setAllDetails(detailTable, true, detailModeOf(props), detailToggleOf(props));
      },
      collapseAll: () => {
        if (grid.tree) grid.tree.collapseAll();
        else if (grid.grouped) table.toggleAllRowsExpanded(false);
        else if (props.renderDetail) setAllDetails(detailTable, false, detailModeOf(props), detailToggleOf(props));
      },
      setDetailExpanded: (rowId, expanded) => {
        const row = grid.table.getCoreRowModel().rowsById[rowId];
        if (row && props.renderDetail && !grid.tree) setDetail(detailTable, row, expanded, detailModeOf(props), detailToggleOf(props));
      },
      startEditing: (rowId, columnId) => {
        const row = grid.table.getPrePaginatedRowModel().rowsById[rowId];
        if (!row || !editing.isEditable(row, columnId)) return;
        table.setFocusedCell(rowId, columnId);
        editing.start(rowId, columnId);
      },
      stopEditing: (options) => editing.stop(options),
    }),
    [grid, rows, exportData, copySelection, autosize, rowVirtualizer, data.refresh],
  );

  /* ------------------------- apply default view -------------------------- */

  const defaultApplied = useRef(false);
  useEffect(() => {
    if (defaultApplied.current || !grid.configApi.hydrated) return;
    const { defaultViewId, activeViewId } = grid.views.state;
    if (defaultViewId && !activeViewId) {
      defaultApplied.current = true;
      grid.views.apply(defaultViewId);
    }
  }, [grid.configApi.hydrated, grid.views]);

  /* -------------------------------- render ------------------------------- */

  const ctx: GridUiContextValue<TData> = {
    grid,
    rootRef,
    props,
    scrollRef,
    searchRef,
    portal,
    layout,
    rowVirtualizer,
    columnVirtualizer,
    dynamicRowHeight: !!props.dynamicRowHeight || !!props.renderDetail,
    headerRowCount,
    classNames,
    rowHeight,
    headerHeight,
    isRtl,
    floatingFilters,
    filterOpenFor,
    setFilterOpenFor,
    autosize,
    focusCell,
    moveRowEditor,
    exportData,
    exportProgress,
    cancelExport: () => exportAbort.current?.abort(),
    exportMenuOpen,
    setExportMenuOpen,
    openShortcuts: () => setShortcutsOpen(true),
    formatHotkey,
    ...(props.getFilterOptions ? { getFilterOptions: props.getFilterOptions } : {}),
    ...(props.getContextMenuItems ? { getContextMenuItems: props.getContextMenuItems } : {}),
    ...(props.onRenderError ? { onRenderError: props.onRenderError } : {}),
  };

  const showSidebar = sidebarEnabled && !!config.sidebarOpen;
  const sidebarLeft = sidebar?.position === 'left';
  const isInitialLoading = data.status === 'loading' && rows.length === 0;
  const isEmpty = !isInitialLoading && rows.length === 0 && data.status !== 'error';
  const sel = grid.selection.state;
  const loadedSelected = rows.length > 0 && rows.every((r) => grid.selection.isSelected(r.id));
  const moreThanLoaded = data.hasNextPage || (data.totalCount !== undefined && data.totalCount > rows.length);

  const defaultToolbar = showToolbar ? (
    <Toolbar sidebarEnabled={sidebarEnabled} viewsEnabled={!!props.storage || !!props.views?.length || (sidebar?.tabs?.includes('views') ?? false)} />
  ) : null;

  return (
    <LocaleProvider locale={props.locale}>
      <GridUiContext.Provider value={ctx as unknown as GridUiContextValue}>
        <div
          ref={rootRef}
          dir={props.dir}
          data-dg-mode={colorMode}
          data-dg-theme={theme.name}
          data-dg-density={density}
          className={`dg-root relative flex flex-col overflow-hidden border border-dg-border ${classNames.root ?? ''}`}
          style={{ ...(cssVars as CSSProperties), height }}
        >
          {props.toolbar ? props.toolbar(defaultToolbar) : defaultToolbar}
          <ColumnDndContext axis={props.showGroupPanel && grid.groupingEnabled ? 'free' : 'horizontal'} onMove={onHeaderDrop} getLabel={grid.getLabel} container={portal}>
          {props.showGroupPanel && grid.groupingEnabled ? <GroupPanel /> : null}
          <FilterChips />
          {sel.mode === 'some' && checkboxSelection && selectionMode === 'multiple' && loadedSelected && moreThanLoaded ? (
            <div role="status" className="flex items-center justify-center gap-2 border-b border-dg-border bg-dg-selected px-2 py-1 text-xs">
              <span>{locale.rowsSelected(sel.selectedIds.length)}</span>
              <button type="button" className="font-semibold text-dg-accent underline" onClick={grid.selection.selectAllAcrossPages}>
                {locale.selectAllAcrossPages(data.totalCount)}
              </button>
            </div>
          ) : null}
          {sel.mode === 'all' ? (
            <div role="status" className="flex items-center justify-center gap-2 border-b border-dg-border bg-dg-selected px-2 py-1 text-xs">
              <span>{locale.allRowsSelected(grid.selection.count)}</span>
              <button type="button" className="font-semibold text-dg-accent underline" onClick={grid.selection.clear}>
                {locale.clearSelection}
              </button>
            </div>
          ) : null}
          <div className="flex min-h-0 flex-1">
            {showSidebar && sidebarLeft ? <ColumnsSidebar options={sidebar ?? {}} /> : null}
            <div
              ref={scrollRef}
              role={grid.tree || grid.grouped ? 'treegrid' : 'grid'}
              tabIndex={focusedKey ? -1 : 0}
              aria-label={props['aria-label'] ?? locale.grid}
              aria-rowcount={headerRowCount + (grid.tree || grid.serverGroups ? rows.length : (data.totalCount ?? rows.length))}
              aria-colcount={layout.displayColumns.length}
              aria-multiselectable={selectionMode === 'multiple' || undefined}
              aria-busy={data.isFetching || undefined}
              onFocus={(e) => {
                if (e.target === e.currentTarget && !table.getFocusedCell()) {
                  const r = rows[0];
                  const c = navColumns[0];
                  if (r && c) {
                    keyboardNav.current = true;
                    table.setFocusedCell(r.id, c.id);
                  }
                }
              }}
              className="relative min-w-0 flex-1 overflow-auto outline-none"
              style={{ overflowAnchor: 'none' }}
            >
              <Header />
              {isInitialLoading ? (
                props.loadingState ? <Loading>{props.loadingState}</Loading> : (
                  <div aria-busy="true" className="relative" style={{ height: rowHeight * 8 }}>
                    {Array.from({ length: 8 }, (_, i) => (
                      <SkeletonPlaceholder key={i} top={i * rowHeight} height={rowHeight} width={layout.totalWidth} columns={layout.displayColumns.slice(0, 12)} />
                    ))}
                  </div>
                )
              ) : data.status === 'error' && rows.length === 0 ? (
                <ErrorState error={data.error} retry={data.retry} {...(props.errorState ? { render: props.errorState } : {})} />
              ) : isEmpty ? (
                <Empty>{props.emptyState}</Empty>
              ) : (
                <VirtualBody threshold={loadMoreThreshold} />
              )}
              {data.status === 'error' && rows.length > 0 ? (
                <ErrorState error={data.error} retry={data.retry} {...(props.errorState ? { render: props.errorState } : {})} />
              ) : null}
              {props.showFooterTotals ? <FooterTotals /> : null}
            </div>
            {showSidebar && !sidebarLeft ? <ColumnsSidebar options={sidebar ?? {}} /> : null}
          </div>
          </ColumnDndContext>
          <div className="flex items-center justify-between border-t border-dg-border px-2 py-1 text-xs text-dg-muted" aria-live="polite">
            <span>{footerCount(grid.tree, rows.length, data.totalCount, locale)}</span>
            <span>
              {data.status === 'loadingMore' ? locale.loadingMore : null}
              {grid.selection.count ? ` ${locale.rowsSelected(grid.selection.count)}` : null}
            </span>
          </div>
          {editing.hasEditableColumns ? <Announcer ref={announcerRef} /> : null}
          <div ref={setPortal} />
          <ShortcutsDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
        </div>
      </GridUiContext.Provider>
    </LocaleProvider>
  );
}

function SkeletonPlaceholder<TData extends RowData>({
  top,
  height,
  width,
  columns,
}: {
  top: number;
  height: number;
  width: number;
  columns: GridColumn<TData>[];
}) {
  return (
    <div className="absolute start-0 flex items-center border-b border-dg-border" style={{ top, height, width }}>
      {columns.map((c) => (
        <div key={c.id} className="dg-cell shrink-0" style={{ width: c.getSize() }}>
          <div className="dg-skeleton h-3 w-3/4 rounded" />
        </div>
      ))}
    </div>
  );
}

/**
 * The data grid component.
 *
 * @example
 * <DataGrid columns={columns} data={rows} getRowId={(r) => r.id} />
 */
export const DataGrid = forwardRef(DataGridInner) as <TData extends RowData>(
  props: DataGridProps<TData> & { ref?: Ref<DataGridRef<TData>> },
) => ReactElement;

export { getLeafIds };
