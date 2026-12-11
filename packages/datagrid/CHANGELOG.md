# @normanaranez/react-gridwise

## 1.1.1

### Patch Changes

- [#31](https://github.com/normanaranez/react-gridwise/pull/31) [`0eec7ac`](https://github.com/normanaranez/react-gridwise/commit/0eec7ac29d8d49684dec114f0e5be1ccb8dae0da) Thanks [@normanaranez](https://github.com/normanaranez)! - - A server that keeps returning an empty page with the same `nextCursor` now stops paging with an error and **Retry** in every mode. Cursors are compared by value, so an object cursor rebuilt on every response (`{ page: 1 }`) is caught too; before, it was requested forever. Plain infinite scroll (`fetchPage` without grouping) had no such check at all and now has one.
  - Calling `row.toggleExpanded()` on a server grouping "load more" row no longer rewrites "Expand all" in the expanded state.

## 1.1.0

### Minor Changes

- [#28](https://github.com/normanaranez/react-gridwise/pull/28) [`983a030`](https://github.com/normanaranez/react-gridwise/commit/983a03054672578458a36572c9d02ecee1043f5a) Thanks [@normanaranez](https://github.com/normanaranez)! - - New locale key `serverCursorStuck`: the message shown when the server keeps returning an empty page with the same `nextCursor`. It replaces the English text that showed under the translated error heading, so you can translate it like every other string.
  - In headless code, TanStack's own `row.toggleExpanded()` and `row.getToggleExpandedHandler()` now open and close server groups after "Expand all": a last-level group opens and loads its rows, and a group that "Expand all" opened can be closed.

## 1.0.0

### Major Changes

- [#26](https://github.com/normanaranez/react-gridwise/pull/26) [`d391884`](https://github.com/normanaranez/react-gridwise/commit/d39188442a51da70fe01c61fa065aa92547fc461) Thanks [@normanaranez](https://github.com/normanaranez)! - **1.0: the API is stable.** From here on only a major release breaks anything. See "Versioning & Upgrading" in the docs for the full guide.
  
  Removed (all deprecated in 0.6, or in 0.5 for the helpers):
  
  - Number filter ops `eq` `ne` `lt` `lte` `gt` `gte`: use `equals` `notEquals` `lessThan` `lessThanOrEqual` `greaterThan` `greaterThanOrEqual`. Saved configs (storage, views, imports) are still upgraded automatically; only filters built in code change.
  - Props `threshold`, `enableCellSelection`, `onColumnMove`, `onColumnResize`, `onColumnPin`, `expandMode`, `onDetailToggle`: use `loadMoreThreshold`, `cellSelection`, `onColumnOrderChange`, `onColumnSizingChange`, `onColumnPinningChange`, `detailExpandMode`, `onDetailExpandedChange`.
  - `classNames.filterRow`: use `classNames.filterCell`.
  - `ref.selectAll(true)`: use `ref.selectAll({ acrossPages: true })`.
  - Internal helpers exported by accident (`gridFeatures`, `resolveTheme`, `themeToCssVars`, `tokenVar`, `LocaleProvider`, `useLocale`, `sanitizeConfig`, and the column, config, view, tree and virtualizer helpers in `headless`).
  
  Fixes:
  
  - Server grouping: under "Expand all", opening one group no longer stops groups that load later from opening; an empty page whose `nextCursor` doesn't move shows the error state instead of requesting forever.
  - Configs your app saved from `onConfigChange` before 0.6 and passes back as `initialConfig` or `ref.setConfig` are upgraded too, so their number filters keep working. A nested server level whose empty first page has a stuck cursor shows its error instead of requesting forever.
  - Saved views aren't "modified" just because columns were added after they were saved.
  - A redo that fails after a newer edit no longer comes back.

## 0.6.0

### Minor Changes

- [#24](https://github.com/normanaranez/react-gridwise/pull/24) [`1dbe0d3`](https://github.com/normanaranez/react-gridwise/commit/1dbe0d32d12da49cc44cad466f9e62fd43ec7a6d) Thanks [@normanaranez](https://github.com/normanaranez)! - Settle the names 1.0 will freeze. Every old name keeps working, marked `@deprecated`, until 1.0. See the new "Versioning & Upgrading" docs page for the full table.
  
  - Number filter ops are spelled out: `equals`, `notEquals`, `lessThan`, `lessThanOrEqual`, `greaterThan`, `greaterThanOrEqual` (were `eq` … `gte`). Number and date filters gain `notBlank`, and date filters gain `blank`. **Servers that read filter ops now receive the long names** once a filter is edited or a stored config is upgraded; accept both until 1.0.
  - Stored configs are upgraded automatically: `GridConfig.schemaVersion` is now `2`.
  - Renamed props: `onColumnOrderChange` (was `onColumnMove`), `onColumnSizingChange` (`onColumnResize`), `onColumnPinningChange` (`onColumnPin`), `cellSelection` (`enableCellSelection`), `detailExpandMode` (`expandMode`), `onDetailExpandedChange` (`onDetailToggle`), `loadMoreThreshold` (`threshold`), and the `classNames.filterCell` slot (`filterRow`).
  - `ref.selectAll({ acrossPages: true })` replaces `ref.selectAll(true)`.
  - `ref.expandAll()` and `ref.collapseAll()` now open and close row groups too.
  - `getFilterOptions(columnId, { signal, columnFilters, globalFilter })`: the request aborts when the filter closes, and gets the other columns' filters.
  - Types: `GridConfig` from the grid always has `globalFilter`, `grouping`, `sidebarOpen` and `density`; configs you pass in use the new `GridConfigInput`. **Type break:** `FilterItem.value` is now a filter value object (`{ kind, op, value }`), so code passing a bare string or `unknown` (`{ id, value: 'abc' }`, `setColumnFilter(id, x as unknown)`) no longer compiles; a bare string never filtered anything. `UseDataGridOptions` drops props only `<DataGrid>` reads. `defaultHotkeys` and `aggregations` are read-only.
  
  Fixes:
  
  - Server grouping: `aria-rowcount` counts the rows on screen; turning grouping off cancels its requests; a malformed `fetchGroups`/`fetchPage` result shows the error state with Retry instead of crashing; an empty first page with a `nextCursor` keeps paging; group lists page `loadMoreThreshold` rows ahead; export follows group order; a group's checkbox respects `isRowSelectable` in closed groups; after "Expand all", last-level groups report themselves closed and open with one click. The sidebar's empty Row groups section no longer says to drag a header there; its text is the new locale key `rowGroupsEmpty`.
  - Editing: row mode marks every invalid cell (not just the first) and no longer validates cells you didn't change; the row is `aria-busy` while it saves; double-click on a checkbox column with a custom cell toggles it; `ref.startEditing` while another editor is open keeps the grid's focus on the new cell; undo skips steps whose rows are gone; a partly failed undo retries only the failed cells; a resize just after an edit no longer merges into an older resize step; saving no longer rebuilds the row model just to change a cell's status.
  - `ref.canUndo()` / `ref.canRedo()` are current right after `ref.undo()`; a config saved by a newer release logs a development warning.

## 0.5.0

### Minor Changes

- [#22](https://github.com/normanaranez/react-gridwise/pull/22) [`dd3b4f8`](https://github.com/normanaranez/react-gridwise/commit/dd3b4f864693908d272214db51c2c0a8f0e0bdfd) Thanks [@normanaranez](https://github.com/normanaranez)! - Getting the API ready for 1.0.
  
  - `fetchPage` (and `useGridInfiniteQuery`'s `fetchPage`) now accepts a function written for a typed cursor, such as `FetchPage<Row, number>`.
  - Saved configs carry the grid's own `schemaVersion`, separate from your `version` (`configVersion`). When a GridWise update changes the stored format, old configs upgrade automatically and your `migrate` only ever handles your own changes. Configs without it are read as version 1, so nothing to do. The library upgrades old formats before your `migrate` runs, also for imported configs and saved views.
  - Headless: `grid.history` (`undo`, `redo`, `canUndo`, `canRedo`) is the same undo timeline the built-in grid uses, covering cell edits and layout changes. The ref gains `canUndo()` and `canRedo()`.
  - `classNames.menu` now styles the grid's menus (it was ignored before).
  - Every type on the grid instance is exported: `GridConfigApi`, `UpdateOptions`, `RowSelectionApi`, `TreeState`, `ServerGroupsApi`, `ServerNode`, `ViewsApi`, `ColumnInfo`, `ColumnNode`, `InfiniteStatus`, `DataQuery`, `MigrateFn`, `GridHistory` and `ShortcutLabel`.
  
  Master-detail fixes:
  
  - A detail panel stays open when a server refresh fails or a server sort moves its row out of the loaded pages.
  - Double-clicking inside a panel no longer calls `onRowDoubleClick`.
  - In row edit mode, moving focus into the row's detail panel saves the row edit.
  
  Breaking changes (small, called out for the 0.x line):
  
  - `grid.configApi` (headless) no longer has `undo`, `redo`, `canUndo` and `canRedo`, which only covered layout changes. Use `grid.history`, which also covers edits. Its internal `peekUndoSeq`, `peekRedoSeq` and `clearRedo` are gone too, and `grid.serverGroups.tree` is no longer part of the public type.
  - Configs from `onConfigChange`, `getConfig()` and `exportConfig()` now include `schemaVersion: 1`. Update snapshot or deep-equal tests that compare them.
  - `DataGridRef` has two new methods, `canUndo` and `canRedo`; hand-written ref mocks need them.
  - The unused `sortOrder` locale string is removed.
  - `locale.shortcutLabels` only accepts known shortcut names, so a misspelt key is now a type error.
  
  Deprecated, removed in 1.0: helpers that were exported but never documented. From the main entry: `gridFeatures`, `resolveTheme`, `themeToCssVars`, `tokenVar`, `LocaleProvider`, `useLocale`, `sanitizeConfig`. From `/headless`: the column-tree helpers (`buildColumnTree`, `moveColumn`, `pinColumn`, …), the tree-data helpers (`buildTree`, `filterTree`, …), `useGridConfig`, `useViews`, `useInfiniteRows`, `useGridVirtualizer`, `createDefaultConfig`, `sanitizeConfig`, `migrateConfig`, `writeClipboard`, `buildExportHeaderRows`, `getExportValue` and `formatValue`. Your editor shows them struck through; tell us in an issue if you rely on one.

## 0.4.0

### Minor Changes

- [#20](https://github.com/normanaranez/react-gridwise/pull/20) [`12c2503`](https://github.com/normanaranez/react-gridwise/commit/12c25036d3b00613eb78a388736b193247d6765b) Thanks [@normanaranez](https://github.com/normanaranez)! - Master-detail rows are ready. Pass `renderDetail` to expand any row into a panel that holds whatever you like: a summary, a form, a chart or a nested `<DataGrid>`.
  
  - `hasDetail(row)` picks which rows can expand; the others get no arrow.
  - `expandMode="single"` keeps one panel open at a time; `detailHeight` fixes the panel height (it sizes to its content by default).
  - `onDetailToggle(row, expanded)` tells you when a panel opens or closes, for example to start loading its data.
  - `ref.setDetailExpanded(rowId, expanded)` opens or closes a panel from code, and `ref.expandAll()` / `ref.collapseAll()` now cover detail panels too.
  - Keyboard: `Alt+Enter` opens and closes the focused row's panel, Tab moves into it, and Escape returns to the row. Keys inside a panel belong to the panel, so a form or a nested grid keeps its own keys.
  - Screen readers hear each panel as a region named "Details for row N", with the same row number they announce for the row.
  
  Changes to existing behaviour:
  
  - `aria-expanded` for a detail panel is now on the row's expand button instead of the row, because ARIA allows it on rows only in a treegrid. Tree data and grouped rows keep it on the row.
  - The expand arrow is no longer a separate Tab stop (`tabIndex={-1}`); use `Alt+Enter` from any cell in the row.
  - Keys pressed inside a detail panel keep their default action (Space on a button, arrows in a nested grid); the grid's shortcuts ignore them.
  - New locale keys: `detailColumn` (the hidden header of the expand column) and `detailPanel(rowNumber)` (the panel's accessible name). Custom locales that spread `en` need no change.

## 0.3.0

### Minor Changes

- [#18](https://github.com/normanaranez/react-gridwise/pull/18) [`624fb9d`](https://github.com/normanaranez/react-gridwise/commit/624fb9df6417ca2f0052cc940a5efd22e8325721) Thanks [@normanaranez](https://github.com/normanaranez)! - Cell editing. Mark a column `meta: { editable: true }` and pass `onCellEdit` to save:
  
  - Built-in editors for text, numbers (with locale formats), dates, selects (`editorOptions`) and checkboxes, plus your own component through `meta.editor`.
  - Start editing with Enter, F2, a double-click or by typing. Enter saves and moves down, Tab saves and edits the next cell, Escape cancels.
  - `meta.validate` blocks invalid values, and `meta.valueParser` turns typed or pasted text into your value.
  - Async saves: return a Promise from `onCellEdit`. The cell shows a saving state, and a rejected save shows its error on the cell.
  - Spreadsheet extras: paste a block from Excel or Google Sheets (Mod+V), clear a range with Delete, and undo or redo edits with Mod+Z / Mod+Shift+Z, on the same timeline as layout changes. A new `onCellsEdit` prop gets pastes, clears and undos as one batch.
  - `editMode="row"` edits a whole row and saves it in one go.
  - `ref.startEditing(rowId, columnId)` and `ref.stopEditing()`, a `clearCells` hotkey (Delete), the `editor` `classNames` slot, and new locale strings (`editCell`, `editSaving`, `editSaveFailed`, `editInvalid`, `pasteSkipped`, `cellsCleared`).
  
  Heads-up for custom editors: `CellEditorProps.onCommit` now takes an optional `move` (`'down'`, `'next'`, …) to say where focus goes next, and editors also get `ariaLabel` (put it on your input) and `initialText`. Existing editors that call `onCommit()` keep working. The bundle budgets rose to 118 kB (all features) and 43 kB (headless) to make room for editing.

## 0.2.5

### Patch Changes

- [#16](https://github.com/normanaranez/react-gridwise/pull/16) [`3e991d7`](https://github.com/normanaranez/react-gridwise/commit/3e991d7ec73662bdef76529e57e582fbc4ceff3f) Thanks [@normanaranez](https://github.com/normanaranez)! - The README (shown on the npm page) has new screenshots in the GridWise colours and a feature comparison with the free tiers of AG Grid, MUI X and TanStack Table. No code changes.

## 0.2.4

### Patch Changes

- [#13](https://github.com/normanaranez/react-gridwise/pull/13) [`57ca94c`](https://github.com/normanaranez/react-gridwise/commit/57ca94c45b01623d893cabf6c5306dfc36fdb919) Thanks [@normanaranez](https://github.com/normanaranez)! - The README (shown on the npm page) now lists install commands for npm, pnpm, yarn and bun. The docs site has a new design in the GridWise brand colours, with a new home page. No code changes.

## 0.2.3

### Patch Changes

- [#11](https://github.com/normanaranez/react-gridwise/pull/11) [`38c239a`](https://github.com/normanaranez/react-gridwise/commit/38c239a5ea5574b24d80936831aada127a3d90c6) Thanks [@normanaranez](https://github.com/normanaranez)! - The README (shown on the npm page) now has a Buy Me a Coffee QR code in "Support this project". No code changes.

## 0.2.2

### Patch Changes

- [#9](https://github.com/normanaranez/react-gridwise/pull/9) [`578d575`](https://github.com/normanaranez/react-gridwise/commit/578d575ced22d950a51ec05d2bf088720546aff5) Thanks [@normanaranez](https://github.com/normanaranez)! - Added funding links (GitHub Sponsors and Buy Me a Coffee), so `npm fund` and the npm page show how to support GridWise. No code changes.

## 0.2.1

### Patch Changes

- [#7](https://github.com/normanaranez/react-gridwise/pull/7) [`569d564`](https://github.com/normanaranez/react-gridwise/commit/569d5642988a414eb2fef1d657907bf8380d6733) Thanks [@normanaranez](https://github.com/normanaranez)! - The README (shown on the npm page) now has the GridWise logo. No code changes.

## 0.2.0

### Minor Changes

- [#3](https://github.com/normanaranez/react-datagrid/pull/3) [`299f1d0`](https://github.com/normanaranez/react-datagrid/commit/299f1d00ffc3a95a187a2a322f5976e3edff851e) Thanks [@normanaranez](https://github.com/normanaranez)! - Row grouping & aggregation:
  
  - Group by one or more columns from the group bar, a header menu, or the new **Row groups** section of the columns sidebar.
  - Group rows show `meta.aggregation` (sum, avg, min, max, count or a function) and a row count; blank values share a "(Blank)" group.
  - `groupDefaultExpanded` opens the first N levels (`-1` = all) once per group, so collapsed groups stay collapsed.
  - Tri-state group checkboxes select every row in a group; clicking a group row selects its rows.
  - `role="treegrid"` with `aria-level`; `→`/`←` expand and collapse groups, `Enter` toggles, `←` on a row moves to its group.
  - Server-side grouping: new `fetchGroups` prop loads one level of groups at a time (paged, with server `aggregates`), and `fetchPage` now receives `groupKeys` for the rows of an opened group. At most 6 requests in flight; query changes cancel stale ones. Footer totals combine top-level aggregates (weighted average).
  - Exports include the rows inside collapsed groups.
  - Expanded rows no longer collapse when the data changes.

## 0.1.2

### Patch Changes

- [`59ac2c1`](https://github.com/normanaranez/react-datagrid/commit/59ac2c1ec6a7d57810e4c1d932e4a384ec95e46f) Thanks [@normanaranez](https://github.com/normanaranez)! - Trim the npm keywords to 14 focused terms. The README describes the full feature list.

## 0.1.1

### Patch Changes

- [`4d24113`](https://github.com/normanaranez/react-datagrid/commit/4d2411370ac3d31e5321b691ef3514c5426ef501) Thanks [@normanaranez](https://github.com/normanaranez)! - - Tree data: the footer counted visible rows against data rows ("19 of 11 rows"); it now counts the filtered tree against the whole tree.
  - README: link to the documentation site, screenshots of the live demo and styled grids, and links that work on npm.
  - Package keywords for npm search.

## 0.1.0

_2026-12-10_

First release: a React data grid built on TanStack Table, TanStack Virtual and Tailwind CSS.

### Data

- Client-side `data`, server-side infinite loading with `fetchPage` (cursor or offset), or an external loader through `dataSource`. A React Query adapter ships at `@normanaranez/react-datagrid/react-query`.
- Row and column virtualization, with optional dynamic row heights.
- **Tree data:** hierarchical rows from `getDataPath`, `getChildren` or `getParentId`.
  - Parent rows missing from the data are created automatically.
  - `meta.aggregation` shows totals on parent rows.
  - Filtering keeps the ancestors of matching rows, and selecting a parent selects all its descendants.
  - The grid uses `treegrid` roles and supports arrow-key navigation.
  - The ref has `expandAll()` and `collapseAll()`.
- CSV and Excel export of selected, loaded or all rows. Grouped headers become merged cells in Excel.

### Columns

- Grouped headers. Drag and drop respects the hierarchy: children move among their siblings, and a group moves as one unit.
- Resize and autosize, pin left or right, show and hide, cell and header alignment, and a columns sidebar.

### Finding and selecting rows

- Multi-column sorting, on the client or the server.
- Text, number, date and set filters, floating filters, quick search and filter chips.
- Single or multiple row selection with checkboxes, including select-all across server pages.
- Excel-style cell ranges, with copy as TSV.

### Fitting in

- Saving and restoring layouts:
  - column layout, sort and filters are saved through a storage adapter (localStorage by default);
  - undo and redo;
  - saved views;
  - versioned config with migrations.
- Look:
  - theming with CSS-variable tokens;
  - five presets: Material, Ant Design, Bootstrap, Chakra and shadcn/ui;
  - light and dark mode, and three densities.
- Language and keyboard:
  - i18n and RTL;
  - configurable hotkeys;
  - full keyboard navigation and ARIA grid roles.
- A headless entry point, `@normanaranez/react-datagrid/headless`.

### Defaults to know about

- The columns sidebar is enabled by default (`sidebar.enabled: true`).
- Number columns sort ascending on the first click.
- In CSV export, cells that start with `=`, `+`, `-` or `@` get a leading `'`, so spreadsheets don't run them as formulas.
