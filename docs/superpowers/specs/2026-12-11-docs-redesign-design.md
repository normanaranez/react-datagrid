# Docs site redesign — design

Date: 2026-12-11. Status: the user said "go ahead" with the recommended picks (no Sandpack); open for their review with each phase.

## Intent

Make https://normanaranez.github.io/react-gridwise/ the reason people choose GridWise: a visitor sees a working grid in
the first five seconds, can play with every real option, and can go from landing to installed without leaving the
site. The whole site wears the GridWise logo's colours.

## Goals

- Brand tokens from the logo, dark mode first, polished light mode, no flash of the wrong theme.
- Landing page: hero with a live grid, install tabs, badges; "Why GridWise" bento with live mini demos; performance
  showcase; code-to-result; honest comparison; community and sponsor section; footer.
- Playground page: controls, live grid, generated code, shareable URL state, dataset switcher, open in StackBlitz /
  CodeSandbox.
- Docs: 3-column layout, ⌘K command palette (pages, headings, props, examples), searchable props table, callouts,
  code tabs, edit-on-GitHub, prev/next, last updated, feedback link.
- Examples gallery and a theme builder.
- SEO: per-route titles and descriptions baked into static HTML, Open Graph and Twitter images, sitemap, favicon set.
- Quality: WCAG 2.2 AA, keyboard-first, Lighthouse 90+ (Performance, Accessibility, Best Practices, SEO).

## Non-goals and anti-goals

- No library changes. No public API change (`types.ts`, presets, CSS variables, locale) — the brand grid theme lives in
  the docs as a `ThemeOverrides` object.
- No invented features. Every control and snippet uses the real API, checked against `types.ts`.
- Failure even if it looks great: a slow first load, broken deep links under `/react-gridwise/`, lost content, or
  colours outside the logo palette.

## Audit findings that change the brief

| Brief item | Reality | Decision |
| --- | --- | --- |
| Pagination & page size | Not in the library (infinite scroll via `fetchPage` / `dataSource`, `pageSize` is the fetch size) | No pagination controls. Playground offers infinite-scroll mode instead |
| Striped rows | `rowStripe` token exists but no CSS applies it | Left out; reported to the user as a library gap |
| Editing, grouping, tree, master-detail, export, pinning, resizing, reorder, density, presets, dark mode, i18n/RTL, hotkeys, headless | All exist | Shown |
| Named logo files (`GridWise_Logo_Transparent.png`, `_Dark_Text`, `_App_Icon`, sized favicons) | Not in `public/`; existing: `logo.png`, `logo_with_name.png`, `logo_with_name_dark.png`, `favicon.ico` | Keep existing names; generate the sized PNG icons and OG images from `logo.png` (rendered in the Playwright Docker image) |
| Live code editor (Sandpack) | Heavy, runs on CodeSandbox's servers | **User picked: no Sandpack.** "Open in StackBlitz / CodeSandbox" buttons that POST the generated project (no dependency) |
| Comparison vs other grids | Competitor facts go stale | Only cells verified against each product's current docs, with a "checked on" date and links |

## Approaches considered

1. **Restyle in place (chosen).** Keep Vite + React Router + MDX + Tailwind v4 + Shiki; add tokens, rebuild the
   layout, landing and playground. Lowest risk, keeps every URL and page.
2. Migrate to Astro/Starlight or VitePress. Better static output, but rewrites every page and the live-example system
   for little user-visible gain.
3. Next.js static export. Prerendering for free, but a large migration and a second React framework to maintain.

Per-route static HTML (for SEO and real 200 responses on deep links) is done with a small post-build script that
writes `dist/<route>/index.html` copies with that page's title, description and OG tags.

## Brand tokens

CSS variables in `apps/docs/src/styles/tokens.css`, exposed to Tailwind v4 via `@theme` (`bg-gw-navy-900`, …).
Palette exactly as given (`--gw-navy-950 … --gw-ink`). Neutrals for text and dividers: white/ink with opacity.

Contrast-driven rules (measured):

