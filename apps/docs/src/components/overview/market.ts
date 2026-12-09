/**
 * Mock market data for the overview page's live demo. Nothing here is real:
 * prices follow a seeded random walk so every visit looks plausible.
 */

export interface Quote {
  id: string;
  symbol: string;
  name: string;
  sector: string;
  price: number;
  open: number;
  change: number;
  changePct: number;
  bid: number;
  ask: number;
  volume: number;
  /** Last prices, oldest first, for the sparkline. */
  history: number[];
  /** Direction of the last tick: 1 up, -1 down, 0 none yet. */
  dir: -1 | 0 | 1;
  /** performance.now() of the last tick, to decide whether the cell still flashes. */
  at: number;
}

const SECTORS = ['Energy', 'Health', 'Tech', 'Finance', 'Retail', 'Transport', 'Materials', 'Media', 'Utilities', 'Food'];
const STEMS = ['Arc', 'Bolt', 'Cedar', 'Delta', 'Ember', 'Fjord', 'Grove', 'Helix', 'Iris', 'Juno', 'Kite', 'Lumen', 'Mesa', 'Nova', 'Orbit', 'Pine', 'Quill', 'Ridge', 'Sable', 'Tide', 'Umber', 'Vale', 'Wren', 'Xeno', 'Yarrow', 'Zephyr'];
const SUFFIXES = ['Labs', 'Works', 'Systems', 'Holdings', 'Group', 'Dynamics', 'Partners', 'Foods', 'Motors', 'Power'];
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const HISTORY = 24;

/** Small fast seeded PRNG (mulberry32). */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function symbolFor(i: number): string {
  // AAA, AAB, ... then a numeric suffix once three letters run out.
  const base = LETTERS[i % 26]! + LETTERS[Math.floor(i / 26) % 26]! + LETTERS[Math.floor(i / 676) % 26]!;
  const round = Math.floor(i / 17_576);
  return round ? `${base}${round}` : base;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export function createQuotes(count: number, seed = 7): Quote[] {
  const r = rng(seed);
  const quotes: Quote[] = new Array(count);
  for (let i = 0; i < count; i++) {
    const open = round2(5 + r() * 495);
    const history: number[] = [];
    let p = open;
    for (let h = 0; h < HISTORY; h++) {
      p = Math.max(0.5, p * (1 + (r() - 0.5) * 0.02));
      history.push(p);
    }
    const price = round2(p);
    const spread = Math.max(0.01, round2(price * 0.0008));
    quotes[i] = {
      id: String(i),
      symbol: symbolFor(i),
      name: `${STEMS[i % STEMS.length]} ${SUFFIXES[Math.floor(i / STEMS.length) % SUFFIXES.length]}`,
      sector: SECTORS[Math.floor(r() * SECTORS.length)]!,
      price,
      open,
      change: round2(price - open),
      changePct: (price - open) / open,
      bid: round2(price - spread),
      ask: round2(price + spread),
      volume: Math.floor(r() * 5_000_000),
      history,
      dir: 0,
      at: 0,
    };
  }
  return quotes;
}

const tickRng = rng(42);

/**
 * Applies one tick: `changes` random rows get a new price. Returns a new array
 * (so React sees the change) in which only the changed rows are new objects.
 * Each changed row updates 6 cells: price, change, change %, bid, ask, volume.
 */
export function tick(quotes: Quote[], changes: number, now: number): Quote[] {
  const next = quotes.slice();
  const n = next.length;
  for (let c = 0; c < changes; c++) {
    const i = Math.floor(tickRng() * n);
    const q = next[i]!;
    const price = round2(Math.max(0.5, q.price * (1 + (tickRng() - 0.5) * 0.01)));
    if (price === q.price) continue;
    const spread = Math.max(0.01, round2(price * 0.0008));
    const history = q.history.length >= HISTORY ? q.history.slice(1) : q.history.slice();
    history.push(price);
    next[i] = {
      ...q,
      price,
      change: round2(price - q.open),
      changePct: (price - q.open) / q.open,
      bid: round2(price - spread),
      ask: round2(price + spread),
      volume: q.volume + Math.floor(tickRng() * 5_000),
      history,
      dir: price > q.price ? 1 : -1,
      at: now,
    };
  }
  return next;
}

export const CELLS_PER_CHANGE = 6;
