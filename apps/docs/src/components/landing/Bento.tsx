import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { CodeBlock } from '../CodeBlock';
import { FilterDemo, GroupingDemo, RangeDemo, ThemeDemo, VirtualDemo } from './MiniDemos';
import { LazyMount } from './LazyMount';
import { Reveal } from './Reveal';

const i = { width: 18, height: 18, fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;
const ICONS = {
  rows: (
    <svg viewBox="0 0 24 24" {...i}>
      <path d="M4 6h16M4 12h16M4 18h10" />
    </svg>
  ),
  filter: (
    <svg viewBox="0 0 24 24" {...i}>
      <path d="M4 5h16l-6 7v6l-4 2v-8z" />
    </svg>
  ),
  palette: (
    <svg viewBox="0 0 24 24" {...i}>
      <path d="M12 3a9 9 0 1 0 0 18c1 0 1.5-.8 1.5-1.6 0-1.2-1-1.4-1-2.4s.8-1.5 1.8-1.5H17a4 4 0 0 0 4-4c0-4.7-4-8.5-9-8.5z" />
      <circle cx="7.5" cy="11" r="1" />
      <circle cx="10.5" cy="7" r="1" />
      <circle cx="15" cy="7.5" r="1" />
    </svg>
  ),
  ts: (
    <svg viewBox="0 0 24 24" {...i}>
      <rect x="3" y="3" width="18" height="18" rx="3" />
      <path d="M8 11h5M10.5 11v6M18 11.5c-.5-.6-1.2-.8-2-.6-1 .3-1.2 1.6-.3 2l1.4.6c.9.4.7 1.8-.4 2-.8.2-1.6-.1-2.1-.7" />
    </svg>
  ),
  bolt: (
    <svg viewBox="0 0 24 24" {...i}>
      <path d="M13 3 5 14h6l-1 7 8-11h-6z" />
    </svg>
  ),
  a11y: (
    <svg viewBox="0 0 24 24" {...i}>
      <circle cx="12" cy="4.5" r="1.5" />
      <path d="M5 8.5 12 10l7-1.5M12 10v4m0 0-3 6m3-6 3 6" />
    </svg>
  ),
  group: (
    <svg viewBox="0 0 24 24" {...i}>
      <path d="M4 5h6M4 5v14M4 12h6M4 19h6M14 5h6M14 12h6M14 19h6" />
    </svg>
  ),
  copy: (
    <svg viewBox="0 0 24 24" {...i}>
      <rect x="8" y="8" width="12" height="12" rx="2" />
      <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
    </svg>
  ),
};

function Card({
  icon,
  title,
  children,
  demo,
  className = '',
  delay,
  to,
}: {
  icon: keyof typeof ICONS;
  title: string;
  children: ReactNode;
  demo?: ReactNode;
  className?: string;
  delay: number;
  to?: string;
}) {
  return (
    <Reveal as="article" delay={delay} className={`ov-card ${className}`}>
      <div className="ov-card-body">
        <span className="ov-icon">{ICONS[icon]}</span>
        <h3>{to ? <Link to={to} className="hover:text-link">{title}</Link> : title}</h3>
        <div className="mt-1.5 text-[0.925rem] leading-relaxed text-fg-muted">{children}</div>
      </div>
      {demo ? <div className="ov-card-demo">{demo}</div> : null}
    </Reveal>
  );
}

const TS_SNIPPET = `const columns: GridColumnDef<Person>[] = [
  { accessorKey: 'firstName', header: 'Name' },
  { accessorKey: 'salary', header: 'Salary',
    meta: { dataType: 'number', aggregation: 'sum' } },
];

const grid = useRef<DataGridRef<Person>>(null);
const picked = grid.current?.getSelectedRows(); // Person[]`;

const SIZES = [
  { label: 'Every feature', kb: 109.6 },
  { label: 'Headless core', kb: 36.9 },
  { label: 'Stylesheet', kb: 3.3 },
];

const KEYS = ['↑', '↓', '←', '→', 'Enter', 'Space', 'Ctrl C'];

function KeyCaps() {
  const [active, setActive] = useState(0);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setInterval(() => setActive((a) => (a + 1) % KEYS.length), 900);
    return () => window.clearInterval(id);
  }, []);
  return (
    <div className="flex flex-wrap gap-1.5" aria-hidden>
      {KEYS.map((k, n) => (
        <kbd key={k} className={`ov-kbd transition-all ${n === active ? 'is-active' : ''}`}>
          {k}
        </kbd>
      ))}
    </div>
  );
}

