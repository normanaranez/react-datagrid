import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';
import { allPages, nav } from '../nav';
import { RepoLinks } from './RepoLinks';
import { ExampleSettings } from './site/ExampleSettings';
import { CloseIcon } from './site/Icons';
import { SiteFooter } from './site/SiteFooter';
import { SiteHeader } from './site/SiteHeader';
import { SponsorButton } from './site/SponsorButton';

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
    <nav aria-label="On this page" className="sticky top-24 hidden max-h-[calc(100vh-7rem)] w-56 shrink-0 overflow-auto text-sm xl:block">
      <p className="mb-3 text-xs font-bold tracking-wider text-heading uppercase">On this page</p>
      <ul className="space-y-2 border-s border-line">
        {headings.map((h) => (
          <li key={h.id} className={h.level === 3 ? 'ps-6' : 'ps-3'}>
            <a href={`#${h.id}`} className="-ms-px block text-fg-muted transition-colors hover:text-heading">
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
    <nav aria-label="Documentation" className="flex flex-col gap-6 text-sm">
      <input
        type="search"
        aria-label="Search documentation"
        placeholder="Filter pages…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className="h-9 w-full rounded-[var(--radius-control)] border border-line bg-page px-3 text-heading placeholder:text-fg-muted"
      />
      {sections.length === 0 ? <p className="text-fg-muted">No pages match “{query}”.</p> : null}
      {sections.map((section) => (
        <div key={section.title}>
          <p className="mb-2 text-xs font-bold tracking-wider text-heading uppercase">{section.title}</p>
          <ul className="space-y-0.5 border-s border-line">
            {section.pages.map((p) => (
              <li key={p.slug}>
                <NavLink
                  to={`/${p.slug}`}
                  end
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    `-ms-px flex items-center gap-2 border-s-2 py-1.5 ps-3 transition-colors ${
                      isActive ? 'border-gw-blue-500 font-semibold text-link' : 'border-transparent text-fg-muted hover:border-line-strong hover:text-heading'
                    }`
                  }
                >
                  {p.title}
                  {p.advanced ? (
                    <span className="rounded-full border border-line px-1.5 text-[10px] font-semibold tracking-wide text-fg-muted uppercase">Advanced</span>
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

/** Slide-out navigation for small screens. */
function Drawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    panel.current?.querySelector<HTMLElement>('button, a, input')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      opener?.focus();
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      <div className="gw-fade-in absolute inset-0 bg-gw-navy-950/60 backdrop-blur-sm" onClick={onClose} aria-hidden />
      <div
        id="site-drawer"
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label="Navigation"
        className="gw-slide-in absolute inset-y-0 start-0 flex w-[min(20rem,88vw)] flex-col gap-5 overflow-auto border-e border-line bg-page p-4"
      >
        <div className="flex items-center justify-between">
          <span className="font-display font-bold text-heading">Menu</span>
          <button type="button" aria-label="Close navigation" onClick={onClose} className="flex size-9 items-center justify-center rounded-[var(--radius-control)] text-heading hover:bg-hover">
            <CloseIcon />
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <RepoLinks />
          <SponsorButton />
        </div>
        <ExampleSettings showLabel />
        <SideNav onNavigate={onClose} />
      </div>
    </div>
  );
}

export function DocLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  // Stable, so the drawer's focus effect runs only when it opens or closes.
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const location = useLocation();
  const slug = location.pathname.replace(/^\/|\/$/g, '');
  const page = allPages.find((p) => p.slug === slug);
  const full = page?.layout === 'full';

  useEffect(() => {
    if (!location.hash) window.scrollTo(0, 0);
  }, [location.pathname, location.hash]);

  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:fixed focus:start-3 focus:top-3 focus:z-[60] focus:rounded-[var(--radius-control)] focus:bg-page focus:px-4 focus:py-2 focus:font-semibold focus:text-heading focus:shadow-lg"
      >
        Skip to content
      </a>
      <SiteHeader menuOpen={menuOpen} onOpenMenu={() => setMenuOpen(true)} />
      <Drawer open={menuOpen} onClose={closeMenu} />
      {full ? (
        <main id="content" key={location.pathname} className="gw-page-in flex-1">
          <Outlet />
        </main>
      ) : (
        <div className="mx-auto flex w-full max-w-[90rem] flex-1 gap-10 px-4 sm:px-6">
          <aside className="hidden w-60 shrink-0 lg:sticky lg:top-16 lg:block lg:h-[calc(100vh-4rem)] lg:overflow-auto lg:py-8 lg:pe-2">
            <SideNav />
          </aside>
          <main id="content" className="min-w-0 flex-1 py-10">
            <article key={location.pathname} className="gw-page-in prose-docs max-w-none">
              <Outlet />
            </article>
          </main>
          <div className="py-10">
            <Toc />
          </div>
        </div>
      )}
      <SiteFooter />
    </div>
  );
}
