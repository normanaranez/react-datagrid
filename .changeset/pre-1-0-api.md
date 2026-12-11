---
'@normanaranez/react-gridwise': minor
---

Getting the API ready for 1.0.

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
