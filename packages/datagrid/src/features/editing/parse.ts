import type { ComponentType } from 'react';
import type { CellEditorProps, GridColumnMeta } from '../../types';

export type BuiltInEditor = 'text' | 'number' | 'select' | 'date' | 'checkbox';
export type EditorKind = BuiltInEditor | ComponentType<CellEditorProps>;
export type ParseResult = { ok: true; value: unknown } | { ok: false };

/** The column's editor: `meta.editor`, else one derived from `dataType`. */
export function resolveEditor(meta: GridColumnMeta): EditorKind {
  if (meta.editor) return meta.editor;
  if (meta.dataType === 'number') return 'number';
  if (meta.dataType === 'date') return 'date';
  if (meta.dataType === 'boolean') return 'checkbox';
  return 'text';
}

const separators = new Map<string, { group: string; decimal: string }>();

/** The locale's grouping and decimal characters, cached per locale code. */
function separatorsFor(localeCode: string): { group: string; decimal: string } {
  let s = separators.get(localeCode);
  if (!s) {
    let group = ',';
    let decimal = '.';
    try {
      for (const part of new Intl.NumberFormat(localeCode).formatToParts(12345.6)) {
        if (part.type === 'group') group = part.value;
        else if (part.type === 'decimal') decimal = part.value;
      }
    } catch {
      // unknown locale: keep the defaults
    }
    s = { group, decimal };
    separators.set(localeCode, s);
  }
  return s;
}

// What the grid's own copy writes (String(number)), so copy and paste round-trip in every locale.
const JS_NUMBER = /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i;

function parseNumber(text: string, localeCode: string): ParseResult {
  const t = text.trim();
  if (t === '') return { ok: true, value: null };
  if (JS_NUMBER.test(t)) return { ok: true, value: Number(t) };
  const { group, decimal } = separatorsFor(localeCode);
  // Narrow no-break spaces and other space-like group separators all count as spaces.
  const normalized = t
    .replace(/[\s  ]/g, '')
    .split(group.replace(/[\s  ]/g, '') || '\u0000')
    .join('')
    .replace(decimal, '.');
  if (!JS_NUMBER.test(normalized)) return { ok: false };
  return { ok: true, value: Number(normalized) };
}

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})(T.*)?$/;

function parseDate(text: string, source: unknown): ParseResult {
  const t = text.trim();
  if (t === '') return { ok: true, value: null };
  const m = ISO_DATE.exec(t);
  if (!m) return { ok: false };
  const [, y, mo, d] = m;
  const local = new Date(Number(y), Number(mo) - 1, Number(d));
  if (Number.isNaN(local.getTime()) || local.getMonth() !== Number(mo) - 1) return { ok: false };
  if (source instanceof Date) return { ok: true, value: m[4] ? new Date(t) : local };
  return { ok: true, value: `${y}-${mo}-${d}` };
}

const TRUE = new Set(['true', 'yes', '1']);
const FALSE = new Set(['false', 'no', '0']);

function parseSelect(text: string, meta: GridColumnMeta): ParseResult {
  const options = meta.editorOptions ?? [];
  const t = text.trim().toLowerCase();
  const byLabel = options.find((o) => o.label.toLowerCase() === t);
  if (byLabel) return { ok: true, value: byLabel.value };
  const byValue = options.find((o) => String(o.value).toLowerCase() === t);
  return byValue ? { ok: true, value: byValue.value } : { ok: false };
}

/** Turns typed or pasted text into a column value, or `{ ok: false }` when it can't. */
export function parseEditValue(
  text: string,
  ctx: { editor: EditorKind; meta: GridColumnMeta; row: unknown; source: unknown; localeCode: string },
): ParseResult {
  if (ctx.meta.valueParser) {
    const value = ctx.meta.valueParser(text, ctx.row);
    return typeof value === 'number' && Number.isNaN(value) ? { ok: false } : { ok: true, value };
  }
  switch (ctx.editor) {
    case 'number':
      return parseNumber(text, ctx.localeCode);
    case 'date':
      return parseDate(text, ctx.source);
    case 'checkbox': {
      const t = text.trim().toLowerCase();
      if (TRUE.has(t)) return { ok: true, value: true };
      if (FALSE.has(t)) return { ok: true, value: false };
      return { ok: false };
    }
    case 'select':
      return parseSelect(text, ctx.meta);
    default:
      return { ok: true, value: text };
  }
}

/** The text a text-like editor opens with. */
export function editorText(value: unknown, editor: EditorKind, localeCode: string): string {
  if (value === null || value === undefined) return '';
  if (editor === 'number' && typeof value === 'number') {
    const s = String(value);
    const { decimal } = separatorsFor(localeCode);
    return decimal === '.' ? s : s.replace('.', decimal);
  }
  if (editor === 'date') {
    if (value instanceof Date) return Number.isNaN(value.getTime()) ? '' : ymd(value);
    const m = ISO_DATE.exec(String(value));
    return m ? `${m[1]}-${m[2]}-${m[3]}` : '';
  }
  return String(value);
}

/** Same value for editing purposes: `Object.is`, with Dates compared by time. */
export function valuesEqual(a: unknown, b: unknown): boolean {
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
  return Object.is(a, b);
}

/** The value a cleared cell gets. */
export function emptyValue(editor: EditorKind): '' | null {
  return editor === 'text' ? '' : null;
}
