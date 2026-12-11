import { Reveal } from './Reveal';

/*
 * Every competitor cell was checked against that project's own docs on 2026-12-11 (sources below).
 * GridWise cells describe what the library ships today; "Not yet" means typed in the API but not built.
 * Rows where a competitor fact could not be confirmed were left out.
 */
type Cell = { v: 'yes' } | { v: 'paid'; tier: string } | { v: 'partial'; note: string } | { v: 'logic' } | { v: 'no'; note?: string };

const yes: Cell = { v: 'yes' };
const logic: Cell = { v: 'logic' };
const paid = (tier: string): Cell => ({ v: 'paid', tier });
const partial = (note: string): Cell => ({ v: 'partial', note });

const PRODUCTS = ['GridWise', 'AG Grid Community', 'MUI X Data Grid (free)', 'TanStack Table'] as const;

const ROWS: { feature: string; cells: [Cell, Cell, Cell, Cell] }[] = [
  { feature: 'Row virtualization', cells: [yes, yes, partial('Up to 100 rows; Pro beyond'), logic] },
  { feature: 'Column virtualization', cells: [yes, yes, yes, logic] },
  { feature: 'Multi-column sorting', cells: [yes, yes, paid('Pro'), logic] },
  { feature: 'Set (checkbox list) filters', cells: [yes, paid('Enterprise'), partial('One filter at a time; Pro for more'), logic] },
  { feature: 'Multi-row checkbox selection', cells: [yes, yes, paid('Pro'), logic] },
  { feature: 'Drag-and-drop column reordering', cells: [yes, yes, paid('Pro'), logic] },
  { feature: 'Column pinning', cells: [yes, yes, paid('Pro'), logic] },
  { feature: 'Grouped column headers', cells: [yes, yes, yes, logic] },
  { feature: 'Row grouping & aggregation', cells: [yes, paid('Enterprise'), paid('Premium'), logic] },
  { feature: 'Tree data', cells: [yes, paid('Enterprise'), paid('Pro'), logic] },
  { feature: 'CSV export', cells: [yes, yes, yes, { v: 'no' }] },
  { feature: 'Excel (.xlsx) export', cells: [yes, paid('Enterprise'), paid('Premium'), { v: 'no' }] },
  { feature: 'Cell range selection + copy', cells: [yes, paid('Enterprise'), partial('Copy free; ranges Premium'), partial('Range logic; you write the clipboard code')] },
  { feature: 'Right-to-left layouts', cells: [yes, yes, yes, partial('RTL-aware pinning and resizing')] },
  { feature: 'Cell editing', cells: [{ v: 'no', note: 'Not yet' }, yes, yes, { v: 'no' }] },
  { feature: 'Master-detail rows', cells: [{ v: 'no', note: 'Not yet' }, paid('Enterprise'), paid('Pro'), logic] },
  { feature: 'Free-tier license', cells: [{ v: 'partial', note: 'MIT' }, { v: 'partial', note: 'MIT' }, { v: 'partial', note: 'MIT' }, { v: 'partial', note: 'MIT' }] },
];

const SOURCES = [
  ['AG Grid: Community vs Enterprise', 'https://www.ag-grid.com/react-data-grid/community-vs-enterprise/'],
  ['AG Grid: row sorting', 'https://www.ag-grid.com/react-data-grid/row-sorting/'],
  ['AG Grid: filtering', 'https://www.ag-grid.com/react-data-grid/filtering/'],
  ['AG Grid: CSV export', 'https://www.ag-grid.com/react-data-grid/csv-export/'],
  ['AG Grid: RTL', 'https://www.ag-grid.com/react-data-grid/rtl/'],
  ['MUI X: virtualization', 'https://mui.com/x/react-data-grid/virtualization/'],
  ['MUI X: sorting', 'https://mui.com/x/react-data-grid/sorting/'],
  ['MUI X: filtering', 'https://mui.com/x/react-data-grid/filtering/'],
  ['MUI X: row selection', 'https://mui.com/x/react-data-grid/row-selection/'],
  ['MUI X: column ordering', 'https://mui.com/x/react-data-grid/column-ordering/'],
  ['MUI X: column pinning', 'https://mui.com/x/react-data-grid/column-pinning/'],
  ['MUI X: row grouping', 'https://mui.com/x/react-data-grid/row-grouping/'],
  ['MUI X: tree data', 'https://mui.com/x/react-data-grid/tree-data/'],
  ['MUI X: master-detail', 'https://mui.com/x/react-data-grid/master-detail/'],
  ['MUI X: export', 'https://mui.com/x/react-data-grid/export/'],
  ['MUI X: cell selection', 'https://mui.com/x/react-data-grid/cell-selection/'],
  ['TanStack Table: overview', 'https://tanstack.com/table/latest/docs/overview'],
  ['TanStack Table: cell selection', 'https://tanstack.com/table/latest/docs/framework/react/guide/cell-selection'],
] as const;

