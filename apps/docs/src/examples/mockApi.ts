/**
 * A fake backend for the examples: 100,000 deterministic people, simulated
 * latency, and server-side sorting, filtering, quick search and grouping
 * (`fetchGroups` for each level, `fetchPage` with `groupKeys` for a group's rows).
 * It uses the grid's own filter functions so client and server agree.
 */
import { matchFilter, matchGlobal } from '@normanaranez/react-gridwise/headless';
import type {
  ColumnFilterValue,
  FetchAllParams,
  FetchGroups,
  FetchPageParams,
  FetchPageResult,
  FilterItem,
  GroupResult,
  SortItem,
} from '@normanaranez/react-gridwise/headless';

export interface Person {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  age: number;
  department: string;
  title: string;
  city: string;
  country: string;
  salary: number;
  rating: number;
  status: 'active' | 'on-leave' | 'inactive';
  joined: string;
  [metric: `m${number}`]: number;
}

const FIRST = ['Ada', 'Grace', 'Alan', 'Linus', 'Margaret', 'Ken', 'Barbara', 'Dennis', 'Frances', 'Edsger', 'Radia', 'Tim', 'Katherine', 'Guido', 'Hedy', 'Bjarne', 'Anita', 'John', 'Sophie', 'Yukihiro'];
const LAST = ['Lovelace', 'Hopper', 'Turing', 'Torvalds', 'Hamilton', 'Thompson', 'Liskov', 'Ritchie', 'Allen', 'Dijkstra', 'Perlman', 'Berners-Lee', 'Johnson', 'van Rossum', 'Lamarr', 'Stroustrup', 'Borg', 'McCarthy', 'Wilson', 'Matsumoto'];
const DEPARTMENTS = ['Engineering', 'Design', 'Finance', 'Marketing', 'Sales', 'Support', 'Legal', 'Operations'];
const TITLES = ['Engineer', 'Senior Engineer', 'Manager', 'Director', 'Analyst', 'Designer', 'Specialist', 'Lead'];
const PLACES: [string, string][] = [
  ['Paris', 'France'], ['Lyon', 'France'], ['Berlin', 'Germany'], ['Munich', 'Germany'], ['Tokyo', 'Japan'],
  ['Osaka', 'Japan'], ['Lima', 'Peru'], ['Toronto', 'Canada'], ['Austin', 'USA'], ['Seattle', 'USA'],
  ['Nairobi', 'Kenya'], ['São Paulo', 'Brazil'], ['Sydney', 'Australia'], ['Cairo', 'Egypt'], ['Seoul', 'South Korea'],
];
const STATUSES: Person['status'][] = ['active', 'active', 'active', 'on-leave', 'inactive'];

/** Small seeded PRNG so every reload shows the same data. */
function mulberry32(seed: number) {
  return () => {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const METRIC_COUNT = 38;

export function makePerson(i: number): Person {
  const rand = mulberry32(i + 1);
  const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)] as T;
  const first = pick(FIRST);
  const last = pick(LAST);
  const [city, country] = pick(PLACES);
  const joined = new Date(Date.UTC(2015, 0, 1) + Math.floor(rand() * 3650) * 86_400_000);
  const person: Person = {
    id: `p${i + 1}`,
    firstName: first,
    lastName: last,
    email: `${first}.${last}${i}@example.com`.toLowerCase().replace(/\s/g, ''),
    age: 21 + Math.floor(rand() * 45),
    department: pick(DEPARTMENTS),
    title: pick(TITLES),
    city,
    country,
    salary: Math.round(40_000 + rand() * 160_000),
    rating: Math.round(rand() * 50) / 10,
    status: pick(STATUSES),
    joined: joined.toISOString().slice(0, 10),
  };
  for (let m = 1; m <= METRIC_COUNT; m++) person[`m${m}`] = Math.round(rand() * 10_000) / 100;
  return person;
}

let cache: Person[] | null = null;
/** All 100,000 rows (generated once, lazily). */
export function allPeople(): Person[] {
  cache ??= Array.from({ length: 100_000 }, (_, i) => makePerson(i));
  return cache;
}

/** A smaller client-side dataset. */
export function people(count = 500): Person[] {
  return allPeople().slice(0, count);
}

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(t);
      reject(new DOMException('Aborted', 'AbortError'));
    });
  });

function applyQuery(rows: Person[], sorting: SortItem[], filters: FilterItem[], globalFilter: string): Person[] {
  let out = rows;
  for (const f of filters) {
    const value = f.value as ColumnFilterValue;
    out = out.filter((r) => matchFilter(r[f.id as keyof Person], value));
  }
  if (globalFilter) {
    out = out.filter((r) =>
      [r.firstName, r.lastName, r.email, r.department, r.title, r.city, r.country].some((v) => matchGlobal(v, globalFilter)),
    );
  }
  if (sorting.length) {
    out = [...out].sort((a, b) => {
      for (const s of sorting) {
        const av = a[s.id as keyof Person];
        const bv = b[s.id as keyof Person];
        const cmp = typeof av === 'number' && typeof bv === 'number' ? av - bv : String(av).localeCompare(String(bv));
        if (cmp !== 0) return s.desc ? -cmp : cmp;
      }
      return 0;
    });
  }
  return out;
}

export interface MockOptions {
  latency?: number;
  /** Probability (0–1) that a request fails, to demo error and retry states. */
  failureRate?: number;
}

