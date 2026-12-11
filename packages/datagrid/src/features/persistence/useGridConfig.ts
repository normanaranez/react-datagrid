'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDebouncedCallback } from '@tanstack/react-pacer';
import type { ConfigChangeMeta, GridConfig, GridConfigInput, StorageAdapter } from '../../types';
import {
  createDefaultConfig,
  migrateConfig,
  upgradeSchema,
  parseConfig,
  sanitizeConfig,
  stableStringify,
  type ConfigDefaults,
  type MigrateFn,
} from './config';

export interface UseGridConfigOptions {
  defaults: ConfigDefaults;
  initialConfig?: Partial<GridConfig>;
  /** Controlled config. When set, the grid never stores config itself. */
  config?: GridConfigInput;
  onConfigChange?: (config: GridConfig, change: ConfigChangeMeta) => void;
  storage?: StorageAdapter;
  storageKey?: string;
  migrate?: MigrateFn;
  historyLimit?: number;
  persistWait?: number;
  /** Shared counter that orders layout and edit history on one timeline. */
  nextSeq?: () => number;
  /** Called when a new layout step is recorded (edit redo is cleared then too). */
  onPush?: () => void;
}

export interface UpdateOptions {
  /** Skip the undo history (e.g. transient state). */
  history?: boolean;
  /** Consecutive updates with the same key within 1s form one undo step (e.g. a resize drag). */
  coalesceKey?: string;
}

/** The grid's layout state (`grid.configApi`). Undo and redo live in `grid.history`, which also covers edits. */
export interface GridConfigApi {
  /** The current layout: column order, sizes, visibility, pinning, sorting, filters and more. */
  config: GridConfig;
  /** The layout `reset` returns to. */
  defaultConfig: GridConfig;
  /** Changes the layout and records an undo step (unless `options.history` is false). */
  update: (updater: (config: GridConfig) => GridConfig, change: ConfigChangeMeta, options?: UpdateOptions) => void;
  /** Replaces part of the layout; the result is checked against the current columns. */
  setConfig: (config: Partial<GridConfig>, source?: 'api' | 'view' | 'import' | 'storage') => void;
  /** Returns to `defaultConfig` (keeps the sidebar open or closed). */
  reset: () => void;
  /** False until the stored config has been read (async adapters). */
  hydrated: boolean;
}

/** @internal The config API plus its own layout timeline, which the grid merges with edits into `history`. */
export interface GridConfigInternal extends GridConfigApi {
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  /** @internal Timeline position of the next undo step, if any. */
  peekUndoSeq: () => number | undefined;
  /** @internal Timeline position of the next redo step, if any. */
  peekRedoSeq: () => number | undefined;
  /** @internal Drops the redo steps (a newer edit happened). */
  clearRedo: () => void;
}

const CONFIG_KEY = 'config';
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

