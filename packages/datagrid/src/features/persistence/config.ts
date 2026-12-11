import { normalizeOrder, type ColumnNode, getLeafIds, flattenTree } from '../../core/columnTree';
import type { AlignmentConfig, Density, FilterItem, GridConfig, SortItem } from '../../types';
import { warnOnce } from '../../core/warnOnce';

export const CONFIG_VERSION = 1;

type SchemaMigration = (config: Record<string, unknown>) => Record<string, unknown>;

/** Number filter operators before 0.6, for the schema 1 → 2 migration. */
const SHORT_NUMBER_OPS: Record<string, string> = {
  eq: 'equals',
  ne: 'notEquals',
  lt: 'lessThan',
  lte: 'lessThanOrEqual',
  gt: 'greaterThan',
  gte: 'greaterThanOrEqual',
};

/**
 * The grid's own config format (internal; tests patch it). When the stored shape changes, bump `version` and add
 * `migrations[old]`, which upgrades a config from `old` to `old + 1`. A migration must leave a config that is already in
 * the current shape unchanged: hand-built configs have no `schemaVersion`, so they run every migration.
 */
export const SCHEMA: { version: number; migrations: Record<number, SchemaMigration> } = {
  version: 2,
  migrations: {
    // 0.6: number filters use long operator names ('gte' → 'greaterThanOrEqual').
    1: (config) => {
      if (!Array.isArray(config.columnFilters)) return config;
      const columnFilters = (config.columnFilters as unknown[]).map((item) => {
        if (!isRecord(item) || !isRecord(item.value) || item.value.kind !== 'number') return item;
        const op = typeof item.value.op === 'string' ? SHORT_NUMBER_OPS[item.value.op] : undefined;
        return op ? { ...item, value: { ...item.value, op } } : item;
      });
      return { ...config, columnFilters };
    },
  },
};

/** Upgrades a stored config to the current schema. Configs from before schema versions count as schema 1. */
export function upgradeSchema(
  config: Record<string, unknown>,
  migrations: Record<number, SchemaMigration> = SCHEMA.migrations,
  target = SCHEMA.version,
): Record<string, unknown> {
  let from = typeof config.schemaVersion === 'number' ? config.schemaVersion : 1;
  if (from > target) {
    warnOnce(`[GridWise] Config schemaVersion ${from} is newer than this grid's (${target}).`);
  }
  let next = config;
  for (; from < target; from++) next = migrations[from]?.(next) ?? next;
  return next.schemaVersion === target ? next : { ...next, schemaVersion: target };
}

export interface ConfigDefaults {
  tree: ColumnNode[];
  /** Alignment declared in column meta; used for reset. */
  alignment: Record<string, AlignmentConfig>;
  /** Visibility declared by the consumer (e.g. hidden by default). */
  columnVisibility: Record<string, boolean>;
  density: Density;
  sidebarOpen: boolean;
  version: number;
}

