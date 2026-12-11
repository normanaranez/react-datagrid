<p align="center">
  <a href="https://normanaranez.github.io/react-gridwise/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/normanaranez/react-gridwise/master/apps/docs/public/logo_with_name_dark.png">
      <img alt="GridWise" src="https://raw.githubusercontent.com/normanaranez/react-gridwise/master/apps/docs/public/logo_with_name.png" width="420">
    </picture>
  </a>
</p>

# @normanaranez/react-gridwise

[![npm version](https://img.shields.io/npm/v/@normanaranez/react-gridwise)](https://www.npmjs.com/package/@normanaranez/react-gridwise)
[![license: MIT](https://img.shields.io/npm/l/@normanaranez/react-gridwise)](https://github.com/normanaranez/react-gridwise/blob/master/LICENSE)
[![docs](https://img.shields.io/badge/docs-live%20demo-3355ff)](https://normanaranez.github.io/react-gridwise/)
[![Sponsor](https://img.shields.io/badge/Sponsor-♥-ea4aaa?logo=github)](https://github.com/sponsors/normanaranez)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20me%20a%20coffee-☕-FFDD00?logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/normanaranez)

An AG Grid-style data grid for React, built on [TanStack Table](https://tanstack.com/table),
[TanStack Virtual](https://tanstack.com/virtual) and Tailwind CSS. Ships a batteries-included
`<DataGrid>` component and a headless entry point for fully custom UIs.

**Documentation and live demos: <https://normanaranez.github.io/react-gridwise/>**

[Getting started](https://normanaranez.github.io/react-gridwise/getting-started) ·
[Props](https://normanaranez.github.io/react-gridwise/api/props) ·
[Tree data](https://normanaranez.github.io/react-gridwise/features/tree-data) ·
[Theming](https://normanaranez.github.io/react-gridwise/theming) ·
[Playground](https://normanaranez.github.io/react-gridwise/playground)

> **Renamed:** this package was published as `@normanaranez/react-datagrid` up to 0.2.0. To switch, run
> `npm uninstall @normanaranez/react-datagrid && npm install @normanaranez/react-gridwise` and change your imports.
> The API is the same.

> **Status:** stable (1.0). Follows semantic versioning: only a major release breaks the API. See [Versioning & Upgrading](https://normanaranez.github.io/react-gridwise/versioning) and the [changelog](https://normanaranez.github.io/react-gridwise/changelog).

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/normanaranez/react-gridwise/master/.github/assets/live-dark.png">
  <img alt="GridWise showing 10,000 rows of live market prices, updating 12,000 cells a second at 60 frames per second" src="https://raw.githubusercontent.com/normanaranez/react-gridwise/master/.github/assets/live-light.png" width="100%">
</picture>

<sub>The live demo from the <a href="https://normanaranez.github.io/react-gridwise/">documentation home page</a>: 10,000 rows of mock prices, 12,000 cell updates a second at 60 fps.</sub>

## Features

- **Fast with big data** — row and column virtualization, optional dynamic row heights.
- **Three data modes** — client-side `data`, server-side infinite loading via `fetchPage`, or an
  external loader (e.g. React Query) via `dataSource`.
- **Sorting & filtering** — multi-column sort; text, number, date and set filters; floating
  filters and a global quick filter; client- or server-side.
- **Columns** — grouped headers, drag-to-reorder, resize, pin left/right, show/hide, per-column
  alignment, a header menu and a columns/filters sidebar.
- **Selection** — single/multiple row selection with checkboxes, select-all across pages,
  cell range selection and clipboard copy.
- **Tree data** — hierarchical rows from paths (`getDataPath`), nested `getChildren` or
  `getParentId`, with automatic parent rows, parent aggregates, tree-aware filtering and selection,
  and `treegrid` keyboard navigation.
- **Export** — CSV and Excel (`.xlsx`) export of selected, loaded or all rows.
- **Persistence & views** — save column layout, sort and filters to `localStorage`,
  `sessionStorage` or your own backend through a storage adapter; saved views; undo/redo;
  versioned config with migrations.
- **Theming** — CSS-variable based tokens, light/dark mode, three densities, and presets
  matching Material, Ant Design, Bootstrap, Chakra and shadcn/ui.
- **Accessible & international** — keyboard navigation and configurable hotkeys, ARIA grid
  semantics, localizable strings and RTL support.
- **Row grouping & aggregation** — group by any columns from the group bar, header menu or
  sidebar; sum/avg/min/max/count per group and in footer totals; tri-state group selection;
  lazy, paged server-side grouping with `fetchGroups`.
- **Cell editing** — text, number, date, select, checkbox and custom editors; validation;
  async saves with saving and error states; paste from Excel or Sheets, clear a range, and
  undo/redo; a row editing mode.
- **Master-detail** — expand a row into a panel with anything in it (a form, a chart, a nested
  grid); one or many open at once, per-row `hasDetail`, and keyboard access in and out of the panel.
- **React Query adapter** — `@normanaranez/react-gridwise/react-query` for cached infinite loading.
- **Headless** — `@normanaranez/react-gridwise/headless` exposes `useDataGrid` and the virtualization,
  filter, selection, clipboard, export and persistence helpers without any markup.


## How it compares

The features other grids charge for, compared with the free tiers of AG Grid, MUI X and TanStack Table.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/normanaranez/react-gridwise/master/.github/assets/compare-dark.png">
  <img alt="Feature comparison of GridWise with the free tiers of AG Grid Community, MUI X Data Grid and TanStack Table. AG Grid Community needs Enterprise for set filters, row grouping, tree data, Excel export and cell range selection; MUI X needs Pro or Premium for multi-column sorting, row grouping, tree data and Excel export. GridWise includes all of these free, along with cell editing and master-detail rows." src="https://raw.githubusercontent.com/normanaranez/react-gridwise/master/.github/assets/compare-light.png" width="100%">
</picture>

<sub>Free tiers only, checked 11 December 2026. The <a href="https://normanaranez.github.io/react-gridwise/">documentation home page</a> links the source for every row.</sub>

## What it looks like

Every grid below is the same `<DataGrid>` component. The look comes from theme tokens and cell renderers in the app's own code;
nothing is built into the library.

**Team directory:** custom colours, an 18px radius, 60px rows, and cell renderers for the avatar, status pill and rating bar.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/normanaranez/react-gridwise/master/.github/assets/team-dark.png">
  <img alt="GridWise styled as a team directory with avatars, status pills and rating bars" src="https://raw.githubusercontent.com/normanaranez/react-gridwise/master/.github/assets/team-light.png" width="100%">
</picture>

**Expense ledger:** a solid navy header, ruled lines and compact 30px rows. Values are formatted for display but copy and export as plain numbers.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/normanaranez/react-gridwise/master/.github/assets/ledger-dark.png">
  <img alt="GridWise styled as an expense ledger with debit, credit and running balance columns" src="https://raw.githubusercontent.com/normanaranez/react-gridwise/master/.github/assets/ledger-light.png" width="100%">
</picture>

**Tree data:** folders are created from each file's path, and folder sizes are the sum of the files inside them.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/normanaranez/react-gridwise/master/.github/assets/tree-dark.png">
  <img alt="GridWise showing a file tree with expandable folders and summed folder sizes" src="https://raw.githubusercontent.com/normanaranez/react-gridwise/master/.github/assets/tree-light.png" width="100%">
</picture>

## Install

```sh
npm install @normanaranez/react-gridwise
# or
pnpm add @normanaranez/react-gridwise
# or
yarn add @normanaranez/react-gridwise
# or
bun add @normanaranez/react-gridwise
```

Peer dependencies: `react` and `react-dom` 18 or newer (tested with React 19). `@tanstack/react-query` 5 is
optional and only needed for the React Query adapter.

Import the stylesheet once, e.g. in your app entry:

```ts
import '@normanaranez/react-gridwise/styles.css';
```

The stylesheet is precompiled — you don't need Tailwind in your app.

## Quick start

```tsx
import { DataGrid, localStorageAdapter, type GridColumnDef } from '@normanaranez/react-gridwise';
import '@normanaranez/react-gridwise/styles.css';

interface Person {
  id: string;
  name: string;
  age: number;
  department: string;
  joined: string;
}

// Define columns outside the component (or memoize them) so they stay stable.
const columns: GridColumnDef<Person>[] = [
  { accessorKey: 'name', header: 'Name' },
  { accessorKey: 'age', header: 'Age', size: 90, meta: { dataType: 'number' } },
  { accessorKey: 'department', header: 'Department', meta: { filterType: 'set' } },
  { accessorKey: 'joined', header: 'Joined', meta: { dataType: 'date' } },
];

// Persists column layout, sort and filters between visits. Omit `storage` to disable.
const storage = localStorageAdapter();

const people: Person[] = [
  { id: '1', name: 'Ada Lovelace', age: 36, department: 'Engineering', joined: '2019-03-14' },
  { id: '2', name: 'Alan Turing', age: 41, department: 'Research', joined: '2020-11-23' },
];

export function PeopleGrid() {
  return (
    <DataGrid
      columns={columns}
      data={people}
      getRowId={(row) => row.id}
      height={420}
      selectionMode="multiple"
      checkboxSelection
      storage={storage}
      storageKey="people-grid"
    />
  );
}
```

`columns` are TanStack Table column definitions; grid-specific options live in `meta`
(`align`, `filterType`, `dataType`, `valueFormatter`, `pinnable`, `editable`, ...).
See [ColumnDef & meta](https://normanaranez.github.io/react-gridwise/api/column-def).

### Server-side infinite loading

```tsx
<DataGrid
  columns={columns}
  getRowId={(row) => row.id}
  pageSize={100}
  fetchPage={async ({ pageParam, pageSize, sorting, columnFilters, globalFilter, signal }) => {
    const res = await fetch('/api/people', {
      method: 'POST',
      body: JSON.stringify({ cursor: pageParam, pageSize, sorting, columnFilters, globalFilter }),
      signal,
    });
    const { rows, nextCursor, totalCount } = await res.json();
    return { rows, nextCursor, totalCount }; // nextCursor null/undefined = last page
  }}
/>
```

Sorting and filtering default to server-side (`manualSorting` / `manualFiltering`) in this mode.

With React Query, `useGridInfiniteQuery` from `@normanaranez/react-gridwise/react-query` wraps the same
`fetchPage` in `useInfiniteQuery` so pages are cached:

```tsx
import { useGridInfiniteQuery } from '@normanaranez/react-gridwise/react-query';

const { dataSource } = useGridInfiniteQuery({ queryKey: ['people'], fetchPage, pageSize: 100 });
return <DataGrid columns={columns} getRowId={(row) => row.id} dataSource={dataSource} />;
```

### Imperative API

Pass a ref to call `getConfig`, `setConfig`, `resetConfig`, `undo`, `redo`, `getSelectedRows`,
`selectAll`, `clearSelection`, `exportData`, `copySelection`, `autosizeColumns`, `scrollToRow`,
`refresh` and more:

```tsx
const gridRef = useRef<DataGridRef<Person>>(null);
// ...
<DataGrid ref={gridRef} {...props} />
gridRef.current?.exportData({ format: 'xlsx', scope: 'all', fileName: 'people' });
```

## Theming

Pick a preset, override individual tokens, or both. Tokens map to `--dg-*` CSS variables.

```tsx
import { DataGrid, DataGridThemeProvider, materialTheme } from '@normanaranez/react-gridwise';

// One grid
<DataGrid theme={materialTheme} colorMode="dark" {...props} />

// Overrides on top of a base theme
<DataGrid
  theme={{ base: materialTheme, light: { accent: '#7c3aed', radius: '10px' } }}
  {...props}
/>

// Every grid below the provider (a grid's own `theme` prop wins)
<DataGridThemeProvider theme={materialTheme} colorMode="light" density="compact">
  <App />
</DataGridThemeProvider>
```

Presets: `defaultTheme`, `materialTheme`, `antdTheme`, `bootstrapTheme`, `chakraTheme`,
`shadcnTheme` (also available as `themes.<name>`). For finer control, the `classNames` prop
lets you add classes to slots such as `root`, `header`, `row`, `cell` and `toolbar`.
See [Theming](https://normanaranez.github.io/react-gridwise/theming).

## Documentation

The full documentation, with a live example on every page, is at **<https://normanaranez.github.io/react-gridwise/>**.

- [Getting started](https://normanaranez.github.io/react-gridwise/getting-started)
- [Props](https://normanaranez.github.io/react-gridwise/api/props) · [Events](https://normanaranez.github.io/react-gridwise/api/events) · [Ref methods](https://normanaranez.github.io/react-gridwise/api/ref) · [GridConfig](https://normanaranez.github.io/react-gridwise/api/config)
- [Features](https://normanaranez.github.io/react-gridwise/features/infinite-scroll) · [Tree data](https://normanaranez.github.io/react-gridwise/features/tree-data) · [Theming](https://normanaranez.github.io/react-gridwise/theming) · [Hotkeys](https://normanaranez.github.io/react-gridwise/hotkeys) · [Headless](https://normanaranez.github.io/react-gridwise/headless) · [Performance](https://normanaranez.github.io/react-gridwise/performance)

The docs site lives in [`apps/docs`](https://github.com/normanaranez/react-gridwise/tree/master/apps/docs) and runs locally with `pnpm dev`.

## Developing this project

Requirements: Node 24 and pnpm 12 (`corepack enable` picks up the version pinned in `package.json`).

```sh
pnpm install
pnpm dev          # docs site with every example, at http://localhost:5173
```

### Layout

| Path | What it is |
| --- | --- |
| [`packages/datagrid`](https://github.com/normanaranez/react-gridwise/tree/master/packages/datagrid) | The library: `src/` (components, core, features, theme), `tests/`, `bench/` |
| [`apps/docs`](https://github.com/normanaranez/react-gridwise/tree/master/apps/docs) | Docs site (Vite, React Router, MDX); examples live in `src/examples` |
| [`examples/repro-template`](https://github.com/normanaranez/react-gridwise/tree/master/examples/repro-template) | Minimal app to fork for bug reports |
| [`e2e`](https://github.com/normanaranez/react-gridwise/tree/master/e2e) | Playwright tests: interactions, accessibility (axe) and visual snapshots |
| [`.github`](https://github.com/normanaranez/react-gridwise/tree/master/.github) | CI, release and docs workflows; issue and PR templates |

### Scripts

| Command | Does |
| --- | --- |
| `pnpm build` | Builds the library, then the docs |
| `pnpm typecheck` | Type-checks every package |
| `pnpm lint` | Lints with oxlint |
| `pnpm test` | Unit, component and SSR tests (Vitest) |
| `pnpm test:e2e` | Playwright tests against a production build of the docs |
| `pnpm test:e2e:docker` | The same tests inside Playwright's Docker image, exactly as CI runs them |
| `pnpm --filter @normanaranez/react-gridwise size` | Checks bundle sizes against their budgets |
| `pnpm --filter @normanaranez/react-gridwise bench` | Times 100k-row filtering, export and clipboard against budgets |
| `pnpm changeset` | Records a change for the next release |

Visual snapshots are recorded in Playwright's Docker image so fonts match CI; update them with
`pnpm test:e2e:docker e2e/visual.spec.ts --update-snapshots` (needs Docker).
CI runs all of the above on every push and pull request.

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](https://github.com/normanaranez/react-gridwise/blob/master/CONTRIBUTING.md) and our
[Code of Conduct](https://github.com/normanaranez/react-gridwise/blob/master/CODE_OF_CONDUCT.md).

- Found a bug? Open an issue with a minimal reproduction — start from
  [`examples/repro-template`](https://github.com/normanaranez/react-gridwise/tree/master/examples/repro-template).
- Have a question? Ask in [Discussions](https://github.com/normanaranez/react-gridwise/discussions).
- Security issue? See [SECURITY.md](https://github.com/normanaranez/react-gridwise/blob/master/SECURITY.md) — please don't open a public issue.

## Support this project

GridWise is free and open source, built and maintained in my spare time. If it saves you time or
powers something you ship, your support helps keep it maintained, fixed and growing with new features.
Thank you!

- ❤️ [Sponsor on GitHub](https://github.com/sponsors/normanaranez)
- ☕ [Buy me a coffee](https://buymeacoffee.com/normanaranez)

<a href="https://buymeacoffee.com/normanaranez"><img alt="Scan to buy me a coffee" src="https://raw.githubusercontent.com/normanaranez/react-gridwise/master/apps/docs/public/bmc_qr.png" width="160"></a>

## License

[MIT](https://github.com/normanaranez/react-gridwise/blob/master/LICENSE) © 2026 Norman Aranez
