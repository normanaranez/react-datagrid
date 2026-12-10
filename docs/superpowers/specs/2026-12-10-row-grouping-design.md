# Row Grouping & Aggregation: design

_2026-12-10. Phase 2, spec section 23._

## Intent

Finish row grouping so it is the strongest part of the grid, not a checkbox feature. A developer should be able to
group a client grid in one line, and group a server grid of millions of rows without loading them, with totals
computed by the server. The comparison point is AG Grid's row grouping and server-side row model, which most
open-source grids don't match.

## Goals

From the spec:

- Group by one or more columns: drag a header into the "group by" zone, use the header menu, or the columns sidebar.
- Group rows show the group value, row count, and expand/collapse. Expand all / collapse all.
- `meta.aggregation` (`sum | avg | min | max | count | custom fn`) in group rows and an optional pinned footer row.
- Client: `getGroupedRowModel` + `getExpandedRowModel`. Server: `grouping` goes to the server and group children
  load lazily.
- `grouping` is stored in `GridConfig`. Works with virtualization and selection: selecting a group selects its children.

Where we go further than other grids:

1. **Nested lazy loading.** On the server, each opened group pages its own children with the same infinite-scroll
   behaviour as the top level (threshold, AbortSignal, no duplicate requests). Ten thousand groups with a million
   rows stay fast because only opened groups and visible pages are fetched.
2. **Server aggregates.** `fetchGroups` can return per-group aggregates; group rows show them without loading rows.
3. **Tri-state group selection** on the client, reusing the tree-data logic: a group checkbox is checked, mixed or
   unchecked from its rows.
4. **Tree-grade accessibility**: group rows are `treegrid` rows with `aria-level` and `aria-expanded`; `←`/`→`
   collapse/expand, `←` on a row moves to its group, `Alt+Enter` toggles. Same keys as tree data.
5. **`groupDefaultExpanded`** like tree data's `defaultExpanded` (0, n levels, or -1 for all), applied once per
   newly seen group so user collapses stick, including for groups loaded later from the server.

## Non-goals

- Pivoting (turning values into columns).
- Grouping together with tree data or master-detail. With `treeData` or `renderDetail`, grouping is turned off and
  the "Group by" UI is hidden (tree data already declares this).
- Server grouping through `dataSource` (the React Query adapter). Server grouping is `fetchPage` + `fetchGroups` only.
- A separate "auto group column" like AG Grid's. Group rows span the row, with the label in the first visible
  column, as the scaffolding does today.

## Anti-goals

- Breaking existing `fetchPage` implementations. The only change to it is an added `groupKeys` field.
- Loading every row of a server grid to group it.
- A group row that can't be reached or operated with the keyboard or a screen reader.

## Approaches considered (server API)

