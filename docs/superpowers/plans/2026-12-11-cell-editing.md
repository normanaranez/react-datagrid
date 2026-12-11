# Cell Editing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement the approved cell editing design: inline editors, validation, async saves through an edit overlay,
paste/clear, undo/redo for edits and `editMode="row"`, with docs and a minor release.

**Architecture:**
- **State:** editing state lives in a new `features/editing/` module used by `useDataGrid`, so headless gets
  `grid.editing: GridEditingApi`.
- **Values:** edited values reach TanStack by wrapping each editable leaf column's accessor in `prepareColumnDefs`. The
  wrapper reads an overlay store through a ref; the store's version is part of the `data` memo, so the row model
  rebuilds once per change, not per render.
- **UI:** `Cell` renders an editor when its cell (or row, in row mode) is being edited. Keys go through `DataGrid`'s
  `navigate` and hotkeys.

**Tech Stack:** React 19, TanStack Table v9, TanStack Virtual, `@tanstack/react-hotkeys`, Vitest + Testing Library,
Playwright (Docker).

**Spec:** `docs/superpowers/specs/2026-12-11-cell-editing-design.md` (approved 2026-12-11, public API included).

## Global Constraints

- **Public API:** exactly as approved in the spec's "Public API" section. Nothing more without asking (CLAUDE.md
  Rule 1).
- **Opt-in:** columns without `meta.editable` are not wrapped and render as today. A grid with no editable column has
  no editing DOM, listeners or announcements.
- **Hot paths:** per-cell work is O(1) (Map lookups by row id and column id). No `rows.find` and no `O(rows)` work in
  a cell render.
- **Strings:** every UI string is in `GridLocale` + `en`. Accessible names use the locale.
- **Development warnings** go through `useWarnOnce`.
- **Tests first** for every behaviour (Rule 6). Async tests are re-run 3 times (`--repeat-each=3` or
  `for i in 1 2 3`).
- **Full suites after every task** (Rule 8): `pnpm lint && pnpm typecheck && pnpm test` and the full
  `pnpm test:e2e:docker`, with the output read.
- **Budgets:**
  - Measure with `pnpm --filter @normanaranez/react-gridwise size` after Tasks 3 and 10.
  - Raise only by the measured amount, rounded up to the next whole kB, plus 1 kB.
  - Styles must stay ≤ 4 kB.
- **Git:** work on `feat/cell-editing`. Commit per task locally; no push, PR or release until the user asks. No
  Claude attribution.
- **Commit format:** `type(editing): …` (Conventional Commits, lower case).

## Review Focus

Things the spec implies that no single task's tests naturally exercise, each pinned by a test in the owning task:

1. **Stale saves after the user moves on:** an older save resolving or rejecting after a newer edit of the same cell must
   not change what's shown. Task 4 test: `"a late rejection of a superseded save does not revert the newer value"`.
