# Cell editing: design

Date: 2026-12-11. Status: approved by the user on 2026-12-11, including the public API below.

## Why

Cell editing is the Phase 2 feature the docs and the README already promise: `types.ts` has had `editable`, `editor`,
`editorOptions`, `validate`, `CellEditorProps` and `onCellEdit` since 0.1, but nothing implements them. The docs page
`/advanced/cell-editing` says "being built", and the home page comparison table says "Not yet". This work builds the
feature, documents it and turns those "Not yet" entries into real ones.

The user asked for all three levels:

1. **Inline cell editing:** built-in and custom editors, validation, async saves.
2. **Spreadsheet extras:** paste a copied range, clear a range, and undo/redo edits.
3. **Whole-row editing:** a row switches into edit mode and saves as one change.

## Goals

- Every editing feature works in every data mode: client `data`, `fetchPage`, `dataSource`, tree data and grouping.
- The grid never mutates the app's row objects. The app stays the owner of its data.
- Saving can be async. The user sees the new value at once, a saving state while it saves, and the old value plus an
  error if the save fails.
- Keyboard-first and accessible: everything works without a mouse, and the editors have names, error messages and
  announcements.
- Opt-in: a grid with no `editable` column renders and behaves exactly as today.

## Non-goals

- Fill handle (drag a cell corner to copy its value down).
- Row-level validation (`validateRow`). Cell `validate` only.
- Save/Cancel buttons in row editing. The keyboard and the ref API cover it. Apps can add buttons with a custom column.
- Adding or deleting rows.
- Editing auto-created tree parent rows, group rows, server group nodes and system columns. These are never editable.
- Rich editors (date picker popups, autocomplete). The built-in editors are native inputs; anything richer is a
  custom editor.

## Anti-goals (failure even if it "works")

- A grid without editable columns gets slower, bigger in a way that's measurable at render time, or behaves
  differently.
- Pasting 500 cells fires 500 network calls when the app gave a batch callback.
- An edit that failed to save looks saved.
- Edits break the per-row hot path (no `O(rows)` work per cell render).

## Approach

The user picked **A: the grid keeps an edit overlay**.

Considered:

| Approach | Trade-off | Verdict |
| --- | --- | --- |
| **A. Edit overlay** in the grid, keyed by row id and column id, applied to the values TanStack reads | Most code. Works the same in every data mode, makes async saves, undo, paste and row editing uniform | **Picked** |
| B. App-owned: grid only reports edits, app updates `data` | Smallest. Slow saves look like the edit didn't take; server rows can't show edits without a new refresh-row API; undo and paste go through the app | Rejected |
| C. Grid edits its own copy of `data` | Easy demo. Breaks the "app owns `data`" model and doesn't fit server modes | Rejected |

### How the overlay works

- An overlay entry is `{ value, base, status: 'saving' | 'saved' }`, keyed by row id and column id. `base` is the
  source value when the edit was made.
- **Values everywhere come from the overlay:** each editable leaf column's value reader is wrapped (where
  `core/columns.ts` already builds `readerOf`). It returns the overlay value when there is an entry, otherwise the
  source value. Display, sorting, filtering, grouping, aggregation, footer totals, copy and export all see edited
  values, because they all read through TanStack.
  - The lookup is O(1): a `Map` keyed by row id, then column id.
  - Columns with no `editable` are not wrapped, so grids without editing are unchanged.
- **When an entry goes away:**
  - **The source value changed:** the data caught up with the edit, or the app overwrote it. The source wins.
  - **The save failed:** the entry is removed and the cell shows an error.
  - **The row no longer exists** in the loaded data.
  - Entries are checked when `data` (or the loaded rows) change, not during render.
- **With no `onCellEdit` or `onCellsEdit`**, entries stay as `saved` for the life of the grid. A grid with no save
  callback still edits, which suits demos and local-only tables.

## Public API (needs approval)

