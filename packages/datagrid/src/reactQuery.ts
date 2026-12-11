'use client';
/**
 * React Query adapter: drives the grid's infinite loading with
 * `useInfiniteQuery`, so pages are cached and shared like any other query.
 */
import { useCallback, useMemo, useState } from 'react';
import { useInfiniteQuery, type QueryKey } from '@tanstack/react-query';
import type { ExternalDataSource, FetchPage, FilterItem, SortItem } from './types';
import type { DataQuery } from './features/infinite/useInfiniteRows';

/** Options for `useGridInfiniteQuery`. */
export interface UseGridInfiniteQueryOptions<TData> {
  /** Base query key. The grid's sort and filters are appended, so each combination is cached separately. */
  queryKey: QueryKey;
  /** Loads one page of rows; the same function the grid's `fetchPage` prop takes. */
  fetchPage: FetchPage<TData>;
  /** Rows per page. @default 100 */
  pageSize?: number;
  /** React Query `staleTime` for the pages. Default: React Query's own default. */
  staleTime?: number;
}

/** What `useGridInfiniteQuery` returns. */
export interface GridInfiniteQuery<TData> {
  /** Pass to `<DataGrid dataSource={...} />`. */
  dataSource: ExternalDataSource<TData>;
  /** Spread onto `<DataGrid>` so sort/filter changes refetch from page 1. */
  gridProps: {
    onSortChange: (sorting: SortItem[]) => void;
    onFilterChange: (filters: FilterItem[], globalFilter: string) => void;
  };
  /** The sort and filters the current query was made with. */
  query: DataQuery;
}

/**
 * Loads server rows for the grid with React Query's `useInfiniteQuery`. Pass `dataSource` and spread `gridProps`
 * onto `<DataGrid>`.
 */
export function useGridInfiniteQuery<TData>(options: UseGridInfiniteQueryOptions<TData>): GridInfiniteQuery<TData> {
  const { queryKey, fetchPage, pageSize = 100, staleTime } = options;
  const [query, setQuery] = useState<DataQuery>({ sorting: [], columnFilters: [], globalFilter: '', grouping: [] });

  const result = useInfiniteQuery({
    queryKey: [...queryKey, query],
    queryFn: ({ pageParam, signal }) =>
      fetchPage({
        pageParam,
        pageSize,
        sorting: query.sorting,
        columnFilters: query.columnFilters,
        globalFilter: query.globalFilter,
        grouping: query.grouping,
        groupKeys: [],
        signal,
      }),
    initialPageParam: undefined as unknown,
    getNextPageParam: (last) => (last.nextCursor === null ? undefined : last.nextCursor),
    ...(staleTime === undefined ? {} : { staleTime }),
  });

  const rows = useMemo(() => result.data?.pages.flatMap((p) => p.rows) ?? [], [result.data]);
  const totalCount = result.data?.pages[result.data.pages.length - 1]?.totalCount;
  const { fetchNextPage, hasNextPage, isFetchingNextPage, refetch } = result;

  const dataSource: ExternalDataSource<TData> = useMemo(
    () => ({
      rows,
      hasNextPage,
      isFetching: result.isFetching,
      isLoading: result.isLoading,
      error: result.error,
      fetchNextPage: () => {
        if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
      },
      retry: () => void refetch(),
      ...(totalCount === undefined ? {} : { totalCount }),
    }),
    [rows, hasNextPage, result.isFetching, result.isLoading, result.error, isFetchingNextPage, fetchNextPage, refetch, totalCount],
  );

  const onSortChange = useCallback((sorting: SortItem[]) => setQuery((q) => ({ ...q, sorting })), []);
  const onFilterChange = useCallback(
    (columnFilters: FilterItem[], globalFilter: string) => setQuery((q) => ({ ...q, columnFilters, globalFilter })),
    [],
  );

  return { dataSource, gridProps: { onSortChange, onFilterChange }, query };
}
