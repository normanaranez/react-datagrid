'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { FetchPage, FilterItem, SortItem } from '../../types';
import { sameCursor, stableStringify } from '../persistence/config';

export interface DataQuery {
  sorting: SortItem[];
  columnFilters: FilterItem[];
  globalFilter: string;
  grouping: string[];
}

const EMPTY_KEYS: string[] = [];

export type InfiniteStatus = 'idle' | 'loading' | 'loadingMore' | 'error' | 'success';

export interface InfiniteRowsState<TData> {
  rows: TData[];
  status: InfiniteStatus;
  error: unknown;
  hasNextPage: boolean;
  totalCount: number | undefined;
  /** Number of pages loaded so far. */
  pageCount: number;
}

export interface InfiniteRowsApi<TData> extends InfiniteRowsState<TData> {
  fetchNextPage: () => void;
  retry: () => void;
  refresh: () => void;
  isFetching: boolean;
}

/**
 * Loads pages from `fetchPage` on demand. Only one request is in flight at a
 * time; when the query (sort/filter/search) changes the in-flight request is
 * aborted and loading restarts from the first page.
 */
export function useInfiniteRows<TData>(options: {
  fetchPage: FetchPage<TData> | undefined;
  pageSize: number;
  query: DataQuery;
  /** When false, nothing is fetched and the status stays 'idle'. Default true. */
  enabled?: boolean;
  /** Passed to `fetchPage` as `groupKeys`. Default []. */
  groupKeys?: string[];
  /** The error text when an empty page's `nextCursor` doesn't move (`locale.serverCursorStuck`). */
  stuckCursorMessage: string;
}): InfiniteRowsApi<TData> {
  const { pageSize, query, enabled = true, groupKeys = EMPTY_KEYS } = options;
  const fetchPage = enabled ? options.fetchPage : undefined;
  const queryKey = stableStringify(query);
  const [state, setState] = useState<InfiniteRowsState<TData>>({
    rows: [],
    status: fetchPage ? 'loading' : 'idle',
    error: null,
    hasNextPage: !!fetchPage,
    totalCount: undefined,
    pageCount: 0,
  });

  const cursor = useRef<unknown>(undefined);
  const inFlight = useRef<AbortController | null>(null);
  const generation = useRef(0);
  const stateRef = useRef(state);
  stateRef.current = state;
  const queryRef = useRef(query);
  queryRef.current = query;
  const groupKeysRef = useRef(groupKeys);
  groupKeysRef.current = groupKeys;
  const fetchRef = useRef(fetchPage);
  fetchRef.current = fetchPage;
  const stuckRef = useRef(options.stuckCursorMessage);
  stuckRef.current = options.stuckCursorMessage;

  const load = useCallback(
    (first: boolean) => {
      const fetcher = fetchRef.current;
      if (!fetcher) return;
      if (inFlight.current && !first) return; // prevent duplicate requests
      inFlight.current?.abort();
      const controller = new AbortController();
      inFlight.current = controller;
      const gen = first ? ++generation.current : generation.current;
      if (first) cursor.current = undefined;
      setState((s) =>
        first
          ? { rows: [], status: 'loading', error: null, hasNextPage: true, totalCount: undefined, pageCount: 0 }
          : { ...s, status: 'loadingMore', error: null },
      );
      const q = queryRef.current;
      const asked = cursor.current;
      fetcher({
        pageParam: asked,
        pageSize,
        sorting: q.sorting,
        columnFilters: q.columnFilters,
        globalFilter: q.globalFilter,
        grouping: q.grouping,
        groupKeys: groupKeysRef.current,
        signal: controller.signal,
      }).then(
        (result) => {
          if (controller.signal.aborted || gen !== generation.current) return;
          inFlight.current = null;
          // An empty page that points back at itself would be requested forever: show it as a failed load.
          if (!first && !result.rows.length && result.nextCursor != null && sameCursor(result.nextCursor, asked)) {
            setState((s) => ({ ...s, status: 'error', error: new Error(stuckRef.current) }));
            return;
          }
          cursor.current = result.nextCursor ?? undefined;
          const hasNextPage = result.nextCursor !== null && result.nextCursor !== undefined;
          setState((s) => ({
            rows: s.rows.concat(result.rows),
            status: 'success',
            error: null,
            hasNextPage,
            totalCount: result.totalCount ?? s.totalCount,
            pageCount: s.pageCount + 1,
          }));
        },
        (error: unknown) => {
          if (controller.signal.aborted || gen !== generation.current) return;
          inFlight.current = null;
          setState((s) => ({ ...s, status: 'error', error }));
        },
      );
    },
    [pageSize],
  );

  // First page, and a fresh first page whenever the query changes.
  useEffect(() => {
    if (!fetchPage) return;
    load(true);
    return () => {
      inFlight.current?.abort();
      inFlight.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryKey, fetchPage, load]);

  const fetchNextPage = useCallback(() => {
    const s = stateRef.current;
    if (!s.hasNextPage || s.status === 'error' || inFlight.current) return;
    load(false);
  }, [load]);

  const retry = useCallback(() => load(stateRef.current.pageCount === 0), [load]);
  const refresh = useCallback(() => load(true), [load]);

  return {
    ...state,
    fetchNextPage,
    retry,
    refresh,
    isFetching: state.status === 'loading' || state.status === 'loadingMore',
  };
}

/** True when the last rendered row is within `threshold` rows of the end. */
export function isNearEnd(lastVisibleIndex: number, rowCount: number, threshold: number): boolean {
  return rowCount === 0 || lastVisibleIndex >= rowCount - 1 - threshold;
}
