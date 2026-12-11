import {
  CONFIG_VERSION,
  configsEqual,
  createDefaultConfig,
  migrateConfig,
  parseConfig,
  sanitizeConfig,
  stableStringify,
  upgradeSchema,
  SCHEMA,
} from '../../src/features/persistence/config';
import type { GridConfig } from '../../src';
import { resetWarnings } from '../../src/core/warnOnce';
import { groupedLeafOrder, makeDefaults } from '../fixtures';

describe('createDefaultConfig', () => {
  it('builds an empty layout in definition order', () => {
    expect(createDefaultConfig(makeDefaults())).toEqual({
      version: 1,
      schemaVersion: 2,
      columnOrder: groupedLeafOrder,
      columnSizing: {},
      columnVisibility: {},
      columnPinning: { left: [], right: [] },
      sorting: [],
      columnFilters: [],
      globalFilter: '',
      alignment: {},
      grouping: [],
      sidebarOpen: false,
      density: 'standard',
    });
  });

  it('copies default visibility, density, sidebar and version', () => {
    const visibility = { city: false };
    const c = createDefaultConfig(makeDefaults({ columnVisibility: visibility, density: 'compact', sidebarOpen: true, version: 4 }));
    expect(c).toMatchObject({ columnVisibility: { city: false }, density: 'compact', sidebarOpen: true, version: 4 });
    expect(c.columnVisibility).not.toBe(visibility);
  });

  it('merges and sanitizes an initial config', () => {
    const c = createDefaultConfig(makeDefaults(), {
      columnOrder: ['joined', 'age'],
      sorting: [{ id: 'age', desc: true }, { id: 'ghost', desc: false }],
      density: 'comfortable',
    });
    expect(c.columnOrder).toEqual(['joined', 'age', 'city', 'firstName', 'lastName']);
    expect(c.sorting).toEqual([{ id: 'age', desc: true }]);
    expect(c.density).toBe('comfortable');
  });
});

describe('sanitizeConfig', () => {
  const defaults = makeDefaults();

  it('turns garbage into the default config', () => {
    for (const raw of [null, undefined, 42, 'x', [], { columnOrder: 'nope' }]) {
      expect(sanitizeConfig(raw, defaults)).toEqual(createDefaultConfig(defaults));
    }
  });

  it('normalizes column order: drops unknown ids, appends new columns, keeps groups contiguous', () => {
    const c = sanitizeConfig({ columnOrder: ['removed', 'city', 'firstName', 'age'] }, defaults);
    expect(c.columnOrder).toEqual(['city', 'age', 'firstName', 'lastName', 'joined']);
  });

  it('falls back to the default order when columnOrder is not a string array', () => {
    expect(sanitizeConfig({ columnOrder: ['joined', 42] }, defaults).columnOrder).toEqual(groupedLeafOrder);
  });

  it('keeps only positive finite sizes for known leaf columns', () => {
    const c = sanitizeConfig(
      { columnSizing: { firstName: 120, age: 0, city: -5, joined: Number.POSITIVE_INFINITY, name: 300, ghost: 100, lastName: '80' } },
      defaults,
    );
    expect(c.columnSizing).toEqual({ firstName: 120 });
  });

  it('keeps boolean visibility for known leaves over the defaults', () => {
    const c = sanitizeConfig(
      { columnVisibility: { city: false, age: 'no', ghost: false, name: false } },
      makeDefaults({ columnVisibility: { joined: false } }),
    );
    expect(c.columnVisibility).toEqual({ joined: false, city: false });
  });

  it('filters pinning to known leaves and never pins a column on both sides', () => {
    const c = sanitizeConfig({ columnPinning: { left: ['firstName', 'ghost', 'name'], right: ['firstName', 'joined'] } }, defaults);
    expect(c.columnPinning).toEqual({ left: ['firstName'], right: ['joined'] });
    expect(sanitizeConfig({ columnPinning: { left: 'x' } }, defaults).columnPinning).toEqual({ left: [], right: [] });
  });

  it('keeps well-formed sort items for known columns, dropping extra keys', () => {
    const c = sanitizeConfig(
      {
        sorting: [
          { id: 'age', desc: true, extra: 1 },
          { id: 'ghost', desc: false },
          { id: 'city', desc: 'yes' },
          'age',
          null,
        ],
      },
      defaults,
    );
    expect(c.sorting).toEqual([{ id: 'age', desc: true }]);
  });

  it('keeps filters for known columns that have a value key', () => {
    const value = { kind: 'text', op: 'contains', value: 'a' };
    const c = sanitizeConfig(
      { columnFilters: [{ id: 'city', value }, { id: 'ghost', value }, { id: 'age' }, { id: 'joined', value: undefined }] },
      defaults,
    );
    expect(c.columnFilters).toEqual([
      { id: 'city', value },
      { id: 'joined', value: undefined },
    ]);
  });

  it('keeps valid alignment for known columns (groups included) and drops invalid entries', () => {
    const c = sanitizeConfig(
      {
        alignment: {
          name: { headerAlign: 'right' },
          age: { align: 'center', headerAlign: 'diagonal' },
          city: { align: 'up' },
          ghost: { align: 'left' },
          joined: 'left',
        },
      },
      defaults,
    );
    expect(c.alignment).toEqual({ name: { headerAlign: 'right' }, age: { align: 'center' } });
  });

  it('keeps cell and header alignment as independent fields', () => {
    const c = sanitizeConfig({ alignment: { age: { align: 'left', headerAlign: 'right' } } }, defaults);
    expect(c.alignment.age).toEqual({ align: 'left', headerAlign: 'right' });
  });

  it('validates globalFilter, grouping, sidebarOpen and density', () => {
    const c = sanitizeConfig(
      { globalFilter: 5, grouping: ['city', 'details', 'ghost'], sidebarOpen: 'yes', density: 'huge' },
      makeDefaults({ sidebarOpen: true, density: 'compact' }),
    );
    expect(c).toMatchObject({ globalFilter: '', grouping: ['city'], sidebarOpen: true, density: 'compact' });
    const ok = sanitizeConfig({ globalFilter: 'abc', sidebarOpen: false, density: 'comfortable' }, defaults);
    expect(ok).toMatchObject({ globalFilter: 'abc', sidebarOpen: false, density: 'comfortable' });
  });

  it('always stamps the current version', () => {
    expect(sanitizeConfig({ version: 99 }, defaults).version).toBe(CONFIG_VERSION);
  });

  it('is idempotent', () => {
    const once = sanitizeConfig(
      { columnOrder: ['joined'], columnSizing: { age: 80 }, sorting: [{ id: 'age', desc: false }], alignment: { age: { align: 'left' } } },
      defaults,
    );
    expect(sanitizeConfig(once, defaults)).toEqual(once);
  });
});

