import { useMemo } from 'react';
import { DataGrid, type GridColumnDef, type ThemeOverrides } from '@normanaranez/react-gridwise';
import { people, type Person } from '../../examples/mockApi';
import { useDocsSettings } from '../DocsSettings';

/* ------------------------------------------------------------------------ */
/* Team directory: soft, roomy, people-first                                */
/* ------------------------------------------------------------------------ */

const AVATAR_HUES = [228, 262, 196, 330, 160, 24, 290, 205];
const STATUS_LABEL: Record<Person['status'], string> = { active: 'Active', 'on-leave': 'On leave', inactive: 'Inactive' };

const teamColumns: GridColumnDef<Person>[] = [
  {
    id: 'person',
    header: 'Person',
    size: 250,
    accessorFn: (p) => `${p.firstName} ${p.lastName}`,
    cell: ({ row }) => {
      const p = row.original;
      const hue = AVATAR_HUES[(p.firstName.charCodeAt(0) + p.lastName.charCodeAt(0)) % AVATAR_HUES.length];
      return (
        <span className="ov-person">
          <span className="ov-avatar" style={{ '--hue': hue } as React.CSSProperties} aria-hidden>
            {p.firstName[0]}
            {p.lastName[0]}
          </span>
          <span className="ov-person-text">
            <span className="ov-person-name">
              {p.firstName} {p.lastName}
            </span>
            <span className="ov-person-sub">{p.email}</span>
          </span>
        </span>
      );
    },
  },
  {
    accessorKey: 'title',
    header: 'Role',
    size: 180,
    cell: ({ row }) => (
      <span className="ov-person-text">
        <span>{row.original.title}</span>
        <span className="ov-person-sub">{row.original.department}</span>
      </span>
    ),
  },
  {
    accessorKey: 'status',
    header: 'Status',
    size: 120,
    meta: { filterType: 'set', valueFormatter: (v) => STATUS_LABEL[v as Person['status']] },
    cell: ({ getValue }) => {
      const s = getValue() as Person['status'];
      return <span className={`ov-status ov-status-${s}`}>{STATUS_LABEL[s]}</span>;
    },
  },
  {
    accessorKey: 'rating',
    header: 'Rating',
    size: 150,
    meta: { dataType: 'number', filterType: 'number', align: 'left' },
    cell: ({ getValue }) => {
      const r = getValue() as number;
      return (
        <span className="ov-meter">
          <span className="ov-meter-track" aria-hidden>
            <span className="ov-meter-fill" style={{ width: `${(r / 5) * 100}%` }} />
          </span>
          <span>{r.toFixed(1)}</span>
        </span>
      );
    },
  },
  { accessorKey: 'city', header: 'Office', size: 120 },
];

const teamTheme: ThemeOverrides = {
  name: 'overview-team',
  light: {
    bg: '#ffffff',
    headerBg: '#ffffff',
    headerText: '#5b5f7a',
    border: '#ebe8f4',
    rowHover: '#f7f5fd',
    rowStripe: '#ffffff',
    rowSelected: '#efeaff',
    text: '#24223a',
    textMuted: '#6d6a86',
    accent: '#6a4dff',
    accentText: '#ffffff',
    radius: '18px',
    fontSize: '14px',
    headerFontWeight: '500',
  },
  dark: {
    bg: '#17152a',
    headerBg: '#17152a',
    headerText: '#b5b1d1',
    border: '#2a2745',
    rowHover: '#1f1c38',
    rowStripe: '#17152a',
    rowSelected: '#2a2452',
    text: '#ecebf7',
    textMuted: '#a6a2c4',
    accent: '#9d8bff',
    accentText: '#17152a',
    menuBg: '#1f1c38',
    inputBg: '#17152a',
    inputBorder: '#3a3660',
    radius: '18px',
    fontSize: '14px',
    headerFontWeight: '500',
  },
  density: { standard: { rowHeight: 60, headerHeight: 44, cellPaddingX: 16 } },
};

/* ------------------------------------------------------------------------ */
/* Expense ledger: ruled, dense, numbers first                              */
/* ------------------------------------------------------------------------ */

interface Entry {
  id: string;
  date: string;
  payee: string;
  category: string;
  debit: number;
  credit: number;
  balance: number;
}

const PAYEES = ['Northwind Cloud', 'Office Lease', 'Blue Bottle', 'Payroll', 'Client: Fabrikam', 'Client: Contoso', 'Rail Pass', 'Design Weekly', 'Hotel Lumen', 'Paperclip Supply'];
const CATEGORY: Record<string, string> = {
  'Northwind Cloud': 'Software',
  'Office Lease': 'Rent',
  'Blue Bottle': 'Meals',
  Payroll: 'Salaries',
  'Client: Fabrikam': 'Income',
  'Client: Contoso': 'Income',
  'Rail Pass': 'Travel',
  'Design Weekly': 'Software',
  'Hotel Lumen': 'Travel',
  'Paperclip Supply': 'Office',
};