Everything below is added to or changed in `types.ts`, plus locale keys and one `classNames` slot. All of it is new
behaviour behind existing or new opt-in options.

### Column `meta` (existing Phase 2 fields, now implemented, plus `valueParser`)

```ts
interface GridColumnMeta {
  /** Lets users edit this column's cells. A function decides per row. Group rows, auto-created tree parents and
   *  server group rows are never editable. */
  editable?: boolean | BivariantFn<[row: unknown], boolean>;
  /** Built-in editor, or your own component. Default: from `dataType` (number → 'number', date → 'date',
   *  boolean → 'checkbox', otherwise 'text'). */
  editor?: 'text' | 'number' | 'select' | 'date' | 'checkbox' | ComponentType<CellEditorProps>;
  /** Choices for the 'select' editor (and passed to custom editors as `options`). */
  editorOptions?: ReadonlyArray<{ label: string; value: unknown }>;
  /** Returns an error message to block the edit, or null/undefined to accept it. Runs on commit and for each
   *  pasted value. */
  validate?: BivariantFn<[value: unknown, row: unknown], string | null | undefined>;
  /** NEW. Turns pasted or typed text into the column's value. Default: by editor type (see Parsing). */
  valueParser?: BivariantFn<[text: string, row: unknown], unknown>;
}
```

**Which `row` callbacks receive:** `editable`, `validate`, `valueParser`, `CellEditorProps.row` and
`CellEditParams.row` all receive the app's **source** row object, without overlay or drafts applied. The grid never
builds merged copies of rows. Rules that need several of the row's draft values at once (cross-field validation) are
out of scope, like `validateRow`.

### `CellEditorProps` (existing; two fields added)

```ts
interface CellEditorProps {
  value: unknown;
  row: unknown;
  columnId: string;
  onChange: (value: unknown) => void;
  /** Commits the current value. Optional `move` says where focus goes next, as Enter/Tab would. */
  onCommit: (move?: 'down' | 'up' | 'next' | 'previous' | 'none') => void;   // CHANGED: optional argument
  onCancel: () => void;
  error?: string;
  options?: ReadonlyArray<{ label: string; value: unknown }>;
  /** NEW. Accessible name for the input, e.g. "Edit Price". Put it on the focusable element. */
  ariaLabel: string;
  /** NEW. Text that started the edit when the user typed a character; the editor should start with it. */
  initialText?: string;
}
```

### `CellEditParams` (existing; one field added)

```ts
interface CellEditParams<TData> {
  row: TData;
  rowId: string;
  columnId: string;
  oldValue: unknown;
  newValue: unknown;
  /** NEW. What caused the edit. */
  source: 'editor' | 'paste' | 'clear' | 'undo' | 'redo' | 'row';
}
```

### `DataGridProps`

```ts
/** Existing. Called once per changed cell. Return a Promise to show a saving state; reject to undo the change in
 *  the grid and show an error (the Error's message, or the locale's `editSaveFailed`). */
onCellEdit?: (params: CellEditParams<TData>) => Promise<void> | void;
/** NEW. Called once for a batch: a paste, a range clear, an undo/redo of a batch, or a saved row. When omitted,
 *  batches call `onCellEdit` once per cell. Rejecting fails the whole batch. */
onCellsEdit?: (edits: CellEditParams<TData>[]) => Promise<void> | void;
/** NEW. 'cell' (default) edits one cell at a time; 'row' edits every editable cell of a row together and saves
 *  them as one batch. */
editMode?: 'cell' | 'row';
```

### `DataGridRef` (new methods)

```ts
/** Opens the editor on a cell (cell mode) or on the cell's row (row mode). No-op when the cell isn't editable. */
startEditing: (rowId: string, columnId: string) => void;
/** Closes the open editor: commits by default, or discards with `{ cancel: true }`. */
stopEditing: (options?: { cancel?: boolean }) => void;
```

