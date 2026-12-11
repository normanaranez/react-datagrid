import { act, renderHook } from '@testing-library/react';
import { isNearEnd, useInfiniteRows, type DataQuery } from '../../src/features/infinite/useInfiniteRows';
import type { FetchPage, FetchPageParams, FetchPageResult } from '../../src';

interface Item {
  id: number;
}
type Result = FetchPageResult<Item>;

/** A fetchPage whose responses the test resolves by hand. */
function controllableFetch() {
  const calls: { params: FetchPageParams; resolve: (r: Result) => void; reject: (e: unknown) => void }[] = [];
  const fetchPage = vi.fn<FetchPage<Item>>(
    (params) =>
      new Promise<Result>((resolve, reject) => {
        calls.push({ params, resolve, reject });
      }),
  );
  const last = () => {
    const c = calls.at(-1);
    if (!c) throw new Error('no request made');
    return c;
  };
  return { fetchPage, calls, last };
}

const page = (from: number, count: number, nextCursor: unknown, totalCount?: number): Result => ({
  rows: Array.from({ length: count }, (_, i) => ({ id: from + i })),
  nextCursor,
  ...(totalCount === undefined ? {} : { totalCount }),
});

const query = (globalFilter = ''): DataQuery => ({ sorting: [], columnFilters: [], globalFilter, grouping: [] });

function setup(fetchPage: FetchPage<Item> | undefined, q: DataQuery = query()) {
  return renderHook((props: { query: DataQuery; fetchPage: FetchPage<Item> | undefined }) =>
    useInfiniteRows<Item>({ fetchPage: props.fetchPage, pageSize: 3, query: props.query, stuckCursorMessage: 'stuck' }),
  { initialProps: { query: q, fetchPage } });
}

async function settle() {
  await act(async () => {
    await Promise.resolve();
  });
}