const Check = () => (
  <svg viewBox="0 0 16 16" width="20" height="20" aria-hidden className="text-gw-blue-700 dark:text-gw-mint-400">
    <circle cx="8" cy="8" r="7.25" fill="currentColor" opacity="0.18" />
    <path d="M4.75 8.25 7 10.5l4.25-4.75" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

function CellView({ cell }: { cell: Cell }) {
  switch (cell.v) {
    case 'yes':
      return (
        <span className="inline-flex items-center gap-1.5">
          <Check />
          <span className="sr-only">Yes</span>
        </span>
      );
    case 'paid':
      return <span className="rounded-full border border-line px-2 py-0.5 text-xs font-semibold text-fg-muted">{cell.tier}</span>;
    case 'partial':
      return <span className="text-xs">{cell.note}</span>;
    case 'logic':
      return <span className="text-xs text-fg-muted">Logic only</span>;
    case 'no':
      return <span className="text-xs text-fg-muted">{cell.note ?? 'No'}</span>;
  }
}

export function Comparison() {
  return (
    <section className="ov-section" aria-labelledby="compare">
      <div className="ov-container">
        <Reveal className="mx-auto max-w-2xl text-center">
          <p className="ov-eyebrow">How it compares</p>
          <h2 id="compare" className="ov-h2 mt-3">
            The features other grids <span className="gw-gradient-text">charge for</span>
          </h2>
          <p className="ov-lead mt-4">
            Free tiers only. A tier name means the feature needs that paid plan; "logic only" means you build the UI yourself.
          </p>
        </Reveal>
        {/* relative: the screen-reader-only labels are absolutely positioned and must stay inside the scroll box. */}
        <Reveal className="gw-card relative mt-12 overflow-x-auto">
          <table className="w-full min-w-[46rem] border-collapse text-sm">
            <caption className="sr-only">Feature comparison of GridWise and the free tiers of other React data grids</caption>
            <thead>
              <tr className="border-b border-line">
                <th scope="col" className="px-5 py-4 text-start font-semibold text-fg-muted">
                  Feature
                </th>
                {PRODUCTS.map((p, n) => (
                  <th
                    key={p}
                    scope="col"
                    className={`px-4 py-4 text-start font-display font-bold ${n === 0 ? 'bg-gw-blue-500/10 text-heading' : 'text-heading'}`}
                  >
                    {n === 0 ? <span className="gw-gradient-text">{p}</span> : p}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ROWS.map((row) => (
                <tr key={row.feature} className="border-b border-line last:border-0 hover:bg-hover">
                  <th scope="row" className="px-5 py-3 text-start font-medium text-heading">
                    {row.feature}
                  </th>
                  {row.cells.map((c, n) => (
                    <td key={n} className={`px-4 py-3 align-middle ${n === 0 ? 'bg-gw-blue-500/10' : ''}`}>
                      <CellView cell={c} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </Reveal>
        <details className="mt-5 text-sm text-fg-muted">
          <summary className="cursor-pointer font-medium text-heading">Sources (checked 11 December 2026)</summary>
          <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
            {SOURCES.map(([label, href]) => (
              <li key={href}>
                <a href={href} target="_blank" rel="noreferrer" className="text-link underline-offset-2 hover:underline">
                  {label}
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-3">
            Spot something out of date?{' '}
            <a href="https://github.com/normanaranez/react-gridwise/issues/new" target="_blank" rel="noreferrer" className="text-link underline">
              Open an issue
            </a>{' '}
            and it will be fixed.
          </p>
        </details>
      </div>
    </section>
  );
}
