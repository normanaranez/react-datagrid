import { describe, expect, test } from 'vitest';
import { editorText, emptyValue, parseEditValue, resolveEditor, valuesEqual } from '../../src/features/editing/parse';
import type { GridColumnMeta } from '../../src/types';

const parse = (text: string, meta: GridColumnMeta, localeCode = 'en', source: unknown = undefined) =>
  parseEditValue(text, { editor: resolveEditor(meta), meta, row: {}, source, localeCode });

const num: GridColumnMeta = { dataType: 'number' };
const date: GridColumnMeta = { dataType: 'date' };
const bool: GridColumnMeta = { dataType: 'boolean' };

describe('parseEditValue', () => {
  test('plain JS numbers parse in every locale', () => {
    expect(parse('1234.5', num, 'en')).toEqual({ ok: true, value: 1234.5 });
    expect(parse('1234.5', num, 'de')).toEqual({ ok: true, value: 1234.5 });
    expect(parse(' -2e3 ', num, 'en')).toEqual({ ok: true, value: -2000 });
  });

  test('locale-formatted numbers parse', () => {
    expect(parse('1.234,5', num, 'de')).toEqual({ ok: true, value: 1234.5 });
    expect(parse('1,234.5', num, 'en')).toEqual({ ok: true, value: 1234.5 });
    expect(parse('1234,5', num, 'de')).toEqual({ ok: true, value: 1234.5 });
  });

  test('comma-decimal ambiguity reads 1.234 as a JS number', () => {
    expect(parse('1.234', num, 'de')).toEqual({ ok: true, value: 1.234 });
  });

  test('empty number text is null', () => {
    expect(parse('', num)).toEqual({ ok: true, value: null });
    expect(parse('   ', num)).toEqual({ ok: true, value: null });
  });

  test('non-numbers are invalid', () => {
    expect(parse('abc', num)).toEqual({ ok: false });
    expect(parse('12abc', num)).toEqual({ ok: false });
  });

  test('dates keep the source type', () => {
    const fromDate = parse('2026-01-02', date, 'en', new Date(2025, 0, 1));
    expect(fromDate.ok && fromDate.value instanceof Date).toBe(true);
    expect(fromDate.ok && (fromDate.value as Date).getFullYear()).toBe(2026);
    expect(fromDate.ok && (fromDate.value as Date).getMonth()).toBe(0);
    expect(fromDate.ok && (fromDate.value as Date).getDate()).toBe(2);
    expect(parse('2026-01-02', date, 'en', '2025-01-01')).toEqual({ ok: true, value: '2026-01-02' });
    expect(parse('2026-01-02T10:00:00Z', date, 'en', '2025-01-01')).toEqual({ ok: true, value: '2026-01-02' });
    expect(parse('', date, 'en', '2025-01-01')).toEqual({ ok: true, value: null });
    expect(parse('02/01/2026', date, 'en', '2025-01-01')).toEqual({ ok: false });
  });

  test('checkbox text parses yes/no/1/0/true/false in any case', () => {
    for (const t of ['true', 'YES', '1', 'True']) expect(parse(t, bool)).toEqual({ ok: true, value: true });
    for (const t of ['false', 'No', '0', 'FALSE']) expect(parse(t, bool)).toEqual({ ok: true, value: false });
    expect(parse('maybe', bool)).toEqual({ ok: false });
  });

  test('select matches label first, then value as text', () => {
    const meta: GridColumnMeta = {
      editor: 'select',
      editorOptions: [
        { label: 'Active', value: 1 },
        { label: '2', value: 3 },
        { label: 'Paused', value: 2 },
      ],
    };
    expect(parse('active', meta)).toEqual({ ok: true, value: 1 });
    expect(parse('2', meta)).toEqual({ ok: true, value: 3 });
    expect(parse('Paused', meta)).toEqual({ ok: true, value: 2 });
    expect(parse('nope', meta)).toEqual({ ok: false });
  });

  test('text is kept as is', () => {
    expect(parse(' hi ', {})).toEqual({ ok: true, value: ' hi ' });
  });

  test('valueParser overrides the built-in parsing', () => {
    const meta: GridColumnMeta = { dataType: 'number', valueParser: (text) => text.length };
    expect(parse('abc', meta)).toEqual({ ok: true, value: 3 });
  });

  test('a valueParser returning NaN is invalid', () => {
    const meta: GridColumnMeta = { valueParser: () => Number.NaN };
    expect(parse('x', meta)).toEqual({ ok: false });
  });
});

describe('editor helpers', () => {
  test('resolveEditor defaults from dataType', () => {
    expect(resolveEditor({ dataType: 'number' })).toBe('number');
    expect(resolveEditor({ dataType: 'date' })).toBe('date');
    expect(resolveEditor({ dataType: 'boolean' })).toBe('checkbox');
    expect(resolveEditor({})).toBe('text');
    expect(resolveEditor({ dataType: 'number', editor: 'select' })).toBe('select');
  });

  test('editorText writes numbers with the locale decimal and no grouping', () => {
    expect(editorText(1234.5, 'number', 'de')).toBe('1234,5');
    expect(editorText(1234.5, 'number', 'en')).toBe('1234.5');
    expect(editorText(null, 'number', 'en')).toBe('');
  });

  test('editorText writes dates as YYYY-MM-DD', () => {
    expect(editorText(new Date(2026, 0, 2), 'date', 'en')).toBe('2026-01-02');
    expect(editorText('2026-01-02T10:00:00Z', 'date', 'en')).toBe('2026-01-02');
    expect(editorText(undefined, 'text', 'en')).toBe('');
  });

  test('valuesEqual compares dates by time', () => {
    expect(valuesEqual(new Date(2026, 0, 2), new Date(2026, 0, 2))).toBe(true);
    expect(valuesEqual(new Date(2026, 0, 2), new Date(2026, 0, 3))).toBe(false);
    expect(valuesEqual(1, 1)).toBe(true);
    expect(valuesEqual(Number.NaN, Number.NaN)).toBe(true);
    expect(valuesEqual('1', 1)).toBe(false);
  });

  test('emptyValue is an empty string for text and null otherwise', () => {
    expect(emptyValue('text')).toBe('');
    expect(emptyValue('number')).toBe(null);
    expect(emptyValue('checkbox')).toBe(null);
  });
});