describe('migrateConfig', () => {
  it('returns non-objects unchanged', () => {
    expect(migrateConfig(null, 2, () => ({}))).toBeNull();
    expect(migrateConfig('x', 2)).toBe('x');
  });

  it('does not migrate when versions match or there is no migrate function', () => {
    const migrate = vi.fn(() => ({}));
    const raw = { version: 2, sorting: [] };
    expect(migrateConfig(raw, 2, migrate)).toBe(raw);
    expect(migrate).not.toHaveBeenCalled();
    expect(migrateConfig({ version: 1 }, 2)).toEqual({ version: 1 });
  });

  it('calls migrate with the stored version (0 when missing) and stamps the new version', () => {
    const migrate = vi.fn((c: Record<string, unknown>, from: number): Partial<GridConfig> => ({
      columnOrder: from === 0 ? (c.order as string[]) : [],
    }));
    expect(migrateConfig({ order: ['b', 'a'] }, 3, migrate)).toEqual({ order: ['b', 'a'], columnOrder: ['b', 'a'], version: 3 });
    expect(migrate).toHaveBeenCalledWith({ order: ['b', 'a'] }, 0);
    migrateConfig({ version: 2 }, 3, migrate);
    expect(migrate).toHaveBeenLastCalledWith({ version: 2 }, 2);
  });

  it('feeds into sanitizeConfig', () => {
    const migrated = migrateConfig({ version: 0, cols: ['joined'] }, 1, (c) => ({ columnOrder: c.cols as string[] }));
    expect(sanitizeConfig(migrated, makeDefaults()).columnOrder[0]).toBe('joined');
  });
});

describe('parseConfig', () => {
  it('parses JSON and returns null for invalid JSON', () => {
    expect(parseConfig('{"a":1}')).toEqual({ a: 1 });
    expect(parseConfig('[1,2]')).toEqual([1, 2]);
    expect(parseConfig('{oops')).toBeNull();
    expect(parseConfig('')).toBeNull();
  });
});

describe('stableStringify', () => {
  it('sorts object keys at every level', () => {
    expect(stableStringify({ b: 1, a: { d: 2, c: 3 } })).toBe('{"a":{"c":3,"d":2},"b":1}');
    expect(stableStringify({ a: 1, b: 2 })).toBe(stableStringify({ b: 2, a: 1 }));
  });

  it('keeps array order', () => {
    expect(stableStringify([3, 1, 2])).toBe('[3,1,2]');
    expect(stableStringify(['a', 'b'])).not.toBe(stableStringify(['b', 'a']));
  });

  it('omits undefined properties and writes null for top-level undefined', () => {
    expect(stableStringify({ a: undefined, b: 1 })).toBe('{"b":1}');
    expect(stableStringify(undefined)).toBe('null');
    expect(stableStringify(null)).toBe('null');
  });

  it('matches JSON.stringify for primitives and strings with special characters', () => {
    expect(stableStringify('a"b')).toBe(JSON.stringify('a"b'));
    expect(stableStringify(1.5)).toBe('1.5');
    expect(stableStringify(true)).toBe('true');
  });
});

