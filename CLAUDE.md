# CLAUDE.md

How to work in this repo. Read it at the start of every session. `CONTRIBUTING.md` is the human guide; this file adds the rules and lessons an agent needs. When they disagree, this file wins (and fix the other one).

## The project

`@normanaranez/react-gridwise`: an AG Grid-style React data grid built on TanStack Table v9, TanStack Virtual, dnd-kit and Tailwind v4. pnpm monorepo.

| Path | What |
| --- | --- |
| `packages/datagrid/` | The published library |
| `packages/datagrid/src/types.ts` | Public props and types. **Any change here is a public API change** |
| `packages/datagrid/src/core/useDataGrid.ts` | All grid logic without markup (also the headless entry) |
| `packages/datagrid/src/DataGrid.tsx` | The styled component: layout, keyboard navigation, export, ref API |
| `packages/datagrid/src/features/<area>/` | One folder per feature (grouping, tree, selection, filter, export, …) |
| `packages/datagrid/src/features/i18n/locales/en.ts` | Every UI string (`GridLocale` interface + `en` values) |
| `packages/datagrid/tests/{unit,components,ssr}` | Vitest + Testing Library (jsdom) |
| `apps/docs/` | Docs site (Vite + React Router + MDX), deployed to https://normanaranez.github.io/react-gridwise/ |
| `apps/docs/src/examples/*.tsx` | Live examples, used in MDX as `<Example name="File" />`; `mockApi.ts` is the fake backend |
| `e2e/` | Playwright specs (+ axe scans and visual snapshots) |
| `docs/superpowers/{specs,plans}/` | Design specs and implementation plans, one pair per feature |

Naming: the product is **GridWise** (docs header, page titles, prose); the npm package is `@normanaranez/react-gridwise`; the React component stays `<DataGrid>` (public API).

Default branch: `master` (not `main`). Releases come from Changesets via `.github/workflows/release.yml`.

## Rules (always)

