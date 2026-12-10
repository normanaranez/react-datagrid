# @normanaranez/react-datagrid

## 0.1.2

### Patch Changes

- [`59ac2c1`](https://github.com/normanaranez/react-datagrid/commit/59ac2c1ec6a7d57810e4c1d932e4a384ec95e46f) Thanks [@normanaranez](https://github.com/normanaranez)! - Trim the npm keywords to 14 focused terms. The README describes the full feature list.

## 0.1.1

### Patch Changes

- [`4d24113`](https://github.com/normanaranez/react-datagrid/commit/4d2411370ac3d31e5321b691ef3514c5426ef501) Thanks [@normanaranez](https://github.com/normanaranez)! - - Tree data: the footer counted visible rows against data rows ("19 of 11 rows"); it now counts the filtered tree against the whole tree.
  - README: link to the documentation site, screenshots of the live demo and styled grids, and links that work on npm.
  - Package keywords for npm search.

## 0.1.0

_2026-12-10_

First release: a React data grid built on TanStack Table, TanStack Virtual and Tailwind CSS.

### Data

- Client-side `data`, server-side infinite loading with `fetchPage` (cursor or offset), or an external loader through `dataSource`. A React Query adapter ships at `@normanaranez/react-datagrid/react-query`.
- Row and column virtualization, with optional dynamic row heights.
- **Tree data:** hierarchical rows from `getDataPath`, `getChildren` or `getParentId`.
  - Parent rows missing from the data are created automatically.
  - `meta.aggregation` shows totals on parent rows.
  - Filtering keeps the ancestors of matching rows, and selecting a parent selects all its descendants.
  - The grid uses `treegrid` roles and supports arrow-key navigation.
  - The ref has `expandAll()` and `collapseAll()`.
- CSV and Excel export of selected, loaded or all rows. Grouped headers become merged cells in Excel.

### Columns

- Grouped headers. Drag and drop respects the hierarchy: children move among their siblings, and a group moves as one unit.
- Resize and autosize, pin left or right, show and hide, cell and header alignment, and a columns sidebar.

### Finding and selecting rows

- Multi-column sorting, on the client or the server.
- Text, number, date and set filters, floating filters, quick search and filter chips.
- Single or multiple row selection with checkboxes, including select-all across server pages.
- Excel-style cell ranges, with copy as TSV.

### Fitting in

- Saving and restoring layouts:
  - column layout, sort and filters are saved through a storage adapter (localStorage by default);
  - undo and redo;
  - saved views;
  - versioned config with migrations.
- Look:
  - theming with CSS-variable tokens;
  - five presets: Material, Ant Design, Bootstrap, Chakra and shadcn/ui;
  - light and dark mode, and three densities.
- Language and keyboard:
  - i18n and RTL;
  - configurable hotkeys;
  - full keyboard navigation and ARIA grid roles.
- A headless entry point, `@normanaranez/react-datagrid/headless`.

### Defaults to know about

- The columns sidebar is enabled by default (`sidebar.enabled: true`).
- Number columns sort ascending on the first click.
- In CSV export, cells that start with `=`, `+`, `-` or `@` get a leading `'`, so spreadsheets don't run them as formulas.
