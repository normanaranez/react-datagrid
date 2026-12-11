/**
 * Value-level filter logic for the built-in filter types. These functions are
 * pure so they can run on the client (through TanStack Table) and be unit
 * tested, and so servers can mirror the same semantics.
 */

export type TextFilterOp =
  | 'contains'
  | 'notContains'
  | 'equals'
  | 'startsWith'
  | 'endsWith'
  | 'blank'
  | 'notBlank';

export interface TextFilterValue {
  kind: 'text';
  op: TextFilterOp;
  value?: string;
}

export type NumberFilterOp =
  | 'equals'
  | 'notEquals'
  | 'lessThan'
  | 'lessThanOrEqual'
  | 'greaterThan'
  | 'greaterThanOrEqual'
  | 'between'
  | 'blank'
  | 'notBlank'
  | LegacyNumberFilterOp;

/** @deprecated Short number operators from before 0.6, still matched; removed in 1.0. Use the long names. */
export type LegacyNumberFilterOp = 'eq' | 'ne' | 'lt' | 'lte' | 'gt' | 'gte';

/** The long name of a number operator, for filters saved before 0.6. */
export const LEGACY_NUMBER_OPS: Record<LegacyNumberFilterOp, NumberFilterOp> = {
  eq: 'equals',
  ne: 'notEquals',
  lt: 'lessThan',
  lte: 'lessThanOrEqual',
  gt: 'greaterThan',
  gte: 'greaterThanOrEqual',
};

export interface NumberFilterValue {
  kind: 'number';
  op: NumberFilterOp;
  value?: number;
  valueTo?: number;
}

export type DateFilterOp = 'on' | 'before' | 'after' | 'between' | 'today' | 'last7Days' | 'thisMonth' | 'blank' | 'notBlank';

export interface DateFilterValue {
  kind: 'date';
  op: DateFilterOp;
  /** ISO date string `YYYY-MM-DD`. */
  value?: string;
  valueTo?: string;
}

export interface SetFilterValue {
  kind: 'set';
  values: string[];
}

export type ColumnFilterValue = TextFilterValue | NumberFilterValue | DateFilterValue | SetFilterValue;

const isBlank = (v: unknown): boolean => v === null || v === undefined || v === '';

const toText = (v: unknown): string => {
  if (v === null || v === undefined) return '';
  if (v instanceof Date) return v.toISOString();
  return String(v);
};

export function matchText(cellValue: unknown, filter: TextFilterValue): boolean {
  if (filter.op === 'blank') return isBlank(cellValue);
  if (filter.op === 'notBlank') return !isBlank(cellValue);
  const needle = (filter.value ?? '').toLowerCase();
  if (needle === '') return true;
  const hay = toText(cellValue).toLowerCase();
  switch (filter.op) {
    case 'contains':
      return hay.includes(needle);
    case 'notContains':
      return !hay.includes(needle);
    case 'equals':
      return hay === needle;
    case 'startsWith':
      return hay.startsWith(needle);
    case 'endsWith':
      return hay.endsWith(needle);
  }
}

const toNumber = (v: unknown): number | null => {
  if (typeof v === 'number') return Number.isNaN(v) ? null : v;
  if (typeof v === 'string' && v.trim() !== '') {
    const n = Number(v);
    return Number.isNaN(n) ? null : n;
  }
  return null;
};

export function matchNumber(cellValue: unknown, filter: NumberFilterValue): boolean {
  const n = toNumber(cellValue);
  const op = LEGACY_NUMBER_OPS[filter.op as LegacyNumberFilterOp] ?? filter.op;
  if (op === 'blank') return n === null;
  if (op === 'notBlank') return n !== null;
  const a = filter.value;
  if (a === undefined || Number.isNaN(a)) return true;
  if (n === null) return false;
  switch (op) {
    case 'equals':
      return n === a;
    case 'notEquals':
      return n !== a;
    case 'lessThan':
      return n < a;
    case 'lessThanOrEqual':
      return n <= a;
    case 'greaterThan':
      return n > a;
    case 'greaterThanOrEqual':
      return n >= a;
    case 'between': {
      const b = filter.valueTo;
      if (b === undefined || Number.isNaN(b)) return n >= a;
      return n >= Math.min(a, b) && n <= Math.max(a, b);
    }
    default:
      return true;
  }
}

/** Returns the local calendar day as a sortable `YYYY-MM-DD` key. */
export function toDayKey(v: unknown): string | null {
  let d: Date;
  if (v instanceof Date) d = v;
  else if (typeof v === 'string' || typeof v === 'number') {
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
    d = new Date(v);
  } else return null;
  if (Number.isNaN(d.getTime())) return null;
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

export function matchDate(cellValue: unknown, filter: DateFilterValue, now: Date = new Date()): boolean {
  const day = toDayKey(cellValue);
  const today = toDayKey(now) as string;
  switch (filter.op) {
    case 'blank':
      return day === null;
    case 'notBlank':
      return day !== null;
    case 'today':
      return day === today;
    case 'last7Days': {
      const from = new Date(now);
      from.setDate(from.getDate() - 6);
      return day !== null && day >= (toDayKey(from) as string) && day <= today;
    }
    case 'thisMonth':
      return day !== null && day.slice(0, 7) === today.slice(0, 7);
    default:
      break;
  }
  const a = filter.value ? toDayKey(filter.value) : null;
  if (!a) return true;
  if (day === null) return false;
  switch (filter.op) {
    case 'on':
      return day === a;
    case 'before':
      return day < a;
    case 'after':
      return day > a;
    case 'between': {
      const b = filter.valueTo ? toDayKey(filter.valueTo) : null;
      if (!b) return day >= a;
      return day >= (a < b ? a : b) && day <= (a < b ? b : a);
    }
    default:
      return true;
  }
}

export function matchSet(cellValue: unknown, filter: SetFilterValue): boolean {
  return filter.values.includes(toText(cellValue));
}

export function matchFilter(cellValue: unknown, filter: ColumnFilterValue): boolean {
  switch (filter.kind) {
    case 'text':
      return matchText(cellValue, filter);
    case 'number':
      return matchNumber(cellValue, filter);
    case 'date':
      return matchDate(cellValue, filter);
    case 'set':
      return matchSet(cellValue, filter);
  }
}

/** True when the filter value no longer constrains anything and can be removed. */
export function isFilterEmpty(filter: unknown): boolean {
  if (!isColumnFilterValue(filter)) return true;
  switch (filter.kind) {
    case 'text':
      return filter.op !== 'blank' && filter.op !== 'notBlank' && !filter.value;
    case 'number':
      return filter.op !== 'blank' && filter.op !== 'notBlank' && (filter.value === undefined || Number.isNaN(filter.value));
    case 'date':
      return !['today', 'last7Days', 'thisMonth', 'blank', 'notBlank'].includes(filter.op) && !filter.value;
    case 'set':
      return false;
  }
}

export function isColumnFilterValue(v: unknown): v is ColumnFilterValue {
  if (typeof v !== 'object' || v === null || !('kind' in v)) return false;
  const kind = (v as { kind: unknown }).kind;
  return kind === 'text' || kind === 'number' || kind === 'date' || kind === 'set';
}

/** Case-insensitive "contains" across any value, used by the quick search. */
export function matchGlobal(cellValue: unknown, search: string): boolean {
  const needle = search.trim().toLowerCase();
  if (!needle) return true;
  return toText(cellValue).toLowerCase().includes(needle);
}
