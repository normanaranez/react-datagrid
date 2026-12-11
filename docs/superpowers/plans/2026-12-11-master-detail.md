# Master-Detail Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Finish master-detail rows: per-row `hasDetail`, `onDetailToggle`, ref `setDetailExpanded` and detail-aware `expandAll`/`collapseAll`, an accessible named panel with keyboard in/out, full tests and docs.

**Architecture:** Keep the panel inside the row element (`DetailRow` rendered by `Row`), measured by the virtualizer. Expansion stays TanStack row expansion keyed by row id; `getRowCanExpand` uses `hasDetail`. All toggling goes through one function so `expandMode` and `onDetailToggle` apply to the button, the hotkey and the ref alike.

**Tech Stack:** React, TanStack Table v9 (expanded state), TanStack Virtual, Vitest + Testing Library, Playwright (Docker).

**Spec:** `docs/superpowers/specs/2026-12-11-master-detail-design.md`

## Global Constraints

- Public API exactly as the spec: `hasDetail?: (row: TData) => boolean`, `onDetailToggle?: (row: TData, expanded: boolean) => void`, ref `setDetailExpanded(rowId, expanded)`, ref `expandAll`/`collapseAll` also cover details ('multiple' only for expandAll), locale `detailPanel: (rowNumber: number) => string` = `Details for row ${n}`.
- Callbacks users write with narrower types use `BivariantFn`.
- Disabled features render nothing extra: without `renderDetail` nothing changes.
- Every UI string in the locale. JSDoc on every prop (docs tables are generated).
- Budgets: raise only by the measured amount, rounded up to the next whole kB, plus 1 kB. Styles ≤ 4 kB.
- Branch `feat/master-detail`; no Claude attribution; commit/push/release only when asked (the user asked for release after "all good" last time; ask again unless told).
- Rule 8: full `pnpm test` and full `pnpm test:e2e:docker` after each task that changes product code.

## Review Focus

1. **Single mode from every entry point:** button, hotkey and ref all close the other panel and fire `onDetailToggle` for both. Task 1 test `'single mode closes the open panel from every entry point'`.
2. **Keys inside a nested grid:** arrow keys and Enter inside a nested `<DataGrid>` move in the nested grid only. Task 3 e2e `'a nested grid in a panel keeps its own keyboard'`.
3. **Escape inside a panel control that uses Escape itself** (an open select, a nested grid's editor): the panel must not steal it. Task 2 test `'Escape already handled inside the panel stays there'`.
4. **Panels and cell editing:** typing in a panel input never starts a cell edit; paste in a panel is the input's. Task 2 test `'typing and pasting in a panel input never edits the grid'`.
5. **Server data:** `fetchPage` rows expand, and refetching keeps them open by id. Task 1 test `'fetchPage rows keep their panel across a refresh'`.

---

### Task 1: API, toggling and data behaviour

**Files:**
- Modify: `packages/datagrid/src/types.ts` (JSDoc for `renderDetail`, `detailHeight`, `expandMode`; new `hasDetail`, `onDetailToggle`; ref `setDetailExpanded`; JSDoc on `expandAll`/`collapseAll`)
- Modify: `packages/datagrid/src/features/i18n/locales/en.ts` (`detailPanel`)
- Modify: `packages/datagrid/src/features/detail/useMasterDetail.tsx` (`setDetail(table, row, expanded, mode, onToggle)` replaces `toggleDetail`; empty cell when `!row.getCanExpand()`)
- Modify: `packages/datagrid/src/core/useDataGrid.ts` (`getRowCanExpand` from `hasDetail`)
- Modify: `packages/datagrid/src/DataGrid.tsx` (hotkey, ref methods)
- Test: `packages/datagrid/tests/components/MasterDetail.test.tsx`

**Interfaces:**
- Produces: `setDetail<TData>(table, row: GridRow<TData>, expanded: boolean, mode: 'single' | 'multiple', onToggle?: (row: TData, expanded: boolean) => void): void` in `useMasterDetail.tsx`.

- [ ] **Step 1: Failing tests** (`MasterDetail.test.tsx`):
  - `'the arrow opens and closes a panel and the row is aria-expanded'`
  - `'rows without a detail get no arrow and ignore the toggle hotkey'` (`hasDetail`)
  - `'single mode closes the open panel from every entry point'` (button, hotkey, ref; `onDetailToggle` calls)
  - `'onDetailToggle receives the source row and the new state'`
  - `'ref setDetailExpanded, expandAll and collapseAll open and close panels'` (expandAll no-op in single mode)
  - `'panels stay open on the same rows when sorting and filtering'`
  - `'a removed row loses its panel'`
  - `'fetchPage rows keep their panel across a refresh'`
  - `'without renderDetail there is no expand column'`
- [ ] **Step 2: Run; FAIL for the missing behaviour.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: PASS ×3; full suites.**

### Task 2: Panel accessibility and keyboard

**Files:**
- Modify: `packages/datagrid/src/features/detail/DetailRow.tsx` (name from `detailPanel(rowNumber)`; Escape → focus the row's last focused cell or first cell unless `defaultPrevented`; keep stopping propagation)
- Modify: `packages/datagrid/src/DataGrid.tsx` if focus needs a helper (reuse `focusCell`)
- Test: `MasterDetail.test.tsx`

- [ ] **Step 1: Failing tests:**
  - `'the panel is a region named "Details for row N"'`
  - `'Escape in a panel returns focus to the row'`
  - `'Escape already handled inside the panel stays there'`
  - `'keys inside a panel never trigger grid shortcuts'`
  - `'typing and pasting in a panel input never edits the grid'` (with an editable column)
  - `'clicking inside a panel does not select the row'`
- [ ] **Step 2–4:** FAIL → implement → PASS ×3; full suites.

### Task 3: Docs, examples, e2e, site, release prep

**Files:**
- Create: `apps/docs/src/examples/MasterDetail.tsx`, `MasterDetailForm.tsx`, `MasterDetailSingle.tsx` (fake async orders in `mockApi.ts`)
- Modify: `apps/docs/src/pages/advanced/master-detail.mdx`, `Comparison.tsx` (yes), `README.md`, `e2e/a11y.spec.ts`, `e2e/landing.spec.ts`, `.size-limit.json` (only if needed), compare images
- Create: `e2e/master-detail.spec.ts`, `.changeset/master-detail.md` (minor)

- [ ] **Step 1: Failing e2e:** `'Tab moves into an open panel and Escape comes back'`, `'a nested grid in a panel keeps its own keyboard'`, `'a tall panel scrolls with its row and rows below stay in place'`, `'the comparison table shows master-detail as included'`, axe on `/advanced/master-detail` with a panel open.
- [ ] **Step 2: Docs + examples + site. `pnpm build`.**
- [ ] **Step 3: Definition of done** incl. full `pnpm test:e2e:docker`; re-shoot compare images.

### After Task 3

Fresh whole-branch reviewer; fix Critical/Important with a failing test each; report rulings and deferred minors.