export function useGridConfig(options: UseGridConfigOptions): GridConfigInternal {
  const { defaults, initialConfig, config: controlled, onConfigChange, storage, storageKey, migrate } = options;
  const historyLimit = options.historyLimit ?? 50;
  const key = storageKey ? `${storageKey}:${CONFIG_KEY}` : CONFIG_KEY;

  // Re-derive defaults only when the column structure itself changes.
  const treeSignature = stableStringify(defaults.tree);
  const defaultsRef = useRef(defaults);
  defaultsRef.current = defaults;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const defaultConfig = useMemo(() => createDefaultConfig(defaults, initialConfig), [treeSignature]);

  const [internal, setInternal] = useState<GridConfig>(defaultConfig);
  const [hydrated, setHydrated] = useState(!storage);
  const current = useMemo(
    () => sanitizeConfig(controlled ?? internal, defaultsRef.current),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [controlled, internal, treeSignature],
  );
  const currentRef = useRef(current);
  currentRef.current = current;

  const past = useRef<GridConfig[]>([]);
  const future = useRef<GridConfig[]>([]);
  // Timeline positions, parallel to past/future.
  const pastSeq = useRef<number[]>([]);
  const futureSeq = useRef<number[]>([]);
  const localSeq = useRef(0);
  const nextSeqRef = useRef(options.nextSeq);
  nextSeqRef.current = options.nextSeq;
  const onPushRef = useRef(options.onPush);
  onPushRef.current = options.onPush;
  const seq = () => nextSeqRef.current?.() ?? ++localSeq.current;
  const lastCoalesce = useRef<{ key: string; at: number } | null>(null);
  const [, forceHistoryRender] = useState(0);

  const onChangeRef = useRef(onConfigChange);
  onChangeRef.current = onConfigChange;

  const persist = useDebouncedCallback(
    (next: GridConfig) => {
      if (!storage) return;
      void storage.set(key, JSON.stringify(next));
    },
    { wait: options.persistWait ?? 300 },
  );

  const commit = useCallback(
    (next: GridConfig, change: ConfigChangeMeta) => {
      if (controlled === undefined) setInternal(next);
      currentRef.current = next;
      persist(next);
      onChangeRef.current?.(next, change);
    },
    [controlled, persist],
  );

  const pushHistory = useCallback(
    (prev: GridConfig, options?: UpdateOptions) => {
      if (options?.history === false) return;
      const now = Date.now();
      const last = lastCoalesce.current;
      if (options?.coalesceKey && last && last.key === options.coalesceKey && now - last.at < 1000) {
        lastCoalesce.current = { key: options.coalesceKey, at: now };
        return;
      }
      lastCoalesce.current = options?.coalesceKey ? { key: options.coalesceKey, at: now } : null;
      past.current = [...past.current, prev].slice(-historyLimit);
      pastSeq.current = [...pastSeq.current, seq()].slice(-historyLimit);
      future.current = [];
      futureSeq.current = [];
      onPushRef.current?.();
      forceHistoryRender((n) => n + 1);
    },
    [historyLimit],
  );

  const update = useCallback<GridConfigApi['update']>(
    (updater, change, updateOptions) => {
      const prev = currentRef.current;
      const next = updater(prev);
      if (next === prev) return;
      pushHistory(prev, updateOptions);
      commit(next, change);
    },
    [commit, pushHistory],
  );

  const setConfig = useCallback<GridConfigApi['setConfig']>(
    (partial, source = 'api') => {
      const prev = currentRef.current;
      // Any config may be in an older grid format (a view, an import, or one an app saved and passes back through
      // ref.setConfig): upgrade it before merging, or it would take the current schemaVersion and skip its migrations.
      // Migrations are no-ops on configs already in the current format.
      const input = upgradeSchema(partial as Record<string, unknown>);
      const next = sanitizeConfig({ ...prev, ...input }, defaultsRef.current);
      if (source !== 'storage') pushHistory(prev);
      commit(next, { type: 'set', source });
    },
    [commit, pushHistory],
  );

  const reset = useCallback(() => {
    const prev = currentRef.current;
    pushHistory(prev);
    commit({ ...defaultConfig, sidebarOpen: prev.sidebarOpen }, { type: 'reset' });
  }, [commit, defaultConfig, pushHistory]);

  const undo = useCallback(() => {
    const prev = past.current.at(-1);
    if (!prev) return;
    past.current = past.current.slice(0, -1);
    pastSeq.current = pastSeq.current.slice(0, -1);
    future.current = [currentRef.current, ...future.current];
    futureSeq.current = [seq(), ...futureSeq.current];
    lastCoalesce.current = null;
    forceHistoryRender((n) => n + 1);
    commit(prev, { type: 'set', source: 'undo' });
  }, [commit]);

  const redo = useCallback(() => {
    const next = future.current[0];
    if (!next) return;
    future.current = future.current.slice(1);
    futureSeq.current = futureSeq.current.slice(1);
    past.current = [...past.current, currentRef.current].slice(-historyLimit);
    pastSeq.current = [...pastSeq.current, seq()].slice(-historyLimit);
    lastCoalesce.current = null;
    forceHistoryRender((n) => n + 1);
    commit(next, { type: 'set', source: 'redo' });
  }, [commit, historyLimit]);

  // Load the stored config once (sync or async adapter).
  useEffect(() => {
    if (!storage) return;
    let cancelled = false;
    const apply = (json: string | null) => {
      if (cancelled) return;
      if (json) {
        // The grid's format first, so the app's `migrate` only ever sees the current format.
        const parsed = parseConfig(json);
        const raw = migrateConfig(isRecord(parsed) ? upgradeSchema(parsed) : parsed, defaultsRef.current.version, migrate);
        if (raw) {
          const next = sanitizeConfig(raw, defaultsRef.current);
          if (controlled === undefined) setInternal(next);
          currentRef.current = next;
          onChangeRef.current?.(next, { type: 'set', source: 'storage' });
        }
      }
      setHydrated(true);
    };
    const result = storage.get(key);
    if (result instanceof Promise) result.then(apply, () => apply(null));
    else apply(result);
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storage, key]);

  return {
    config: current,
    defaultConfig,
    update,
    setConfig,
    reset,
    undo,
    redo,
    canUndo: past.current.length > 0,
    canRedo: future.current.length > 0,
    hydrated,
    peekUndoSeq: () => pastSeq.current.at(-1),
    peekRedoSeq: () => futureSeq.current[0],
    // Called when an edit lands on the shared timeline. It also ends a coalescing run: a resize after the edit merged
    // into one before it would keep the older position, and undo would skip past the edit.
    clearRedo: () => {
      future.current = [];
      futureSeq.current = [];
      lastCoalesce.current = null;
    },
  };
}
