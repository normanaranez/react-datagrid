import { useRef, useState } from 'react';
import { DataGrid, type DataGridRef } from '@normanaranez/react-gridwise';
import { allPeople, type Person } from './mockApi';
import { personColumns } from './columns';

const data = allPeople();

interface Result {
  mountMs: number;
  fps: number;
  worstFrameMs: number;
}

// Mounts a 100k-row grid, then scrolls it programmatically for two seconds and
// measures frames. Numbers depend on your machine; compare runs, not absolutes.
export default function PerfBench() {
  const grid = useRef<DataGridRef<Person>>(null);
  const [mounted, setMounted] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [running, setRunning] = useState(false);
  const mountStart = useRef(0);
  const mountMs = useRef(0);

  const mount = () => {
    setResult(null);
    mountStart.current = performance.now();
    setMounted(true);
    requestAnimationFrame(() => requestAnimationFrame(() => (mountMs.current = performance.now() - mountStart.current)));
  };

  const scroll = () => {
    setRunning(true);
    const frames: number[] = [];
    const start = performance.now();
    let last = start;
    let row = 0;
    const tick = (now: number) => {
      frames.push(now - last);
      last = now;
      row += 400;
      grid.current?.scrollToRow(row % data.length);
      if (now - start < 2000) requestAnimationFrame(tick);
      else {
        setRunning(false);
        setResult({
          mountMs: Math.round(mountMs.current),
          fps: Math.round((frames.length / (now - start)) * 1000),
          worstFrameMs: Math.round(Math.max(...frames.slice(1))),
        });
      }
    };
    requestAnimationFrame(tick);
  };

  const button = 'rounded-md border border-zinc-300 px-3 py-1.5 text-sm disabled:opacity-50 dark:border-zinc-700';
  return (
    <div>
      <div className="mb-2 flex items-center gap-2">
        <button type="button" className={button} onClick={mount} disabled={mounted}>
          1. Mount 100k rows
        </button>
        <button type="button" className={button} onClick={scroll} disabled={!mounted || running}>
          2. Scroll for 2 s
        </button>
        {result ? (
          <output className="text-sm">
            Mount {result.mountMs} ms · {result.fps} fps · worst frame {result.worstFrameMs} ms
          </output>
        ) : null}
      </div>
      {mounted ? <DataGrid ref={grid} columns={personColumns} data={data} getRowId={(r) => r.id} height={420} /> : null}
    </div>
  );
}
