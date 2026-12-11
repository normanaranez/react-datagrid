import { act, renderHook, waitFor } from '@testing-library/react';
import { useGridConfig, type UseGridConfigOptions } from '../../src/features/persistence/useGridConfig';
import { SCHEMA, createDefaultConfig } from '../../src/features/persistence/config';
import { memoryStorageAdapter } from '../../src/features/persistence/storageAdapters';
import type { ConfigChangeMeta, Density, GridConfig, StorageAdapter } from '../../src';
import { groupedLeafOrder, makeDefaults } from '../fixtures';

const defaults = makeDefaults();
const densityChange = (density: Density): ConfigChangeMeta => ({ type: 'density', density });
const setDensity = (density: Density) => (c: GridConfig): GridConfig => ({ ...c, density });
const setWidth = (width: number) => (c: GridConfig): GridConfig => ({ ...c, columnSizing: { ...c.columnSizing, age: width } });
const resize: ConfigChangeMeta = { type: 'resize', columnIds: ['age'] };

function setup(options: Partial<UseGridConfigOptions> = {}) {
  const onConfigChange = vi.fn<(c: GridConfig, change: ConfigChangeMeta) => void>();
  const hook = renderHook((props: Partial<UseGridConfigOptions>) => useGridConfig({ defaults, onConfigChange, ...props }), {
    initialProps: options,
  });
  return { ...hook, onConfigChange };
}

describe('useGridConfig (uncontrolled)', () => {
  it('starts from the default config, merged with initialConfig', () => {
    const { result } = setup({ initialConfig: { density: 'compact', columnOrder: ['joined'] } });
    expect(result.current.config.density).toBe('compact');
    expect(result.current.config.columnOrder[0]).toBe('joined');
    expect(result.current.hydrated).toBe(true);
    expect(result.current.canUndo).toBe(false);
    expect(result.current.canRedo).toBe(false);
  });

  it('applies updates and reports each change', () => {
    const { result, onConfigChange } = setup();
    act(() => result.current.update(setDensity('compact'), densityChange('compact')));
    expect(result.current.config.density).toBe('compact');
    expect(onConfigChange).toHaveBeenCalledWith(expect.objectContaining({ density: 'compact' }), densityChange('compact'));
  });

  it('ignores updaters that return the same object', () => {
    const { result, onConfigChange } = setup();
    act(() => result.current.update((c) => c, densityChange('standard')));
    expect(onConfigChange).not.toHaveBeenCalled();
    expect(result.current.canUndo).toBe(false);
  });

  it('applies two updates in the same tick on top of each other', () => {
    const { result } = setup();
    act(() => {
      result.current.update(setDensity('compact'), densityChange('compact'));
      result.current.update(setWidth(99), resize);
    });
    expect(result.current.config).toMatchObject({ density: 'compact', columnSizing: { age: 99 } });
  });

  it('sanitizes setConfig input', () => {
    const { result } = setup();
    act(() => result.current.setConfig({ sorting: [{ id: 'ghost', desc: true }, { id: 'age', desc: true }] }));
    expect(result.current.config.sorting).toEqual([{ id: 'age', desc: true }]);
  });
});

