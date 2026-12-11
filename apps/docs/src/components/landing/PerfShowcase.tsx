import { useRef, useState } from 'react';
import { DataGrid, type DataGridRef, type GridColumnDef } from '@normanaranez/react-gridwise';
import { ExampleFrame } from '../DocsSettings';
import { Reveal } from './Reveal';

interface Tick {
  id: number;
  symbol: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

const SIZES = [10_000, 100_000, 1_000_000] as const;
type Size = (typeof SIZES)[number];
const SYMBOLS = ['ARC', 'BLT', 'CDR', 'DLT', 'EMB', 'FJD', 'GRV', 'HLX', 'IRS', 'JNO'];

function generate(n: number): Tick[] {
  let seed = 42;
  const r = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const out = new Array<Tick>(n);
  for (let i = 0; i < n; i++) {
    const open = 20 + r() * 480;
    const close = open * (0.95 + r() * 0.1);
    out[i] = {
      id: i + 1,
      symbol: SYMBOLS[i % SYMBOLS.length]!,
      open,
      high: Math.max(open, close) * (1 + r() * 0.02),
      low: Math.min(open, close) * (1 - r() * 0.02),
      close,
      volume: Math.round(r() * 5_000_000),
    };
  }
  return out;
}

const price = (v: unknown) => (v as number).toFixed(2);
const columns: GridColumnDef<Tick>[] = [
  { accessorKey: 'id', header: '#', size: 100, meta: { dataType: 'number' } },
  { accessorKey: 'symbol', header: 'Symbol', size: 100 },
  { accessorKey: 'open', header: 'Open', size: 100, meta: { dataType: 'number', valueFormatter: price } },
  { accessorKey: 'high', header: 'High', size: 100, meta: { dataType: 'number', valueFormatter: price } },
  { accessorKey: 'low', header: 'Low', size: 100, meta: { dataType: 'number', valueFormatter: price } },
  { accessorKey: 'close', header: 'Close', size: 100, meta: { dataType: 'number', valueFormatter: price } },
  { accessorKey: 'volume', header: 'Volume', size: 120, meta: { dataType: 'number' } },
];

const whole = new Intl.NumberFormat('en-US');
const compact = new Intl.NumberFormat('en-US', { notation: 'compact' });

interface Result {
  size: Size;
  generateMs: number;
  renderMs: number;
  fps?: number;
  worstMs?: number;
}

const nextFrame = () => new Promise<number>((resolve) => requestAnimationFrame(resolve));

export function PerfShowcase() {
  const grid = useRef<DataGridRef<Tick>>(null);
  const [data, setData] = useState<Tick[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  const load = async (size: Size) => {
    setBusy(`Generating ${whole.format(size)} rows…`);
    setResult(null);
    await nextFrame();
    await nextFrame();
    const t0 = performance.now();
    const rows = generate(size);
    const generateMs = performance.now() - t0;
    const t1 = performance.now();
    setData(rows);
    // Two frames after the state change: React has committed and the browser has painted.
    await nextFrame();
    await nextFrame();
    setResult({ size, generateMs, renderMs: performance.now() - t1 });
    setBusy(null);
  };

  const scrollTest = async () => {
    if (!data) return;
    setBusy('Scrolling for 2 seconds…');
    const frames: number[] = [];
    const start = await nextFrame();
    let last = start;
    let row = 0;
    const step = Math.max(50, Math.round(data.length / 120));
    for (;;) {
      row = (row + step) % data.length;
      grid.current?.scrollToRow(row);
      const now = await nextFrame();
      frames.push(now - last);
      last = now;
      if (now - start >= 2000) break;
    }
    setResult((r) => r && { ...r, fps: Math.round((frames.length / (last - start)) * 1000), worstMs: Math.round(Math.max(...frames)) });
    setBusy(null);
  };

  return (
    <section className="ov-section" aria-labelledby="perf">
      <div className="ov-container grid items-start gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <Reveal>
          <p className="ov-eyebrow">Performance</p>
          <h2 id="perf" className="ov-h2 mt-3">
            Load a million rows. <span className="gw-gradient-text">Then scroll.</span>
          </h2>
          <p className="ov-lead mt-4">
            Pick a size, then run the scroll test. Everything happens in your browser and is timed on your machine, so compare runs
            rather than absolute numbers.
          </p>
          <div className="mt-7 flex flex-wrap gap-2" role="group" aria-label="Rows to load">
            {SIZES.map((s) => (
              <button
                key={s}
                type="button"
                disabled={!!busy}
                aria-pressed={result?.size === s}
                onClick={() => void load(s)}
                className="ov-btn ov-btn-secondary h-11 aria-pressed:border-gw-blue-500 aria-pressed:text-link disabled:opacity-60"
              >
                Load {compact.format(s)} rows
              </button>
            ))}
            <button type="button" disabled={!data || !!busy} onClick={() => void scrollTest()} className="ov-btn gw-btn-primary h-11 disabled:opacity-50">
              Run scroll test
            </button>
          </div>
          <dl className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4" aria-live="polite">
            {[
              ['Rows', result ? whole.format(result.size) : '–'],
              ['First render', result ? `${Math.round(result.renderMs)} ms` : '–'],
              ['Scroll FPS', result?.fps ? String(result.fps) : '–'],
              ['Slowest frame', result?.worstMs ? `${result.worstMs} ms` : '–'],
            ].map(([k, v]) => (
              <div key={k} className="gw-card px-4 py-3">
                <dt className="text-xs text-fg-muted">{k}</dt>
                <dd className={`font-display text-2xl font-extrabold tabular-nums ${k === 'Scroll FPS' && result?.fps ? 'text-gw-blue-700 dark:text-gw-mint-400' : 'text-heading'}`}>{v}</dd>
              </div>
            ))}
          </dl>
          {result ? (
            <p className="mt-3 text-xs text-fg-muted">Generating the data took {Math.round(result.generateMs)} ms (not part of the grid).</p>
          ) : null}
        </Reveal>
        <Reveal delay={1} className="relative">
          {data ? (
            <ExampleFrame>
              <DataGrid ref={grid} columns={columns} data={data} getRowId={(r) => String(r.id)} height={460} aria-label="Performance test grid" />
            </ExampleFrame>
          ) : (
            <div className="gw-card flex h-[460px] flex-col items-center justify-center gap-2 p-6 text-center">
              <p className="font-display text-lg font-bold text-heading">No rows yet</p>
              <p className="text-sm text-fg-muted">Choose how many rows to load.</p>
            </div>
          )}
          {busy ? (
            <div role="status" className="gw-glass absolute inset-0 flex items-center justify-center rounded-2xl text-sm font-semibold text-heading">
              {busy}
            </div>
          ) : null}
        </Reveal>
      </div>
    </section>
  );
}
