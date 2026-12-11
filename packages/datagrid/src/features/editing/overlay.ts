import { valuesEqual } from './parse';

export interface OverlayEntry {
  /** The edited value the grid shows. */
  value: unknown;
  /** The source value when the edit was made; when the source changes, the source wins. */
  base: unknown;
  status: 'saving' | 'saved';
  /** Identifies the edit, so a superseded save can't remove a newer entry. */
  token: number;
}

type Reader = (row: unknown, index: number) => unknown;
type IdOf = (row: unknown, index: number) => string;

/**
 * Edited values by row id and column id. Editable columns read through it (see `wrapAccessor`),
 * so display, sorting, filtering, grouping, copy and export all see edits.
 */
export interface OverlayStore {
  get: (rowId: string, columnId: string) => OverlayEntry | undefined;
  set: (rowId: string, columnId: string, entry: OverlayEntry) => void;
  /** Removes an entry; with a token, only if the entry still has it. */
  delete: (rowId: string, columnId: string, token?: number) => void;
  /** Visits every entry. */
  forEach: (fn: (rowId: string, columnId: string, entry: OverlayEntry) => void) => void;
  /** Whether any of the row's edits is still saving. One lookup for rows without edits. */
  isRowSaving: (rowId: string) => boolean;
  /** No entries: editable columns skip the row-id lookup entirely. */
  isEmpty: () => boolean;
  /** Bumped on every change, statuses included: the UI re-renders. */
  readonly version: number;
  /** Bumped only when a value the grid reads changes; part of the table's data memo so the row model rebuilds. */
  readonly valueVersion: number;
  subscribe: (fn: () => void) => () => void;
  /** Raw (source) readers of editable columns, by column id. */
  readers: Map<string, Reader>;
  /** Row id of a source row, set by `useDataGrid`. */
  idOf: IdOf;
}

export function createOverlayStore(): OverlayStore {
  const rows = new Map<string, Map<string, OverlayEntry>>();
  const listeners = new Set<() => void>();
  let version = 0;
  let valueVersion = 0;
  const changed = (values = true) => {
    version++;
    if (values) valueVersion++;
    for (const fn of listeners) fn();
  };
  const store: OverlayStore = {
    get: (rowId, columnId) => rows.get(rowId)?.get(columnId),
    set: (rowId, columnId, entry) => {
      let cols = rows.get(rowId);
      if (!cols) rows.set(rowId, (cols = new Map()));
      const prev = cols.get(columnId);
      cols.set(columnId, entry);
      // A status change ("saving" → "saved") shows on the cell but reads the same value: no row model rebuild.
      changed(!prev || !Object.is(prev.value, entry.value) || !Object.is(prev.base, entry.base));
    },
    delete: (rowId, columnId, token) => {
      const cols = rows.get(rowId);
      const entry = cols?.get(columnId);
      if (!cols || !entry || (token !== undefined && entry.token !== token)) return;
      cols.delete(columnId);
      if (cols.size === 0) rows.delete(rowId);
      changed();
    },
    forEach: (fn) => {
      for (const [rowId, cols] of rows) for (const [columnId, entry] of cols) fn(rowId, columnId, entry);
    },
    isRowSaving: (rowId) => {
      const cols = rows.get(rowId);
      if (!cols) return false;
      for (const entry of cols.values()) if (entry.status === 'saving') return true;
      return false;
    },
    isEmpty: () => rows.size === 0,
    get version() {
      return version;
    },
    get valueVersion() {
      return valueVersion;
    },
    subscribe: (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    readers: new Map(),
    idOf: () => '',
  };
  return store;
}

/** Marks wrapped accessors, for tests and to avoid wrapping twice. */
export const OVERLAY_ACCESSOR = Symbol('dgOverlayAccessor');

/**
 * Set on an accessor that computes a value from other rows (tree data aggregates). The overlay passes it a reader
 * that sees edits, so a parent's total includes its children's edited values.
 */
export const SET_LEAF_READER = Symbol('dgSetLeafReader');
type LeafReaderHost = Reader & { [SET_LEAF_READER]?: (leafRead: Reader) => void };

/** An accessor that returns the overlay value while the source still equals the value the edit was based on. */
export function wrapAccessor(store: OverlayStore, columnId: string, read: Reader): Reader {
  store.readers.set(columnId, read);
  const wrapped: Reader & { [OVERLAY_ACCESSOR]?: true } = (row, index) => {
    const source = read(row, index);
    if (store.isEmpty()) return source;
    const entry = store.get(store.idOf(row, index), columnId);
    return entry && valuesEqual(source, entry.base) ? entry.value : source;
  };
  wrapped[OVERLAY_ACCESSOR] = true;
  (read as LeafReaderHost)[SET_LEAF_READER]?.(wrapped);
  return wrapped;
}