`undo` and `redo` (existing) now also cover edits; see Undo/redo.

### Hotkeys

- `GridHotkeyAction` gains `'clearCells'`, default `Delete`. On keyboards without a Delete key (most Macs), Backspace
  with a **multi-cell** range selected also clears it. Backspace on a single cell opens the editor empty, as in
  Excel and Google Sheets.
- The existing `'paste'` action is now implemented through the browser's own paste event (Mod+V, the Edit menu, the
  context menu), so it needs no clipboard permission. Its binding can only be turned off: `null` disables pasting.
  Any other binding value is ignored, with a development warning through `useWarnOnce`.
- **Typing vs. shortcuts:** on an editable cell, typing a printable character starts editing even if that key is bound
  to a grid shortcut (for example `?` for help). On non-editable cells the shortcuts work as today.

### Locale (`GridLocale` + `en`)

```ts
editCell: (column: string) => string;          // "Edit Price"
editSaving: string;                            // "Saving…"
editSaveFailed: string;                        // "Couldn't save this change"
editInvalid: (message: string) => string;      // "Invalid value: {message}"
pasteSkipped: (count: number) => string;       // "3 cells weren't pasted because they aren't editable or valid"
cellsCleared: (count: number) => string;       // "Cleared 4 cells"
```

### `classNames`

`ClassNameSlot` gains `'editor'`: the built-in editor's input or select. No new CSS variables: editors use the existing
`--dg-*` tokens (`dg-border`, `dg-accent`/focus ring, `dg-danger`).

### Headless

`useDataGrid` returns `grid.editing`, typed by a new exported `GridEditingApi<TData>`, so headless users can build
their own editors:

```ts
export interface GridEditingApi<TData extends RowData> {
  mode: 'cell' | 'row';
  /** The cell whose editor has focus, or null. */
  active: { rowId: string; columnId: string } | null;
  /** Row mode: the row being edited, or null. */
  activeRowId: string | null;
  isEditable: (row: GridRow<TData>, columnId: string) => boolean;
  start: (rowId: string, columnId: string, initialText?: string) => void;
  stop: (options?: { cancel?: boolean }) => void;
  commit: (move?: 'down' | 'up' | 'next' | 'previous' | 'none') => void;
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
```

## Behaviour

### Starting an edit (cell mode)

On an editable, focused cell:

| Input | Result |
| --- | --- |
| Enter or F2 | Opens the editor with the current value |
| Typing a printable character | Opens the editor with `initialText` = that character (text and number editors; for select, focuses the select) |
| Backspace | Opens the editor empty |
| Double-click | Opens the editor (`onRowDoubleClick` still fires) |
| Space or Enter on a checkbox column | Toggles the value and commits at once; no editor opens. Space on other cells keeps toggling row selection |

- Enter on a group row keeps toggling the group, as today.
- A non-editable cell ignores all of these.

### While editing

| Input | Result |
| --- | --- |
| Enter | Commit, then move focus down one row (same column). Last row: stay |
| Shift+Enter | Commit, move up |
| Tab / Shift+Tab | Commit, then open the editor on the next/previous **editable** cell in display order, wrapping to the next/previous row. At the grid's end: commit and stay |
| Escape | Cancel: drop the draft and close |
| Focus leaves the cell (click elsewhere, focus leaves the grid) | Commit |

- **Grid shortcuts:** they stay off while an input has focus, because hotkeys already ignore inputs.
- **Scrolling:** the draft lives in grid state, not in the editor component. If virtualization unmounts the editing
  cell, the edit stays open, and scrolling back shows the editor with its draft.
- **Row disappears:** if the editing row disappears (filtered out, data changed), the edit is cancelled.
- **Invalid value:** when `validate` returns a message, the commit is blocked and the editor stays open. The input gets
  `aria-invalid="true"`, the message is shown under it and linked with `aria-describedby`, and the message is
  announced.
