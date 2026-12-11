import { describe, expect, test } from 'vitest';
import { createOverlayStore, wrapAccessor } from '../../src/features/editing/overlay';

const entry = (value: unknown, base: unknown, token: number) => ({ value, base, status: 'saved' as const, token });

describe('edit overlay', () => {
  test('delete with a stale token keeps the newer entry', () => {
    const store = createOverlayStore();
    store.set('r1', 'price', entry(2, 1, 1));
    store.set('r1', 'price', entry(3, 1, 2));
    store.delete('r1', 'price', 1);
    expect(store.get('r1', 'price')?.value).toBe(3);
    store.delete('r1', 'price', 2);
    expect(store.get('r1', 'price')).toBeUndefined();
    expect(store.isEmpty()).toBe(true);
  });

  test('every change bumps the version and notifies subscribers', () => {
    const store = createOverlayStore();
    let calls = 0;
    const off = store.subscribe(() => calls++);
    const v = store.version;
    store.set('r1', 'a', entry(1, 0, 1));
    store.delete('r1', 'a');
    expect(store.version).toBe(v + 2);
    expect(calls).toBe(2);
    off();
    store.set('r1', 'a', entry(1, 0, 2));
    expect(calls).toBe(2);
  });

  test('the wrapped accessor shows the edit only while the source still equals its base', () => {
    const store = createOverlayStore();
    store.idOf = (row) => (row as { id: string }).id;
    const read = wrapAccessor(store, 'price', (row) => (row as { price: number }).price);
    store.set('r1', 'price', entry(20, 10, 1));
    expect(read({ id: 'r1', price: 10 }, 0)).toBe(20);
    expect(read({ id: 'r1', price: 20 }, 0)).toBe(20);
    expect(read({ id: 'r1', price: 15 }, 0)).toBe(15);
    expect(read({ id: 'r2', price: 10 }, 0)).toBe(10);
  });
});