describe('useGridConfig undo / redo', () => {
  it('undoes and redoes updates', () => {
    const { result, onConfigChange } = setup();
    act(() => result.current.update(setDensity('compact'), densityChange('compact')));
    act(() => result.current.update(setDensity('comfortable'), densityChange('comfortable')));
    expect(result.current.canUndo).toBe(true);

    act(() => result.current.undo());
    expect(result.current.config.density).toBe('compact');
    expect(result.current.canRedo).toBe(true);
    expect(onConfigChange).toHaveBeenLastCalledWith(expect.anything(), { type: 'set', source: 'undo' });

    act(() => result.current.undo());
    expect(result.current.config.density).toBe('standard');
    expect(result.current.canUndo).toBe(false);

    act(() => result.current.redo());
    act(() => result.current.redo());
    expect(result.current.config.density).toBe('comfortable');
    expect(result.current.canRedo).toBe(false);
    expect(onConfigChange).toHaveBeenLastCalledWith(expect.anything(), { type: 'set', source: 'redo' });
  });

  it('a new change after undo clears the redo stack', () => {
    const { result } = setup();
    act(() => result.current.update(setDensity('compact'), densityChange('compact')));
    act(() => result.current.undo());
    act(() => result.current.update(setDensity('comfortable'), densityChange('comfortable')));
    expect(result.current.canRedo).toBe(false);
    act(() => result.current.redo());
    expect(result.current.config.density).toBe('comfortable');
  });

  it('undo and redo are no-ops on empty stacks', () => {
    const { result, onConfigChange } = setup();
    act(() => {
      result.current.undo();
      result.current.redo();
    });
    expect(onConfigChange).not.toHaveBeenCalled();
  });

  it('keeps at most 50 undo steps by default', () => {
    const { result } = setup();
    for (let i = 1; i <= 60; i++) act(() => result.current.update(setWidth(100 + i), resize));
    let steps = 0;
    while (result.current.canUndo) {
      act(() => result.current.undo());
      steps++;
    }
    expect(steps).toBe(50);
    // The oldest 10 states were dropped: the earliest reachable state is after update #10.
    expect(result.current.config.columnSizing.age).toBe(110);
  });

  it('honours a custom historyLimit', () => {
    const { result } = setup({ historyLimit: 2 });
    for (let i = 1; i <= 5; i++) act(() => result.current.update(setWidth(i * 10 + 50), resize));
    act(() => result.current.undo());
    act(() => result.current.undo());
    expect(result.current.canUndo).toBe(false);
    expect(result.current.config.columnSizing.age).toBe(80);
  });

  it('updates with history: false are not undoable', () => {
    const { result } = setup();
    act(() => result.current.update((c) => ({ ...c, sidebarOpen: true }), { type: 'sidebar', open: true }, { history: false }));
    expect(result.current.config.sidebarOpen).toBe(true);
    expect(result.current.canUndo).toBe(false);
  });

  it('setConfig and reset are undoable; reset keeps the sidebar state', () => {
    const { result } = setup();
    act(() => result.current.setConfig({ density: 'compact', sidebarOpen: true }));
    act(() => result.current.reset());
    expect(result.current.config.density).toBe('standard');
    expect(result.current.config.sidebarOpen).toBe(true);
    act(() => result.current.undo());
    expect(result.current.config.density).toBe('compact');
    act(() => result.current.undo());
    expect(result.current.config).toEqual(createDefaultConfig(defaults));
  });

  it('setConfig from storage is not undoable', () => {
    const { result } = setup();
    act(() => result.current.setConfig({ density: 'compact' }, 'storage'));
    expect(result.current.canUndo).toBe(false);
  });

  describe('coalescing', () => {
    beforeEach(() => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date(2024, 0, 1, 12, 0, 0));
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    it('merges same-key updates within 1s into one undo step', () => {
      const { result } = setup();
      act(() => result.current.update(setWidth(160), resize, { coalesceKey: 'resize' }));
      vi.advanceTimersByTime(300);
      act(() => result.current.update(setWidth(170), resize, { coalesceKey: 'resize' }));
      vi.advanceTimersByTime(300);
      act(() => result.current.update(setWidth(180), resize, { coalesceKey: 'resize' }));
      act(() => result.current.undo());
      expect(result.current.config.columnSizing.age).toBeUndefined();
      expect(result.current.canUndo).toBe(false);
    });

    it('the 1s window slides with each update', () => {
      const { result } = setup();
      for (let i = 0; i < 4; i++) {
        act(() => result.current.update(setWidth(100 + i), resize, { coalesceKey: 'resize' }));
        vi.advanceTimersByTime(900);
      }
      act(() => result.current.undo());
      expect(result.current.canUndo).toBe(false);
    });

    it('starts a new step after 1s of inactivity', () => {
      const { result } = setup();
      act(() => result.current.update(setWidth(160), resize, { coalesceKey: 'resize' }));
      vi.advanceTimersByTime(1000);
      act(() => result.current.update(setWidth(170), resize, { coalesceKey: 'resize' }));
      act(() => result.current.undo());
      expect(result.current.config.columnSizing.age).toBe(160);
    });

    it('does not coalesce different keys or un-keyed updates', () => {
      const { result } = setup();
      act(() => result.current.update(setWidth(160), resize, { coalesceKey: 'resize' }));
      act(() => result.current.update(setDensity('compact'), densityChange('compact')));
      act(() => result.current.update(setWidth(170), resize, { coalesceKey: 'resize' }));
      act(() => result.current.update(setWidth(180), resize, { coalesceKey: 'other' }));
      act(() => result.current.undo());
      expect(result.current.config.columnSizing.age).toBe(170);
      act(() => result.current.undo());
      expect(result.current.config.columnSizing.age).toBe(160);
      expect(result.current.config.density).toBe('compact');
    });

    it('an edit in between (which clears layout redo) breaks the coalescing run', () => {
      const { result } = setup();
      act(() => result.current.update(setWidth(160), resize, { coalesceKey: 'resize' }));
      vi.advanceTimersByTime(300);
      act(() => result.current.clearRedo());
      act(() => result.current.update(setWidth(170), resize, { coalesceKey: 'resize' }));
      act(() => result.current.undo());
      expect(result.current.config.columnSizing.age).toBe(160);
    });

    it('undo breaks the coalescing run', () => {
      const { result } = setup();
      act(() => result.current.update(setWidth(160), resize, { coalesceKey: 'resize' }));
      act(() => result.current.update(setWidth(170), resize, { coalesceKey: 'resize' }));
      act(() => result.current.undo());
      act(() => result.current.update(setWidth(200), resize, { coalesceKey: 'resize' }));
      expect(result.current.canUndo).toBe(true);
      act(() => result.current.undo());
      expect(result.current.config.columnSizing.age).toBeUndefined();
    });
  });
});