- **No change:** committing a value equal to the old one (`Object.is`, or same time for Dates) closes the editor
  without a callback or a history entry.

### Built-in editors

All native elements, styled with tokens and the `editor` class slot, filling the cell.

- **text:** `<input type="text">`. The value is a string.
- **number:** `<input type="text" inputMode="decimal">`. It opens with the value written with the locale's decimal
  separator and no grouping (`1234,5` in `de`). The text is parsed as described under Parsing. Empty becomes `null`;
  text that isn't a number is a validation error (`editInvalid`) before `validate` runs.
- **date:** `<input type="date">`. Returns the same type as the source value: a `Date` if it was a `Date`, otherwise a
  `YYYY-MM-DD` string. Empty becomes `null`.
- **select:** `<select>` over `editorOptions`. It commits when the choice changes.
- **checkbox:** no editor. The cell shows a checkbox, and Space, Enter or a click toggles it.

A custom editor gets `CellEditorProps` and is rendered in the cell. Focus goes to it, and it must call `onCommit` or
`onCancel`. The grid still handles Escape, and blur commits.

### Parsing (paste, typing)

`valueParser` when given. Otherwise by editor:

- **number:**
  1. Trim.
  2. If the text is a plain JavaScript number (`/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i`), use `Number()`. This
     is what the grid's own copy writes, so copy and paste round-trip in every locale.
  3. Otherwise remove the locale's grouping separators, turn its decimal separator into `.`, then `Number()`.
  4. NaN is invalid.
  - Known ambiguity, accepted: in comma-decimal locales, `1.234` reads as 1.234 (step 2), not 1234. Excel and Sheets
    copy `1234` or `1.234,5` there, which parse correctly.
- **date:** ISO `YYYY-MM-DD` or a full ISO timestamp. Anything else is invalid.
- **checkbox:** `true/false/yes/no/1/0`, ignoring case. Anything else is invalid.
- **select:** match an option's label, then its value as a string. No match is invalid.
- **text and custom editors:** the text as is.

### Saving and errors

1. A commit writes the overlay entry (`status: 'saving'` if a callback returned a Promise, otherwise `'saved'`) and
   calls `onCellEdit` (or `onCellsEdit` for batches).
2. **While saving:** the cell gets `aria-busy="true"` and a subtle saving indicator, and `editSaving` is announced once
   per batch.
3. **On reject:** the entries are removed, so the old value shows again. Each cell gets an error state: a danger
   outline, `aria-invalid="true"` on the gridcell, and a ⚠ with the message as its accessible name and title. The
   message is the Error's `message` when it's a non-empty string, otherwise `editSaveFailed`. It's announced.
4. **Clearing an error:** it stays until the cell is edited again, or the user presses Escape on the focused cell.
5. **History after a failed save:** an edit whose save fails leaves no undo step; its history entry is removed when
   the save rejects. Later steps keep their order, because each entry is removed by id, not by position.
6. **Batches without `onCellsEdit`:** the per-cell `onCellEdit` calls settle independently. Cells that saved keep their
   values, and cells that failed revert and show their errors, so the grid matches the server. The batch's undo step
   keeps only the cells that saved; if none saved, the step is removed. With `onCellsEdit`, a rejection reverts the
   whole batch.
7. **Out-of-order saves:** a newer edit of the same cell supersedes an older one. When an older Promise settles later,
   it's ignored. Rows are keyed by id, so a superseded save can't revert a newer value.

### Spreadsheet extras

