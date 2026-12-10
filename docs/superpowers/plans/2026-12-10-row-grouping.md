# Row Grouping & Aggregation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Finish client row grouping (selection, default expansion, keyboard/ARIA, sidebar) and add server-side
grouping with `fetchGroups`, lazily loaded and paged at every level.

**Architecture:** Client grouping keeps TanStack's grouped + expanded row models. Server grouping does what tree
data already does: the grid builds a node tree (group nodes → sub-group nodes or loaded rows → "more" placeholder
nodes) from a per-path cache and feeds it to TanStack through `data` + `getSubRows`, with `manualGrouping: true`.
Virtualization, expansion and `aria-level` then work unchanged; only rendering branches on the node kind.

**Tech Stack:** React 19, TanStack Table v9, TanStack Virtual, react-pacer, dnd-kit, Tailwind v4, Vitest 5 +
Testing Library, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-10-row-grouping-design.md` (approved 2026-12-10).

## Global Constraints

- Public API exactly as approved: `fetchGroups?: (params: FetchGroupsParams) => Promise<FetchGroupsResult>`,
  `groupDefaultExpanded?: number`, `FetchPageParams.groupKeys: string[]`, types `FetchGroupsParams`,
  `FetchGroupsResult`, `GroupResult`. No other public props.
- Existing `fetchPage` code keeps working: `groupKeys` is the only change to it, `[]` when not grouped.
- Grouping is off (UI hidden, `grouping` not applied) when `treeData` or `renderDetail` is set.
- All grouping UI (header menu item, group panel, sidebar section) appears only when `showGroupPanel` is true.
- Server: at most 6 group/leaf requests in flight; `groupDefaultExpanded` never opens a last-level group.
- Size budgets (`packages/datagrid/.size-limit.json`): main ≤ 115 kB, headless ≤ 35 kB, react-query ≤ 4 kB.
- Commits: conventional messages, **no `Co-Authored-By: Claude` or any Claude attribution**.
- Run from repo root: `pnpm typecheck && pnpm lint && pnpm test`; e2e with `pnpm test:e2e:docker` (or
  `LD_LIBRARY_PATH=$HOME/.cache/pw-libs/root/usr/lib/x86_64-linux-gnu pnpm test:e2e`).

## Review Focus

1. Grouping by a column whose value is `null`, `undefined` or `''`: one readable "(Blank)" group, not an empty label (Task 3).
2. Changing the grouping keeps selected rows selected (row ids don't depend on grouping) (Task 2).
3. Server: `fetchGroups` returns no groups or rejects at the top level: the empty state or the error state shows, never endless skeletons (Task 7).
4. Server: filters change several times while group requests are in flight: only the latest responses land (Task 6).
5. Grouping by a hidden column still groups, and the group label uses that column's formatter (Task 3).

---

### Task 1: Public types and `groupKeys` plumbing

**Files:**
- Modify: `packages/datagrid/src/types.ts` (`FetchPageParams` ~line 181, `DataGridProps` near `showGroupPanel` ~line 412)
- Modify: `packages/datagrid/src/features/infinite/useInfiniteRows.ts`
- Modify: `packages/datagrid/src/headless.ts` (re-export the new types)
- Test: `packages/datagrid/tests/unit/useInfiniteRows.test.ts`

**Interfaces:**
- Produces (in `types.ts`):
  ```ts
  export interface GroupResult { key: string; value?: unknown; count: number; aggregates?: Record<string, unknown> }
  export interface FetchGroupsParams<TCursor = unknown> {
    grouping: string[]; groupKeys: string[]; pageParam: TCursor | undefined; pageSize: number;
    sorting: SortItem[]; columnFilters: FilterItem[]; globalFilter: string; signal: AbortSignal;
  }
  export interface FetchGroupsResult<TCursor = unknown> { groups: GroupResult[]; nextCursor?: TCursor | null }
  export type FetchGroups<TCursor = unknown> = (params: FetchGroupsParams<TCursor>) => Promise<FetchGroupsResult<TCursor>>;
  // DataGridProps: fetchGroups?: FetchGroups; groupDefaultExpanded?: number;  (TSDoc as in the spec)
  // FetchPageParams: groupKeys: string[];
  ```
- Produces (in `useInfiniteRows`): new options `enabled?: boolean` (default `true`; when `false` it never
  fetches and reports `status: 'idle'`) and `groupKeys?: string[]` (default `[]`, passed through to `fetchPage`).

- [ ] **Step 1: Write failing tests** in `useInfiniteRows.test.ts`:
  - `passes groupKeys: [] to fetchPage by default` — `expect(fetchPage.mock.calls[0][0].groupKeys).toEqual([])`.
  - `does not fetch when enabled is false` — `expect(fetchPage).not.toHaveBeenCalled()` and `result.current.status === 'idle'`.
- [ ] **Step 2: Run** `pnpm --filter @normanaranez/react-datagrid exec vitest run tests/unit/useInfiniteRows.test.ts` — expect 2 failures.
- [ ] **Step 3: Implement** the types and the two options. Every existing `fetchPage` call site passes `groupKeys`.
- [ ] **Step 4: Run** the same tests and `pnpm typecheck` — all pass.
- [ ] **Step 5: Commit** `feat(grouping): fetchGroups types and groupKeys for fetchPage`.

---

### Task 2: Client group selection

**Files:**
- Create: `packages/datagrid/src/features/grouping/groupSelection.ts`
- Modify: `packages/datagrid/src/core/useDataGrid.ts` (selection block ~lines 480–540, `DataGridInstance`)
- Modify: `packages/datagrid/src/features/selection/useRowSelection.ts` (range selection), `SelectionColumn.tsx`
  (export `Checkbox`; select-all uses `grid.allRowIds`), `packages/datagrid/src/features/grouping/GroupRow.tsx`
  (render the group checkbox in the `SELECT_COLUMN_ID` cell), `packages/datagrid/src/DataGrid.tsx`
  (`ref.selectAll` uses `grid.allRowIds`)
- Test: `packages/datagrid/tests/components/RowGrouping.test.tsx` (new)

**Interfaces:**
- Produces:
  ```ts
  // groupSelection.ts
  export function groupLeafIds<TData extends RowData>(row: GridRow<TData>): string[];
  export function groupCheckState(leafIds: string[], isSelected: (id: string) => boolean): 'checked' | 'mixed' | 'unchecked';
  // DataGridInstance
  allRowIds: string[];          // every selectable data row id: tree → tree.allIds; grouped → filtered leaf ids; else rows ids
  isGroupRow: (row: GridRow<TData>) => boolean;  // Task 2: row.getIsGrouped(); Task 6 extends it
  ```
- `useRowSelection` option `getRowIdAt(i): string | undefined` becomes `getRowIdsAt(i): string[]`; shift-range
  flattens them, so a collapsed group inside a range selects its leaves.
- Client `selectedData` (non-tree) reads `table.getFilteredRowModel().rows`, so leaves in collapsed groups count.
- `selection.toggle(id)` on a group row: `setRows(selectable leaf ids, checkState(id) !== 'checked')`.
  `selection.checkState(id)` on a group row: `groupCheckState(leafIds, isSelected)`.

- [ ] **Step 1: Write failing tests** in `RowGrouping.test.tsx` (fixture: 6 items over 2 departments; props
  `initialConfig={{ grouping: ['dept'] }}`, `showGroupPanel`, `selectionMode="multiple"`, `checkboxSelection`):
  - `group checkbox selects every row in the group, even collapsed` — click the "Sales" group checkbox while
    collapsed → `onSelectionChange` last call's rows have the 3 Sales ids.
  - `group checkbox is mixed when some rows are selected` — expand, untick one Sales row → group checkbox `indeterminate === true`.
  - `select all selects data rows only` — `ref.current.getSelectedRows()` has length 6.
  - `shift-click across a collapsed group selects its rows`.
  - `selection survives a grouping change` — select 2 rows, `setGrouping([])` via the panel's ungroup button → still 2 selected.
- [ ] **Step 2: Run** `pnpm --filter @normanaranez/react-datagrid exec vitest run tests/components/RowGrouping.test.tsx` — expect failures.
- [ ] **Step 3: Implement** as in Interfaces.
- [ ] **Step 4: Run** the new tests plus `tests/unit/selection.test.ts` and `tests/components/TreeData.test.tsx` — all pass.
- [ ] **Step 5: Commit** `feat(grouping): tri-state group selection`.

---

### Task 3: Default expansion, keyboard, ARIA, blank groups, gating

**Files:**
- Modify: `packages/datagrid/src/core/useDataGrid.ts`, `packages/datagrid/src/DataGrid.tsx` (`navigate`, `role`,
  Alt+Enter/Enter handling ~line 456), `packages/datagrid/src/components/Body/Row.tsx` (`aria-level`,
  `aria-expanded`), `packages/datagrid/src/features/grouping/GroupRow.tsx`, `GroupPanel.tsx`,
  `packages/datagrid/src/components/Header/HeaderMenu.tsx`, `packages/datagrid/src/features/i18n/locales/en.ts`
- Test: `packages/datagrid/tests/components/RowGrouping.test.tsx`

**Interfaces:**
- Produces on `DataGridInstance`: `groupingEnabled: boolean` (`!treeData && !renderDetail`), `grouped: boolean`
  (`groupingEnabled && grouping.length > 0`). When `!groupingEnabled`, the table gets `grouping: []`.
- Locale: `groupBlank: '(Blank)'` (new key in `en.ts` and the `GridLocale` interface).
- Default expansion: a `seen` ref of group row ids; when a group row first appears at `depth < levels`
  (`-1` = all) set it expanded. Read group rows from `table.getGroupedRowModel().flatRows`.
- Keyboard on a group row (any column): `→` expands, `←` collapses, `Enter` and `Alt+Enter` toggle. On a leaf
  row in a grouped grid, `←` on the first navigable column moves focus to the parent group row, same column.
- ARIA when `grouped`: grid `role="treegrid"`, every row `aria-level={row.depth + 1}`, group rows `aria-expanded`.

- [ ] **Step 1: Write failing tests:**
  - `groupDefaultExpanded={1} opens the first level only` (two-level grouping).
  - `groupDefaultExpanded={-1} opens every level`.
  - `a group the user collapses stays collapsed when data changes` (rerender with a new row in that group).
  - `grid is a treegrid with aria-level while grouped`.
  - `arrow keys expand and collapse a group; ← on a row focuses its group`.
  - `blank values form one "(Blank)" group` (values `null`, `undefined`, `''`).
  - `grouping by a hidden column still groups and uses its valueFormatter`.
  - `grouping UI is hidden with treeData` — no "Drag a column header here" text, header menu has no "Group by".
  - `undo restores the previous grouping` — group, then `ref.current.undo()` → grouping `[]`.
- [ ] **Step 2: Run** the test file — expect the new tests to fail.
- [ ] **Step 3: Implement.** Blank values: normalise `null`/`undefined`/`''` to one group key in the column's
  `getGroupingValue` (set in `prepareColumnDefs` for grouped columns), label it `locale.groupBlank`.
- [ ] **Step 4: Run** the full library suite `pnpm --filter @normanaranez/react-datagrid test` — all pass.
- [ ] **Step 5: Commit** `feat(grouping): default expansion, keyboard and treegrid semantics`.

---

### Task 4: Row groups in the columns sidebar

**Files:**
- Create: `packages/datagrid/src/components/Sidebar/RowGroupsSection.tsx`
- Modify: `ColumnsSidebar.tsx` (render the section at the top of the Columns tab when `grid.groupingEnabled && grid.options.showGroupPanel`),
  `SidebarTree.tsx` (a "Group by"/"Ungroup" toggle button on leaf rows, same condition), `en.ts`
- Test: `packages/datagrid/tests/components/RowGrouping.test.tsx`

**Interfaces:**
- Locale: `rowGroups: 'Row groups'`, `moveGroupUp: 'Move group up'`, `moveGroupDown: 'Move group down'`.
- The section lists grouped columns in order as chips with move up / move down / remove buttons (buttons, not
  drag: keyboard-accessible and testable; reorder by drag stays in the group panel). Empty: `locale.groupPanelPlaceholder`.

- [ ] **Step 1: Write failing tests:** `sidebar "Group by" adds a grouping`, `remove chip ungroups`,
  `move down swaps the order` (assert `onConfigChange` grouping arrays).
- [ ] **Step 2: Run** — fail.
- [ ] **Step 3: Implement** with `grid.actions.setGrouping`.
- [ ] **Step 4: Run** — pass.
- [ ] **Step 5: Commit** `feat(grouping): row groups section in the columns sidebar`.

---

### Task 5: Server group model (pure)

**Files:**
- Create: `packages/datagrid/src/features/grouping/serverGroups.ts`
- Test: `packages/datagrid/tests/unit/serverGroups.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export type LoadStatus = 'idle' | 'loading' | 'success' | 'error';
  export interface PageState<T> { items: T[]; nextCursor: unknown; hasMore: boolean; status: LoadStatus; error: unknown }
  export interface ServerGroupCache<TData> {
    levels: Map<string, PageState<GroupResult>>; // key: groupPathKey(path of parent), '' = top level
    leaves: Map<string, PageState<TData>>;       // key: groupPathKey(path of a last-level group)
  }
  export type ServerNode =
    | { __dgServer: 'group'; id: string; path: string[]; depth: number; columnId: string; group: GroupResult }
    | { __dgServer: 'more'; id: string; path: string[]; depth: number; target: 'groups' | 'rows'; status: LoadStatus; error: unknown };
  export function groupPathKey(path: string[]): string;                       // join with '\u001f'
  export function groupNodeId(grouping: string[], path: string[]): string;    // `group:${grouping.slice(0, path.length).join(',')}|${groupPathKey(path)}`
  export function isServerNode(value: unknown): value is ServerNode;
  export function emptyCache<TData>(): ServerGroupCache<TData>;
  export function buildServerTree<TData>(
    cache: ServerGroupCache<TData>, grouping: string[], isExpanded: (id: string) => boolean,
  ): { roots: Array<TData | ServerNode>; children: Map<TData | ServerNode, Array<TData | ServerNode>> };
  export function combineAggregates(kind: GridColumnMeta['aggregation'], groups: GroupResult[], columnId: string): unknown;
  ```
- `buildServerTree`: a level/leaf page that is loading, errored, or `hasMore` ends with one `more` node
  (`id: more:${target}:${groupPathKey(path)}`). An expanded group with nothing cached yet gets one `more` node
  with `status: 'idle'` (the hook turns that into a fetch).
- `combineAggregates`: `sum`/`count` add; `min`/`max` min/max; `avg` = Σ(avg·count)/Σcount over groups with a
  number; a function or no kind → `undefined`. Values that aren't finite numbers are skipped.

- [ ] **Step 1: Write failing tests:** ids are stable and include grouping columns; tree for two levels with
  one group expanded; a `more` node after a page with `hasMore`; an idle `more` node for an expanded group with no
  cache; `combineAggregates` for sum, count, min, max, weighted avg (`[{avg 10,count 1},{avg 20,count 3}]` → `17.5`),
  custom fn → `undefined`.
- [ ] **Step 2: Run** `pnpm --filter @normanaranez/react-datagrid exec vitest run tests/unit/serverGroups.test.ts` — fail.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — pass.
- [ ] **Step 5: Commit** `feat(grouping): server group cache and tree model`.

---

### Task 6: `useServerGroups` and wiring into `useDataGrid`

**Files:**
- Create: `packages/datagrid/src/features/grouping/useServerGroups.ts`
- Modify: `packages/datagrid/src/core/useDataGrid.ts` (data block ~lines 200–255, table options ~lines 408–455,
  `getRowId`, `selectedData`, `DataGridInstance`), `packages/datagrid/src/features/grouping/useRowGrouping.ts`
- Test: `packages/datagrid/tests/components/ServerGrouping.test.tsx` (new)

**Interfaces:**
- Consumes: Task 1 types and `useInfiniteRows({ enabled })`; Task 5 model.
- Produces:
  ```ts
  export interface ServerGroupsApi<TData> {
    tree: { roots: Array<TData | ServerNode>; children: Map<TData | ServerNode, Array<TData | ServerNode>> };
    status: InfiniteStatus; error: unknown;        // of the top level
    totalCount: number | undefined;                // Σ top-level group counts once the top level has no more pages
    topGroups: GroupResult[];
    loadedRows: (path?: string[]) => TData[];      // loaded leaves under a path, or all
    loadMore: (node: ServerNode) => void;          // for a 'more' node
    retry: (node?: ServerNode) => void;            // a node, or the top level
  }
  export function useServerGroups<TData>(options: {
    enabled: boolean; fetchGroups: FetchGroups | undefined; fetchPage: FetchPage<TData> | undefined;
    grouping: string[]; query: DataQuery; pageSize: number; defaultExpanded: number;
    expanded: ExpandedState; setExpanded: Dispatch<SetStateAction<ExpandedState>>;
  }): ServerGroupsApi<TData> | null; // null when !enabled
  ```
- In `useDataGrid`: `serverGrouping = grouped && !!fetchGroups && !!fetchPage`. Then `useInfiniteRows` gets
  `enabled: !serverGrouping`; table `data` = `tree.roots`, `getSubRows` = `tree.children.get`, server node ids from
  the node, `manualGrouping: serverGrouping` (so server data without `fetchGroups`, and `dataSource`, group the
  loaded rows on the client). `isGroupRow(row)` also returns true for `'group'` server nodes. Expose
  `serverGroups: ServerGroupsApi<TData> | null` on `DataGridInstance`. When grouped server data has no
  `fetchGroups`, warn once in development (use the same dev guard as the library's existing warnings).
- Behaviour: a request queue with at most 6 in flight; one in-flight request per cache key; a generation
  counter plus `AbortController`s, so a query or grouping change aborts everything and ignores late responses;
  the cache resets but `expanded` is kept, so open groups whose ids still exist reload. Default expansion opens
  groups at `depth < min(levels === -1 ? Infinity : levels, grouping.length - 1)`, once per id.

- [ ] **Step 1: Write failing tests** (fake `fetchGroups`/`fetchPage` with `vi.fn` and resolvable promises):
  - `loads the top level with fetchGroups({ groupKeys: [] })` and renders "Sales (3)".
  - `opening a last-level group calls fetchPage with groupKeys ['Sales']` and renders its rows.
  - `opening an upper-level group calls fetchGroups with its path`.
  - `groupDefaultExpanded={-1} never calls fetchPage` (two-level grouping).
  - `a filter change refetches and keeps open groups open`.
  - `only the latest response lands after rapid filter changes` (resolve the first request last; assert rows).
  - `never more than 6 requests in flight` (10 groups expanded at once via `groupDefaultExpanded`).
  - `server data without fetchGroups groups the loaded rows` and logs one warning.
- [ ] **Step 2: Run** `pnpm --filter @normanaranez/react-datagrid exec vitest run tests/components/ServerGrouping.test.tsx` — fail.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the whole library suite — pass.
- [ ] **Step 5: Commit** `feat(grouping): server-side grouping with lazy, paged levels`.

---

### Task 7: Server group rendering, placeholders, footer, server selection

**Files:**
- Create: `packages/datagrid/src/features/grouping/GroupStatusRow.tsx`
- Modify: `packages/datagrid/src/components/Body/VirtualBody.tsx`, `GroupRow.tsx`, `FooterTotals.tsx`,
  `packages/datagrid/src/core/useDataGrid.ts` (server selection), `en.ts`
- Test: `packages/datagrid/tests/components/ServerGrouping.test.tsx`

**Interfaces:**
- Consumes: `grid.serverGroups`, `isServerNode`, `combineAggregates`, `grid.isGroupRow`.
- `VirtualBody`: `grid.isGroupRow(row)` → `GroupRow`; a `'more'` server node → `GroupStatusRow`.
- `GroupStatusRow`: `loading` → skeleton cells with `aria-busy="true"`; `error` → `locale.groupLoadError` and a
  Retry button (`grid.serverGroups.retry(node)`); `idle` → calls `loadMore(node)` in an effect on mount (it
  mounts only when virtualized into view, which is the "near the end" trigger).
- `GroupRow` for a server node: label value `group.value ?? group.key`, formatted with the column
  `grouping[depth]`'s meta; count `group.count`; column cells show `group.aggregates?.[column.id]` formatted;
  the checkbox toggles that group's loaded rows (`serverGroups.loadedRows(path)`) and is disabled when none are loaded.
- `FooterTotals` with server grouping: `combineAggregates(meta.aggregation, serverGroups.topGroups, column.id)`.
- Server `selectedData`: `serverGroups.loadedRows()` filtered by the selection state; "select all" keeps the
  existing across-pages mode.
- Locale: `groupLoadError: "Couldn't load this group."`.

- [ ] **Step 1: Write failing tests:** `group rows show server aggregates`; `footer combines top-level aggregates`
  (sum and weighted avg); `a failed group shows Retry, which refetches`; `an empty top level shows the empty
  state`; `a failing top level shows the error state with Retry`; `a group list with nextCursor loads the next
  page when its "more" row renders`; `group checkbox selects that group's loaded rows`.
