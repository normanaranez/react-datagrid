import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { DataGrid, type GridColumnDef, type GridRow, type ThemeOverrides } from '@normanaranez/react-datagrid';
import { useDocsSettings } from '../DocsSettings';
import { CELLS_PER_CHANGE, createQuotes, tick, type Quote } from './market';

const ROW_OPTIONS = [1_000, 10_000, 100_000] as const;
/** Row changes per second. Each changed row updates 6 cells. */
const SPEED_OPTIONS = [200, 1_000, 2_000, 5_000, 10_000] as const;
const TICK_MS = 100;
const FLASH_MS = 700;

const money = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pct = new Intl.NumberFormat('en-US', { style: 'percent', minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: 'exceptZero' });
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const whole = new Intl.NumberFormat('en-US');

/** A number that flashes green or red for a moment when its row ticks. */
function Flash({ row, children }: { row: GridRow<Quote>; children: React.ReactNode }) {
  const q = row.original;
  const ref = useRef<HTMLSpanElement>(null);
  const mounted = useRef(false);
  useEffect(() => {
    // No flash on first mount, so rows scrolling into view stay calm.
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    if (q.dir === 0 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const tone = q.dir > 0 ? 'up' : 'down';
    ref.current?.animate(
      [{ backgroundColor: `var(--ov-${tone}-wash)`, color: `var(--ov-${tone})` }, {}],
      { duration: FLASH_MS, easing: 'ease-out' },
    );
  }, [q.at, q.dir]);
  return (
    <span ref={ref} className="ov-flash">
      {children}
    </span>
  );
}

function Sparkline({ values, up }: { values: number[]; up: boolean }) {
  if (values.length < 2) return null;
  let min = Infinity;
  let max = -Infinity;
  for (const v of values) {
    if (v < min) min = v;
    if (v > max) max = v;
  }
  const span = max - min || 1;
  const w = 96;
  const h = 22;
  const points = values.map((v, i) => `${((i / (values.length - 1)) * w).toFixed(1)},${(h - 2 - ((v - min) / span) * (h - 4)).toFixed(1)}`).join(' ');
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden className={up ? 'ov-up' : 'ov-down'}>
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

const columns: GridColumnDef<Quote>[] = [
  {
    accessorKey: 'symbol',
    header: 'Symbol',
    size: 96,
    cell: ({ getValue }) => <span className="font-semibold">{getValue() as string}</span>,
  },
  { accessorKey: 'name', header: 'Company', size: 150 },
  { accessorKey: 'sector', header: 'Sector', size: 110, meta: { filterType: 'set' } },
  {
    accessorKey: 'price',
    header: 'Price',
    size: 104,
    meta: { dataType: 'number', filterType: 'number' },
    cell: ({ row }) => <Flash row={row}>{money.format(row.original.price)}</Flash>,
  },
  {
    accessorKey: 'change',
    header: 'Change',
    size: 100,
    meta: { dataType: 'number', filterType: 'number' },
    cell: ({ row }) => {
      const c = row.original.change;
      return (
        <span className={c >= 0 ? 'ov-up' : 'ov-down'}>
          <span aria-hidden>{c >= 0 ? '▲ ' : '▼ '}</span>
          {money.format(Math.abs(c))}
          <span className="sr-only">{c >= 0 ? ' up' : ' down'}</span>
        </span>
      );
    },
  },
  {
    accessorKey: 'changePct',
    header: 'Change %',
    size: 104,
    meta: { dataType: 'number', filterType: 'number', valueFormatter: (v) => pct.format(v as number) },
    cell: ({ row }) => {
      const c = row.original.changePct;
      return <span className={`ov-pill ${c >= 0 ? 'ov-pill-up' : 'ov-pill-down'}`}>{pct.format(c)}</span>;
    },
  },
  {
    id: 'trend',
    header: 'Trend',
    size: 110,
    accessorFn: (q) => q.history,
    meta: { sortable: false, filterable: false, exportable: false, align: 'center' },
    cell: ({ row }) => <Sparkline values={row.original.history} up={row.original.change >= 0} />,
  },
  {
    accessorKey: 'bid',
    header: 'Bid',
    size: 88,
    meta: { dataType: 'number', filterType: 'number' },
    cell: ({ row }) => <Flash row={row}>{money.format(row.original.bid)}</Flash>,
  },
  {
    accessorKey: 'ask',
    header: 'Ask',
    size: 88,
    meta: { dataType: 'number', filterType: 'number' },
    cell: ({ row }) => <Flash row={row}>{money.format(row.original.ask)}</Flash>,
  },
  {
    accessorKey: 'volume',
    header: 'Volume',
    size: 92,
    meta: { dataType: 'number', filterType: 'number', valueFormatter: (v) => compact.format(v as number) },
  },
];

/** Demo-only look for this grid: theme tokens from the docs, not a library preset. */
const marketTheme: ThemeOverrides = {
  name: 'overview-market',
  light: {
    bg: '#ffffff',
    headerBg: '#eef2fa',
    headerText: '#121a33',
    border: '#dde3ee',
    rowHover: '#f0f4fd',
    rowStripe: '#f8faff',
    rowSelected: '#e1e8ff',
    text: '#121a33',
    textMuted: '#55607a',
    accent: '#3355ff',
    accentText: '#ffffff',
    radius: '14px',
    fontSize: '13px',
    headerFontWeight: '600',
  },
  dark: {
    bg: '#0e1426',
    headerBg: '#141c33',
    headerText: '#e6eaf5',
    border: '#25304d',
    rowHover: '#18223d',
    rowStripe: '#111930',
    rowSelected: '#1f2b55',
    text: '#e6eaf5',
    textMuted: '#9aa5c0',
    accent: '#8197ff',
    accentText: '#0e1426',
    menuBg: '#141c33',
    inputBg: '#0e1426',
    inputBorder: '#2d3a5c',
    radius: '14px',
    fontSize: '13px',
    headerFontWeight: '600',
  },
};

interface Stats {
  cellsPerSec: number;
  fps: number;
  renderMs: number;
}

export function LiveMarket() {
  const { colorMode } = useDocsSettings();
  const [rowCount, setRowCount] = useState<(typeof ROW_OPTIONS)[number]>(10_000);
  const [speed, setSpeed] = useState<(typeof SPEED_OPTIONS)[number]>(2_000);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(true);
  const [quotes, setQuotes] = useState(() => createQuotes(10_000));
  const [stats, setStats] = useState<Stats>({ cellsPerSec: 0, fps: 0, renderMs: 0 });
  const rootRef = useRef<HTMLElement>(null);

  // Measurements, kept in refs so measuring doesn't cause extra renders.
  const tickStart = useRef(0);
  const renderTimes = useRef<number[]>([]);
  const cellsThisSecond = useRef(0);

  // Don't burn CPU while the demo is scrolled away or the tab is hidden.
  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([entry]) => setVisible(!!entry?.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const running = !paused && visible;

  useEffect(() => {
    if (!running) return;
    const changes = Math.max(1, Math.round((speed * TICK_MS) / 1000));
    const id = window.setInterval(() => {
      if (document.hidden) return;
      const now = performance.now();
      tickStart.current = now;
      cellsThisSecond.current += changes * CELLS_PER_CHANGE;
      setQuotes((q) => tick(q, changes, now));
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [running, speed]);

  // Runs after the grid has committed the new rows: that's the render cost of one tick.
  useLayoutEffect(() => {
    if (!tickStart.current) return;
    renderTimes.current.push(performance.now() - tickStart.current);
    tickStart.current = 0;
  }, [quotes]);

  // Frames per second, measured with requestAnimationFrame; stats refresh once a second.
  useEffect(() => {
    let frames = 0;
    let last = performance.now();
    let raf = requestAnimationFrame(function loop(now) {
      frames++;
      if (now - last >= 1000) {
        const times = renderTimes.current;
        const renderMs = times.length ? times.reduce((a, b) => a + b, 0) / times.length : 0;
        const secs = (now - last) / 1000;
        setStats({ cellsPerSec: Math.round(cellsThisSecond.current / secs), fps: Math.round(frames / secs), renderMs });
        frames = 0;
        last = now;
        renderTimes.current = [];
        cellsThisSecond.current = 0;
      }
      raf = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  const initialConfig = useMemo(() => ({ columnPinning: { left: ['symbol'], right: [] } }), []);

  return (
    <section ref={rootRef} aria-label="Live demo" className="ov-live">
      <div className="ov-live-bar">
        <div className="ov-controls">
          <fieldset className="ov-segmented">
            <legend className="ov-control-label">Rows</legend>
            {ROW_OPTIONS.map((n) => (
              <label key={n}>
                <input type="radio" name="ov-rows" value={n} checked={rowCount === n} onChange={() => {
                    setRowCount(n);
                    setQuotes(createQuotes(n));
                  }} />
                <span>{compact.format(n)}</span>
              </label>
            ))}
          </fieldset>
          <label className="ov-select">
            <span className="ov-control-label">Row updates</span>
            <select value={speed} onChange={(e) => setSpeed(Number(e.target.value) as (typeof SPEED_OPTIONS)[number])}>
              {SPEED_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {whole.format(s)} / sec
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="ov-button" aria-pressed={paused} onClick={() => setPaused((p) => !p)}>
            {paused ? 'Resume' : 'Pause'}
          </button>
        </div>
        <dl className="ov-stats" aria-live="off">
          <div>
            <dt>Cell updates / sec</dt>
            <dd>{running ? whole.format(stats.cellsPerSec) : '0'}</dd>
          </div>
          <div>
            <dt>Frames / sec</dt>
            <dd>{stats.fps}</dd>
          </div>
          <div>
            <dt>Render per update</dt>
            <dd>{running && stats.renderMs ? `${stats.renderMs.toFixed(1)} ms` : '–'}</dd>
          </div>
        </dl>
      </div>
      <DataGrid
        columns={columns}
        data={quotes}
        getRowId={(q) => q.id}
        theme={marketTheme}
        colorMode={colorMode}
        initialConfig={initialConfig}
        classNames={{ root: 'ov-live-grid tabular-nums' }}
        height={520}
        aria-label="Live market prices (mock data)"
      />
      <p className="ov-footnote">
        Mock prices, generated in your browser. Sort, filter, resize or scroll while it runs: the numbers above are measured live on your
        machine.
      </p>
    </section>
  );
}
