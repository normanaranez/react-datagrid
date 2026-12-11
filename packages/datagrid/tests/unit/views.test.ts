import { act, renderHook, waitFor } from '@testing-library/react';
import {
  addView,
  createViewId,
  deleteView,
  duplicateView,
  isViewModified,
  renameView,
  saveView,
  setDefaultView,
  useViews,
} from '../../src/features/persistence/views';
import { createDefaultConfig } from '../../src/features/persistence/config';
import {
  localStorageAdapter,
  memoryStorageAdapter,
  noopStorageAdapter,
  sessionStorageAdapter,
} from '../../src/features/persistence/storageAdapters';
import type { GridConfig, GridConfigInput, GridView, ViewsState } from '../../src';
import { makeDefaults } from '../fixtures';

const base: GridConfig = createDefaultConfig(makeDefaults());
const compact: GridConfig = { ...base, density: 'compact' };
const builtIn: GridView = { id: 'builtin', name: 'Built-in', config: base, readOnly: true };
const mine: GridView = { id: 'mine', name: 'Mine', config: base };
const state = (over: Partial<ViewsState> = {}): ViewsState => ({
  views: [builtIn, mine],
  activeViewId: null,
  defaultViewId: null,
  ...over,
});

describe('createViewId', () => {
  it('returns unique ids', () => {
    const ids = new Set(Array.from({ length: 50 }, () => createViewId()));
    expect(ids.size).toBe(50);
  });
});

describe('addView', () => {
  it('appends a view and makes it active', () => {
    const next = addView(state(), 'New', compact, 'new');
    expect(next.views.at(-1)).toEqual({ id: 'new', name: 'New', config: compact });
    expect(next.activeViewId).toBe('new');
    expect(next.views).toHaveLength(3);
  });
});

describe('saveView', () => {
  it('replaces the config of a user view', () => {
    const next = saveView(state(), 'mine', compact);
    expect(next.views.find((v) => v.id === 'mine')?.config).toBe(compact);
  });

  it('never changes a built-in view', () => {
    const s = state();
    expect(saveView(s, 'builtin', compact).views[0]).toBe(builtIn);
  });

  it('ignores unknown ids', () => {
    expect(saveView(state(), 'ghost', compact).views).toEqual(state().views);
  });
});

describe('renameView', () => {
  it('renames a user view but never a built-in one', () => {
    const next = renameView(renameView(state(), 'mine', 'Renamed'), 'builtin', 'Hacked');
    expect(next.views.map((v) => v.name)).toEqual(['Built-in', 'Renamed']);
  });
});

describe('duplicateView', () => {
  it('copies a view with a suffix and activates the copy', () => {
    const next = duplicateView(state(), 'mine', 'copy', 'dup');
    expect(next.views.at(-1)).toEqual({ id: 'dup', name: 'Mine (copy)', config: base });
    expect(next.activeViewId).toBe('dup');
  });

  it('makes an editable copy of a built-in view', () => {
    const next = duplicateView(state(), 'builtin', 'kopie', 'dup');
    const copy = next.views.at(-1);
    expect(copy?.name).toBe('Built-in (kopie)');
    expect(copy?.readOnly).toBeUndefined();
    expect(renameView(next, 'dup', 'Editable').views.at(-1)?.name).toBe('Editable');
  });

  it('returns the same state for an unknown id', () => {
    const s = state();
    expect(duplicateView(s, 'ghost')).toBe(s);
  });
});

describe('deleteView', () => {
  it('removes a user view and clears it as active/default', () => {
    const next = deleteView(state({ activeViewId: 'mine', defaultViewId: 'mine' }), 'mine');
    expect(next).toEqual({ views: [builtIn], activeViewId: null, defaultViewId: null });
  });

  it('keeps other active/default ids', () => {
    const next = deleteView(state({ activeViewId: 'builtin', defaultViewId: 'builtin' }), 'mine');
    expect(next.activeViewId).toBe('builtin');
    expect(next.defaultViewId).toBe('builtin');
  });

  it('never deletes a built-in view, and ignores unknown ids', () => {
    const s = state();
    expect(deleteView(s, 'builtin')).toBe(s);
    expect(deleteView(s, 'ghost')).toBe(s);
  });
});

describe('setDefaultView', () => {
  it('sets and clears the default (built-in views may be the default)', () => {
    expect(setDefaultView(state(), 'builtin').defaultViewId).toBe('builtin');
    expect(setDefaultView(state({ defaultViewId: 'mine' }), null).defaultViewId).toBeNull();
  });
});

