---
'@normanaranez/react-gridwise': minor
---

Cell editing. Mark a column `meta: { editable: true }` and pass `onCellEdit` to save:

- Built-in editors for text, numbers (with locale formats), dates, selects (`editorOptions`) and checkboxes, plus your own component through `meta.editor`.
- Start editing with Enter, F2, a double-click or by typing. Enter saves and moves down, Tab saves and edits the next cell, Escape cancels.
- `meta.validate` blocks invalid values, and `meta.valueParser` turns typed or pasted text into your value.
- Async saves: return a Promise from `onCellEdit`. The cell shows a saving state, and a rejected save shows its error on the cell.
- Spreadsheet extras: paste a block from Excel or Google Sheets (Mod+V), clear a range with Delete, and undo or redo edits with Mod+Z / Mod+Shift+Z, on the same timeline as layout changes. A new `onCellsEdit` prop gets pastes, clears and undos as one batch.
- `editMode="row"` edits a whole row and saves it in one go.
- `ref.startEditing(rowId, columnId)` and `ref.stopEditing()`, a `clearCells` hotkey (Delete), the `editor` `classNames` slot, and new locale strings (`editCell`, `editSaving`, `editSaveFailed`, `editInvalid`, `pasteSkipped`, `cellsCleared`).

Heads-up for custom editors: `CellEditorProps.onCommit` now takes an optional `move` (`'down'`, `'next'`, …) to say where focus goes next, and editors also get `ariaLabel` (put it on your input) and `initialText`. Existing editors that call `onCommit()` keep working. The bundle budgets rose to 118 kB (all features) and 43 kB (headless) to make room for editing.