describe('useGridConfig persistence', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('debounces writes and stores only the latest config', () => {
    vi.useFakeTimers();
    const storage = memoryStorageAdapter();
    const set = vi.spyOn(storage, 'set');
    const { result } = setup({ storage, storageKey: 'g' });
    act(() => result.current.update(setDensity('compact'), densityChange('compact')));
    act(() => result.current.update(setDensity('comfortable'), densityChange('comfortable')));
    act(() => {
      vi.advanceTimersByTime(299);
    });
    expect(set).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(set).toHaveBeenCalledTimes(1);
    expect(set.mock.calls[0]?.[0]).toBe('g:config');
    expect((JSON.parse(storage.data.get('g:config') ?? '{}') as GridConfig).density).toBe('comfortable');
  });

  it('honours persistWait and the default "config" key', () => {
    vi.useFakeTimers();
    const storage = memoryStorageAdapter();
    const { result } = setup({ storage, persistWait: 50 });
    act(() => result.current.update(setDensity('compact'), densityChange('compact')));
    act(() => {
      vi.advanceTimersByTime(50);
    });
    expect(storage.data.has('config')).toBe(true);
  });

  it('persists undo and redo too', () => {
    vi.useFakeTimers();
    const storage = memoryStorageAdapter();
    const { result } = setup({ storage });
    act(() => result.current.update(setDensity('compact'), densityChange('compact')));
    act(() => result.current.undo());
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect((JSON.parse(storage.data.get('config') ?? '{}') as GridConfig).density).toBe('standard');
  });

  it('loads, migrates and sanitizes a stored config from a sync adapter', () => {
    const storage = memoryStorageAdapter({
      config: JSON.stringify({ version: 0, dens: 'compact', columnOrder: ['joined', 'ghost'] }),
    });
    const migrate = vi.fn((raw: Record<string, unknown>) => ({ density: raw.dens as Density }));
    const { result, onConfigChange } = setup({ storage, migrate });
    expect(result.current.hydrated).toBe(true);
    expect(result.current.config.density).toBe('compact');
    expect(result.current.config.columnOrder).toEqual(['joined', ...groupedLeafOrder.slice(0, 4)]);
    expect(migrate).toHaveBeenCalledWith(expect.anything(), 0);
    expect(onConfigChange).toHaveBeenCalledWith(expect.anything(), { type: 'set', source: 'storage' });
    // Loading is not an undoable change.
    expect(result.current.canUndo).toBe(false);
  });

  it('is not hydrated until an async adapter resolves', async () => {
    let resolve: (v: string | null) => void = () => undefined;
    const storage: StorageAdapter = {
      get: () => new Promise<string | null>((r) => (resolve = r)),
      set: vi.fn(),
      remove: vi.fn(),
    };
    const { result } = setup({ storage });
    expect(result.current.hydrated).toBe(false);
    await act(async () => resolve(JSON.stringify({ density: 'comfortable' })));
    await waitFor(() => expect(result.current.hydrated).toBe(true));
    expect(result.current.config.density).toBe('comfortable');
  });

  it('hydrates with defaults when the adapter rejects or holds invalid JSON', async () => {
    const rejecting: StorageAdapter = { get: () => Promise.reject(new Error('x')), set: vi.fn(), remove: vi.fn() };
    const a = setup({ storage: rejecting });
    await waitFor(() => expect(a.result.current.hydrated).toBe(true));
    expect(a.result.current.config).toEqual(createDefaultConfig(defaults));

    const b = setup({ storage: memoryStorageAdapter({ config: '{not json' }) });
    expect(b.result.current.hydrated).toBe(true);
    expect(b.result.current.config).toEqual(createDefaultConfig(defaults));
  });
});