describe('isViewModified', () => {
  it('is false with no active view', () => {
    expect(isViewModified(state(), compact)).toBe(false);
  });

  it('compares the active view config with the current config', () => {
    expect(isViewModified(state({ activeViewId: 'mine' }), base)).toBe(false);
    expect(isViewModified(state({ activeViewId: 'mine' }), compact)).toBe(true);
  });

  it('ignores the sidebar state', () => {
    expect(isViewModified(state({ activeViewId: 'mine' }), { ...base, sidebarOpen: !base.sidebarOpen })).toBe(false);
  });

  it('a view that leaves out a field is not modified by that field', () => {
    const { density: _d, globalFilter: _g, ...partial } = base;
    const lean: GridView = { id: 'lean', name: 'Lean', config: partial };
    const s = { ...state({ activeViewId: 'lean' }), views: [lean] };
    expect(isViewModified(s, compact)).toBe(false);
    expect(isViewModified(s, { ...compact, columnOrder: [...compact.columnOrder].reverse() })).toBe(true);
  });

  it('a view saved before a column was added is not modified once applied', () => {
    const older = { ...base, columnOrder: base.columnOrder.slice(0, -1) };
    const s = { ...state({ activeViewId: 'old' }), views: [{ id: 'old', name: 'Old', config: older }] };
    // Applying fills the new column back in, as sanitizeConfig does.
    const normalize = (c: GridConfig) => ({ ...c, columnOrder: base.columnOrder });
    expect(isViewModified(s, base, normalize)).toBe(false);
    expect(isViewModified(s, compact, normalize)).toBe(true);
  });

  it('is false when the active id no longer exists', () => {
    expect(isViewModified(state({ activeViewId: 'ghost' }), compact)).toBe(false);
  });
});

describe('storage adapters', () => {
  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it('memoryStorageAdapter stores, reads and removes values', () => {
    const s = memoryStorageAdapter({ seeded: '1' });
    expect(s.get('seeded')).toBe('1');
    expect(s.get('missing')).toBeNull();
    s.set('k', 'v');
    expect(s.data.get('k')).toBe('v');
    s.remove('k');
    expect(s.get('k')).toBeNull();
  });

  it('memoryStorageAdapter instances are independent', () => {
    const a = memoryStorageAdapter();
    const b = memoryStorageAdapter();
    a.set('k', 'v');
    expect(b.get('k')).toBeNull();
  });

  it('localStorageAdapter prefixes keys', () => {
    const s = localStorageAdapter('app');
    s.set('config', '{}');
    expect(localStorage.getItem('app:config')).toBe('{}');
    expect(s.get('config')).toBe('{}');
    s.remove('config');
    expect(localStorage.getItem('app:config')).toBeNull();
  });

  it('localStorageAdapter uses "datagrid" by default and no prefix for an empty string', () => {
    localStorageAdapter().set('k', '1');
    expect(localStorage.getItem('datagrid:k')).toBe('1');
    localStorageAdapter('').set('k', '2');
    expect(localStorage.getItem('k')).toBe('2');
  });

  it('two prefixes do not collide', () => {
    localStorageAdapter('a').set('k', '1');
    localStorageAdapter('b').set('k', '2');
    expect(localStorageAdapter('a').get('k')).toBe('1');
    expect(localStorageAdapter('b').get('k')).toBe('2');
  });

  it('sessionStorageAdapter uses sessionStorage', () => {
    sessionStorageAdapter('s').set('k', 'v');
    expect(sessionStorage.getItem('s:k')).toBe('v');
    expect(localStorage.getItem('s:k')).toBeNull();
  });

  it('swallows storage errors (quota exceeded, disabled storage)', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    const s = localStorageAdapter();
    expect(() => s.set('k', 'v')).not.toThrow();
    expect(s.get('k')).toBeNull();
    expect(() => s.remove('k')).not.toThrow();
  });

  it('noopStorageAdapter stores nothing', () => {
    noopStorageAdapter.set('k', 'v');
    expect(noopStorageAdapter.get('k')).toBeNull();
  });
});

describe('useViews', () => {
  const setup = (storage = memoryStorageAdapter(), config: GridConfig = base) => {
    const applyConfig = vi.fn<(c: GridConfigInput) => void>();
    const hook = renderHook(
      (props: { config: GridConfig }) =>
        useViews({ builtIn: [{ id: 'b', name: 'B', config: compact }], storage, storageKey: 'grid', config: props.config, applyConfig, copySuffix: 'copy' }),
      { initialProps: { config } },
    );
    return { ...hook, storage, applyConfig };
  };

  it('lists built-in views as read-only and persists only user views', async () => {
    const { result, storage } = setup();
    expect(result.current.state.views).toEqual([{ id: 'b', name: 'B', config: compact, readOnly: true }]);
    act(() => result.current.saveAsNew('Mine'));
    await waitFor(() => expect(storage.data.get('grid:views')).toBeDefined());
    const stored = JSON.parse(storage.data.get('grid:views') ?? '{}') as ViewsState;
    expect(stored.views.map((v) => v.name)).toEqual(['Mine']);
    expect(stored.activeViewId).toBe(result.current.state.activeViewId);
  });

  it('applies a view and reports modifications against the current config', () => {
    const { result, applyConfig, rerender } = setup();
    act(() => result.current.apply('b'));
    expect(applyConfig).toHaveBeenCalledWith(compact);
    expect(result.current.activeView?.id).toBe('b');
    expect(result.current.modified).toBe(true);
    rerender({ config: compact });
    expect(result.current.modified).toBe(false);
  });

  it('loads stored user views', async () => {
    const storage = memoryStorageAdapter({
      'grid:views': JSON.stringify({ views: [{ id: 'u', name: 'Stored', config: base }, { bad: true }], activeViewId: 'u', defaultViewId: 'u' }),
    });
    const { result } = setup(storage);
    await waitFor(() => expect(result.current.state.views.map((v) => v.id)).toEqual(['b', 'u']));
    expect(result.current.state.defaultViewId).toBe('u');
  });

  it('cannot remove a built-in view through the hook', () => {
    const { result } = setup();
    act(() => result.current.remove('b'));
    expect(result.current.state.views.map((v) => v.id)).toEqual(['b']);
  });
});
