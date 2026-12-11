'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { GridConfig, GridConfigInput, GridView, StorageAdapter, ViewsState } from '../../types';
import { configsEqual, parseConfig, upgradeSchema } from './config';

const VIEWS_KEY = 'views';

let idCounter = 0;
export const createViewId = (): string =>
  `view-${Date.now().toString(36)}-${(idCounter++).toString(36)}`;

/* Pure view operations (unit-tested). Built-in (read-only) views are never changed. */

export function addView(state: ViewsState, name: string, config: GridConfig, id = createViewId()): ViewsState {
  return { ...state, views: [...state.views, { id, name, config }], activeViewId: id };
}

export function saveView(state: ViewsState, id: string, config: GridConfig): ViewsState {
  return {
    ...state,
    views: state.views.map((v) => (v.id === id && !v.readOnly ? { ...v, config } : v)),
  };
}

export function renameView(state: ViewsState, id: string, name: string): ViewsState {
  return { ...state, views: state.views.map((v) => (v.id === id && !v.readOnly ? { ...v, name } : v)) };
}

export function duplicateView(state: ViewsState, id: string, suffix = 'copy', newId = createViewId()): ViewsState {
  const source = state.views.find((v) => v.id === id);
  if (!source) return state;
  const copy: GridView = { id: newId, name: `${source.name} (${suffix})`, config: source.config };
  return { ...state, views: [...state.views, copy], activeViewId: newId };
}

export function deleteView(state: ViewsState, id: string): ViewsState {
  const view = state.views.find((v) => v.id === id);
  if (!view || view.readOnly) return state;
  return {
    views: state.views.filter((v) => v.id !== id),
    activeViewId: state.activeViewId === id ? null : state.activeViewId,
    defaultViewId: state.defaultViewId === id ? null : state.defaultViewId,
  };
}

export function setDefaultView(state: ViewsState, id: string | null): ViewsState {
  return { ...state, defaultViewId: id };
}

/**
 * Whether the config differs from what applying the active view would give. Applying merges the view over the current
 * config and then `normalize`s it (filling in columns added since the view was saved), so this does the same.
 */
export function isViewModified(state: ViewsState, config: GridConfig, normalize: (c: GridConfig) => GridConfig = (c) => c): boolean {
  const active = state.views.find((v) => v.id === state.activeViewId);
  if (!active) return false;
  const applied = normalize({ ...config, ...upgradeSchema(active.config as Record<string, unknown>) } as GridConfig);
  return !configsEqual(applied, config);
}

/** Only user views and the active/default ids are stored; built-ins come from props. */
function serializeViews(state: ViewsState): string {
  return JSON.stringify({
    views: state.views.filter((v) => !v.readOnly),
    activeViewId: state.activeViewId,
    defaultViewId: state.defaultViewId,
  });
}

function parseViews(json: string | null): Partial<ViewsState> {
  const raw = json ? parseConfig(json) : null;
  if (typeof raw !== 'object' || raw === null) return {};
  const r = raw as Record<string, unknown>;
  const views = Array.isArray(r.views)
    ? r.views.filter(
        (v): v is GridView =>
          typeof v === 'object' && v !== null && typeof (v as GridView).id === 'string' && typeof (v as GridView).name === 'string',
      )
    : [];
  return {
    views,
    activeViewId: typeof r.activeViewId === 'string' ? r.activeViewId : null,
    defaultViewId: typeof r.defaultViewId === 'string' ? r.defaultViewId : null,
  };
}

export interface ViewsApi {
  state: ViewsState;
  activeView: GridView | undefined;
  modified: boolean;
  apply: (id: string) => void;
  saveAsNew: (name: string) => void;
  saveActive: () => void;
  rename: (id: string, name: string) => void;
  duplicate: (id: string) => void;
  remove: (id: string) => void;
  setDefault: (id: string | null) => void;
  clearActive: () => void;
}

export function useViews(options: {
  builtIn?: GridView[];
  storage?: StorageAdapter;
  storageKey?: string;
  config: GridConfig;
  applyConfig: (config: GridConfigInput) => void;
  copySuffix: string;
  /** What applying a config does to it beyond merging (sanitizing against the current columns). */
  normalize?: (config: GridConfig) => GridConfig;
}): ViewsApi {
  const { builtIn, storage, storageKey, config, applyConfig, copySuffix, normalize } = options;
  const key = storageKey ? `${storageKey}:${VIEWS_KEY}` : VIEWS_KEY;
  const builtInViews = useMemo(() => (builtIn ?? []).map((v) => ({ ...v, readOnly: true })), [builtIn]);
  const [userState, setUserState] = useState<ViewsState>({ views: [], activeViewId: null, defaultViewId: null });
  const loaded = useRef(!storage);
  const applyRef = useRef(applyConfig);
  applyRef.current = applyConfig;

  const state: ViewsState = useMemo(
    () => ({ ...userState, views: [...builtInViews, ...userState.views.filter((v) => !v.readOnly)] }),
    [builtInViews, userState],
  );

  useEffect(() => {
    if (!storage) return;
    let cancelled = false;
    const apply = (json: string | null) => {
      if (cancelled) return;
      const parsed = parseViews(json);
      setUserState((s) => ({ ...s, ...parsed, views: parsed.views ?? s.views }));
      loaded.current = true;
    };
    const result = storage.get(key);
    if (result instanceof Promise) result.then(apply, () => apply(null));
    else apply(result);
    return () => {
      cancelled = true;
    };
  }, [storage, key]);

  const change = useCallback(
    (fn: (s: ViewsState) => ViewsState) => {
      setUserState((prev) => {
        const next = fn({ ...prev, views: [...builtInViews, ...prev.views] });
        if (storage && loaded.current) void storage.set(key, serializeViews(next));
        return { ...next, views: next.views.filter((v) => !v.readOnly) };
      });
    },
    [builtInViews, storage, key],
  );

  const apply = useCallback(
    (id: string) => {
      const view = state.views.find((v) => v.id === id);
      if (!view) return;
      applyRef.current(view.config);
      change((s) => ({ ...s, activeViewId: id }));
    },
    [state.views, change],
  );

  // Sanitizing and comparing configs isn't free: only when the views or the config change, not on every render.
  const normalizeRef = useRef(normalize);
  normalizeRef.current = normalize;
  const modified = useMemo(() => isViewModified(state, config, normalizeRef.current), [state, config]);
  return {
    state,
    activeView: state.views.find((v) => v.id === state.activeViewId),
    modified,
    apply,
    saveAsNew: (name) => change((s) => addView(s, name, config)),
    saveActive: () => {
      if (state.activeViewId) change((s) => saveView(s, s.activeViewId as string, config));
    },
    rename: (id, name) => change((s) => renameView(s, id, name)),
    duplicate: (id) => change((s) => duplicateView(s, id, copySuffix)),
    remove: (id) => change((s) => deleteView(s, id)),
    setDefault: (id) => change((s) => setDefaultView(s, id)),
    clearActive: () => change((s) => ({ ...s, activeViewId: null })),
  };
}