describe('useInfiniteRows', () => {
  it('passes groupKeys: [] to fetchPage by default', () => {
    const { fetchPage, last } = controllableFetch();
    setup(fetchPage);
    expect(last().params.groupKeys).toEqual([]);
  });

  it('does not fetch when enabled is false', () => {
    const { fetchPage } = controllableFetch();
    const { result } = renderHook(() => useInfiniteRows<Item>({ fetchPage, pageSize: 3, query: query(), enabled: false, stuckCursorMessage: 'stuck' }));
    expect(fetchPage).not.toHaveBeenCalled();
    expect(result.current.status).toBe('idle');
  });

  it('is idle and never fetches without fetchPage', () => {
    const { result } = setup(undefined);
    expect(result.current).toMatchObject({ status: 'idle', rows: [], hasNextPage: false, isFetching: false });
    act(() => result.current.fetchNextPage());
    expect(result.current.status).toBe('idle');
  });

  it('loads the first page with the query, page size and an abort signal', async () => {
    const f = controllableFetch();
    const q: DataQuery = {
      sorting: [{ id: 'age', desc: true }],
      columnFilters: [{ id: 'city', value: { kind: 'text', op: 'contains', value: 'x' } }],
      globalFilter: 'ada',
      grouping: ['city'],
    };
    const { result } = setup(f.fetchPage, q);
    expect(result.current.status).toBe('loading');
    expect(result.current.isFetching).toBe(true);
    expect(f.fetchPage).toHaveBeenCalledTimes(1);
    expect(f.last().params).toMatchObject({ pageParam: undefined, pageSize: 3, ...q });
    expect(f.last().params.signal).toBeInstanceOf(AbortSignal);

    f.last().resolve(page(0, 3, 1, 7));
    await settle();
    expect(result.current).toMatchObject({ status: 'success', hasNextPage: true, totalCount: 7, pageCount: 1, isFetching: false });
    expect(result.current.rows.map((r) => r.id)).toEqual([0, 1, 2]);
  });

  it('loads the next page from the previous cursor and appends rows', async () => {
    const f = controllableFetch();
    const { result } = setup(f.fetchPage);
    f.last().resolve(page(0, 3, 'c1'));
    await settle();

    act(() => result.current.fetchNextPage());
    expect(result.current.status).toBe('loadingMore');
    expect(f.last().params.pageParam).toBe('c1');
    f.last().resolve(page(3, 3, null));
    await settle();
    expect(result.current.rows.map((r) => r.id)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(result.current.pageCount).toBe(2);
  });

  it('does not send a second request while one is in flight', async () => {
    const f = controllableFetch();
    const { result } = setup(f.fetchPage);
    act(() => result.current.fetchNextPage());
    expect(f.fetchPage).toHaveBeenCalledTimes(1);

    f.last().resolve(page(0, 3, 1));
    await settle();
    act(() => {
      result.current.fetchNextPage();
      result.current.fetchNextPage();
    });
    act(() => result.current.fetchNextPage());
    expect(f.fetchPage).toHaveBeenCalledTimes(2);
  });

  it('stops at the end of the data', async () => {
    const f = controllableFetch();
    const { result } = setup(f.fetchPage);
    f.last().resolve(page(0, 2, null, 2));
    await settle();
    expect(result.current.hasNextPage).toBe(false);
    act(() => result.current.fetchNextPage());
    expect(f.fetchPage).toHaveBeenCalledTimes(1);
  });

  it('treats an undefined nextCursor as the end too', async () => {
    const f = controllableFetch();
    const { result } = setup(f.fetchPage);
    f.last().resolve({ rows: [{ id: 1 }] });
    await settle();
    expect(result.current.hasNextPage).toBe(false);
  });

  it('aborts the in-flight request and restarts from the first page when the query changes', async () => {
    const f = controllableFetch();
    const { result, rerender } = setup(f.fetchPage);
    const first = f.last();
    rerender({ query: query('new'), fetchPage: f.fetchPage });
    expect(first.params.signal.aborted).toBe(true);
    expect(f.fetchPage).toHaveBeenCalledTimes(2);
    expect(f.last().params).toMatchObject({ pageParam: undefined, globalFilter: 'new' });

    // The stale response arrives after the new one: it must be dropped.
    f.last().resolve(page(100, 1, null));
    await settle();
    first.resolve(page(0, 3, 1));
    await settle();
    expect(result.current.rows.map((r) => r.id)).toEqual([100]);
    expect(result.current.hasNextPage).toBe(false);
  });

  it('drops a stale page even when the fetcher ignores the abort signal and resolves first', async () => {
    const f = controllableFetch();
    const { result, rerender } = setup(f.fetchPage);
    const stale = f.last();
    rerender({ query: query('b'), fetchPage: f.fetchPage });
    const fresh = f.last();
    stale.resolve(page(0, 3, 1));
    await settle();
    expect(result.current.rows).toEqual([]);
    expect(result.current.status).toBe('loading');
    fresh.resolve(page(50, 2, null));
    await settle();
    expect(result.current.rows.map((r) => r.id)).toEqual([50, 51]);
  });

  it('aborts a "load more" request when the query changes and resets the cursor', async () => {
    const f = controllableFetch();
    const { result, rerender } = setup(f.fetchPage);
    f.last().resolve(page(0, 3, 1));
    await settle();
    act(() => result.current.fetchNextPage());
    const more = f.last();
    rerender({ query: query('z'), fetchPage: f.fetchPage });
    expect(more.params.signal.aborted).toBe(true);
    expect(f.last().params.pageParam).toBeUndefined();
    expect(result.current).toMatchObject({ rows: [], status: 'loading', pageCount: 0 });
    more.resolve(page(3, 3, 2));
    await settle();
    expect(result.current.rows).toEqual([]);
  });

  it('does not refetch for an equal query with a new identity', () => {
    const f = controllableFetch();
    const { rerender } = setup(f.fetchPage);
    rerender({ query: query(), fetchPage: f.fetchPage });
    expect(f.fetchPage).toHaveBeenCalledTimes(1);
  });

  it('aborts the in-flight request on unmount', () => {
    const f = controllableFetch();
    const { unmount } = setup(f.fetchPage);
    unmount();
    expect(f.last().params.signal.aborted).toBe(true);
  });

  it('reports errors, blocks fetchNextPage and retries the first page', async () => {
    const f = controllableFetch();
    const { result } = setup(f.fetchPage);
    const boom = new Error('boom');
    f.last().reject(boom);
    await settle();
    expect(result.current).toMatchObject({ status: 'error', error: boom, isFetching: false });
    act(() => result.current.fetchNextPage());
    expect(f.fetchPage).toHaveBeenCalledTimes(1);

    act(() => result.current.retry());
    expect(f.fetchPage).toHaveBeenCalledTimes(2);
    expect(f.last().params.pageParam).toBeUndefined();
    f.last().resolve(page(0, 1, null));
    await settle();
    expect(result.current).toMatchObject({ status: 'success', error: null });
  });

  it('retries the failed next page, keeping loaded rows', async () => {
    const f = controllableFetch();
    const { result } = setup(f.fetchPage);
    f.last().resolve(page(0, 3, 1));
    await settle();
    act(() => result.current.fetchNextPage());
    f.last().reject(new Error('x'));
    await settle();
    expect(result.current.status).toBe('error');
    expect(result.current.rows).toHaveLength(3);

    act(() => result.current.retry());
    expect(f.last().params.pageParam).toBe(1);
    f.last().resolve(page(3, 1, null));
    await settle();
    expect(result.current.rows.map((r) => r.id)).toEqual([0, 1, 2, 3]);
  });

  it('ignores an error from an aborted request', async () => {
    const f = controllableFetch();
    const { result, rerender } = setup(f.fetchPage);
    const stale = f.last();
    rerender({ query: query('q'), fetchPage: f.fetchPage });
    stale.reject(new DOMException('aborted', 'AbortError'));
    await settle();
    expect(result.current.status).toBe('loading');
    expect(result.current.error).toBeNull();
  });

  it('refresh reloads from the first page', async () => {
    const f = controllableFetch();
    const { result } = setup(f.fetchPage);
    f.last().resolve(page(0, 3, 1, 10));
    await settle();
    act(() => result.current.refresh());
    expect(result.current).toMatchObject({ rows: [], status: 'loading', totalCount: undefined });
    expect(f.last().params.pageParam).toBeUndefined();
    f.last().resolve(page(0, 2, null));
    await settle();
    expect(result.current.rows).toHaveLength(2);
  });

  it('keeps the previous totalCount when a page omits it', async () => {
    const f = controllableFetch();
    const { result } = setup(f.fetchPage);
    f.last().resolve(page(0, 3, 1, 10));
    await settle();
    act(() => result.current.fetchNextPage());
    f.last().resolve(page(3, 3, 2));
    await settle();
    expect(result.current.totalCount).toBe(10);
  });
});

describe('isNearEnd', () => {
  it('is true when there are no rows', () => {
    expect(isNearEnd(-1, 0, 10)).toBe(true);
  });

  it('is true once the last visible row is within the threshold of the end', () => {
    expect(isNearEnd(89, 100, 10)).toBe(true);
    expect(isNearEnd(88, 100, 10)).toBe(false);
    expect(isNearEnd(99, 100, 0)).toBe(true);
    expect(isNearEnd(98, 100, 0)).toBe(false);
  });

  it('is true when the threshold is larger than the row count', () => {
    expect(isNearEnd(0, 5, 10)).toBe(true);
  });
});