export function createDefaultConfig(defaults: ConfigDefaults, initial?: Partial<GridConfig>): GridConfig {
  const base: GridConfig = {
    version: defaults.version,
    schemaVersion: SCHEMA.version,
    columnOrder: defaults.tree.flatMap(getLeafIds),
    columnSizing: {},
    columnVisibility: { ...defaults.columnVisibility },
    columnPinning: { left: [], right: [] },
    sorting: [],
    columnFilters: [],
    globalFilter: '',
    alignment: {},
    grouping: [],
    sidebarOpen: defaults.sidebarOpen,
    density: defaults.density,
  };
  // An initial config may be one an app saved from onConfigChange in an older release: upgrade it before merging, or it
  // would take the base's schemaVersion and skip its migrations. Migrations are no-ops on configs already current.
  return initial ? sanitizeConfig({ ...base, ...upgradeSchema(initial as Record<string, unknown>) }, defaults) : base;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');
const ALIGNS = new Set(['left', 'center', 'right']);
const DENSITIES = new Set(['compact', 'standard', 'comfortable']);

/**
 * Coerces any value (e.g. JSON from storage) into a valid config for the
 * current columns: unknown or removed column ids are dropped, new columns are
 * added, groups are kept contiguous and malformed fields fall back to defaults.
 */
export function sanitizeConfig(raw: unknown, defaults: ConfigDefaults): GridConfig {
  const input = isRecord(raw) ? upgradeSchema(raw) : {};
  const all = flattenTree(defaults.tree);
  const allIds = new Set(all.map((n) => n.id));
  const leafIds = new Set(defaults.tree.flatMap(getLeafIds));
  const knownLeaf = (id: string) => leafIds.has(id);
  const known = (id: string) => allIds.has(id);

  const columnOrder = normalizeOrder(defaults.tree, isStringArray(input.columnOrder) ? input.columnOrder : []);

  const columnSizing: Record<string, number> = {};
  if (isRecord(input.columnSizing)) {
    for (const [id, size] of Object.entries(input.columnSizing)) {
      if (knownLeaf(id) && typeof size === 'number' && Number.isFinite(size) && size > 0) columnSizing[id] = size;
    }
  }

  const columnVisibility: Record<string, boolean> = { ...defaults.columnVisibility };
  if (isRecord(input.columnVisibility)) {
    for (const [id, visible] of Object.entries(input.columnVisibility)) {
      if (knownLeaf(id) && typeof visible === 'boolean') columnVisibility[id] = visible;
    }
  }

  const pinRaw = isRecord(input.columnPinning) ? input.columnPinning : {};
  const left = isStringArray(pinRaw.left) ? pinRaw.left.filter(knownLeaf) : [];
  const right = isStringArray(pinRaw.right) ? pinRaw.right.filter((id) => knownLeaf(id) && !left.includes(id)) : [];

  const sorting: SortItem[] = Array.isArray(input.sorting)
    ? input.sorting.filter(
        (s): s is SortItem => isRecord(s) && typeof s.id === 'string' && known(s.id) && typeof s.desc === 'boolean',
      ).map((s) => ({ id: s.id, desc: s.desc }))
    : [];

  const columnFilters: FilterItem[] = Array.isArray(input.columnFilters)
    ? input.columnFilters
        .filter((f): f is FilterItem => isRecord(f) && typeof f.id === 'string' && known(f.id) && 'value' in f)
        .map((f) => ({ id: f.id, value: f.value }))
    : [];

  const alignment: Record<string, AlignmentConfig> = {};
  if (isRecord(input.alignment)) {
    for (const [id, a] of Object.entries(input.alignment)) {
      if (!known(id) || !isRecord(a)) continue;
      const entry: AlignmentConfig = {};
      if (typeof a.align === 'string' && ALIGNS.has(a.align)) entry.align = a.align as AlignmentConfig['align'];
      if (typeof a.headerAlign === 'string' && ALIGNS.has(a.headerAlign))
        entry.headerAlign = a.headerAlign as AlignmentConfig['headerAlign'];
      if (entry.align || entry.headerAlign) alignment[id] = entry;
    }
  }

  return {
    version: defaults.version,
    schemaVersion: SCHEMA.version,
    columnOrder,
    columnSizing,
    columnVisibility,
    columnPinning: { left, right },
    sorting,
    columnFilters,
    globalFilter: typeof input.globalFilter === 'string' ? input.globalFilter : '',
    alignment,
    grouping: isStringArray(input.grouping) ? input.grouping.filter(knownLeaf) : [],
    sidebarOpen: typeof input.sidebarOpen === 'boolean' ? input.sidebarOpen : defaults.sidebarOpen,
    density:
      typeof input.density === 'string' && DENSITIES.has(input.density)
        ? (input.density as Density)
        : defaults.density,
  };
}

export type MigrateFn = (config: Record<string, unknown>, fromVersion: number) => Partial<GridConfig>;

/** Runs the consumer's `migrate` when a stored config is older than `version`. */
export function migrateConfig(raw: unknown, version: number, migrate?: MigrateFn): unknown {
  if (!isRecord(raw)) return raw;
  const from = typeof raw.version === 'number' ? raw.version : 0;
  if (from === version || !migrate) return raw;
  return { ...raw, ...migrate(raw, from), version };
}

export function parseConfig(json: string): unknown {
  try {
    return JSON.parse(json) as unknown;
  } catch {
    return null;
  }
}

/** Order-independent JSON with sorted keys, for equality checks. */
export function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  if (isRecord(value)) {
    return `{${Object.keys(value)
      .sort()
      .filter((k) => value[k] !== undefined)
      .map((k) => `${JSON.stringify(k)}:${stableStringify(value[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

/**
 * Whether a page's `nextCursor` points back at the cursor it was asked for. Compares by content, because a server may
 * build a new `{ page: 1 }` object on every response.
 */
export function sameCursor(a: unknown, b: unknown): boolean {
  return Object.is(a, b) || stableStringify(a) === stableStringify(b);
}

/** True when two configs describe the same layout (ignores the sidebar state and the grid's format version). */
export function configsEqual(a: GridConfig, b: GridConfig): boolean {
  const strip = (c: GridConfig) => ({ ...c, sidebarOpen: undefined, schemaVersion: undefined });
  return stableStringify(strip(a)) === stableStringify(strip(b));
}
