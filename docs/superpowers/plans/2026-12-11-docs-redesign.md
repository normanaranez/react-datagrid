# Docs Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the GridWise docs site in the logo's brand palette with a live-grid landing page, a shareable playground, a ⌘K palette and SEO-ready static routes.

**Architecture:** Same stack (Vite 8, React 19, React Router 8, MDX, Tailwind v4, Shiki). Brand tokens are CSS variables surfaced through Tailwind `@theme`. Landing and playground use a full-width layout; other routes use the docs shell. Build-time scripts generate the search index, page metadata and per-route HTML.

**Tech Stack:** Vite, React, React Router, MDX, Tailwind v4, Shiki, Fontsource, Playwright (e2e in Docker).

**Spec:** `docs/superpowers/specs/2026-12-11-docs-redesign-design.md`

## Global Constraints

- No library source changes; no public API change. The brand grid theme is a docs-only `ThemeOverrides`.
- Colours only from the logo palette (`#010A21 #01154C #002474 #0A3574 #0C499A #136CD7 #016BF8 #027CFE #009AF9 #01D6B8 #30F5C4 #FFFFFF #0B1B3F`), plus `#F5F8FF` tint and white/ink with opacity.
- Contrast table in the spec is binding (light links `#136CD7`, light focus `#136CD7`, mint never as text on light).
- Every URL that exists today keeps working, under `/react-gridwise/` too.
- Every control and snippet uses real props from `packages/datagrid/src/types.ts`.
- All motion is off under `prefers-reduced-motion: reduce`.
- No commits or pushes: the user reviews first. Each task ends with a checkpoint instead of a commit.
- Done per phase: `pnpm lint && pnpm typecheck && pnpm build` green, plus `pnpm test:e2e:docker` for the specs touched.

## Review Focus

1. Deep link refresh under `/react-gridwise/` (e.g. `/react-gridwise/features/sorting`) serves the right page, title and OG tags.
2. First paint in dark system mode with no stored choice shows dark (no flash), and the stored choice wins over the system.
3. Playground URL with unknown or malformed params falls back to defaults instead of crashing.
4. Command palette: keyboard only (open, arrow, Enter, Escape), focus returns to the trigger, works on phones without ⌘.
5. Light mode: no mint text, links and focus rings meet 3:1/4.5:1 (axe color-contrast on every page in `a11y.spec.ts`).

---

### Task 1 (Phase 1): Tokens, fonts, no-flash theme, brand grid theme

**Files:** Create `apps/docs/src/styles/tokens.css`, `apps/docs/src/brand/gridTheme.ts`. Modify `apps/docs/index.html`, `apps/docs/src/index.css`, `apps/docs/src/main.tsx`, `apps/docs/src/components/DocsSettings.tsx`, `apps/docs/package.json`. Test: `e2e/brand.spec.ts`.

**Interfaces:**
- Produces: CSS vars `--gw-*`, Tailwind colours `gw-navy-950 … gw-ink`, `gw-tint`; `gridwiseTheme: ThemeOverrides`; `DocsSettings.themeName: ThemeName | 'gridwise'`, `DocsSettings.colorPreference: 'system' | 'light' | 'dark'`, `DocsSettings.colorMode: ColorMode` (resolved).

- [ ] Write `e2e/brand.spec.ts`: (a) with `colorScheme: 'dark'` and empty storage, `html` has class `dark` before any script besides the inline one runs (check via `page.evaluate` on `DOMContentLoaded` capture in `addInitScript`); (b) stored `docs:mode=light` beats a dark system; (c) `getComputedStyle(body).backgroundColor` is `rgb(1, 10, 33)` in dark and `rgb(255, 255, 255)` in light.
- [ ] Run it in Docker; expect FAIL (bg is zinc today).
- [ ] Implement tokens, Fontsource imports, inline theme script, `colorPreference`, `gridwiseTheme` as default theme in `ExampleFrame`.
- [ ] Run the spec; expect PASS. Checkpoint.

### Task 2 (Phase 1): Layout shell — header, footer, docs shell, favicons

**Files:** Create `apps/docs/src/components/site/{SiteHeader,SiteFooter,ThemeToggle,SponsorButton,BrandLogo}.tsx`, `apps/docs/scripts/make-icons.mjs` (Playwright render of `logo.png` to 16/32/180/192/512 PNGs). Modify `DocLayout.tsx` (becomes `DocsShell` + full-width variant), `nav.ts` (new groups, `layout?: 'full'`). Test: `e2e/header.spec.ts` (update), `e2e/brand.spec.ts`.

**Interfaces:**
- Consumes: Task 1 settings.
- Produces: `NavPage.layout?: 'full'`, `NavSection` titles per spec; header landmarks: `banner` with links "npm package…", "GitHub repository…", "Sponsor"; theme toggle button named "Theme: <system|light|dark>".

- [ ] Extend `brand.spec.ts`: header has a "Sponsor" link to `github.com/sponsors/normanaranez`; theme toggle cycles system → light → dark and persists; `<link rel="icon" sizes="32x32">` resolves 200; footer contains GitHub, npm, Sponsors and Buy Me a Coffee links.
- [ ] Run; expect FAIL. Implement. Run header + brand specs; expect PASS. Checkpoint.