describe('configsEqual', () => {
  const base = createDefaultConfig(makeDefaults());

  it('is true for the same layout with keys in a different order', () => {
    const reordered = JSON.parse(JSON.stringify(base)) as GridConfig;
    const shuffled = Object.fromEntries(Object.entries(reordered).reverse()) as unknown as GridConfig;
    expect(configsEqual(base, shuffled)).toBe(true);
  });

  it('ignores sidebarOpen', () => {
    expect(configsEqual(base, { ...base, sidebarOpen: !base.sidebarOpen })).toBe(true);
  });

  it('detects real layout changes', () => {
    expect(configsEqual(base, { ...base, density: 'compact' })).toBe(false);
    expect(configsEqual(base, { ...base, columnOrder: [...base.columnOrder].reverse() })).toBe(false);
    expect(configsEqual(base, { ...base, alignment: { age: { align: 'left' } } })).toBe(false);
    expect(configsEqual(base, { ...base, sorting: [{ id: 'age', desc: false }] })).toBe(false);
  });
});

describe('library schema version', () => {
  it("keeps the library's schema version apart from the app's config version", () => {
    const config = createDefaultConfig({ ...makeDefaults(), version: 7 });
    expect(config.version).toBe(7);
    expect(config.schemaVersion).toBe(2);
    expect(sanitizeConfig({ ...config, version: 3, schemaVersion: undefined }, makeDefaults())).toMatchObject({ schemaVersion: 2 });
  });

  it('reads a config without a schema version as schema 1 and runs the library migrations in order', () => {
    const migrations = { 1: (c: Record<string, unknown>) => ({ ...c, a: 1 }), 2: (c: Record<string, unknown>) => ({ ...c, b: (c.a as number) + 1 }) };
    expect(upgradeSchema({ version: 5 }, migrations, 3)).toEqual({ version: 5, schemaVersion: 3, a: 1, b: 2 });
    expect(upgradeSchema({ schemaVersion: 2, a: 9 }, migrations, 3)).toEqual({ schemaVersion: 3, a: 9, b: 10 });
    expect(upgradeSchema({ schemaVersion: 3, a: 0 }, migrations, 3)).toEqual({ schemaVersion: 3, a: 0 });
  });

  it('every library migration leaves a config already in the current shape unchanged', () => {
    // Hand-built configs without a schemaVersion run every migration, so each must be a no-op on today's shape.
    const current = {
      ...createDefaultConfig(makeDefaults()),
      columnFilters: [{ id: 'age', value: { kind: 'number', op: 'greaterThanOrEqual', value: 1 } }],
    } as Record<string, unknown>;
    for (const [from, migrate] of Object.entries(SCHEMA.migrations)) expect(migrate(current), `migration ${from}`).toEqual(current);
  });

  it('warns once in development when a config comes from a newer grid version', () => {
    resetWarnings();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    upgradeSchema({ schemaVersion: 9 }, {}, 3);
    upgradeSchema({ schemaVersion: 9 }, {}, 3);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]![0])).toMatch(/newer/);
    warn.mockClear();
    upgradeSchema({ schemaVersion: 3 }, {}, 3);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it("runs the app's migrate on its own version, whatever the library's schema version", () => {
    const migrate = vi.fn((_c: Record<string, unknown>, _from: number) => ({ density: 'compact' as const }));
    expect(migrateConfig({ version: 1, schemaVersion: 1 }, 2, migrate)).toMatchObject({ version: 2, density: 'compact' });
    expect(migrate).toHaveBeenCalledWith(expect.anything(), 1);
  });
});

describe('schema version in comparisons', () => {
  it('a config saved before schema versions equals its sanitized self (saved views stay unmodified)', () => {
    const { schemaVersion: _drop, ...old } = createDefaultConfig(makeDefaults());
    expect(configsEqual(old as GridConfig, sanitizeConfig(old, makeDefaults()))).toBe(true);
  });
});

describe('schema 2: long number filter operators', () => {
  it('a stored schema-1 config has its short number operators renamed', () => {
    const old = { version: 1, columnFilters: [{ id: 'age', value: { kind: 'number', op: 'gte', value: 40 } }, { id: 'name', value: { kind: 'text', op: 'equals', value: 'x' } }] };
    const config = sanitizeConfig(old, makeDefaults());
    expect(config.schemaVersion).toBe(2);
    expect(config.columnFilters.find((f) => f.id === 'age')?.value).toEqual({ kind: 'number', op: 'greaterThanOrEqual', value: 40 });
  });
});
