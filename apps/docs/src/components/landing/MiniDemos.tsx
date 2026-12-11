import { useEffect, useMemo, useRef, useState } from 'react';
import { DataGrid, themes, type GridColumnDef, type ThemeName } from '@normanaranez/react-gridwise';
import { currency, people, type Person } from '../../examples/mockApi';
import { gridThemeFor, type DocsThemeName } from '../../brand/gridTheme';
import { ExampleFrame, useDocsSettings } from '../DocsSettings';

/* ---------------- 100,000 rows, virtualized ---------------- */

interface Order {
  id: number;
  customer: string;
  city: string;
  amount: number;
}
const CUSTOMERS = ['Arc Labs', 'Bolt & Co', 'Cedar Inc', 'Delta Works', 'Ember AG', 'Fjord Ltd', 'Grove Studio', 'Helix Corp'];
const CITIES = ['Lisbon', 'Osaka', 'Austin', 'Nairobi', 'Lyon', 'Seoul', 'Lima', 'Oslo'];
const ROWS = 100_000;
function makeOrders(): Order[] {
  let seed = 7;
  const r = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  return Array.from({ length: ROWS }, (_, i) => ({
    id: i + 1,
    customer: CUSTOMERS[Math.floor(r() * CUSTOMERS.length)]!,
    city: CITIES[Math.floor(r() * CITIES.length)]!,
    amount: Math.round(r() * 1_000_000) / 100,
  }));
}
const usd = currency();
const orderColumns: GridColumnDef<Order>[] = [
  { accessorKey: 'id', header: 'Order', size: 110, meta: { dataType: 'number' } },
  { accessorKey: 'customer', header: 'Customer', size: 240 },
  { accessorKey: 'city', header: 'City', size: 200 },
  { accessorKey: 'amount', header: 'Amount', size: 200, meta: { dataType: 'number', valueFormatter: (v) => usd.format(Number(v)) } },
];
const whole = new Intl.NumberFormat('en-US');

export function VirtualDemo() {
  const data = useMemo(() => makeOrders(), []);
  const box = useRef<HTMLDivElement>(null);
  const [inDom, setInDom] = useState(0);
  // Count the row elements actually in the DOM: that's what virtualization keeps small.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let raf = 0;
    const count = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setInDom(el.querySelectorAll('[role="row"][aria-rowindex]').length));
    };
    count();
    el.addEventListener('scroll', count, true);
    const mo = new MutationObserver(count);
    mo.observe(el, { childList: true, subtree: true });
    return () => {
      el.removeEventListener('scroll', count, true);
      mo.disconnect();
      cancelAnimationFrame(raf);
    };
  }, []);
  return (
    <div ref={box}>
      <ExampleFrame>
        <DataGrid columns={orderColumns} data={data} getRowId={(r) => String(r.id)} height={390} showToolbar={false} aria-label="100,000 orders" />
      </ExampleFrame>
      <p className="mt-3 flex flex-wrap items-baseline gap-x-2 text-sm text-fg-muted" aria-live="off">
        <span className="font-display text-lg font-extrabold text-heading tabular-nums">{whole.format(inDom)}</span>
        rows in the DOM out of
        <span className="font-semibold text-heading tabular-nums">{whole.format(ROWS)}</span>. Scroll the grid and watch it stay
        small.
      </p>
    </div>
  );
}

/* ---------------- Sorting & filtering ---------------- */

const team = people(300);
const filterColumns: GridColumnDef<Person>[] = [
  { accessorKey: 'firstName', header: 'Name', size: 110 },
  { accessorKey: 'department', header: 'Department', size: 130, meta: { filterType: 'set' } },
  { accessorKey: 'age', header: 'Age', size: 80, meta: { dataType: 'number', filterType: 'number' } },
];
const sortedInit = { sorting: [{ id: 'age', desc: true }], density: 'compact' as const };

export function FilterDemo() {
  return (
    <ExampleFrame>
      <DataGrid
        columns={filterColumns}
        data={team}
        getRowId={(r) => r.id}
        height={240}
        floatingFilters
        showToolbar={false}
        initialConfig={sortedInit}
        aria-label="Sortable, filterable team"
      />
    </ExampleFrame>
  );
}

/* ---------------- Theming ---------------- */

const THEME_CHOICES: DocsThemeName[] = ['gridwise', ...(Object.keys(themes) as ThemeName[])];
const themeLabel = (t: DocsThemeName) =>
  t === 'gridwise' ? 'GridWise' : t === 'antd' ? 'Ant Design' : t === 'shadcn' ? 'shadcn/ui' : t[0]!.toUpperCase() + t.slice(1);
const themeColumns: GridColumnDef<Person>[] = [
  { accessorKey: 'firstName', header: 'Name', size: 150 },
  { accessorKey: 'title', header: 'Title', size: 190 },
  { accessorKey: 'city', header: 'City', size: 170 },
];

export function ThemeDemo() {
  const { colorMode } = useDocsSettings();
  const [theme, setTheme] = useState<DocsThemeName>('gridwise');
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Grid theme">
        {THEME_CHOICES.map((t) => (
          <button key={t} type="button" className="ov-chip" aria-pressed={theme === t} onClick={() => setTheme(t)}>
            {themeLabel(t)}
          </button>
        ))}
      </div>
      <DataGrid
        columns={themeColumns}
        data={team}
        getRowId={(r) => r.id}
        theme={gridThemeFor(theme)}
        colorMode={colorMode}
        height={200}
        showToolbar={false}
        selectionMode="multiple"
        checkboxSelection
        aria-label={`Grid with the ${themeLabel(theme)} theme`}
      />
    </div>
  );
}

/* ---------------- Grouping & aggregation ---------------- */

const groupColumns: GridColumnDef<Person>[] = [
  { accessorKey: 'department', header: 'Department', size: 210 },
  { accessorKey: 'salary', header: 'Salary (sum)', size: 140, meta: { dataType: 'number', aggregation: 'sum', valueFormatter: (v) => usd.format(Number(v)) } },
];
const groupedInit = { grouping: ['department'], density: 'compact' as const };

export function GroupingDemo() {
  return (
    <ExampleFrame>
      <DataGrid
        columns={groupColumns}
        data={team}
        getRowId={(r) => r.id}
        height={240}
        showToolbar={false}
        initialConfig={groupedInit}
        aria-label="Team grouped by department"
      />
    </ExampleFrame>
  );
}

/* ---------------- Cell ranges & export ---------------- */

const rangeColumns: GridColumnDef<Person>[] = [
  { accessorKey: 'firstName', header: 'Name', size: 110 },
  { accessorKey: 'city', header: 'City', size: 100 },
  { accessorKey: 'salary', header: 'Salary', size: 120, meta: { dataType: 'number', valueFormatter: (v) => usd.format(Number(v)) } },
];

const compact = { density: 'compact' as const };

export function RangeDemo() {
  return (
    <ExampleFrame>
      <DataGrid
        columns={rangeColumns}
        data={team}
        getRowId={(r) => r.id}
        height={240}
        enableCellSelection
        initialConfig={compact}
        aria-label="Select cells and copy them"
      />
    </ExampleFrame>
  );
}
