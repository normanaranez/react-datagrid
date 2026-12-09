import type { StorageAdapter } from '../../types';

const hasWindow = (): boolean => typeof window !== 'undefined';

function webStorageAdapter(getStorage: () => Storage | undefined, prefix: string): StorageAdapter {
  const k = (key: string) => (prefix ? `${prefix}:${key}` : key);
  return {
    get(key) {
      try {
        return getStorage()?.getItem(k(key)) ?? null;
      } catch {
        return null;
      }
    },
    set(key, value) {
      try {
        getStorage()?.setItem(k(key), value);
      } catch {
        // Quota exceeded or storage disabled: persistence is best-effort.
      }
    },
    remove(key) {
      try {
        getStorage()?.removeItem(k(key));
      } catch {
        // ignore
      }
    },
  };
}

/** Persists to `localStorage` under `${prefix}:${key}`. SSR-safe. */
export function localStorageAdapter(prefix = 'datagrid'): StorageAdapter {
  return webStorageAdapter(() => (hasWindow() ? window.localStorage : undefined), prefix);
}

/** Persists to `sessionStorage` under `${prefix}:${key}`. SSR-safe. */
export function sessionStorageAdapter(prefix = 'datagrid'): StorageAdapter {
  return webStorageAdapter(() => (hasWindow() ? window.sessionStorage : undefined), prefix);
}

/** Stores nothing. */
export const noopStorageAdapter: StorageAdapter = {
  get: () => null,
  set: () => undefined,
  remove: () => undefined,
};

/** In-memory adapter, handy for tests and examples. */
export function memoryStorageAdapter(initial: Record<string, string> = {}): StorageAdapter & {
  data: Map<string, string>;
} {
  const data = new Map(Object.entries(initial));
  return {
    data,
    get: (key) => data.get(key) ?? null,
    set: (key, value) => {
      data.set(key, value);
    },
    remove: (key) => {
      data.delete(key);
    },
  };
}