- [ ] **Step 2: Run** — fail.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the whole library suite and `pnpm typecheck` — pass.
- [ ] **Step 5: Commit** `feat(grouping): server group rows, load states and footer totals`.

---

### Task 8: Mock API, examples and docs

**Files:**
- Modify: `apps/docs/src/examples/mockApi.ts` (replace the single-level `fetchGroups`/`createFetchGroupChildren`
  helpers with `mockFetchGroups: FetchGroups<number>` for any `grouping` depth, aggregates for `salary` (sum)
  and `age` (avg); `fetchPeople` honours `grouping` + `groupKeys`)
- Create: `apps/docs/src/examples/RowGroupingGrid.tsx`, `apps/docs/src/examples/ServerGroupingGrid.tsx`
- Modify: `apps/docs/src/pages/advanced/row-grouping.mdx` (full page; remove the "being built" callout),
  `README.md` (feature list: replace the "Phase 2 (in progress)" grouping wording),
  `apps/docs/src/pages/features/sidebar.mdx` (one line on the Row groups section)
- Create: `.changeset/row-grouping.md` (`'@normanaranez/react-datagrid': minor`)

- [ ] **Step 1:** Grep for users of the old helpers (`grep -rn "createFetchGroupChildren\|fetchGroups(" apps`) and update them.
- [ ] **Step 2:** Write `RowGroupingGrid` (client: `people(2000)`, grouping `['department']`,
  `showGroupPanel`, `showFooterTotals`, checkbox selection, `salary` sum and `age` avg) and `ServerGroupingGrid`
  (`fetchPage` + `mockFetchGroups`, initial grouping `['country', 'department']`, `groupDefaultExpanded={1}`).