/** `fetchPage` for `<DataGrid fetchPage={...} />`. The cursor is the row offset. */
export function createFetchPeople(options: MockOptions = {}) {
  const { latency = 350, failureRate = 0 } = options;
  return async function fetchPeople(params: FetchPageParams): Promise<FetchPageResult<Person, number>> {
    await sleep(latency, params.signal);
    if (Math.random() < failureRate) throw new Error('The server is having a bad day (simulated). Try again.');
    const offset = typeof params.pageParam === 'number' ? params.pageParam : 0;
    // With server grouping, `groupKeys` is the path of the opened group.
    const matched = inGroup(
      applyQuery(allPeople(), params.sorting, params.columnFilters, params.globalFilter),
      params.grouping,
      params.groupKeys,
    );
    const rows = matched.slice(offset, offset + params.pageSize);
    const next = offset + rows.length;
    return { rows, nextCursor: next < matched.length ? next : null, totalCount: matched.length };
  };
}

export const fetchPeople = createFetchPeople();

/** Pages through the whole server result for "Export all rows". */
export async function fetchAllPeople(params: FetchAllParams): Promise<Person[]> {
  const matched = applyQuery(allPeople(), params.sorting, params.columnFilters, params.globalFilter);
  const out: Person[] = [];
  const chunk = 5_000;
  for (let i = 0; i < matched.length; i += chunk) {
    if (params.signal.aborted) throw new DOMException('Aborted', 'AbortError');
    await sleep(60, params.signal);
    out.push(...matched.slice(i, i + chunk));
    params.onProgress(out.length, matched.length);
  }
  return out;
}

/** Distinct values for the set filter, computed on the "server". */
export async function getFilterOptions(columnId: string, { signal }: { signal: AbortSignal }): Promise<string[]> {
  await sleep(150, signal);
  const values = new Set<string>();
  for (const p of allPeople()) values.add(String(p[columnId as keyof Person]));
  return [...values].sort();
}

/** Rows inside an opened group: `groupKeys[i]` is the value of `grouping[i]`. */
function inGroup(rows: Person[], grouping: string[], groupKeys: string[]): Person[] {
  if (!groupKeys.length) return rows;
  return rows.filter((r) => groupKeys.every((key, i) => String(r[grouping[i] as keyof Person]) === key));
}

/**
 * `fetchGroups` for `<DataGrid fetchGroups={...} />`: one level of groups under `groupKeys`,
 * 50 per page, with a salary total and an average age computed on the "server".
 */
export function createFetchGroups(options: MockOptions = {}): FetchGroups<number> {
  const { latency = 300, failureRate = 0 } = options;
  return async (params) => {
    await sleep(latency, params.signal);
    if (Math.random() < failureRate) throw new Error('The server is having a bad day (simulated). Try again.');
    const columnId = params.grouping[params.groupKeys.length] as keyof Person;
    const matched = inGroup(
      applyQuery(allPeople(), [], params.columnFilters, params.globalFilter),
      params.grouping,
      params.groupKeys,
    );
    const byKey = new Map<string, { count: number; salary: number; age: number }>();
    for (const p of matched) {
      const key = String(p[columnId]);
      const g = byKey.get(key) ?? { count: 0, salary: 0, age: 0 };
      g.count += 1;
      g.salary += p.salary;
      g.age += p.age;
      byKey.set(key, g);
    }
    // Sorting by the grouped column orders the groups; anything else keeps them alphabetical.
    const sort = params.sorting.find((s) => s.id === columnId);
    const groups: GroupResult[] = [...byKey]
      .sort(([a], [b]) => (sort?.desc ? b.localeCompare(a) : a.localeCompare(b)))
      .map(([key, g]) => ({ key, count: g.count, aggregates: { salary: g.salary, age: Math.round((g.age / g.count) * 10) / 10 } }));
    const offset = typeof params.pageParam === 'number' ? params.pageParam : 0;
    const page = groups.slice(offset, offset + 50);
    const next = offset + page.length;
    return { groups: page, nextCursor: next < groups.length ? next : null };
  };
}

export const mockFetchGroups = createFetchGroups();

/** Simulated save used by the editing examples: rejects invalid emails and salaries over the band. */
export async function savePerson(id: string, columnId: string, value: unknown): Promise<void> {
  await sleep(400);
  if (columnId === 'email' && typeof value === 'string' && !value.includes('@')) {
    throw new Error('The server rejected this email address.');
  }
  if (columnId === 'salary' && typeof value === 'number' && value > 250_000) {
    throw new Error('Over the salary band (max $250,000).');
  }
  const person = allPeople().find((p) => p.id === id);
  if (person) (person as unknown as Record<string, unknown>)[columnId] = value;
}

export interface Order {
  id: string;
  product: string;
  quantity: number;
  total: number;
  date: string;
}

const PRODUCTS = ['Keyboard', 'Monitor', 'Dock', 'Webcam', 'Headset', 'Laptop stand', 'Mouse', 'Desk lamp'];

/** Simulated per-person order history for the master-detail examples (deterministic, 0–8 orders, ~300 ms). */
export async function fetchOrders(personId: string): Promise<Order[]> {
  await sleep(300);
  return ordersFor(personId);
}

/** The same orders, synchronously (for counts shown in the master row). */
export function ordersFor(personId: string): Order[] {
  const n = Number(personId.replace(/\D/g, '')) || 1;
  const rand = mulberry32(n * 7919);
  const count = Math.floor(rand() * 9);
  return Array.from({ length: count }, (_, i) => {
    const quantity = 1 + Math.floor(rand() * 4);
    const price = [49, 189, 129, 69, 89, 39, 19, 29][Math.floor(rand() * 8)] as number;
    const date = new Date(Date.UTC(2026, 0, 1) + Math.floor(rand() * 340) * 86_400_000);
    return {
      id: `${personId}-o${i + 1}`,
      product: PRODUCTS[Math.floor(rand() * PRODUCTS.length)] as string,
      quantity,
      total: quantity * price,
      date: date.toISOString().slice(0, 10),
    };
  });
}

export const currency = (locale = 'en-US') =>
  new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
