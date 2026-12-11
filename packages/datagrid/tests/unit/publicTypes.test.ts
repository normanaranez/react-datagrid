import { expect, test } from 'vitest';
import type { DataGridProps, FetchPage, FetchPageParams } from '../../src';
import type { UseGridInfiniteQueryOptions } from '../../src/reactQuery';

interface Item {
  id: string;
}

// Compile-time checks: `pnpm typecheck` fails if these stop being accepted.
test('fetchPage accepts a function with a typed cursor', () => {
  const byOffset: FetchPage<Item, number> = async (p: FetchPageParams<number>) => ({ rows: [], nextCursor: (p.pageParam ?? 0) + 1 });
  const props: Pick<DataGridProps<Item>, 'fetchPage'> = { fetchPage: byOffset };
  const query: Pick<UseGridInfiniteQueryOptions<Item>, 'fetchPage'> = { fetchPage: byOffset };
  expect(props.fetchPage).toBe(query.fetchPage);
});