### Task 3 (Phase 2): Landing page

**Files:** Replace `components/overview/Overview.tsx` + `overview.css`; create `components/landing/{Hero,InstallTabs,HeroGrid,Bento,PerfShowcase,CodeToResult,Comparison,Community,Reveal}.tsx`. Reuse `LiveMarket`/`market.ts` for the hero grid and `PerfBench` logic for the showcase.

**Interfaces:** `InstallTabs({ pkg: string })` with tabs npm / pnpm / yarn / bun (commands `npm i`, `pnpm add`, `yarn add`, `bun add`), remembers the choice in `localStorage['docs:pm']`.

- [ ] Write `e2e/landing.spec.ts`: hero heading visible; a `grid` inside the hero sorts when its first header is clicked (aria-sort changes); install tabs switch the command and Copy writes it (`navigator.clipboard` stub); "Load 100,000 rows" shows a render time; sponsor links present; `/` passes axe (add to a11y list).
- [ ] Run; expect FAIL. Implement. Verify comparison cells against vendor docs (record URLs and date in the component). Run; expect PASS. Checkpoint.

### Task 4 (Phase 3): Playground

**Files:** Create `components/playground/{state.ts,codegen.ts,datasets.ts,Controls.tsx,Preview.tsx,CodePanel.tsx,openIn.ts}`, page `pages/playground.mdx` → full layout. Remove nothing from `examples/Playground.tsx` until the new one covers it (then it is replaced).

**Interfaces:**
- `PlaygroundState` (only real props): `dataset: 'employees'|'products'|'stocks'|'large'`, `rows: number`, `selectionMode: SelectionMode`, `checkboxSelection: boolean`, `floatingFilters: boolean`, `showToolbar: boolean`, `sidebar: boolean`, `enableCellSelection: boolean`, `editable: boolean`, `resizable/movable/pinnable: boolean`, `pinFirst: boolean`, `grouping: string[]` (with `showGroupPanel`), `density: Density`, `theme: ThemeName|'gridwise'`, `colorMode: ColorMode`, `dir`, `height`.
- `encodeState(s): string`, `decodeState(q: string): PlaygroundState` (unknown/malformed → defaults, never throws); `generateCode(s): string`; `openInStackBlitz(code)`, `openInCodeSandbox(code)` via form POST.

- [ ] Write `e2e/playground.spec.ts`: toggling "Checkbox selection" adds a checkbox column and `checkboxSelection` appears in the code panel; URL updates and reloading restores it; `?s=garbage` loads defaults; "Reset" clears; Copy copies the code; layout stacks at 390px width.
- [ ] Run; expect FAIL. Implement. Typecheck the generated code for the default and an all-on state by writing it to `examples/repro-template` temp file in the spec run (or a vitest-free `tsc` check script). Run; expect PASS. Checkpoint.

### Task 5 (Phase 4): Docs pages and ⌘K

**Files:** Create `scripts/generate-search.ts` (pages, headings, props from `api.json`, examples; git last-updated) → `src/generated/search.json`, `pages-meta.json`; components `CommandPalette.tsx`, `Toc.tsx` (scroll-spy), `PageFooter.tsx`, `CodeTabs.tsx`, `Steps.tsx`; restyle `Callout` (note/tip/warning/pitfall), `PropsTable` (filter + anchors), `CodeBlock` (brand Shiki theme, file label, highlight lines via `{1,3-4}` meta). New pages `core-concepts.mdx`, `migration.mdx`. Modify `.github/workflows/docs.yml` (`fetch-depth: 0`).

- [ ] Write `e2e/docs.spec.ts`: Ctrl+K opens a dialog, typing "pinning" lists the page, Enter navigates, Escape closes and focus returns; TOC marks the visible heading `aria-current`; props filter "selection" narrows rows and `#prop-selectionMode` anchor scrolls; page footer has "Edit this page on GitHub", prev/next, and "Last updated".
- [ ] Run; expect FAIL. Implement. Run; expect PASS. Checkpoint.

### Task 6 (Phase 5): Gallery, theme builder, SEO, quality pass

**Files:** `pages/examples.mdx` + `components/gallery/Gallery.tsx`; `pages/theme-builder.mdx` + `components/theme-builder/*` (edits `ThemeOverrides`, live grid, copies `createTheme`-free `ThemeOverrides` code and CSS variables); `scripts/prerender.ts` (per-route `index.html` with title/description/OG/canonical, `sitemap.xml`, `robots.txt`); `scripts/make-og.mjs` (1200×630 PNG via Playwright); `index.html` meta.

- [ ] Write `e2e/seo.spec.ts` against the built preview: `/react-gridwise/features/sorting` returns 200 with `<title>` containing "Sorting" and `og:image`; `sitemap.xml` lists every nav page. Add gallery and theme builder to `a11y.spec.ts` and run axe with color-contrast over whole pages in both modes.
- [ ] Run; expect FAIL. Implement. Lighthouse (Docker Chromium) on `/`, `/playground`, `/features/sorting` ≥ 90 in all four categories. Full definition of done. Checkpoint, then whole-branch review.
