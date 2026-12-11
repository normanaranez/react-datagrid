import { NavLink } from 'react-router';
import { RepoLinks } from '../RepoLinks';
import { BrandLogo } from './BrandLogo';
import { ExampleSettings } from './ExampleSettings';
import { MenuIcon } from './Icons';
import { CoffeeButton, SponsorButton } from './SponsorButton';
import { ThemeToggle } from './ThemeToggle';

const LINKS = [
  { to: '/getting-started', label: 'Docs' },
  { to: '/playground', label: 'Playground' },
  { to: '/api/props', label: 'API' },
  { to: '/theming', label: 'Theming' },
];

export function SiteHeader({ onOpenMenu, menuOpen, searchSlot }: { onOpenMenu: () => void; menuOpen: boolean; searchSlot?: React.ReactNode }) {
  return (
    <header className="gw-glass sticky top-0 z-40 border-b border-line">
      <div className="mx-auto flex h-16 max-w-[90rem] items-center gap-3 px-4 sm:px-6">
        <button
          type="button"
          className="flex size-9 items-center justify-center rounded-[var(--radius-control)] text-heading hover:bg-hover lg:hidden"
          aria-label="Open navigation"
          aria-expanded={menuOpen}
          aria-controls="site-drawer"
          onClick={onOpenMenu}
        >
          <MenuIcon />
        </button>
        <BrandLogo />
        <span className="hidden rounded-full border border-line px-2 py-0.5 font-mono text-[11px] text-fg-muted sm:inline">
          v{__LIB_VERSION__}
        </span>
        <nav aria-label="Main" className="ms-4 hidden items-center gap-1 lg:flex">
          {LINKS.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              className={({ isActive }) =>
                `rounded-[var(--radius-control)] px-3 py-2 text-sm font-medium transition-colors hover:bg-hover ${isActive ? 'text-link' : 'text-heading'}`
              }
            >
              {l.label}
            </NavLink>
          ))}
        </nav>
        <div className="ms-auto flex items-center gap-2">
          {searchSlot}
          <div className="hidden 2xl:block">
            <ExampleSettings />
          </div>
          <ThemeToggle />
          {/* On phones the header is full; the repo links move into the menu. */}
          <div className="hidden md:block">
            <RepoLinks />
          </div>
          <div className="hidden items-center gap-2 sm:flex">
            <SponsorButton />
            <CoffeeButton />
          </div>
        </div>
      </div>
    </header>
  );
}
