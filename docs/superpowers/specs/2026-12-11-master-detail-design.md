# Master-Detail — design

Status: approved by the user on 2026-12-11 ("apply what you think is good").

## Intent

Finish the Phase 2 master-detail feature so the docs page stops saying "being built" and the home-page comparison can say
GridWise includes it. The user handed the design to the builder ("do what is best for master detail"). Typical panels:
a few read-only fields, a nested grid of related records (a customer's orders), or a small form. The design has to
work for all three.

## What exists today (undocumented, untested)

- `renderDetail(row)` adds a pinned 40 px expand column (`__expand`) with a chevron button, and renders the panel inside
  the row element under its cells. The virtualizer measures the row, so the panel's height counts.
- The panel is sticky to the visible width (it doesn't scroll sideways with wide grids). Its height is `detailHeight`
  (`'auto'` or a number, which scrolls inside).
- `expandMode: 'single' | 'multiple'`, and the existing `toggleExpand` hotkey toggles the focused row.
- Grouping is off with `renderDetail`; tree data wins over it.
- The panel stops click, mouse-down and key-down propagation, so the grid's shortcuts don't fire inside it.

## Goals

- Every row can open a panel that holds anything, including another `<DataGrid>`, and works with mouse, keyboard and
  screen readers.
- Rows that have nothing to show don't get an arrow.
- Apps can open and close panels from code, and learn when the user does (to load data lazily or track it).
- Works the same with client `data`, `fetchPage` and `dataSource`, with virtualization, pinned columns, RTL, selection
  and cell editing.

## Non-goals

- Exporting or copying panel content (exports stay row data). The docs say so.
- Saving which panels are open in the grid's config, views or persistence.
- Detail panels on group rows, or combined with tree data.

## Anti-goals

- A panel that steals the grid's keys, or grid keys that fire while typing in a panel's form.
- Opening "Expand all" on a server grid downloading every panel's data at once. Panels render only while on screen,
  because the virtualizer unmounts rows that are off screen. Docs tell apps to fetch inside the panel component.

## Approaches

| Approach | Trade-off | |
| --- | --- | --- |
| **A. Panel inside the row element** (today) | The virtualizer already measures it; no new row type. A very tall panel is one big virtual item. | **Picked** |
| B. Panels as separate virtual items after their row | Finer virtualization for huge panels, but every index-based feature (range selection, keyboard nav, aria-rowindex, copy) would have to skip panel items | Rejected |

Why A: it's built and measured, and it keeps a panel out of every row-index code path. Tall panels use
`detailHeight` and scroll inside.

## Public API (needs approval)

Existing props get JSDoc (so the docs props tables fill in), and three things are new:

```ts
interface DataGridProps<TData> {
  /** Renders a panel under a row when it's expanded. Adds an expand column. Off with `treeData`; turns off row grouping. */
  renderDetail?: (row: GridRow<TData>) => ReactNode;
  /** Which rows have a panel (others get no arrow and can't expand). Default: every row. */
  hasDetail?: (row: TData) => boolean;                                   // NEW
  /** Panel height: 'auto' fits the content; a number fixes it and scrolls inside. @default 'auto' */
  detailHeight?: 'auto' | number;
  /** 'single' keeps at most one panel open. @default 'multiple' */
  expandMode?: 'single' | 'multiple';
  /** Called when a panel opens or closes, by the user or from code. */
  onDetailToggle?: (row: TData, expanded: boolean) => void;               // NEW
}

interface DataGridRef<TData> {
  /** Opens or closes a row's panel (respects `hasDetail` and `expandMode`). */
  setDetailExpanded: (rowId: string, expanded: boolean) => void;          // NEW
  /** Now also opens every panel with master-detail ('multiple' mode only; does nothing in 'single'). */
  expandAll: () => void;                                                  // CHANGED (was tree data only)
  /** Now also closes every panel with master-detail. */
  collapseAll: () => void;                                                // CHANGED
}

// Locale
detailPanel: (rowNumber: number) => string;  // "Details for row 3" — the panel's accessible name  // NEW
```

Usage:

```tsx
<DataGrid
  columns={customerColumns}
  data={customers}
  getRowId={(c) => c.id}
  hasDetail={(c) => c.orderCount > 0}
  renderDetail={(row) => <Orders customerId={row.original.id} />}
  onDetailToggle={(c, open) => open && prefetchOrders(c.id)}
/>
```

## Behaviour

- **Opening:** the arrow button, the `toggleExpand` hotkey on any cell of the row, or the ref. Rows where `hasDetail`
  is false render an empty expand cell, aren't `aria-expanded`, and ignore all three.
- **Keyboard into and out of a panel:** the grid keeps one tab stop (the focused cell). Its panel's controls come next
  in Tab order, so Tab from a cell of an expanded row goes into that row's panel. Escape inside a panel (when nothing
  inside handled it) puts focus back on the row's cell it came from, or its first cell. Grid shortcuts never fire
  inside a panel; a nested grid's keys stay in the nested grid.
- **Screen readers:** the panel is `role="region"` named with `detailPanel(rowNumber)` (aria-rowindex), and the row has
  `aria-expanded`.
- **Data changes:** expansion is kept by row id, so sorting, filtering and refetching keep panels open on the same
  rows. A row that disappears loses its panel. New data never collapses panels (`autoResetExpanded` is already off).
- **Single mode:** opening one closes the other; `onDetailToggle` fires for both.
- **Server data:** works with `fetchPage` and `dataSource`; the panel mounts only while its row is rendered.
- **Selection, editing, pinning, RTL:** the expand column is pinned to the start like the checkbox column. Clicks inside
  a panel never select the row or start an edit.

## Docs, site and release

- `/advanced/master-detail`: full page with three examples: `MasterDetail` (fields + a nested orders grid with a fake
  async load), `MasterDetailForm` (a small edit form in the panel), `MasterDetailSingle` (`expandMode="single"`,
  `hasDetail`).
- Home comparison: Master-detail rows → yes. README feature line; the Phase 2 line goes (nothing left in progress).
  Re-shoot the compare images.
- a11y page list gets `/advanced/master-detail`. Minor changeset. Budgets re-measured.

## Testing

- Component: arrow and keyboard toggle; `hasDetail`; `expandMode='single'`; `onDetailToggle` arguments; ref
  `setDetailExpanded`/`expandAll`/`collapseAll`; panel name; keys inside a panel don't reach grid shortcuts; Escape
  returns focus; panels survive sorting/filtering; a removed row's panel goes; works with `fetchPage`.
- e2e: real Tab into a panel and Escape back; a nested grid's keyboard works on its own; scrolling a tall panel and
  the virtualized rows below it stay in place; axe with a panel open.

## Left to the builder

- Styling of the empty expand cell and panel spacing; exact copy of the docs.
