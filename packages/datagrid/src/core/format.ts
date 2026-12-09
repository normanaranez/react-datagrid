import type { GridColumnMeta } from '../types';

const numberFormats = new Map<string, Intl.NumberFormat>();
const dateFormats = new Map<string, Intl.DateTimeFormat>();

function numberFormat(locale: string): Intl.NumberFormat {
  let f = numberFormats.get(locale);
  if (!f) {
    f = new Intl.NumberFormat(locale);
    numberFormats.set(locale, f);
  }
  return f;
}

function dateFormat(locale: string): Intl.DateTimeFormat {
  let f = dateFormats.get(locale);
  if (!f) {
    f = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });
    dateFormats.set(locale, f);
  }
  return f;
}

/** Display string for a value: `valueFormatter` first, then `Intl` for numbers and dates. */
export function formatValue(value: unknown, row: unknown, meta: GridColumnMeta | undefined, locale: string): string {
  if (meta?.valueFormatter) return meta.valueFormatter(value, row);
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') return Number.isFinite(value) ? numberFormat(locale).format(value) : String(value);
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? '' : dateFormat(locale).format(value);
  if (meta?.dataType === 'date' && typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    const d = new Date(value.length === 10 ? `${value}T00:00:00` : value);
    return Number.isNaN(d.getTime()) ? value : dateFormat(locale).format(d);
  }
  if (typeof value === 'boolean') return value ? '✓' : '';
  if (typeof value === 'object') {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  return String(value);
}