- **Paste** (native `paste` event on the grid body; no clipboard permission needed):
  - The clipboard text is parsed with the existing `parseTsv`.
  - **Where it goes:** the target starts at the top-left cell of the selected range, or the focused cell. A 1×1
    clipboard value with a multi-cell range selected fills the whole range. Otherwise the matrix is pasted from the
    start cell, right and down, and clipped at the last row and column. Targets are the **rendered** rows in display order, the
    same rows range selection and copy index (`table.getRowModel().rows`). Group rows, server group and "load more"
    rows, and auto-created tree parents in that span are skipped and counted as skipped. Rows inside collapsed groups
    are never written. A paste only changes rows the user can see.
  - **What's skipped:** each target cell must be editable, parse, and pass `validate`. Cells that don't are skipped, and
    the count is announced (`pasteSkipped`).
  - **Saving:** the rest is one batch (`source: 'paste'`) and one undo step.
  - **Pasting into an open editor:** the input's normal paste happens instead.
- **Clear** (`clearCells`, default Delete): sets every editable cell in the range (or the focused cell) to `null`
  (`''` for text editors), skipping non-editable cells. One batch (`source: 'clear'`), one undo step, announced with
  `cellsCleared`.
- **Copy** is unchanged. It already copies display text, and the parsers above accept that text back for the built-in
  formats.

### Undo/redo

- **One timeline:** `undo` and `redo` (Mod+Z / Mod+Shift+Z and the ref methods) walk a single timeline with both layout
  changes (existing config history) and edits. They always undo the most recent of the two.
- **Ordering:** a shared, increasing sequence number on every history entry from both stacks decides which is most
  recent.
- **One step each:** an edit commit, a paste, a clear and a saved row are each one step.
- **Undoing an edit:**
  - Undo writes the old values back as a new batch (`source: 'undo'`, `oldValue`/`newValue` swapped) through the same
    save path.
  - **If that save fails:** the overlay reverts and the entry goes back on the undo stack.
  - **Redo** works the same way (`source: 'redo'`).
  - **A new edit** clears the redo stack, as config history does today.
- **Limits:** history is in memory only, with the same limit as config history, and isn't persisted.

### Row editing (`editMode="row"`)

- **Starting:** Enter, F2, typing or a double-click on an editable cell opens editors on **every** editable cell of
  that row. Focus goes to the cell the user started from.
- **Moving between editors:**
  - Tab and Shift+Tab move between the row's editors without saving, and stop at its first and last editors.
  - Arrow keys stay inside the input.
- **Saving:**
  - Enter saves the row and moves focus down.
  - Moving focus to another row (click or `stopEditing()`) also saves.
  - Validation runs on every changed cell; with any error the row stays open, focus goes to the first invalid editor,
    and the errors are shown and announced.
  - The changed cells go as one batch (`source: 'row'`) and one undo step. Unchanged cells aren't sent.
- **Cancelling:** Escape discards every draft in the row.
- **ARIA:** the row being edited gets `aria-busy` while saving, and its cells get their editors' names.
- **Checkbox columns** in row mode toggle as part of the draft and save with the row.

### Data modes and features

- **Client `data`:** the overlay, as above.
- **`fetchPage` and `dataSource`:**
  - The overlay is keyed by row id over the loaded rows.
  - Sorting, filtering and grouping are the server's job in these modes (`manualSorting`, `manualFiltering`, server
    groups). An edited row shows its new value **in place** and doesn't move or regroup until the data reloads. The
    grid doesn't refetch on its own; the docs show calling `ref.refresh()` after a save when the order matters.
  - `refresh()` reloads, and entries whose source changed drop as usual.
  - Row editing of a row that unloads (scrolled far away and evicted) cancels it.
- **Tree data:** data rows, including parents that come from real data, are editable. Auto-created parents (from
  `getDataPath` paths with no row of their own) aren't. Parent aggregates recompute from the overlay.
- **Grouping:**
  - Leaf rows are editable; group rows aren't.
  - Editing the grouped-by column moves the row to its new group. Focus follows the row id.
  - Group and footer aggregates update.
- **Sorting and filtering (client-side):**
  - They see the edited value, so a row may move or disappear after a commit.
  - Focus follows the row id. If the row was filtered out, focus moves to the nearest row at the same index.