1. **Ask before changing the public API.** That is anything exported from the package: `types.ts`, `DataGridRef` methods, column `meta`, `GridConfig` (a stored-shape change bumps `SCHEMA.version` in `features/persistence/config.ts` and adds a `SCHEMA.migrations` entry; `CONFIG_VERSION`/`configVersion` belong to the app), locale keys, CSS variables, `classNames` slots and default hotkeys. Show the TypeScript signature and a usage example, and wait for a yes. Widening a type so valid code compiles (for example `BivariantFn`) is still worth a mention.
2. **After each step, run the app and the tests before moving on.** "Tests pass" means the commands below were run in this session and their output was read.
3. **Never add Claude attribution** (`Co-Authored-By: Claude`, "Generated with Claude Code") to commits or PRs.
4. **Never commit, push, merge, tag or publish without being asked.** Work on a feature branch (`feat/<name>`), never directly on `master`.
5. **Never paste, store or use secrets** (npm tokens and the like). If one shows up in chat, tell the user to revoke it.
6. **Write tests first.** Write the test, watch it fail for the right reason, then implement. Every bug fix ships with a test that fails without the fix.
7. **Record what you learn.** When something surprising costs you time, add a dated line to [Lessons learned](#lessons-learned) in the same change (see [Self-learning](#self-learning)).
8. **Run the full test suites for any feature a change touches.** Not just the new or nearby tests: `pnpm test` and the whole `pnpm test:e2e:docker` run, and read the output, before calling a step done.

## Commands

Run from the repo root unless noted.

| Command | When |
| --- | --- |
| `pnpm dev` | Docs site with the live library at http://localhost:5173. Use it to try a change by hand |
| `pnpm --filter @normanaranez/react-gridwise exec vitest run [file]` | Library tests (fast, ~4 s); pass a file while iterating |
| `pnpm --filter @normanaranez/react-gridwise test:watch` | Watch mode |
| `pnpm typecheck` | **Root**, not just the package: the docs tsconfig is stricter (unused locals) and also checks the library source |
| `pnpm lint` | oxlint. Two `only-export-components` warnings in `apps/docs/src/components` already exist; add no new ones |
| `pnpm test` | All workspace tests |
| `pnpm build` | Library, then docs (docs `build` regenerates `apps/docs/src/generated/api.json` from `types.ts`, so commit it) |
| `pnpm --filter @normanaranez/react-gridwise size` | Bundle budgets in `packages/datagrid/.size-limit.json` (all features 119.5 kB, headless 44 kB, styles 4 kB) |
| `pnpm test:e2e:docker` [spec…] | Playwright in the same Docker image CI uses. **Use this, not `pnpm test:e2e`**, or visual snapshots differ by font rendering |
| `pnpm changeset` | Add a changeset for any user-visible change |

The definition of done for a change: `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm --filter @normanaranez/react-gridwise size` all green, plus `pnpm test:e2e:docker` when UI, keyboard, focus, layout or ARIA changed.

## Testing standards

- **Test behaviour through the public surface.** Render `<DataGrid>`, act like a user, and assert on what's on screen (roles, names, text, ARIA attributes) and on callback arguments (`onSelectionChange`, `onConfigChange`). Unit-test pure modules (`serverGroups.ts`, `filterFns`, `export`) directly.
- **Name tests by behaviour**, for example `'blank values form one "(Blank)" group'`.
- **Where tests go:** `tests/components/<Feature>.test.tsx` for UI behaviour, `tests/unit/<module>.test.ts` for pure logic, `e2e/<feature>.spec.ts` for what jsdom can't do (drag and drop, scrolling and virtualization, real focus, layout), and add new pages with grids to the `pages` list in `e2e/a11y.spec.ts`.
- **Server data in tests:** fake `fetchPage`/`fetchGroups` with `vi.fn`. For ordering bugs, hold promises open and resolve them out of order.
- **jsdom gotchas** (all hit for real):
  - `fireEvent.click` does not focus a cell. Focus it like `tests/components/TreeData.test.tsx` does: `fireEvent.mouseDown(cell); fireEvent.mouseUp(cell);`, then send keys to the grid element (`screen.getByRole('grid' | 'treegrid')`).
  - Focus moves in `requestAnimationFrame`, so assert focus inside `waitFor`.
  - An active filter highlights matches, which splits cell text, so `getByText('Ada')` fails. Find the row by `textContent` instead.
  - A grid is `role="treegrid"` while grouped or with tree data and `role="grid"` otherwise. Locators in e2e must allow both when grouping changes.
- **Playwright:** a locator like `[aria-expanded="false"]` re-resolves after the state changes. Pin rows by `data-row-id` before acting on them.
- **Flaky means broken.** Re-run a new async test three times before calling it green.

## Code conventions

- TypeScript strict, React function components, `'use client'` at the top of files with hooks or components.
- Every UI string goes in the locale (`GridLocale` + `en`), never hard-coded. Accessible names use the locale too.
- New behaviour is opt-in, and disabled features render nothing extra. For example, all grouping UI appears only with `showGroupPanel`, and grouping is off with `treeData` or `renderDetail`.
- Built-in columns use ids starting with `__` (`SELECT_COLUMN_ID`, the expand column) or `dg-tree`. Skip them with `isSystemColumn`.
- Callbacks stored in column meta or props that users write with narrower types use `BivariantFn` (`types.ts`).
- Development-only warnings go through `core/warnOnce.ts` (`useWarnOnce`).
- Comments explain *why*, not *what*. Keep JSDoc on everything in `types.ts`, because the docs props tables are generated from it.
- Docs: each user-facing change updates or adds an MDX page with a small runnable example in `apps/docs/src/examples/`. Internal links look like `[Tree Data](/features/tree-data)`.
- Commits: Conventional Commits, `type(scope): imperative lower-case summary` (`feat(grouping): …`, `fix(filter): …`, `docs: …`, `test(grouping): …`).
- Changesets: `minor` for features, `patch` for fixes (on `0.x`, breaking changes are `minor` and called out). Write them for users.

## How features get built

For anything bigger than a small fix:

1. **Design:** a spec in `docs/superpowers/specs/YYYY-MM-DD-<topic>-design.md`, approved by the user, including the exact public API.
2. **Plan:** `docs/superpowers/plans/YYYY-MM-DD-<topic>.md`: tasks with files, interfaces, failing tests first, a commit per task, Global Constraints and a Review Focus list.
3. **Build** task by task with TDD. Progress and every judgment call (`Ruling: <what> — <why> — <cost if wrong>`) go in the git-ignored ledger `.superpowers/sdd/<plan>/progress.md`.
4. **Review** the whole branch with a fresh reviewer, fix the Critical/Important findings with a test each, then report the rulings and the deferred minor findings to the user.

## Architecture notes worth knowing

- **Data modes** in `useDataGrid`: client `data`; server `fetchPage` (infinite, `useInfiniteRows`); `dataSource` (React Query adapter); tree data (`useTreeModel`, fed to TanStack via `data` + `getSubRows`); server grouping (`useServerGroups`, also via `data` + `getSubRows`, with `manualGrouping`). Server nodes (`{ __dgServer: 'group' | 'more' }`) are detected with `isServerNode`.
- **A group row** is either TanStack's (`row.getIsGrouped()`) or a server node. Always test with `grid.isGroupRow(row)`, never `getIsGrouped()` alone.
- **Expansion state** is shared by grouping, tree data and master-detail. `autoResetExpanded` is off so new data never collapses what the user opened.
- **Selection** is kept by row id (`useRowSelection`). Group rows stand for their leaf rows (`getRowIdsAt`, `groupLeafIds`).
- **Keyboard** navigation lives in `DataGrid.tsx` (`navigate`); configurable shortcuts are in `features/hotkeys/useGridHotkeys.ts`.

## Self-learning

This file is the project's memory. Keep it true:

- **When to add a lesson:** a test failed for a reason you didn't expect, a tool behaved surprisingly, CI broke, or the user corrected you. Add one dated line under Lessons learned: the trap and what to do instead. Do it in the same change as the fix.
- **When the user states a preference or rule** ("always…", "never…", "from now on…"), add it to Rules.
- **Keep it short.** Merge duplicates, delete lessons that no longer apply (for example after a dependency upgrade), and keep each entry to one or two lines. Facts the code or git history already shows don't belong here.
- **Before starting work, skim Lessons learned** for anything that touches the area you're changing.

## Lessons learned

- 2026-12-10: TanStack keys groups by `` `${value}` ``, so `null` becomes the text `"null"`. Normalise in `getGroupingValue` (blanks → `''`), not in the label.
- 2026-12-10: TanStack's `autoResetExpanded` collapses every row when `data` changes, which closed server groups as soon as their rows loaded. It's now `false` grid-wide.
- 2026-12-10: Server group nodes aren't `getIsGrouped()`. Keyboard handling silently ignored them until it switched to `grid.isGroupRow`.
- 2026-12-10: Export used only visible rows, so collapsed groups exported nothing. When grouped, export a collapsed group's leaf rows.
- 2026-12-10: Typing a prop as `FetchGroups` (`unknown` cursor) rejects a `FetchGroups<number>`. Function props users write with typed cursors need `BivariantFn` (`fetchGroups` and `fetchPage` both use it now).
- 2026-12-10: In Python edit scripts, `open(p,'w').write(open(p).read())` truncates the file before reading it, and wiped `useDataGrid.ts` once. Read first, then write.
- 2026-12-10: Server group path keys are `JSON.stringify(path)`, because joining with a separator made a blank key `''` collide with the top level. Row ids therefore contain quotes: build CSS selectors with `CSS.escape` in code and `JSON.stringify(id)` in Playwright.
- 2026-12-10: Server loading is render-driven: a group's placeholder row (`GroupStatusRow`) fetches when it mounts. Never fetch every opened node in an effect, or "Expand all" downloads the whole server.
- 2026-12-10: Per-row hot paths (checkbox `checkState` runs for every visible row on every render) must be O(1). Use id maps, not `rows.find`.
- 2026-12-10: Export and copy must use "data rows in display order" (`dataRowsInOrder` in `DataGrid.tsx`), never the rendered rows: collapsed groups hide selected rows.
- 2026-12-10: The headless bundle was at 34.56 / 35 kB before server grouping. Check `size` early when adding to `useDataGrid`.
- 2026-12-10: Renamed `@normanaranez/react-datagrid` to `@normanaranez/react-gridwise` (repo `normanaranez/react-gridwise`). The old npm package stops at 0.2.0. `package.json` `repository` must match the GitHub repo, or the provenance check fails when publishing. The docs base path comes from the repo name (`DOCS_BASE` in `docs.yml`).
- 2026-12-11: `pnpm test:e2e:docker` relinks `node_modules` to the container's store (`/work/...`), so a later host `pnpm add` fails with `ERR_PNPM_UNEXPECTED_STORE`. Run `pnpm install --frozen-lockfile` on the host first.
- 2026-12-11: Undo and redo test keys must press Ctrl *or* Meta, not both: TanStack hotkeys match modifiers exactly, so `{ ctrlKey: true, metaKey: true }` fires nothing.
- 2026-12-11: Tree data aggregates read leaf rows through their own reader, so wrapping a column's accessor (the edit overlay) didn't reach parent totals. A wrapper that changes values must hand the tree accessor a leaf reader (`SET_LEAF_READER`).
- 2026-12-11: `ref.expandAll()` opened only tree data until 0.6; it now opens row groups too.
- 2026-12-11: In jsdom, keys and paste fired on the grid have the grid as target; in a real browser the target can be an element inside the cell. Filter grid key/paste listeners by "not an editor or control", never by exact target, and keep an e2e for real paste.
- 2026-12-11: Column filter values are objects (`{ kind: 'text', op: 'equals', value }`); a bare string filters nothing.
- 2026-12-11: `vite preview` answers unknown paths with `index.html` and a 200, so an e2e check that a static file exists must also assert the content type isn't `text/html`.
- 2026-12-11: `@tanstack/react-hotkeys` registers with `afterDelegatedHandlers: true`, so grid shortcuts listen on the **document**. A React `stopPropagation` anywhere above a grid (a detail panel) silences that grid's shortcuts. Ignore keys by checking the target (`run` in `useGridHotkeys`, `isGridTarget`), never by stopping them.
- 2026-12-11: ARIA allows `aria-expanded` on a row only in a `treegrid`, and a row may only contain cells. Detail panels put `aria-expanded` on the expand button and sit in a spanning `gridcell`; axe catches both.
- 2026-12-11: Tests silence `console.log`. For a throwaway probe, write to `process.stderr`.
- 2026-12-11: `sanitizeConfig` stamps `schemaVersion`, so anything comparing configs (`configsEqual`, views' "modified") must ignore it, and a stored config (view, import, storage) must go through `upgradeSchema` *before* it is merged with the current one, or it inherits the current version and skips its migrations.
- 2026-12-11: `closest('[data-dg-detail]')` also finds an *outer* grid's panel around a nested grid. Bound such checks to this grid or row (`rowEl.contains(panel)`).
- 2026-12-11: With `expanded === true` ("Expand all") TanStack's `row.toggleExpanded()` treats every row as open, so it can't open a last-level server group. Toggle group rows with `toggleGroupRow` (`features/grouping/toggleGroup.ts`); server grouping overrides `getIsRowExpanded`.
- 2026-12-11: Undo must decide "row is gone" from the data source, not the row model: rows in closed groups or hidden by a tree filter aren't in the model but still exist (`getSourceRow`).
- 2026-12-11: Every way a config comes in (storage, views, import, `initialConfig`, `setConfig`) runs `upgradeSchema` first, so library migrations must be no-ops on configs already current (pinned in `config.test.ts`).
- 2026-12-11: A `null` cell never matches a number filter that has a value, whatever the op. Test filter behaviour with a row the filter should remove, not a blank one.
- 2026-12-11: TanStack's `row.toggleExpanded` ignores `getIsRowExpanded`. To change a row method, add a feature after `rowExpandingFeature` that wraps the prototype (`serverGroupExpandingFeature`); spread it in after `tableFeatures()`, which rejects unknown keys.
- 2026-12-11: Compare server cursors by value (`sameCursor`), never `Object.is`: servers rebuild object cursors on every response. A test of a would-be infinite request loop must cap its mock's calls and throw, or the worker dies out of memory instead of failing.
- Earlier: CI e2e runs in `mcr.microsoft.com/playwright:v1.65.2-noble`; the image has no corepack, so the script installs pnpm with `npm i -g --prefix /tmp/pnpm`. Re-record visual baselines only inside that image.
- Earlier: changesets/action v2 renamed its inputs; npm publish from CI needs a token that can bypass 2FA; GitHub Pages must use "GitHub Actions" as its source (the Jekyll build fails).
- Earlier: `pkill` patterns can match and kill the shell running them. Stop processes by PID.
