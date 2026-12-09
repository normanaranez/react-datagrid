import { formatValue } from '../../src/core/format';
import { mergeLocale } from '../../src/features/i18n/LocaleProvider';
import { en } from '../../src/features/i18n/locales/en';
import { defaultDensity, resolveTheme, themeToCssVars, tokenVar, type GridTheme } from '../../src/theme/tokens';
import { defaultTheme, themes } from '../../src/theme/presets';
import { defaultHotkeys, resolveHotkeys } from '../../src/features/hotkeys/useGridHotkeys';
import { aggregate, aggregations } from '../../src/features/grouping/aggregations';
import type { ColorMode, Density } from '../../src';

describe('formatValue', () => {
  it('uses valueFormatter first, even for null', () => {
    const row = { unit: 'kg' };
    expect(formatValue(5, row, { valueFormatter: (v, r) => `${String(v)} ${(r as typeof row).unit}` }, 'en-US')).toBe('5 kg');
    expect(formatValue(null, row, { valueFormatter: () => '—' }, 'en-US')).toBe('—');
  });

  it('writes blanks for null and undefined', () => {
    expect(formatValue(null, {}, undefined, 'en-US')).toBe('');
    expect(formatValue(undefined, {}, {}, 'en-US')).toBe('');
  });

  it('formats numbers with the locale', () => {
    expect(formatValue(1234.5, {}, undefined, 'en-US')).toBe('1,234.5');
    expect(formatValue(1234.5, {}, undefined, 'de-DE')).toBe('1.234,5');
    expect(formatValue(0, {}, undefined, 'en-US')).toBe('0');
    expect(formatValue(-42, {}, undefined, 'en-US')).toBe('-42');
  });

  it('writes non-finite numbers as is', () => {
    expect(formatValue(Number.NaN, {}, undefined, 'en-US')).toBe('NaN');
    expect(formatValue(Number.POSITIVE_INFINITY, {}, undefined, 'en-US')).toBe('Infinity');
  });

  it('formats dates with the locale, and invalid dates as blank', () => {
    expect(formatValue(new Date(2024, 0, 5), {}, undefined, 'en-US')).toBe('Jan 5, 2024');
    expect(formatValue(new Date(Number.NaN), {}, undefined, 'en-US')).toBe('');
  });

  it('formats ISO date strings for date columns as local calendar days', () => {
    // A bare YYYY-MM-DD is read as local midnight, so it never shifts a day.
    expect(formatValue('2024-01-05', {}, { dataType: 'date' }, 'en-US')).toBe('Jan 5, 2024');
    expect(formatValue('2024-01-05T12:00:00', {}, { dataType: 'date' }, 'en-US')).toBe('Jan 5, 2024');
  });

  it('leaves date strings alone for non-date columns and invalid dates as typed', () => {
    expect(formatValue('2024-01-05', {}, undefined, 'en-US')).toBe('2024-01-05');
    expect(formatValue('2024-13-45', {}, { dataType: 'date' }, 'en-US')).toBe('2024-13-45');
    expect(formatValue('soon', {}, { dataType: 'date' }, 'en-US')).toBe('soon');
  });

  it('shows a check mark for true and nothing for false', () => {
    expect(formatValue(true, {}, undefined, 'en-US')).toBe('✓');
    expect(formatValue(false, {}, undefined, 'en-US')).toBe('');
  });

  it('stringifies other values', () => {
    expect(formatValue('text', {}, undefined, 'en-US')).toBe('text');
  });

  // BUG (consistency): plain objects render as "[object Object]" in cells, while
  // getCopyValue / getExportValue write them as JSON. A cell showing
  // { a: 1 } displays "[object Object]" but copies as '{"a":1}'.
  it('formats plain objects like copy/export do (JSON), not "[object Object]"', () => {
    expect(formatValue({ a: 1 }, {}, undefined, 'en-US')).toBe('{"a":1}');
  });
});