- **Selection:** row selection is by id, so it's unaffected.
- **Master-detail** (`renderDetail`): editing works on master rows. Detail content is the app's own.
- **RTL:** Tab order and moves follow the display order, so they're correct in RTL without special cases.

## Accessibility

- **Editor names:** every editor's focusable element has an accessible name, `editCell(column label)`.
- **Grid cell state:** the grid cell keeps `role="gridcell"`. While editing it holds the input, and focus is in the
  input.
- **Messages:** validation and save errors use `aria-invalid` + `aria-describedby`. Announcements (saving, failed,
  pasted with skips, cleared) go through the grid's existing live region, and if there's none, the plan adds one.
- **Contrast:** the error outline and the saving indicator meet 3:1 against the cell background in every preset, light
  and dark.
- **axe scans:** the new docs pages go into the `e2e/a11y.spec.ts` page list, scanned with an editor open and with an
  error showing.

## Size budget

- **Current usage:** full bundle 109.59 / 115 kB, headless 36.92 / 38 kB (brotli).
- **Expected cost:** editing logic (overlay, history, paste, row mode) lives in `useDataGrid` (headless), and the
  editors and cell UI in `DataGrid`. That's an estimated +2.5 to 3.5 kB headless and +4 to 6 kB for the full bundle.
- **Rule:**
  - Measure after the core task and again at the end.
  - Raise a budget only by what was measured, rounded up to the next whole kB plus 1 kB of headroom.
  - Expected new limits: about **121 kB** for the full bundle and **41 kB** for headless.
  - The styles budget (4 kB) must not change.
  - The editors aren't lazy-loaded: they're small native inputs, and lazy loading would make the first edit flash.
- **Changeset:** the bump is noted in the changeset.

## Docs and site

- **`/advanced/cell-editing`:** replaces the placeholder with a full page:
  - quick start
  - editors
  - validation
  - async saving and errors
  - paste and clear
  - undo/redo
  - row editing
  - data modes
  - keyboard reference
  - props tables (`CellEditParams`, `CellEditorProps`)
- **New examples in `apps/docs/src/examples/`:**
  - `CellEditing.tsx`: editors, validation, async save with a fake failure.
  - `SpreadsheetEditing.tsx`: paste, clear and undo, with a hint to copy from a spreadsheet.
  - `RowEditing.tsx`: `editMode="row"`.
  - `CustomEditor.tsx`: a custom editor component.
- **Elsewhere:**
  - The keyboard reference page and the in-grid shortcuts dialog get the new keys.
  - The home page comparison: "Cell editing" becomes yes for GridWise. Master-detail stays "Not yet".
  - README: the "Phase 2 (in progress)" line becomes a Cell editing feature line, master/detail stays in progress, and
    the comparison images are re-shot (light and dark).
- **Release:** a `minor` changeset. It's a feature, and the `CellEditorProps.onCommit` signature change is called out.

## Testing

- **TDD per task.** Behaviour goes through `<DataGrid>` in `tests/components/CellEditing.test.tsx` and
  `RowEditing.test.tsx`. Unit tests cover parsers, the overlay store and the history merge.
- **Async saves:** tests hold Promises open and settle them out of order.
- **e2e:** real focus, Tab and Enter flows, a real clipboard paste from a spreadsheet-like TSV, virtualization (scroll
  the editing cell away and back), and the axe scans.
- **Full suites every step** (Rule 8): `pnpm test` and the full `pnpm test:e2e:docker` after every task, plus the
  definition of done at the end.

## Left to the builder

- The visual design of the saving indicator and error ⚠, within the tokens and the contrast rule.
- The internal module layout under `features/editing/`.
- How `grid.editing` is wired into `GridContext` and memoized, within the O(1)-per-cell rule.
- How the history sequence number is shared with `useGridConfig`, without changing `GridConfig` or `CONFIG_VERSION`.