| Use | Dark mode | Light mode |
| --- | --- | --- |
| Page background | navy-950 `#010A21` | white, tint `#F5F8FF` for panels |
| Body text | white 80% (12.5:1) | ink `#0B1B3F` (16.9:1) |
| Links | blue-400 `#009AF9` (6.6:1) | blue-700 `#136CD7` (5.1 on white, 4.8 on tint) — `#016BF8` fails on tint (4.4) |
| Primary button | gradient blue-600 → blue-700 with white text (≥4.7:1); logo gradient as glow/border only | same |
| Gradient headline word | logo primary gradient (large text, ≥3:1) | same; only on headings ≥24px |
| Mint | text/graphics OK (10.6:1) | never as text or icon on white (1.9:1); only as a fill behind ink/navy text |
| Focus ring | mint-400 (14:1) | blue-700 (5.1:1) |
| Positive numbers | mint-500 text | mint-500 pill with navy-950 text |

Fonts, self-hosted with Fontsource (replaces the Google Fonts request): Plus Jakarta Sans (headings), Inter (body),
JetBrains Mono (code). Variable, latin subset first.

Docs-only grid theme `gridwiseTheme: ThemeOverrides` in `apps/docs/src/brand/gridTheme.ts`: header navy-900/800,
selected rows blue-500 at 15%, focus ring mint-400 (dark) / blue-700 (light). It becomes the default in the docs theme
picker; the five library presets stay selectable.

Motion: hover lifts, CTA gradient shift, staggered reveal (IntersectionObserver), route fade. All disabled under
`prefers-reduced-motion`.

No theme flash: an inline script in `index.html` sets `.dark` from localStorage or `prefers-color-scheme` before paint.
Default follows the system; the toggle cycles system → light → dark.

## Site map

Existing slugs are kept (no broken links). New pages: `/examples` (gallery), `/theme-builder`, `/core-concepts`
(data modes: client `data`, `fetchPage`, `dataSource`, tree data, server grouping), `/migration` (react-datagrid →
react-gridwise).

Sidebar groups: Getting Started (Overview, Getting Started, Core Concepts, Playground) · Features (existing features +
advanced) · Customization (Theming, Theme Builder, i18n & RTL, Hotkeys, Headless) · API Reference (Props, ColumnDef,
Events, Ref, GridConfig, Storage) · Examples (Gallery, Recipes) · Guides (Performance, Migration, Contributing,
Changelog).

The landing page (`/`) gets its own full-width layout (no sidebar); `/playground` too.

## Components

`tokens.css`, `ThemeScript` (inline), `SiteHeader` (logo, ⌘K, version, theme toggle, GitHub/npm, Sponsor),
`SiteFooter`, `DocsShell` (sidebar + content + scroll-spy TOC), `CommandPalette`, `InstallTabs`, `CodeBlock`
(file label, copy, line highlight, tabs), `Callout` (note / tip / warning / pitfall, brand colours), `Steps`,
`PropsTable` (filterable, anchors), `PageFooter` (edit link, prev/next, last updated, feedback), `Reveal`,
landing sections, playground modules, gallery cards, theme builder.

Search index and page metadata (headings, last-updated from git) are generated at build time by a script next to
`generate-api.ts`, and the palette lazy-loads them. The docs workflow checks out with `fetch-depth: 0` for git dates.

Feedback: "Was this page helpful?" — "No" opens a prefilled GitHub issue; there is no backend.

## New dependencies

- `@fontsource-variable/plus-jakarta-sans`, `@fontsource-variable/inter`, `@fontsource-variable/jetbrains-mono`
  (docs only): self-hosted fonts, no third-party request, better Lighthouse.
- Nothing else: palette, tabs, reveal, StackBlitz/CodeSandbox hand-off and prerendering are small local code.

## Phases (build after each; summary to the user)

1. Tokens, fonts, theme script, header/footer/docs shell, brand grid theme, favicon set.
2. Landing page.
3. Playground.
4. Docs pages: TOC scroll-spy, callouts, code tabs, props table, page footer, command palette, new pages.
5. Examples gallery, theme builder, SEO (per-route HTML, OG images, sitemap), accessibility and Lighthouse pass,
   e2e updates (header spec, a11y page list, new pages).

## Left to the builder

Exact copy, sample data, animation details, and which mini demos each bento card uses, within the rules above.
