import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DataGrid } from '../../src';
import type { FetchPageParams, GridColumnDef } from '../../src';

interface Item {
  id: string;
  name: string;
}
const columns: GridColumnDef<Item>[] = [{ accessorKey: 'name', header: 'Name' }];

describe('infinite scroll: a cursor that never moves', () => {
  for (const [kind, cursor] of [
    ['a string', () => 'same'],
    ['an object rebuilt on every response', () => ({ page: 1 })],
  ] as const) {
    it(`an empty page whose nextCursor is ${kind} equal to the last one stops paging with an error`, async () => {
      const fetchPage = vi.fn();
      fetchPage.mockImplementation(async (p: FetchPageParams) => {
        if (fetchPage.mock.calls.length > 20) throw new Error('runaway');
        return p.pageParam === undefined ? { rows: [{ id: 'a', name: 'Ada' }], nextCursor: cursor() } : { rows: [], nextCursor: cursor() };
      });
      render(<DataGrid<Item> columns={columns} fetchPage={fetchPage} getRowId={(r) => r.id} height={400} />);
      await waitFor(() => expect(screen.getByText('The server returned the same page again.')).toBeInTheDocument());
      await new Promise((r) => setTimeout(r, 300));
      expect(fetchPage).toHaveBeenCalledTimes(2);
    });
  }
});