2. **App replaces `data` mid-save with an unrelated change to the same row:** the overlay must keep the pending value
   (its source value didn't change). Task 3 test: `"an unrelated update to the row keeps the edited value"`.
3. **Editing cell scrolled out of view and back:** the editor reappears with its draft. Task 9 e2e:
   `"a draft survives scrolling the editing cell out of view and back"`.
4. **Paste over a span that includes group rows / collapsed groups:** only visible data rows change, and the skip count
   is announced. Task 7 test: `"paste skips group rows and never writes into collapsed groups"`.
5. **Undo interleaved with layout changes:** undo picks whichever happened last. Task 6 test:
   `"undo alternates correctly between an edit and a column resize"`.

---

### Task 1: Public types, locale, hotkey and class name surface

**Files:**
- Modify: `packages/datagrid/src/types.ts` (meta `valueParser`; `CellEditorProps` `onCommit(move?)`, `ariaLabel`,
  `initialText`; `CellEditParams.source`; props `onCellsEdit`, `editMode`; `DataGridRef.startEditing`/`stopEditing`;
  `GridHotkeyAction` + `'clearCells'`; `ClassNameSlot` + `'editor'`; new `GridEditingApi<TData>`; `EditMove` alias)
- Modify: `packages/datagrid/src/features/i18n/locales/en.ts` (the 6 keys from the spec; `shortcutLabels` entries
  `clearCells` = "Clear cells", `edit` = "Edit cell", `cancelEdit` = "Cancel editing", `nextCell` = "Save and edit next
  cell". `shortcutLabels` is already `Record<string, string>`, so its type doesn't change)
- Modify: `packages/datagrid/src/features/hotkeys/useGridHotkeys.ts` (`defaultHotkeys.clearCells = 'Delete'`;
  `clearCells` and `paste` are body-only)
- Modify: `packages/datagrid/src/index.ts` and `headless.ts` (export `GridEditingApi`, `EditMove`)
- Test: `packages/datagrid/tests/unit/hotkeys.test.ts`, `packages/datagrid/tests/unit/locale.test.ts` (create if
  missing)

**Interfaces:**
- Produces: `type EditMove = 'down' | 'up' | 'next' | 'previous' | 'none'`; `GridEditingApi<TData>` exactly as in the
  spec; the locale keys `editCell(column)`, `editSaving`, `editSaveFailed`, `editInvalid(message)`,
  `pasteSkipped(count)`, `cellsCleared(count)`.
- Remove the `/* Phase 2 */` comments on the now-implemented fields and add JSDoc from the spec to every new or changed
  field. The docs props tables are generated from it.

- [ ] **Step 1: Write the failing tests**

```ts
test('clearCells defaults to Delete and can be disabled', () => {
  expect(resolveHotkeys().clearCells).toBe('Delete');
  expect(resolveHotkeys({ bindings: { clearCells: null } }).clearCells).toBeUndefined();
});
test('editing strings are in the English locale', () => {
  expect(en.editCell('Price')).toBe('Edit Price');
  expect(en.editSaving).toBe('Saving…');
  expect(en.editSaveFailed).toBe("Couldn't save this change");
  expect(en.editInvalid('Required')).toBe('Invalid value: Required');
  expect(en.pasteSkipped(3)).toBe("3 cells weren't pasted because they aren't editable or valid");
  expect(en.pasteSkipped(1)).toBe("1 cell wasn't pasted because it isn't editable or valid");
  expect(en.cellsCleared(4)).toBe('Cleared 4 cells');
  expect(en.cellsCleared(1)).toBe('Cleared 1 cell');
  expect(en.shortcutLabels.clearCells).toBe('Clear cells');
  expect(en.shortcutLabels.edit).toBe('Edit cell');
});
```

- [ ] **Step 2: Run them and see them fail:**
  `pnpm --filter @normanaranez/react-gridwise exec vitest run tests/unit/hotkeys.test.ts tests/unit/locale.test.ts`.
  Expected: FAIL (`clearCells` undefined; `editCell` is not a function).
- [ ] **Step 3: Implement the types, locale keys and hotkey default.** The singular/plural wording is as in the test.
- [ ] **Step 4: Run the tests again, plus `pnpm typecheck`.** Expected: PASS, and typecheck clean.
- [ ] **Step 5: Full suites (Rule 8). Then commit**
  `feat(editing): add the cell editing types, locale strings and clearCells hotkey`.

### Task 2: Value parsing and equality (pure)

**Files:**
- Create: `packages/datagrid/src/features/editing/parse.ts`
- Test: `packages/datagrid/tests/unit/editParse.test.ts`

**Interfaces:**
- Produces:
  - `resolveEditor(meta: GridColumnMeta): 'text' | 'number' | 'select' | 'date' | 'checkbox' | ComponentType<CellEditorProps>`:
    the default comes from `dataType`.
  - `parseEditValue(text: string, ctx: { editor; meta: GridColumnMeta; row: unknown; source: unknown; localeCode: string }): { ok: true; value: unknown } | { ok: false }`:
    uses `meta.valueParser` first when present.
  - `editorText(value: unknown, editor, localeCode: string): string`: the text a text-like editor opens with (number
    with the locale decimal separator and no grouping; date `YYYY-MM-DD`).
  - `valuesEqual(a: unknown, b: unknown): boolean`: `Object.is`, plus Dates compared by time.
  - `emptyValue(editor): null | ''`: `''` for text, `null` otherwise.
- Locale separators come from `Intl.NumberFormat(localeCode).formatToParts(12345.6)`, cached per locale code.

- [ ] **Step 1: Write the failing tests**, one `test` each:
  - `'plain JS numbers parse in every locale'`: `'1234.5'` → 1234.5 for `en` and `de`.
  - `'locale-formatted numbers parse'`: `'1.234,5'` (de) → 1234.5; `'1,234.5'` (en) → 1234.5.
  - `'comma-decimal ambiguity reads 1.234 as a JS number'`: `'1.234'` (de) → 1.234.
  - `'empty number text is null'` and `'non-numbers are invalid'` (`'abc'` → `{ ok: false }`).
  - `'dates keep the source type'`: source `Date` → `Date`; source string → `'2026-01-02'`; `'02/01/2026'` → invalid.
  - `'checkbox text parses yes/no/1/0/true/false in any case'` (and `'maybe'` is invalid).
  - `'select matches label first, then value as text'`.
  - `'valueParser overrides the built-in parsing'`.
  - `'editorText writes numbers with the locale decimal and no grouping'`: 1234.5 in de → `'1234,5'`.
  - `'valuesEqual compares dates by time'`.
- [ ] **Step 2: Run them and see them fail:**
  `pnpm --filter @normanaranez/react-gridwise exec vitest run tests/unit/editParse.test.ts`. Expected: FAIL
  (module missing).
- [ ] **Step 3: Implement `parse.ts`** with the number rule from the spec (the JS-number regex first, then the locale
  form).
- [ ] **Step 4: Run the tests. Expected: PASS.**
- [ ] **Step 5: Full suites. Commit** `feat(editing): parse edited and pasted text per editor type`.

### Task 3: Edit overlay and accessor wrapping

**Files:**
- Create: `packages/datagrid/src/features/editing/overlay.ts`
- Modify: `packages/datagrid/src/core/columns.ts` (`prepareColumnDefs(defs, overlay?)`)
- Modify: `packages/datagrid/src/core/useDataGrid.ts` (create the store; pass it to `prepareColumnDefs`; include
  `overlay.version` in the memo that feeds `table` `data`, through a shallow array copy, only when the version
  changed)
- Test: `packages/datagrid/tests/unit/editOverlay.test.ts`, `packages/datagrid/tests/components/CellEditing.test.tsx`
  (created here)

**Interfaces:**
- Produces:
  - `createOverlayStore(): OverlayStore`, with:
    - `get(rowId, colId): OverlayEntry | undefined`
    - `set(rowId, colId, entry: { value; base; status: 'saving' | 'saved'; token: number }): void`
    - `delete(rowId, colId, token?)`: with a token, deletes only if the entry's token matches.
    - `prune(liveIds: Set<string>)`
    - `version: number`
    - `subscribe(fn): () => void`
  - **The wrapper** in `prepareColumnDefs`, for leaf columns whose `meta.editable` is set:
    `accessorFn: (row, index) => { const id = idOf(row, index); const e = store.get(id, colId); const src = read(row, index); return e && valuesEqual(src, e.base) ? e.value : src; }`.
    - `idOf` is the same id function `useDataGrid` gives TanStack (tree `idOf`, then `getRowId`), passed in.
    - The wrapper keeps the original `accessorKey`-derived column id: set `id` explicitly when wrapping an
      `accessorKey` column.
  - Stale entries (source ≠ base) are pruned in an effect after data changes, never during render.

- [ ] **Step 1: Write the failing tests**
  - Unit:
    - `'delete with a stale token keeps the newer entry'`.
    - `'prune drops entries for rows that no longer exist'`.
  - Component (`CellEditing.test.tsx`). Drive the overlay through `grid.editing.commit` in a headless harness
    (`renderHook(() => useDataGrid(...))`), since the UI arrives in Task 5:
    - `'a committed value shows in the row model, sorting and export values'`.
    - `'when data catches up the overlay entry is dropped and the source value shows'`.
    - `'an unrelated update to the row keeps the edited value'` (Review Focus 2).
    - `'columns without editable are not wrapped'` (`table.getColumn('x').columnDef.accessorFn` is not the wrapper;
      check through a marker symbol on the wrapper).
- [ ] **Step 2: Run and see them fail.** Expected: FAIL (`grid.editing` undefined; module missing).
- [ ] **Step 3: Implement the overlay, the wrapping and a minimal `grid.editing.commit` path**, enough for these tests
  (full API in Task 4).
- [ ] **Step 4: Run. PASS. Run `size`, and record headless and all-features numbers in the ledger.**
- [ ] **Step 5: Full suites. Commit** `feat(editing): show edited values through an overlay on editable columns`.

### Task 4: Editing state and the save path (`GridEditingApi`)

**Files:**
- Create: `packages/datagrid/src/features/editing/useCellEditing.ts`
- Modify: `packages/datagrid/src/core/useDataGrid.ts` (return `editing`; add it to `DataGridInstance`)
- Test: `packages/datagrid/tests/components/CellEditing.test.tsx` (headless harness)

**Interfaces:**
- Consumes: `OverlayStore` (Task 3), `parseEditValue`, `valuesEqual`, `emptyValue` (Task 2).
- Produces:
  - `useCellEditing<TData>(args: { table; store: OverlayStore; columnInfo; getRow(id): GridRow<TData> | undefined; isGroupRow; options: { onCellEdit?; onCellsEdit?; editMode? }; locale; announce(text: string): void }): GridEditingApi<TData> & { applyBatch(edits: CellEditParams<TData>[], history: boolean): Promise<void> }`.
  - **`isEditable(row, colId)`** is false for:
    - system columns
    - `TREE_COLUMN_ID` when its row is auto-created
    - group rows (`isGroupRow`)
    - server nodes
    - columns without `editable`
    - and when `editable(row.original)` returns false.
  - **`applyBatch`** writes overlay entries with a fresh token, calls `onCellsEdit` for batches of more than one (or
    any non-`'editor'` source) when given, else `onCellEdit` per cell, then settles per the spec:
    - whole batch with `onCellsEdit`
    - per cell without it
    - late or superseded tokens ignored
    - errors stored per cell
  - **The undo hook:** `applyBatch` takes an `onSettled(savedEdits)` callback that Task 6 uses to finalise history.
- **Announcements:** `announce` is a no-op in headless unless the caller supplies one; `DataGrid` passes its live
  region in Task 5.

- [ ] **Step 1: Write the failing tests** (hold Promises with deferreds; resolve them out of order):
  - `'commit calls onCellEdit with source "editor" and old and new values'`.
  - `'committing an unchanged value calls nothing'`.
  - `'validate blocks the commit and keeps the draft and error'`.
  - `'a pending save is "saving", then "saved" when it resolves'`.
  - `'a rejected save reverts and stores the Error message as the cell error'`.
  - `'a rejection without a message uses editSaveFailed'`.
  - `'a late rejection of a superseded save does not revert the newer value'` (Review Focus 1).
  - `'onCellsEdit receives batches; without it each cell settles on its own'`.
  - `'group rows, auto tree parents and system columns are never editable'`.
  - `'editable(row) receives the source row'`.
- [ ] **Step 2: Run and see them fail.** Expected: FAIL.
- [ ] **Step 3: Implement.** Keep the drafts and the active cell in `useState`, and the errors in a Map in state
  (replaced on change).
- [ ] **Step 4: Run 3 times. PASS every time.**
- [ ] **Step 5: Full suites. Commit** `feat(editing): add the editing state and async save path`.

### Task 5: Editors, keyboard and cell UI (cell mode)

**Files:**
- Create: `packages/datagrid/src/features/editing/CellEditor.tsx` (built-in editors and the custom-editor host)
- Create: `packages/datagrid/src/components/Announcer.tsx` (sr-only `role="status"` `aria-live="polite"`; an
  `announce(text)` that clears then sets, so repeats are read again)
- Modify:
  - `components/Body/Cell.tsx`: new props `editing: boolean`, `editStatus`, `editError`; render the editor or the
    error/saving state.
  - `components/Body/Row.tsx`: computes those props with O(1) lookups.
  - `DataGrid.tsx`: Enter/F2/Backspace/typing/double-click start; Space/Enter on checkbox columns; pass `announce`;
    ref `startEditing`/`stopEditing`.
  - `features/hotkeys/useGridHotkeys.ts`: add `F2` and `Backspace` as fixed keys → `NavigationKey` `'edit'` and
    `'editEmpty'`.
  - `components/GridContext.tsx`.
- Test: `packages/datagrid/tests/components/CellEditing.test.tsx` (now rendering `<DataGrid>`)

**Interfaces:**
- Consumes: `GridEditingApi` (Task 4), `editorText`/`resolveEditor` (Task 2).
- **Editor DOM:**
  - The editor fills the cell. It carries the class `dg-editor` plus `classNames.editor`, and
    `aria-label={locale.editCell(label)}`.
  - With an error it has `aria-invalid` and `aria-describedby` pointing to an error element (`id` from `useId`), and
    the error text is visible.
- **Gridcell state:**
  - While saving: `aria-busy="true"` and `data-edit-status="saving"`.
  - On error: `aria-invalid="true"` and `data-edit-error`, plus a `role="img"` ⚠ whose `aria-label` is the message.
- **Typing to start:** a `keydown` handler on the body (not a hotkey) starts editing on printable keys
  (`key.length === 1`, no Ctrl/Meta/Alt) when the focused cell is editable. It calls `preventDefault` so the character
  isn't typed twice, and passes `initialText`. It runs before hotkeys: register it in capture phase on `scrollRef`.
- **Keys inside editors** are handled by the editor:
  - Enter / Shift+Enter → `commit('down' | 'up')`
  - Tab / Shift+Tab → `commit('next' | 'previous')`, with `preventDefault`
  - Escape → `stop({ cancel: true })`
  - blur to outside the cell → `commit('none')`
  - The select editor commits on change; date and number commit on Enter or blur.
- **Moving after a commit:** the move happens after commit and refocuses the grid cell, and Tab reopens the editor on
  the next editable cell.
  - "Next editable cell" walks `navColumns`, then the following rows (`rows` index), skipping cells that aren't
    editable. At the end of the grid it stays put.

- [ ] **Step 1: Write the failing tests** (focus cells with mouseDown/mouseUp, assert focus in `waitFor`; see the
  CLAUDE.md jsdom notes):
  - `'Enter opens a text editor named "Edit Name" with the current value'`.
  - `'F2 and double-click open the editor; non-editable cells ignore them'`.
  - `'typing a character opens the editor with that character'`.
  - `'Backspace opens the editor empty'`.
  - `'Enter commits and moves down; Shift+Enter moves up'`.
  - `'Tab commits and opens the next editable cell, wrapping to the next row'`.
  - `'Escape cancels and keeps the old value'`.
  - `'blur commits'`.
  - `'the number editor shows the locale decimal and rejects text with editInvalid'`.
  - `'the date editor keeps Date values as Date'`.
  - `'the select editor commits the chosen option value'`.
  - `'Space and click toggle a checkbox cell; Space elsewhere still toggles row selection'`.
  - `'a custom editor gets CellEditorProps and can commit with a move'`.
  - `'a validation error shows under the editor, is linked by aria-describedby and announced'`.
  - `'a saving cell is aria-busy and a failed save shows the error icon and announces it'`.
  - `'Escape on a cell with a save error clears the error'`.
  - `'Enter on a group row still toggles the group'`.
  - `'a grid without editable columns renders no editor, announcer or edit attributes'`.
  - `'ref.startEditing and ref.stopEditing({ cancel: true }) open and discard an editor'`.
- [ ] **Step 2: Run and see them fail.** Expected: FAIL.
- [ ] **Step 3: Implement.** Style the editors with tokens only:
  - `border-dg-accent` for the focus ring
  - `text-dg-danger` for errors
  - a 2px `dg-accent` inset bar for saving
- [ ] **Step 4: Run 3 times. PASS.**
- [ ] **Step 5: Full suites, including e2e (the visual snapshots must not change: nothing is editable in them).
  Commit** `feat(editing): add the cell editors and editing keyboard`.

### Task 6: One undo/redo timeline for layout changes and edits

**Files:**
- Modify: `packages/datagrid/src/features/persistence/useGridConfig.ts`: each history entry gets `seq` from a shared
  counter. Expose `peekUndoSeq()` and `peekRedoSeq()`. `GridConfig` and `CONFIG_VERSION` don't change.
- Create: `packages/datagrid/src/features/editing/editHistory.ts`
- Modify: `useCellEditing.ts`, `useDataGrid.ts`: `grid.undo()` and `grid.redo()` pick the larger seq. `DataGrid`'s
  hotkeys and ref use them.
- Test: `packages/datagrid/tests/components/EditUndo.test.tsx`

**Interfaces:**
- Produces:
  - `createSeq(): () => number`: shared, created in `useDataGrid` and passed to both histories.
  - `EditHistoryEntry = { id: number; seq: number; edits: { rowId; columnId; oldValue; newValue }[] }`.
  - `editHistory.push / undo / redo / removeById / keepOnly(id, rowCellKeys)`.
- **Rules from the spec:**
  - A failed original save removes its entry by id.
  - Per-cell partial failures trim the entry.
  - Undo applies `oldValue`s as a batch with `source: 'undo'`; if that save fails, the entry goes back on the undo
    stack.
  - A new edit clears redo.
  - The limit is the same `historyLimit` as config history.

- [ ] **Step 1: Write the failing tests:**
  - `'Mod+Z undoes an edit through onCellEdit with source "undo"'`.
  - `'redo re-applies it with source "redo"'`.
  - `'undo alternates correctly between an edit and a column resize'` (Review Focus 5).
  - `'a failed save leaves no undo step'`.
  - `'a batch with one failed cell undoes only the cells that saved'`.
  - `'a failed undo save puts the step back'`.
  - `'a new edit clears redo'`.
- [ ] **Step 2: Fail. Step 3: Implement. Step 4: Pass, run 3 times.**
- [ ] **Step 5: Full suites. Commit** `feat(editing): undo and redo edits on the grid's timeline`.

### Task 7: Paste and clear

**Files:**
- Create: `packages/datagrid/src/features/editing/pastePlan.ts` (pure)
- Modify: `useCellEditing.ts` (`paste(text)`, `clear()`); `DataGrid.tsx`:
  - a native `paste` listener on `scrollRef`, ignored when the target is an input or when `bindings.paste` is
    disabled
  - the `clearCells` action
  - Backspace with more than one cell selected → clear
  - the dev warning when `paste` is bound to anything other than `Mod+V` or `null`
- Test: `packages/datagrid/tests/unit/pastePlan.test.ts`, `packages/datagrid/tests/components/PasteClear.test.tsx`

**Interfaces:**
- Produces: `planPaste(args: { matrix: string[][]; bounds: CellSelectionBounds | null; focused: { rowIndex; columnIndex } | null; rowCount; columnCount }): { cells: { rowIndex: number; columnIndex: number; text: string }[] }`.
  - 1×1 + range → fill.
  - Otherwise start at the top-left and clip.
  - Indexes are into `table.getRowModel().rows` and the range column indexes (same as copy).
- The caller resolves each cell to a row and column, skips non-editable cells (group, server, auto-parent rows count as
  skipped), parses and validates, then calls `applyBatch(…, source 'paste')` and announces `pasteSkipped` when any
  were skipped.
- `clear()` builds edits to `emptyValue(editor)` for the range (or the focused cell), skipping non-editable cells, as
  one batch (`'clear'`), and announces `cellsCleared(n)`.

- [ ] **Step 1: Write the failing tests:**
  - Unit:
    - `'a single value fills the selected range'`.
    - `'a matrix pastes from the top-left and clips at the edges'`.
    - `'with no range it starts at the focused cell'`.
  - Component (fire a `paste` event with `clipboardData.getData('text/plain')`):
    - `'paste writes parsed values as one batch with source "paste"'`.
    - `'invalid and non-editable targets are skipped and the count is announced'`.
    - `'paste skips group rows and never writes into collapsed groups'` (Review Focus 4).
    - `'pasting into an open editor uses the input, not the grid'`.
    - `'hotkeys.bindings.paste = null turns paste off'`.
    - `'Delete clears the range as one batch and announces it'`.
    - `'Backspace clears a multi-cell range but opens the editor on a single cell'`.
    - `'paste and clear are one undo step each'`.
- [ ] **Step 2: Fail. Step 3: Implement. Step 4: Pass, run 3 times.**
- [ ] **Step 5: Full suites. Commit** `feat(editing): paste ranges and clear cells`.

### Task 8: Row editing (`editMode="row"`)

**Files:**
- Modify:
  - `useCellEditing.ts`: `activeRowId`, drafts for every editable cell of the row, row commit as one batch
    (`'row'`) with changed cells only, validation of all changed cells with focus on the first invalid one.
  - `CellEditor.tsx` and `Cell.tsx`: row-mode Tab stays inside the row; Enter commits the row and moves down.
  - `DataGrid.tsx`: focus moving to another row commits; `stopEditing()`.
- Test: `packages/datagrid/tests/components/RowEditing.test.tsx`

- [ ] **Step 1: Write the failing tests:**
  - `'starting an edit opens editors on every editable cell of the row'`.
  - `'Tab moves between the row's editors without saving and stops at the ends'`.
  - `'Enter saves changed cells as one batch with source "row" and moves down'`.
  - `'Escape discards every draft in the row'`.
  - `'an invalid cell keeps the row open and focuses the first invalid editor'`.
  - `'moving focus to another row saves the row'`.
  - `'a checkbox toggles inside the draft and saves with the row'`.
  - `'a saved row is one undo step'`.
- [ ] **Step 2: Fail. Step 3: Implement. Step 4: Pass, run 3 times.**
- [ ] **Step 5: Full suites. Commit** `feat(editing): add row editing mode`.

### Task 9: Data modes and browser-only behaviour

**Files:**
- Test: `packages/datagrid/tests/components/EditingDataModes.test.tsx`; `e2e/editing.spec.ts`
- Modify: only what the tests show is broken (for example pruning on `fetchPage` pages, tree auto-parents, grouped
  focus following the row id).

- [ ] **Step 1: Write the failing tests:**
  - Component:
    - `'fetchPage rows edit in place and keep their position until refresh'`.
    - `'refresh drops entries whose source changed'`.
    - `'tree data rows are editable and auto-created parents are not; parent aggregates update'`.
    - `'editing the grouped-by column moves the row to its new group and focus follows it'`.
    - `'a row filtered out after a commit moves focus to the nearest row'`.
    - `'a row that disappears while editing cancels the edit'`.
  - e2e (`/advanced/cell-editing` examples, which exist after Task 10; until then a test page under
    `apps/docs/src/examples/`):
    - `'keyboard editing flow with real focus: type, Tab, Enter, Escape'`.
    - `'a draft survives scrolling the editing cell out of view and back'` (Review Focus 3).
    - `'pasting tab-separated text from the clipboard fills the range'` (grant `clipboard-read` and
      `clipboard-write`; write with `navigator.clipboard.writeText`, then press Mod+V).
    - `'row editing saves with Enter'`.
- [ ] **Step 2: Run; see the failures.** Some may already pass: say which, and keep them as regression tests.
- [ ] **Step 3: Fix what fails. Step 4: Pass; run the e2e spec with `--repeat-each=3`.**
- [ ] **Step 5: Full suites. Commit** `test(editing): cover data modes and browser editing flows`.

### Task 10: Docs, examples, site, README, budgets and changeset

**Files:**
- Modify:
  - `apps/docs/src/pages/advanced/cell-editing.mdx`: full page, sections as listed in the spec.
  - The keyboard reference page (find it with `grep -rl "Keyboard" apps/docs/src/pages`).
  - `packages/datagrid/src/components/Overlay/ShortcutsDialog.tsx`: when the grid has an editable column, list the
    fixed editing keys (Enter/F2 edit, Escape cancel, Tab next cell) from the `shortcutLabels` entries added in
    Task 1 (`edit`, `cancelEdit`, `nextCell`). `clearCells` already appears through its binding.
  - `apps/docs/src/components/landing/Comparison.tsx`: Cell editing for GridWise becomes `yes`.
  - `README.md`: feature line and Phase 2 line, per the spec.
  - `packages/datagrid/.size-limit.json`: measured bump only.
  - `e2e/a11y.spec.ts`: add `/advanced/cell-editing`, with a scan after opening an editor and after showing an error.
- Create: `apps/docs/src/examples/CellEditing.tsx`, `SpreadsheetEditing.tsx`, `RowEditing.tsx`, `CustomEditor.tsx`
  (fake async save in `mockApi.ts`, failing for one documented value, e.g. a negative price, so the error is
  demonstrable).
- Create: `.changeset/cell-editing.md` (`minor`). Call out the `CellEditorProps.onCommit(move?)` change and the budget
  bump.
- Re-shoot `.github/assets/compare-{light,dark}.png` with the screenshot approach from the README refresh: a temporary
  Docker Playwright spec, deleted after.
- Add a CLAUDE.md Lessons learned line for anything surprising.

- [ ] **Step 1: Write the failing e2e first:**
  - `'the cell editing page has no axe violations with an editor open and with an error'`.
  - `'the comparison table shows cell editing as included'`.
  - Run them. Expected: FAIL (the page is a placeholder; the table says Not yet).
- [ ] **Step 2: Write the docs, the examples and the site changes. Run `pnpm build`, which regenerates `api.json`.**
- [ ] **Step 3: `size`; set the budgets from the measurement (rule in Global Constraints).**
- [ ] **Step 4: The definition of done:**
  `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm --filter @normanaranez/react-gridwise size`, plus
  the full `pnpm test:e2e:docker`. All green, with the output read.
- [ ] **Step 5: Commit** `docs(editing): document cell editing with live examples`.

### After Task 10

- Whole-branch review by a fresh reviewer: package, this plan, the spec, the Review Focus list and the ledger
  rulings. Fix the Critical and Important findings with a failing test each, and re-run the full suites.
- Report to the user: rulings, deferred minors, final sizes. Push, PR and release only when asked.
