import { useEffect, useMemo, useState } from 'react';
import { RepoLinks } from './RepoLinks';
import { NavLink, Outlet, useLocation } from 'react-router';
import { themes, type ThemeName } from '@normanaranez/react-gridwise';
import { nav } from '../nav';

const BASE = import.meta.env.BASE_URL;
import { useDocsSettings } from './DocsSettings';

function Toc() {
  const location = useLocation();
  const [headings, setHeadings] = useState<{ id: string; text: string; level: number }[]>([]);
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const els = Array.from(document.querySelectorAll<HTMLElement>('article h2[id], article h3[id]'));
      setHeadings(els.map((el) => ({ id: el.id, text: el.textContent ?? '', level: el.tagName === 'H2' ? 2 : 3 })));
    });
    return () => cancelAnimationFrame(id);
  }, [location.pathname]);
  if (headings.length < 2) return null;
  return (
    <nav aria-label="On this page" className="sticky top-20 hidden max-h-[calc(100vh-6rem)] w-56 shrink-0 overflow-auto text-sm xl:block">
      <p className="mb-2 font-semibold text-zinc-900 dark:text-zinc-100">On this page</p>
      <ul className="space-y-1.5">
        {headings.map((h) => (
          <li key={h.id} className={h.level === 3 ? 'ps-3' : ''}>
            <a href={`#${h.id}`} className="text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100">
              {h.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function SideNav({ onNavigate }: { onNavigate?: () => void }) {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const sections = useMemo(
    () =>
      nav
        .map((s) => ({
          ...s,
          pages: s.pages.filter((p) => !q || `${p.title} ${p.keywords ?? ''}`.toLowerCase().includes(q)),
        }))
        .filter((s) => s.pages.length),
    [q],
  );
  return (
    <nav aria-label="Documentation" className="flex flex-col gap-4 text-sm">
      <input
        type="search"
        aria-label="Search documentation"
        placeholder="Search docs…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className="h-9 w-full rounded-md border border-zinc-300 bg-white px-3 dark:border-zinc-700 dark:bg-zinc-900"
      />
      {sections.length === 0 ? <p className="text-zinc-500">No pages match “{query}”.</p> : null}
      {sections.map((section) => (
        <div key={section.title}>
          <p className="mb-1.5 font-semibold text-zinc-900 dark:text-zinc-100">{section.title}</p>
          <ul className="space-y-0.5 border-s border-zinc-200 dark:border-zinc-800">
            {section.pages.map((p) => (
              <li key={p.slug}>
                <NavLink
                  to={`/${p.slug}`}
                  end
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    `-ms-px flex items-center gap-2 border-s py-1 ps-3 ${isActive ? 'border-blue-600 font-medium text-blue-700 dark:border-blue-400 dark:text-blue-300' : 'border-transparent text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'}`
                  }
                >
                  {p.title}
                  {p.advanced ? (
                    <span className="rounded bg-amber-100 px-1.5 text-[10px] font-semibold uppercase text-amber-900 dark:bg-amber-900/40 dark:text-amber-200">
                      Advanced
                    </span>
                  ) : null}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function DocLayout() {
  const settings = useDocsSettings();
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  useEffect(() => {
    if (!location.hash) window.scrollTo(0, 0);
  }, [location.pathname, location.hash]);

  return (
    <div className="min-h-screen bg-white text-zinc-800 dark:bg-zinc-950 dark:text-zinc-200">
      <a href="#content" className="sr-only focus:not-sr-only focus:absolute focus:start-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2 focus:text-zinc-900">
        Skip to content
      </a>
      <header className="sticky top-0 z-40 border-b border-zinc-200 bg-white/90 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/90">
        <div className="mx-auto flex h-14 max-w-[90rem] items-center gap-3 px-4">
          <button
            type="button"
            className="rounded-md p-2 lg:hidden"
            aria-label="Open navigation"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
          >
            ☰
          </button>
          <NavLink to="/" aria-label="GridWise home" className="flex shrink-0 items-center">
            {/* The navy lettering disappears on dark backgrounds, so dark mode uses a light-lettered copy. */}
            <img src={`${BASE}logo_with_name.png`} alt="" width={136} height={28} className="h-7 w-auto dark:hidden" />
            <img src={`${BASE}logo_with_name_dark.png`} alt="" width={136} height={28} className="hidden h-7 w-auto dark:block" />
          </NavLink>
          <span className="hidden rounded-full bg-zinc-100 px-2 py-0.5 text-xs text-zinc-600 sm:inline dark:bg-zinc-800 dark:text-zinc-300">v{__LIB_VERSION__}</span>
          <div className="ms-auto flex flex-wrap items-center gap-2 text-sm">
            <label className="flex items-center gap-1.5">
              <span className="hidden text-zinc-500 md:inline">Grid theme</span>
              <select
                aria-label="Grid theme for examples"
                value={settings.themeName}
                onChange={(e) => settings.setThemeName(e.target.value as ThemeName)}
                className="h-8 rounded-md border border-zinc-300 bg-white px-2 dark:border-zinc-700 dark:bg-zinc-900"
              >
                {(Object.keys(themes) as ThemeName[]).map((t) => (
                  <option key={t} value={t}>
                    {t === 'antd' ? 'Ant Design' : t === 'shadcn' ? 'shadcn/ui' : t[0]?.toUpperCase() + t.slice(1)}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              aria-pressed={settings.colorMode === 'dark'}
              onClick={() => settings.setColorMode(settings.colorMode === 'dark' ? 'light' : 'dark')}
              className="h-8 rounded-md border border-zinc-300 px-2.5 dark:border-zinc-700"
            >
              {settings.colorMode === 'dark' ? 'Dark' : 'Light'}
            </button>
            <button
              type="button"
              aria-pressed={settings.dir === 'rtl'}
              onClick={() => settings.setDir(settings.dir === 'rtl' ? 'ltr' : 'rtl')}
              className="h-8 rounded-md border border-zinc-300 px-2.5 dark:border-zinc-700"
            >
              {settings.dir.toUpperCase()}
            </button>
            {/* On phones the header is full; the links move into the ☰ menu. */}
            <div className="hidden sm:block">
              <RepoLinks />
            </div>
          </div>
        </div>
      </header>
      <div className="mx-auto flex max-w-[90rem] gap-8 px-4">
        <aside className={`${menuOpen ? 'fixed inset-0 top-14 z-30 block overflow-auto bg-white p-4 dark:bg-zinc-950' : 'hidden'} w-64 shrink-0 lg:sticky lg:top-14 lg:block lg:h-[calc(100vh-3.5rem)] lg:overflow-auto lg:py-6`}>
          {menuOpen ? (
            <div className="mb-4 sm:hidden">
              <RepoLinks />
            </div>
          ) : null}
          <SideNav onNavigate={() => setMenuOpen(false)} />
        </aside>
        <main id="content" className="min-w-0 flex-1 py-8">
          <article className="prose-docs max-w-none">
            <Outlet />
          </article>
        </main>
        <div className="py-8">
          <Toc />
        </div>
      </div>
    </div>
  );
}
