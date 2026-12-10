import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useDataGrid } from '../../src/core/useDataGrid';

interface R {
  id: string;
  n: number;
}

const rows: R[] = Array.from({ length: 20_000 }, (_, i) => ({ id: `r${i}`, n: i }));

afterEach(() => vi.restoreAllMocks());

describe('selection cost', () => {
  it('checkState on an ungrouped grid does not scan the rows', () => {
    const { result } = renderHook(() =>
      useDataGrid<R>({ columns: [{ accessorKey: 'n', header: 'N' }], data: rows, getRowId: (r) => r.id, selectionMode: 'multiple' }),
    );
    // Every visible checkbox calls checkState on each render, so it must not be linear in the row count.
    let scanned = 0;
    const find = Array.prototype.find;
    vi.spyOn(Array.prototype, 'find').mockImplementation(function (this: unknown[], pred: (v: unknown, i: number, a: unknown[]) => unknown) {
      return find.call(this, (v: unknown, i: number, a: unknown[]) => {
        scanned++;
        return pred(v, i, a);
      });
    });
    expect(result.current.selection.checkState('r19999')).toBe('unchecked');
    expect(scanned).toBeLessThan(100);
  });
});
