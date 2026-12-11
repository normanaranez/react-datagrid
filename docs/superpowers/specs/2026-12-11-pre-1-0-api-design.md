# Pre-1.0 API fixes (A1–A7)

Status: approved by the user on 2026-12-11 ("i mean this Must fix before 1.0").

## Intent

1.0.0 freezes the public API under semver. An API audit found seven problems that would each need a major version to fix
after 1.0. They ship in 0.5.0; 1.0.0 then removes the deprecated names and adds nothing new.

## Decisions

| # | Change | Public API |
| --- | --- | --- |
| A1 | `FetchPage` is a `BivariantFn`, so a typed cursor compiles | `type FetchPage<TData, TCursor = unknown> = BivariantFn<[params: FetchPageParams<TCursor>], Promise<FetchPageResult<TData, TCursor>>>` |
| A2 | The library owns a config format version apart from the app's | `GridConfig.schemaVersion?: number` (optional, so hand-built configs still compile; missing = 1). Library migrations (`SCHEMA_MIGRATIONS`, internal) run in `sanitizeConfig`, so every path (storage, `setConfig`, views, controlled `config`) is upgraded. The app's `migrate` is unchanged |
| A3 | Headless undo covers edits and layout | `DataGridInstance.history: GridHistory { undo; redo; canUndo; canRedo }`; `DataGridRef.canUndo(): boolean`, `canRedo(): boolean`. `GridConfigApi` loses `undo/redo/canUndo/canRedo` and the `@internal` members (kept on the internal `GridConfigInternal`). `serverGroups` is typed without `tree` |
| A4 | Undocumented helper exports are deprecated (`@deprecated` aliases), removed in 1.0 | Kept: `useDataGrid`, filter matchers, selection helpers, `toTsv`/`parseTsv`/`toCsv`, `configsEqual`, `CONFIG_VERSION`, storage adapters, `en`, `mergeLocale`, themes, `defaultHotkeys`, `aggregations`, `TREE_COLUMN_ID`. Every instance type is exported (`src/publicTypes.ts`) |
| A5 | `classNames.menu` is applied to every grid menu | none (the slot already existed) |
| A6 | The unused `sortOrder` locale key is removed | `GridLocale` |
| A7 | `shortcutLabels` only takes known names | `shortcutLabels: Partial<Record<ShortcutLabel, string>>`, `ShortcutLabel` exported |

## Not in scope

The "should consider" items (B1–B10: filter operator names, event and prop renames, `selectAll` options, `expandAll`
covering groups, narrowing headless options, hotkey defaults, `getFilterOptions` context) and the deferred minor bugs
wait for the user's decision.

## Calls made while building

- `schemaVersion` is optional rather than required, which makes A2 non-breaking.
- `useGridVirtualizer` is deprecated with the other helpers, as approved. Un-deprecating it later is non-breaking;
  removing it after 1.0 would not be.
