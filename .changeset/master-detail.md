---
'@normanaranez/react-gridwise': minor
---

Master-detail rows are ready. Pass `renderDetail` to expand any row into a panel that holds whatever you like: a summary, a form, a chart or a nested `<DataGrid>`.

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
