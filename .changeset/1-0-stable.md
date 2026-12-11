---
'@normanaranez/react-gridwise': major
---

**1.0: the API is stable.** From here on only a major release breaks anything. See "Versioning & Upgrading" in the docs for the full guide.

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