describe('mergeLocale', () => {
  it('returns the base locale when there are no overrides', () => {
    expect(mergeLocale()).toBe(en);
    expect(mergeLocale(undefined, { ...en, code: 'fr-FR' }).code).toBe('fr-FR');
  });

  it('overrides only the given strings and functions', () => {
    const fr = mergeLocale({ search: 'Rechercher', columnMenu: (c) => `Menu ${c}` });
    expect(fr.search).toBe('Rechercher');
    expect(fr.columnMenu('Âge')).toBe('Menu Âge');
    expect(fr.retry).toBe(en.retry);
    expect(fr.rowsCount(1, 2)).toBe(en.rowsCount(1, 2));
  });

  it('merges shortcutLabels key by key', () => {
    const merged = mergeLocale({ shortcutLabels: { copy: 'Copier' } });
    expect(merged.shortcutLabels.copy).toBe('Copier');
    expect(merged.shortcutLabels.paste).toBe(en.shortcutLabels.paste);
  });

  it('does not mutate the base locale', () => {
    mergeLocale({ search: 'X', shortcutLabels: { copy: 'Y' } });
    expect(en.search).toBe('Search');
    expect(en.shortcutLabels.copy).toBe('Copy');
  });
});

describe('resolveTheme', () => {
  it('returns the fallback when there is no input', () => {
    expect(resolveTheme(undefined, defaultTheme)).toBe(defaultTheme);
  });

  it('overrides only the named tokens', () => {
    const t = resolveTheme({ light: { accent: 'hotpink' } }, defaultTheme);
    expect(t.light.accent).toBe('hotpink');
    expect(t.light.bg).toBe(defaultTheme.light.bg);
    expect(t.dark).toEqual(defaultTheme.dark);
    expect(t.name).toBe('default');
    expect(defaultTheme.light.accent).not.toBe('hotpink');
  });

  it('merges density per level', () => {
    const t = resolveTheme({ density: { compact: { rowHeight: 24 } } }, defaultTheme);
    expect(t.density.compact).toEqual({ ...defaultTheme.density.compact, rowHeight: 24 });
    expect(t.density.standard).toEqual(defaultTheme.density.standard);
  });

  it('applies overrides on top of an explicit base', () => {
    const t = resolveTheme({ base: themes.material, name: 'custom', dark: { bg: '#000' } }, defaultTheme);
    expect(t.name).toBe('custom');
    expect(t.light).toEqual(themes.material.light);
    expect(t.dark.bg).toBe('#000');
    expect(t.dark.text).toBe(themes.material.dark.text);
  });

  it('a full theme replaces every token', () => {
    const t = resolveTheme(themes.antd, defaultTheme);
    expect(t).toEqual(themes.antd);
  });
});

describe('themeToCssVars', () => {
  it('maps every token to its CSS variable plus the density sizes', () => {
    const vars = themeToCssVars(defaultTheme, 'light', 'standard');
    expect(vars['--dg-accent']).toBe(defaultTheme.light.accent);
    expect(vars['--dg-row-height']).toBe(`${defaultDensity.standard.rowHeight}px`);
    expect(vars['--dg-header-height']).toBe(`${defaultDensity.standard.headerHeight}px`);
    expect(vars['--dg-cell-px']).toBe(`${defaultDensity.standard.cellPaddingX}px`);
    expect(Object.keys(vars)).toHaveLength(Object.keys(tokenVar).length + 3);
  });

  it('switches with the colour mode and density', () => {
    const vars = themeToCssVars(defaultTheme, 'dark', 'compact');
    expect(vars['--dg-bg']).toBe(defaultTheme.dark.bg);
    expect(vars['--dg-row-height']).toBe(`${defaultTheme.density.compact.rowHeight}px`);
  });

  const presets = Object.entries(themes) as [string, GridTheme][];
  const modes: ColorMode[] = ['light', 'dark'];
  const densities: Density[] = ['compact', 'standard', 'comfortable'];
  it.each(presets)('preset %s defines every token in both modes and densities', (_name, theme) => {
    for (const mode of modes) {
      for (const density of densities) {
        const vars = themeToCssVars(theme, mode, density);
        for (const [name, value] of Object.entries(vars)) {
          expect(typeof value, `${name} (${mode})`).toBe('string');
          expect(value.length, `${name} (${mode})`).toBeGreaterThan(0);
          expect(value, `${name} (${mode})`).not.toContain('undefined');
        }
      }
    }
  });
});