| | Shape | Trade-off |
| --- | --- | --- |
| A | One `fetchPage` that returns either rows or groups depending on `groupKeys` (AG Grid's `getRows`) | One function, but its return type is "rows or groups", easy to get wrong and hard to type |
| **B (chosen)** | `fetchGroups` returns one level of groups; `fetchPage` gets `groupKeys` to fetch the rows inside an opened group | Two functions with one job each, strictly typed; existing `fetchPage` code keeps working |

The user handed this choice to me ("apply the best"); B is my call, for type safety and backward compatibility.

## Public API (approved by the user, 2026-12-10)

```ts
// New props on DataGridProps
fetchGroups?: (params: FetchGroupsParams) => Promise<FetchGroupsResult>;
/** Levels of groups open at first: 0 none (default), n levels, -1 all. */
groupDefaultExpanded?: number;

// New field on the existing FetchPageParams
groupKeys: string[]; // [] at top level / when not grouped; else the path of the opened group

// New types
interface FetchGroupsParams<TCursor = unknown> {
  grouping: string[];     // all grouped column ids, in order
  groupKeys: string[];    // path of the parent group; [] for the top level
  pageParam: TCursor | undefined; // like fetchPage: undefined first, then the previous nextCursor
  pageSize: number;
  sorting: SortItem[];
  columnFilters: FilterItem[];
  globalFilter: string;
  signal: AbortSignal;
}
interface FetchGroupsResult<TCursor = unknown> {
  groups: GroupResult[];
  nextCursor?: TCursor | null; // more groups at this level; omit or null when done
}
interface GroupResult {
  key: string;                          // stable, unique among its siblings; used in groupKeys
  value?: unknown;                      // shown in the group row (formatted by the column); defaults to key
  count: number;                        // rows in the group, shown as "(n)"
  aggregates?: Record<string, unknown>; // column id → value, shown in that column
}
```

The result is an object like `fetchPage`'s, so a level with thousands of groups pages the same way rows do.

Existing props `showGroupPanel` and `showFooterTotals` stay as they are. `GridConfig.grouping` already exists.

## Behaviour

### Client data (`data`)

- Already wired: TanStack grouped + expanded row models, `GroupRow`, `GroupPanel`, `FooterTotals`, header-menu item.
- Add: group checkbox in the selection column, tri-state; toggling selects/deselects every leaf below. "Select all"
  selects leaves only. `getSelectedRows()` returns leaves only (never group rows). Shift-range selection counts
  visible rows.
- Add: `groupDefaultExpanded`.
- Exports and copy include leaf rows only (current behaviour; keep).
- Footer totals: over filtered leaf rows (current; keep).

### Server data (`fetchPage` + `fetchGroups`)

- When `grouping` is empty, nothing changes.
- When grouped and `fetchGroups` is given:
  - The grid calls `fetchGroups({ groupKeys: [] })` for the top level.
  - Opening a group at level `i < grouping.length - 1` calls `fetchGroups({ groupKeys: path })`.
  - Opening a group at the last level calls `fetchPage({ groupKeys: path, pageParam: undefined, ... })`, then later
    pages as the user scrolls near the end of that group's loaded rows (same `threshold`).
  - Each opened group shows skeleton rows while it loads, and an inline error row with Retry if it fails.
  - Changing sorting, filters, quick search or grouping clears the group cache and refetches the top level, keeping
    open the groups whose paths still exist.
  - Group rows show `count` and any `aggregates`; columns without a server aggregate are blank in group rows.
  - Footer totals in server grouping are combined from the top-level groups' `aggregates`, by the column's
    aggregation kind: `sum` and `count` add up, `min`/`max` take the min/max, `avg` is weighted by each group's
    `count`. Custom functions can't be combined, so their footer cell is blank.
  - Selection: a group checkbox selects that group's loaded rows (documented limitation); "select all" keeps its
    existing across-pages behaviour.
- When grouped and `fetchGroups` is **not** given (and with `dataSource`): the grid groups the loaded rows on the
  client, so grouping is never silently a no-op, and logs a one-time dev warning suggesting `fetchGroups`. Today such
  grids show no grouping at all, so this only changes a case that did nothing; acceptable before 1.0.

### Both

- Grouping from the columns sidebar: a "Row groups" drop zone at the top of the sidebar listing grouped columns
  (reorder by drag, remove with ×), and a "Group by" action on each column row.
- Group rows: `role="row"`, `aria-level`, `aria-expanded`; the grid gets `role="treegrid"` while grouped.
- Keyboard: as tree data (see Goals 4). Enter on a group's label cell also toggles.
- Persistence: `grouping` in `GridConfig` (exists). Expanded groups are not persisted.
- Undo/redo covers grouping changes (exists through config history; verify).

## Decisions from the design review (my calls)

- **Group lists are paged** (`FetchGroupsResult.nextCursor`), so a level with many groups loads as you scroll.
- **`groupDefaultExpanded` on the server opens group levels only.** It never opens a last-level group by itself, so
  it never triggers row fetches; those start when the user opens a group. At most 6 group requests run at once.
- **Server footer totals** combine by aggregation kind (see Behaviour).
- **`dataSource` (React Query) with grouping** groups loaded rows on the client, like the no-`fetchGroups` fallback.
- **Selection on the client** covers leaves inside collapsed groups too: `getSelectedRows()` and `onSelectionChange`
  read from the full filtered row model, not only rendered rows.
- **Selection on the server**: a group checkbox is a plain toggle over that group's loaded rows. In "select all across
  pages" mode, unchecking a group excludes its loaded rows. Documented as a limitation.
- **Shift-range over a collapsed group** selects that group's leaves, as clicking the group would.
- **Row ids**: `getRowId` must stay unique across the grid, as today; grouping partitions rows, so a row sits under
  one path. Group rows get ids from their path. After a grouping change, an open group stays open when the same
  column ids lead to it with the same keys.

## Docs and examples

- `apps/docs/src/examples/RowGroupingGrid.tsx`: drag-to-group, aggregations, footer totals, group selection.
- `apps/docs/src/examples/ServerGroupingGrid.tsx`: 100k people from the mock API, two-level grouping, server
  aggregates, lazy group children.
- `apps/docs/src/pages/advanced/row-grouping.mdx`: replace the "being built" callout with the full page.
- Extend `mockApi.ts` with a multi-level `fetchGroups` and `groupKeys` support in its `fetchPage`.

## Testing

- Unit: aggregation edge cases (exists partly), group-selection helpers, server group cache/merging logic.
- Component: client grouping (labels, counts, aggregates, expand/collapse, selection tri-state, default expanded),
  server grouping with a fake API (top level, open group, children paging, refetch on filter change, error + retry).
- E2E: drag a header to the group panel, aggregates visible, group checkbox, keyboard expand/collapse on the
  ServerGroupingGrid example.
- Size budgets must stay within limits (main bundle 115 kB, headless 35 kB).

## Left to the builder

- Internal structure of the server group cache (e.g. a map keyed by `groupKeys.join('\u0000')`).
- How the flat virtual row list is assembled from groups + leaf pages + placeholder rows.
- Locale strings needed for new UI (follow the existing `en.ts` style).
