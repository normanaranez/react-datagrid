import { Link } from 'react-router';
import { BMC_URL, GITHUB_URL, NPM_URL, SPONSOR_URL } from '../../brand/links';
import { BrandLogo } from './BrandLogo';
import { CoffeeIcon, HeartIcon } from './Icons';
import { GithubIcon, NpmIcon } from '../RepoLinks';

const COLUMNS: { title: string; links: { label: string; to?: string; href?: string }[] }[] = [
  {
    title: 'Docs',
    links: [
      { label: 'Getting started', to: '/getting-started' },
      { label: 'Playground', to: '/playground' },
      { label: 'API reference', to: '/api/props' },
      { label: 'Theming', to: '/theming' },
      { label: 'Recipes', to: '/recipes' },
    ],
  },
  {
    title: 'Community',
    links: [
      { label: 'GitHub', href: GITHUB_URL },
      { label: 'Issues', href: `${GITHUB_URL}/issues` },
      { label: 'Discussions', href: `${GITHUB_URL}/discussions` },
      { label: 'Contributing', to: '/contributing' },
      { label: 'Changelog', to: '/changelog' },
    ],
  },
  {
    title: 'Support',
    links: [
      { label: 'Sponsor on GitHub', href: SPONSOR_URL },
      { label: 'Buy me a coffee', href: BMC_URL },
      { label: 'npm package', href: NPM_URL },
    ],
  },
];

const YEAR = new Date().getFullYear();

const linkClass = 'text-sm text-fg-muted transition-colors hover:text-heading';

export function SiteFooter() {
  return (
    <footer className="relative mt-24 overflow-hidden border-t border-line">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-px mx-auto h-px max-w-3xl bg-[image:var(--gw-gradient-primary)] opacity-70" />
      <div className="mx-auto grid max-w-[90rem] gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div className="max-w-xs">
          <BrandLogo />
          <p className="mt-4 text-sm leading-relaxed text-fg-muted">
            The fast, flexible React data grid. Free and open source under the MIT license.
          </p>
          <div className="mt-5 flex items-center gap-2">
            <a href={GITHUB_URL} target="_blank" rel="noreferrer" aria-label="GitHub repository" className="flex size-9 items-center justify-center rounded-[var(--radius-control)] border border-line text-heading hover:bg-hover">
              <GithubIcon />
            </a>
            <a href={NPM_URL} target="_blank" rel="noreferrer" aria-label="npm package" className="flex size-9 items-center justify-center rounded-[var(--radius-control)] border border-line text-heading hover:bg-hover">
              <NpmIcon />
            </a>
            <a href={SPONSOR_URL} target="_blank" rel="noreferrer" aria-label="Sponsor on GitHub" className="flex size-9 items-center justify-center rounded-[var(--radius-control)] border border-line text-gw-blue-700 hover:bg-hover dark:text-gw-mint-400">
              <HeartIcon />
            </a>
            <a href={BMC_URL} target="_blank" rel="noreferrer" aria-label="Buy me a coffee" className="flex size-9 items-center justify-center rounded-[var(--radius-control)] border border-line text-heading hover:bg-hover">
              <CoffeeIcon />
            </a>
          </div>
        </div>
        {COLUMNS.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <h2 className="text-sm font-bold">{col.title}</h2>
            <ul className="mt-4 space-y-2.5">
              {col.links.map((l) => (
                <li key={l.label}>
                  {l.to ? (
                    <Link to={l.to} className={linkClass}>
                      {l.label}
                    </Link>
                  ) : (
                    <a href={l.href} target="_blank" rel="noreferrer" className={linkClass}>
                      {l.label}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-line">
        <p className="mx-auto max-w-[90rem] px-4 py-6 text-xs text-fg-muted sm:px-6">
          © {YEAR} Norman Aranez · MIT License · v{__LIB_VERSION__}
        </p>
      </div>
    </footer>
  );
}