function ledger(count: number): Entry[] {
  let seed = 11;
  const r = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  let balance = 48_000;
  const day = new Date('2026-01-02T00:00:00Z').getTime();
  return Array.from({ length: count }, (_, i) => {
    const payee = PAYEES[Math.floor(r() * PAYEES.length)]!;
    const income = CATEGORY[payee] === 'Income';
    const amount = Math.round((income ? 2_000 + r() * 9_000 : 15 + r() * (payee === 'Payroll' ? 9_000 : 900)) * 100) / 100;
    balance = Math.round((balance + (income ? amount : -amount)) * 100) / 100;
    return {
      id: String(i),
      date: new Date(day + i * 86_400_000 * 0.9).toISOString().slice(0, 10),
      payee,
      category: CATEGORY[payee]!,
      debit: income ? 0 : amount,
      credit: income ? amount : 0,
      balance,
    };
  });
}

const amount = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const blankZero = (v: unknown) => ((v as number) ? amount.format(v as number) : '');

const ledgerColumns: GridColumnDef<Entry>[] = [
  { accessorKey: 'date', header: 'Date', size: 110, meta: { filterType: 'date' } },
  { accessorKey: 'payee', header: 'Payee', size: 170 },
  {
    accessorKey: 'category',
    header: 'Category',
    size: 120,
    meta: { filterType: 'set' },
    cell: ({ getValue }) => <span className="ov-tag">{getValue() as string}</span>,
  },
  { accessorKey: 'debit', header: 'Debit', size: 110, meta: { dataType: 'number', filterType: 'number', valueFormatter: blankZero } },
  {
    accessorKey: 'credit',
    header: 'Credit',
    size: 110,
    meta: { dataType: 'number', filterType: 'number', valueFormatter: blankZero },
    cell: ({ getValue }) => <span className="ov-credit">{blankZero(getValue())}</span>,
  },
  {
    accessorKey: 'balance',
    header: 'Balance',
    size: 120,
    meta: { dataType: 'number', filterType: 'number', valueFormatter: (v) => amount.format(v as number) },
    cell: ({ getValue }) => <span className="font-semibold">{amount.format(getValue() as number)}</span>,
  },
];

const ledgerTheme: ThemeOverrides = {
  name: 'overview-ledger',
  light: {
    bg: '#ffffff',
    headerBg: '#1d4b39',
    headerText: '#f1f8f4',
    border: '#cfe2d6',
    rowHover: '#e6f2ea',
    rowStripe: '#f2f8f4',
    rowSelected: '#d5ecdd',
    text: '#17261f',
    textMuted: '#4c6157',
    accent: '#1d6b4f',
    accentText: '#ffffff',
    radius: '4px',
    fontSize: '13px',
    headerFontWeight: '600',
  },
  dark: {
    bg: '#0f1a15',
    headerBg: '#1d4b39',
    headerText: '#e3f1e9',
    border: '#24382e',
    rowHover: '#17271f',
    rowStripe: '#13211a',
    rowSelected: '#1c3529',
    text: '#e3f1e9',
    textMuted: '#9db8aa',
    accent: '#5cc596',
    accentText: '#0f1a15',
    menuBg: '#17271f',
    inputBg: '#0f1a15',
    inputBorder: '#2e4a3c',
    radius: '4px',
    fontSize: '13px',
    headerFontWeight: '600',
  },
  density: { standard: { rowHeight: 30, headerHeight: 36, cellPaddingX: 10 } },
};

export function StyledShowcase() {
  const { colorMode } = useDocsSettings();
  const team = useMemo(() => people(200), []);
  const entries = useMemo(() => ledger(400), []);
  return (
    <div className="ov-showcase">
      <figure>
        <DataGrid
          columns={teamColumns}
          data={team}
          getRowId={(p) => p.id}
          theme={teamTheme}
          colorMode={colorMode}
          selectionMode="multiple"
          checkboxSelection
          showToolbar={false}
          height={420}
          aria-label="Team directory"
        />
        <figcaption>
          <strong>Team directory.</strong> Theme tokens for the colours, an 18px radius and 60px rows; cell renderers for the avatar,
          status pill and rating bar.
        </figcaption>
      </figure>
      <figure>
        <DataGrid
          columns={ledgerColumns}
          data={entries}
          getRowId={(e) => e.id}
          theme={ledgerTheme}
          colorMode={colorMode}
          showToolbar={false}
          enableCellSelection
          height={420}
          aria-label="Expense ledger"
        />
        <figcaption>
          <strong>Expense ledger.</strong> Ruled stripes, a solid header and 30px rows; value formatters keep copy and export as plain
          numbers. Drag across cells and copy them into a spreadsheet.
        </figcaption>
      </figure>
    </div>
  );
}
