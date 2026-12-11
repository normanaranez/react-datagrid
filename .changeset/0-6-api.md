---
'@normanaranez/react-gridwise': minor
---

Settle the names 1.0 will freeze. Every old name keeps working, marked `@deprecated`, until 1.0. See the new "Versioning & Upgrading" docs page for the full table.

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