- [ ] **Step 3:** Write the docs page: client example, server example, the API (`fetchGroups`, `GroupResult`,
  `groupKeys`, `groupDefaultExpanded`), aggregation kinds and how footer totals combine on the server, keyboard
  table, limitations (server group checkbox = loaded rows; no grouping with tree data or master-detail).
- [ ] **Step 4: Run** `pnpm typecheck && pnpm lint && pnpm --filter docs build` — clean.
- [ ] **Step 5: Commit** `docs(grouping): examples, docs page and changeset`.

---

### Task 9: E2E, budgets, final verification

**Files:**
- Create: `e2e/grouping.spec.ts`

- [ ] **Step 1: Write e2e tests** against `/advanced/row-grouping`: drag the Department header onto the group
  panel → group rows with counts; footer shows a salary total; the group checkbox ticks; on the server example,
  `→`/`←` on a focused group row expands/collapses and rows load into it; an axe scan of the page passes (add the
  path to the `pages` list in `e2e/a11y.spec.ts`).
- [ ] **Step 2: Run** `pnpm test:e2e:docker` — all pass (visual baselines unchanged).
- [ ] **Step 3: Run** `pnpm build && pnpm --filter @normanaranez/react-datagrid size` — within budgets.
- [ ] **Step 4: Run** `pnpm typecheck && pnpm lint && pnpm test` — all green.
- [ ] **Step 5: Commit** `test(grouping): e2e coverage`.