export function Bento() {
  return (
    <section className="ov-section" aria-labelledby="why">
      <div className="ov-container">
        <Reveal className="mx-auto max-w-2xl text-center">
          <p className="ov-eyebrow">Why GridWise</p>
          <h2 id="why" className="ov-h2 mt-3">
            Everything a data-heavy app needs, <span className="gw-gradient-text">already wired up</span>
          </h2>
          <p className="ov-lead mt-4">Each card below is a live grid. Click, sort, filter and scroll them.</p>
        </Reveal>

        <div className="ov-bento mt-14">
          <Card
            icon="rows"
            title="100,000 rows, smooth"
            to="/features/virtualization"
            delay={0}
            className="lg:col-span-4 lg:row-span-2"
            demo={
              <LazyMount height={430} label="virtualized grid">
                <VirtualDemo />
              </LazyMount>
            }
          >
            Rows and columns are virtualized with TanStack Virtual, so only what's on screen is in the DOM, however much data you load.
          </Card>

          <Card icon="bolt" title="Small for what it does" delay={1} className="lg:col-span-2">
            <p className="ov-stat mt-3">
              110<span className="text-2xl"> kB</span>
            </p>
            <ul className="mt-5 space-y-3">
              {SIZES.map((s) => (
                <li key={s.label}>
                  <div className="mb-1 flex justify-between text-xs">
                    <span>{s.label}</span>
                    <span className="font-semibold text-heading tabular-nums">{s.kb} kB</span>
                  </div>
                  <div className="ov-bar">
                    <span style={{ width: `${Math.max(3, (s.kb / 110) * 100)}%` }} />
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-xs">Minified and brotli-compressed, React excluded. Checked by size-limit on every push.</p>
          </Card>

          <Card icon="a11y" title="Keyboard and screen reader first" to="/hotkeys" delay={2} className="lg:col-span-2">
            <p>
              ARIA <code className="font-mono text-xs">grid</code> and <code className="font-mono text-xs">treegrid</code> roles, full keyboard
              navigation, configurable hotkeys, right-to-left layouts and axe checks in CI.
            </p>
            <div className="mt-4">
              <KeyCaps />
            </div>
          </Card>

          <Card
            icon="filter"
            title="Sort and filter anything"
            to="/features/filtering"
            delay={0}
            className="lg:col-span-2"
            demo={
              <LazyMount height={240} label="filterable grid">
                <FilterDemo />
              </LazyMount>
            }
          >
            Multi-column sort, text, number, date and set filters, floating filters and quick search.
          </Card>

          <Card
            icon="group"
            title="Group and total"
            to="/advanced/row-grouping"
            delay={1}
            className="lg:col-span-2"
            demo={
              <LazyMount height={240} label="grouped grid">
                <GroupingDemo />
              </LazyMount>
            }
          >
            Group rows by any column, on the client or the server, with sums, averages and counts.
          </Card>

          <Card
            icon="copy"
            title="Copy like a spreadsheet"
            to="/features/cell-range"
            delay={2}
            className="lg:col-span-2"
            demo={
              <LazyMount height={240} label="cell range grid">
                <RangeDemo />
              </LazyMount>
            }
          >
            Drag across cells and press <kbd className="font-mono text-xs">Ctrl C</kbd>. Export CSV or Excel from the toolbar.
          </Card>

          <Card
            icon="palette"
            title="Make it yours"
            to="/theming"
            delay={0}
            className="lg:col-span-3"
            demo={
              <LazyMount height={250} label="themed grid">
                <ThemeDemo />
              </LazyMount>
            }
          >
            Design tokens, dark mode, three densities and presets for Material, Ant Design, Bootstrap, Chakra and shadcn/ui.
          </Card>

          <Card icon="ts" title="Typed end to end" to="/api/props" delay={1} className="lg:col-span-3" demo={<CodeBlock code={TS_SNIPPET} />}>
            Columns, rows, callbacks and the ref API all carry your row type, from the first column to the last selected row.
          </Card>
        </div>
      </div>
    </section>
  );
}