describe('resolveHotkeys', () => {
  it('returns every default binding with no options', () => {
    expect(resolveHotkeys()).toEqual(defaultHotkeys);
    expect(resolveHotkeys({})).toEqual(defaultHotkeys);
  });

  it('overrides individual bindings', () => {
    const b = resolveHotkeys({ bindings: { copy: 'Mod+Shift+C', help: 'F1' } });
    expect(b.copy).toBe('Mod+Shift+C');
    expect(b.help).toBe('F1');
    expect(b.paste).toBe(defaultHotkeys.paste);
  });

  it('null disables a binding; undefined keeps the default', () => {
    const b = resolveHotkeys({ bindings: { export: null, undo: undefined } });
    expect('export' in b).toBe(false);
    expect(b.undo).toBe(defaultHotkeys.undo);
  });

  it('does not depend on `enabled` (that is applied at registration)', () => {
    expect(resolveHotkeys({ enabled: false })).toEqual(defaultHotkeys);
  });

  it('has no two default actions sharing a shortcut', () => {
    const values = Object.values(defaultHotkeys);
    expect(new Set(values).size).toBe(values.length);
  });
});

describe('aggregations', () => {
  const values = [1, 2, 3, null, 'x', Number.NaN, Number.POSITIVE_INFINITY, undefined, '4'];

  it('sum ignores non-numeric and non-finite values', () => {
    expect(aggregations.sum(values)).toBe(6);
    expect(aggregations.sum([])).toBe(0);
  });

  it('avg averages the numbers only, null when there are none', () => {
    expect(aggregations.avg(values)).toBe(2);
    expect(aggregations.avg(['a', null])).toBeNull();
  });

  it('min / max over numbers, null when there are none', () => {
    expect(aggregations.min(values)).toBe(1);
    expect(aggregations.max(values)).toBe(3);
    expect(aggregations.min([-5, 0, 5])).toBe(-5);
    expect(aggregations.max([])).toBeNull();
  });

  it('count counts every value, blanks included', () => {
    expect(aggregations.count(values)).toBe(values.length);
    expect(aggregations.count([])).toBe(0);
  });

  // Regression (fixed): min/max spread every value into Math.min/Math.max as call arguments.
  // Past ~120k numbers (V8) this throws "RangeError: Maximum call stack size
  // exceeded", so footer totals / group aggregates crash on large data sets.
  const big = Array.from({ length: 200_000 }, (_, i) => i);
  it('max handles 200k values', () => {
    expect(aggregations.max(big)).toBe(199_999);
  });
  it('min handles 200k values', () => {
    expect(aggregations.min(big)).toBe(0);
  });
  it('sum / avg / count handle 200k values', () => {
    expect(aggregations.sum(big)).toBe((199_999 * 200_000) / 2);
    expect(aggregations.avg(big)).toBe(99_999.5);
    expect(aggregations.count(big)).toBe(200_000);
  });

  it('aggregate dispatches to a built-in or calls a custom function', () => {
    expect(aggregate('sum', [1, 2])).toBe(3);
    const custom = vi.fn((vs: unknown[]) => vs.join('|'));
    expect(aggregate(custom, ['a', 'b'])).toBe('a|b');
    expect(custom).toHaveBeenCalledWith(['a', 'b']);
  });
});