describe('useGridConfig (controlled)', () => {
  it('renders the config prop and reports changes without applying them', () => {
    const controlled = createDefaultConfig(defaults);
    const { result, onConfigChange, rerender } = setup({ config: controlled });
    act(() => result.current.update(setDensity('compact'), densityChange('compact')));
    expect(onConfigChange).toHaveBeenCalledWith(expect.objectContaining({ density: 'compact' }), densityChange('compact'));
    // The parent has not passed the new config back yet.
    expect(result.current.config.density).toBe('standard');

    const next = onConfigChange.mock.calls[0]?.[0] as GridConfig;
    rerender({ config: next });
    expect(result.current.config.density).toBe('compact');
  });

  it('sanitizes the controlled config', () => {
    const { result } = setup({ config: { ...createDefaultConfig(defaults), columnOrder: ['ghost', 'joined'] } });
    expect(result.current.config.columnOrder).toEqual(['joined', ...groupedLeafOrder.slice(0, 4)]);
  });

  it('supports undo when the parent applies every change', () => {
    let config = createDefaultConfig(defaults);
    const onConfigChange = vi.fn((c: GridConfig) => {
      config = c;
    });
    const { result, rerender } = renderHook(() => useGridConfig({ defaults, config, onConfigChange }));
    act(() => result.current.update(setDensity('compact'), densityChange('compact')));
    rerender();
    expect(result.current.config.density).toBe('compact');
    act(() => result.current.undo());
    rerender();
    expect(result.current.config.density).toBe('standard');
  });

  it('reports a stored config to the parent instead of applying it', () => {
    const storage = memoryStorageAdapter({ config: JSON.stringify({ density: 'compact' }) });
    const { result, onConfigChange } = setup({ config: createDefaultConfig(defaults), storage });
    expect(onConfigChange).toHaveBeenCalledWith(expect.objectContaining({ density: 'compact' }), { type: 'set', source: 'storage' });
    expect(result.current.config.density).toBe('standard');
  });
});

describe('library schema migrations', () => {
  // The schema before the stand-in bump.
  const from = () => SCHEMA.version - 1;
  // Pretend the grid's format moved on one schema, with a stand-in migration that sets the density.
  const withSchema2 = (fn: () => void | Promise<void>) => async () => {
    const saved = { ...SCHEMA, migrations: { ...SCHEMA.migrations } };
    const from = SCHEMA.version;
    SCHEMA.version = from + 1;
    SCHEMA.migrations = { ...saved.migrations, [from]: (c) => ({ ...c, density: 'comfortable' }) };
    try {
      await fn();
    } finally {
      SCHEMA.version = saved.version;
      SCHEMA.migrations = saved.migrations;
    }
  };

  it(
    'imported, applied and API configs from an older schema are all upgraded (an app may pass back a saved config)',
    withSchema2(() => {
      const { result } = setup();
      act(() => result.current.setConfig({ density: 'standard', schemaVersion: from() }, 'import'));
      expect(result.current.config.density).toBe('comfortable');
      act(() => result.current.setConfig({ density: 'standard', schemaVersion: from() }, 'view'));
      expect(result.current.config.density).toBe('comfortable');
      act(() => result.current.setConfig({ density: 'standard', schemaVersion: from() }, 'api'));
      expect(result.current.config.density).toBe('comfortable');
    }),
  );

  it(
    "the app's migrate receives a config already in the current library format",
    withSchema2(async () => {
      const storage = memoryStorageAdapter();
      await storage.set('config', JSON.stringify({ version: 1, schemaVersion: from(), density: 'standard' }));
      const migrate = vi.fn((c: Record<string, unknown>) => ({ density: c.density as Density }));
      const { result } = setup({ storage, migrate, defaults: { ...defaults, version: 2 } });
      await waitFor(() => expect(result.current.hydrated).toBe(true));
      expect(migrate.mock.calls[0]?.[0]).toMatchObject({ density: 'comfortable', schemaVersion: from() + 1 });
    }),
  );
});
