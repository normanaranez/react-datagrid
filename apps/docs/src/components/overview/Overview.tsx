import { useState } from 'react';
import { Link } from 'react-router';
import { Example } from '../Example';
import { LiveMarket } from './LiveMarket';
import { StyledShowcase } from './StyledShowcase';
import './overview.css';

const INSTALL = 'pnpm add @normanaranez/react-gridwise';

function InstallCommand() {
  const [copied, setCopied] = useState(false);
  return (
    <div className="ov-install">
      <code>{INSTALL}</code>
      <button
        type="button"
        onClick={() => {
          void navigator.clipboard?.writeText(INSTALL).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          });
        }}
      >
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
}

const FEATURES: { title: string; items: { to: string; name: string; text: string }[] }[] = [
  {
    title: 'Data',
    items: [
      { to: '/features/virtualization', name: 'Virtualization', text: 'Only visible rows and columns are rendered.' },
      { to: '/features/infinite-scroll', name: 'Infinite scroll', text: 'Load pages from any API, with React Query support.' },
      { to: '/features/tree-data', name: 'Tree data', text: 'Folders, org charts and other nested rows.' },
      { to: '/features/export', name: 'Export', text: 'CSV and Excel, with grouped headers.' },
    ],
  },
  {
    title: 'Columns',
    items: [
      { to: '/features/grouped-columns', name: 'Grouped columns', text: 'Nested headers that move as a unit.' },
      { to: '/features/drag-and-drop', name: 'Drag and drop', text: 'Reorder columns; groups stay together.' },
      { to: '/features/pinning', name: 'Pinning', text: 'Freeze columns to either side.' },
      { to: '/features/sidebar', name: 'Columns sidebar', text: 'Show, hide and find columns.' },
    ],
  },
  {
    title: 'Finding rows',
    items: [
      { to: '/features/sorting', name: 'Sorting', text: 'Multi-column, on the client or the server.' },
      { to: '/features/filtering', name: 'Filtering', text: 'Text, number, date and set filters, plus quick search.' },
      { to: '/features/row-selection', name: 'Row selection', text: 'Checkboxes and select-all across pages.' },
      { to: '/features/cell-range', name: 'Cell ranges', text: 'Select cells and copy them like a spreadsheet.' },
    ],
  },
  {
    title: 'Fitting in',
    items: [
      { to: '/theming', name: 'Theming', text: 'Tokens, dark mode, densities and five presets.' },
      { to: '/features/persistence', name: 'Persistence', text: 'Save layouts, with undo and redo.' },
      { to: '/features/i18n-rtl', name: 'i18n and RTL', text: 'Every string translatable; right-to-left layouts.' },
      { to: '/hotkeys', name: 'Keyboard', text: 'Full keyboard use and configurable hotkeys.' },
    ],
  },
];

export function Overview() {
  return (
    <div className="ov">
      <header className="ov-hero">
        <img src={`${import.meta.env.BASE_URL}logo.png`} alt="GridWise" width={72} height={68} className="ov-logo" />
        <h1>A React data grid that keeps up with live data</h1>
        <p className="ov-lead">
          Sort, filter and scroll while thousands of prices change every second below. Built on TanStack Table and TanStack Virtual,
          styled with Tailwind, and typed from end to end.
        </p>
        <div className="ov-actions">
          <Link to="/getting-started" className="ov-cta">
            Get started
          </Link>
          <InstallCommand />
        </div>
      </header>

      <LiveMarket />

      <section className="ov-section" aria-labelledby="style-it">
        <h2 id="style-it">Make it look like your product</h2>
        <p className="ov-section-lead">
          These two grids are the same component as the one above. Only theme tokens and cell renderers change, and both live in your
          code, not in the library.
        </p>
        <StyledShowcase />
      </section>

      <section className="ov-section" aria-labelledby="included">
        <h2 id="included">What's included</h2>
        <div className="ov-features">
          {FEATURES.map((group) => (
            <div key={group.title}>
              <h3>{group.title}</h3>
              <ul>
                {group.items.map((item) => (
                  <li key={item.to}>
                    <Link to={item.to}>{item.name}</Link>
                    <span>{item.text}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="ov-section" aria-labelledby="everything">
        <h2 id="everything">Everything switched on</h2>
        <p className="ov-section-lead">
          One grid with grouped columns, infinite scroll, filters, selection, cell ranges, the sidebar and saved views. Open the code to
          see the props.
        </p>
        <Example name="KitchenSink" title="Everything on" />
      </section>
    </div>
  );
}
