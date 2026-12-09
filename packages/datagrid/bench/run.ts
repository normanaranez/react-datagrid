/**
 * Hot paths on 100k rows, with time budgets. `pnpm --filter @normanaranez/react-datagrid bench`
 * prints the median of several runs and exits non-zero when a case is over budget.
 * Budgets are generous (CI machines vary); they catch order-of-magnitude regressions.
 * Browser-level numbers (mount, scroll FPS) are on the docs' Performance page.
 */
import { performance } from 'node:perf_hooks';
import { matchFilter, matchGlobal } from '../src/features/filter/filterFns';
import { toCsv } from '../src/features/export/exportCsv';
import { parseTsv, toTsv } from '../src/features/range/clipboard';
import { buildColumnTree, moveColumn } from '../src/core/columnTree';
import { createDefaultConfig, sanitizeConfig, type ConfigDefaults } from '../src/features/persistence/config';
import { aggregations } from '../src/features/grouping/aggregations';
import type { ExportTable } from '../src/features/export/exportModel';
import { makePeople } from '../tests/fixtures';

interface Case {
  name: string;
  budgetMs: number;
  fn: () => unknown;
}

const people = makePeople(100_000);
const ids = ['id', 'firstName', 'lastName', 'age', 'city', 'joined'] as const;
const rows = people.map((p) => ids.map((id) => p[id]));
const table: ExportTable = { headerRows: [], columns: ids.map((id) => ({ id, label: id, width: 150 })), rows };
const tsv10k = toTsv(rows.slice(0, 10_000));
const ages = people.map((p) => p.age);

const defs = Array.from({ length: 50 }, (_, g) => ({
  id: `g${g}`,
  depth: 0,
  columns: Array.from({ length: 10 }, (_, c) => ({ id: `g${g}c${c}`, depth: 1, columns: [] })),
}));
const tree = buildColumnTree(defs);
const order = tree.flatMap((g) => g.children.map((c) => c.id));
const defaults: ConfigDefaults = { tree, alignment: {}, columnVisibility: {}, density: 'standard', sidebarOpen: false, version: 1 };
const stored: unknown = JSON.parse(JSON.stringify(createDefaultConfig(defaults)));

const cases: Case[] = [
  { name: 'quick search, 100k × 6 columns', budgetMs: 150, fn: () => people.filter((p) => ids.some((id) => matchGlobal(p[id], 'lovelace'))) },
  { name: 'text filter, 100k', budgetMs: 60, fn: () => people.filter((p) => matchFilter(p.lastName, { kind: 'text', op: 'contains', value: 'ham' })) },
  { name: 'number filter, 100k', budgetMs: 30, fn: () => people.filter((p) => matchFilter(p.age, { kind: 'number', op: 'between', value: 30, valueTo: 40 })) },
  { name: 'set filter, 100k', budgetMs: 30, fn: () => people.filter((p) => matchFilter(p.city, { kind: 'set', values: ['Paris', 'Lima'] })) },
  { name: 'CSV, 100k × 6', budgetMs: 400, fn: () => toCsv(table) },
  { name: 'TSV write, 10k × 6', budgetMs: 60, fn: () => toTsv(rows.slice(0, 10_000)) },
  { name: 'TSV parse, 10k × 6', budgetMs: 60, fn: () => parseTsv(tsv10k) },
  { name: 'sum + max, 100k', budgetMs: 20, fn: () => [aggregations.sum(ages), aggregations.max(ages)] },
  { name: 'move column (500 cols)', budgetMs: 5, fn: () => moveColumn(tree, order, 'g25c0', 'g25c9') },
  { name: 'move group (500 cols)', budgetMs: 5, fn: () => moveColumn(tree, order, 'g0', 'g49') },
  { name: 'validate stored config (500 cols)', budgetMs: 10, fn: () => sanitizeConfig(stored, defaults) },
];

function measure(fn: () => unknown, runs = 9): number {
  for (let i = 0; i < 2; i++) fn(); // warm up
  const times: number[] = [];
  for (let i = 0; i < runs; i++) {
    const start = performance.now();
    fn();
    times.push(performance.now() - start);
  }
  times.sort((a, b) => a - b);
  return times[Math.floor(times.length / 2)] ?? 0;
}

let failed = 0;
const results = cases.map((c) => {
  const ms = measure(c.fn);
  const ok = ms <= c.budgetMs;
  if (!ok) failed++;
  return { case: c.name, 'median ms': Number(ms.toFixed(2)), 'budget ms': c.budgetMs, ok: ok ? '✓' : '✗ over budget' };
});
console.table(results);
if (failed) {
  console.error(`${failed} benchmark(s) over budget`);
  process.exit(1);
}
