'use client';
import { useCallback, useEffect, useMemo, useReducer, useRef, type Dispatch, type SetStateAction } from 'react';
import type { ExpandedState } from '@tanstack/react-table';
import type { FetchGroups, FetchPage, GroupResult } from '../../types';
import type { DataQuery, InfiniteStatus } from '../infinite/useInfiniteRows';
import { sameCursor, stableStringify } from '../persistence/config';
import {
  buildServerTree,
  emptyCache,
  groupPathKey,
  isServerGroupOpen,
  isServerNode,
  type PageState,
  type ServerGroupCache,
  type ServerNode,
  TOP_LEVEL_KEY,
} from './serverGroups';

/** At most this many group/row requests run at once. */
export const MAX_IN_FLIGHT = 6;

type Node<TData> = TData | ServerNode;

export interface ServerGroupsApi<TData> {
  tree: { roots: Array<Node<TData>>; children: Map<Node<TData>, Array<Node<TData>>> };
  /** Status of the top level. */
  status: InfiniteStatus;
  error: unknown;
  /** Σ top-level group counts, once every top-level group is loaded. */
  totalCount: number | undefined;
  isFetching: boolean;
  topGroups: GroupResult[];
  /** Loaded rows under a group path, or every loaded row. */
  loadedRows: (path?: string[]) => TData[];
  /** Loads the next page (or retries) for a 'more' node. */
  loadMore: (node: ServerNode) => void;
  /** Retries a 'more' node, or reloads everything. */
  retry: (node?: ServerNode) => void;
}

interface Request {
  target: 'groups' | 'rows';
  path: string[];
  append: boolean;
}

function listOf(value: unknown, fn: string, field: string): unknown[] {
  if (Array.isArray(value)) return value;
  throw new TypeError(`${fn}: no ${field} array`);
}

const requestKey = (r: Pick<Request, 'target' | 'path'>) => `${r.target}:${groupPathKey(r.path)}`;

/**
 * Lazy server-side grouping: one level of groups per request (`fetchGroups`), and the rows of a
 * last-level group through `fetchPage` with its `groupKeys`. Requests are queued (6 at most in
 * flight, one per level); a query or grouping change aborts them all and ignores late responses.
 */
export function useServerGroups<TData>(options: {
  enabled: boolean;
  fetchGroups: FetchGroups | undefined;
  fetchPage: FetchPage<TData> | undefined;
  grouping: string[];
  query: DataQuery;
  pageSize: number;
  defaultExpanded: number;
  expanded: ExpandedState;
  setExpanded: Dispatch<SetStateAction<ExpandedState>>;
  /** The error text when an empty page's `nextCursor` doesn't move (`locale.serverCursorStuck`). */
  stuckCursorMessage: string;
}): ServerGroupsApi<TData> | null {
  const { enabled, grouping, query, defaultExpanded, expanded, setExpanded } = options;
  const queryKey = stableStringify(query);
  const [version, bump] = useReducer((n: number) => n + 1, 0);

  const cacheRef = useRef<{ key: string; cache: ServerGroupCache<TData> }>({ key: '', cache: emptyCache() });
  const generation = useRef(0);
  const controllers = useRef(new Map<string, AbortController>());
  const queue = useRef<Request[]>([]);
  const latest = useRef({ ...options, queryKey });
  latest.current = { ...options, queryKey };

  const stateOf = (r: Pick<Request, 'target' | 'path'>): PageState<unknown> | undefined => {
    const { cache } = cacheRef.current;
    const k = groupPathKey(r.path);
    return (r.target === 'groups' ? cache.levels.get(k) : cache.leaves.get(k)) as PageState<unknown> | undefined;
  };
  const setStateOf = (r: Pick<Request, 'target' | 'path'>, next: PageState<unknown>) => {
    const { cache } = cacheRef.current;
    const k = groupPathKey(r.path);
    if (r.target === 'groups') cache.levels.set(k, next as PageState<GroupResult>);
    else cache.leaves.set(k, next as PageState<TData>);
  };

  const run = useCallback((req: Request) => {
    const key = requestKey(req);
    if (controllers.current.has(key)) return;
    if (controllers.current.size >= MAX_IN_FLIGHT) {
      if (!queue.current.some((q) => requestKey(q) === key)) queue.current.push(req);
      return;
    }
    const { fetchGroups, fetchPage, query: q, pageSize: size } = latest.current;
    const prev = stateOf(req);
    const pageParam = req.append ? prev?.nextCursor : undefined;
    const controller = new AbortController();
    controllers.current.set(key, controller);
    const gen = generation.current;
    setStateOf(req, {
      items: req.append ? (prev?.items ?? []) : [],
      nextCursor: prev?.nextCursor,
      hasMore: false,
      status: 'loading',
      error: undefined,
    });
    bump();

    const base = {
      pageParam: pageParam ?? undefined,
      pageSize: size,
      sorting: q.sorting,
      columnFilters: q.columnFilters,
      globalFilter: q.globalFilter,
      grouping: q.grouping,
      groupKeys: req.path,
      signal: controller.signal,
    };
    // A result without its list is an error (with Retry), not a crash deep inside the row model.
    const promise: Promise<{ items: unknown[]; nextCursor: unknown }> =
      req.target === 'groups'
        ? fetchGroups!(base).then((r) => ({ items: listOf(r?.groups, 'fetchGroups', 'groups'), nextCursor: r.nextCursor }))
        : fetchPage!(base).then((r) => ({ items: listOf(r?.rows, 'fetchPage', 'rows'), nextCursor: r.nextCursor }));
    let followUp = false;

    promise
      .then(
        (res) => {
          if (gen !== generation.current) return;
          const before = stateOf(req);
          // An empty page that points back at itself would be requested forever: show it as a failed load.
          if (req.append && !res.items.length && res.nextCursor != null && sameCursor(res.nextCursor, pageParam)) {
            const error = new Error(latest.current.stuckCursorMessage);
            setStateOf(req, { ...(before ?? { items: [], nextCursor: undefined, hasMore: false }), status: 'error', error });
            return;
          }
          setStateOf(req, {
            items: req.append ? [...(before?.items ?? []), ...res.items] : res.items,
            nextCursor: res.nextCursor,
            hasMore: res.nextCursor !== null && res.nextCursor !== undefined,
            status: 'success',
            error: undefined,
          });
          // The top level only shows once it has groups, so its "more" row never renders to ask for the next page.
          followUp = req.target === 'groups' && !req.path.length && !stateOf(req)!.items.length && stateOf(req)!.hasMore;
        },
        (error: unknown) => {
          if (gen !== generation.current || controller.signal.aborted) return;
          const before = stateOf(req);
          setStateOf(req, { ...(before ?? { items: [], nextCursor: undefined, hasMore: false }), status: 'error', error });
        },
      )
      .finally(() => {
        if (gen !== generation.current) return;
        controllers.current.delete(key);
        bump();
        if (followUp) run({ ...req, append: true });
        const next = queue.current.shift();
        if (next) run(next);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const reset = useCallback(() => {
    generation.current++;
    for (const c of controllers.current.values()) c.abort();
    controllers.current.clear();
    queue.current = [];
    cacheRef.current = { key: latest.current.queryKey, cache: emptyCache() };
    bump();
  }, []);

  // A query or grouping change: start over (open groups stay open and reload).
  useEffect(() => {
    // Turning grouping off stops its requests too, or queued ones would keep loading groups nobody sees.
    if (!enabled) {
      if (controllers.current.size || queue.current.length) reset();
      return;
    }
    reset();
    run({ target: 'groups', path: [], append: false });
  }, [enabled, queryKey, reset, run]);

  useEffect(
    () => () => {
      generation.current++;
      for (const c of controllers.current.values()) c.abort();
    },
    [],
  );

  const current = cacheRef.current.key === queryKey;
  const tree = useMemo(() => {
    const cache = current ? cacheRef.current.cache : emptyCache<TData>();
    const isExpanded = (id: string, path: string[]) => isServerGroupOpen(expanded, id, path, grouping.length);
    const built = buildServerTree(cache, grouping, isExpanded);
    // The top level shows the grid's own loading / error / empty states until it has groups.
    if (!cache.levels.get(TOP_LEVEL_KEY)?.items?.length) built.roots = [];
    return built;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, version, grouping, expanded]);

  // Opened groups load when their placeholder row renders (GroupStatusRow), so only what is on screen is fetched.

  // groupDefaultExpanded: open groups above that depth once per id; never a last-level group.
  const seen = useRef(new Set<string>());
  useEffect(() => {
    if (!enabled || !defaultExpanded) return;
    const limit = Math.min(defaultExpanded < 0 ? Infinity : defaultExpanded, grouping.length - 1);
    const open: Record<string, boolean> = {};
    let any = false;
    const visit = (nodes: Array<Node<TData>>) => {
      for (const n of nodes) {
        if (!isServerNode(n) || n.__dgServer !== 'group') continue;
        if (!seen.current.has(n.id)) {
          seen.current.add(n.id);
          if (n.depth < limit) {
            open[n.id] = true;
            any = true;
          }
        }
        const kids = tree.children.get(n);
        if (kids) visit(kids);
      }
    };
    visit(tree.roots);
    if (any) setExpanded((prev) => (prev === true ? prev : { ...prev, ...open }));
  }, [enabled, defaultExpanded, grouping.length, tree, setExpanded]);

  const loadMore = useCallback(
    (node: ServerNode) => {
      if (node.__dgServer !== 'more') return;
      const state = stateOf(node);
      // A level with a next cursor appends, even after an empty first page (so a cursor that never moves is caught);
      // a failed load retries its page.
      const append = !!state && (state.hasMore || (state.status === 'error' && state.items.length > 0));
      run({ target: node.target, path: node.path, append });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [run],
  );

  const retry = useCallback(
    (node?: ServerNode) => {
      if (node) loadMore(node);
      else {
        reset();
        run({ target: 'groups', path: [], append: false });
      }
    },
    [loadMore, reset, run],
  );

  const loadedRows = useCallback(
    (path?: string[]) => {
      // Walk the groups in their display order: the cache's own order is load order.
      const { cache } = cacheRef.current;
      const depth = latest.current.grouping.length;
      const out: TData[] = [];
      const walk = (p: string[]) => {
        if (p.length >= depth) {
          const leaf = cache.leaves.get(groupPathKey(p));
          if (leaf) out.push(...leaf.items);
          return;
        }
        for (const g of cache.levels.get(groupPathKey(p))?.items ?? []) walk([...p, g.key]);
      };
      walk(path ?? []);
      return out;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [version],
  );

  if (!enabled) return null;
  const top = current ? cacheRef.current.cache.levels.get(TOP_LEVEL_KEY) : undefined;
  const topGroups = top?.items ?? [];
  const status: InfiniteStatus =
    !top || (top.status === 'loading' && !top.items.length)
      ? 'loading'
      : top.status === 'error' && !top.items.length
        ? 'error'
        : top.status === 'loading'
          ? 'loadingMore'
          : 'success';
  return {
    tree,
    status,
    error: top?.status === 'error' ? top.error : null,
    totalCount: top && top.status === 'success' && !top.hasMore ? topGroups.reduce((a, g) => a + g.count, 0) : undefined,
    isFetching: controllers.current.size > 0,
    topGroups,
    loadedRows,
    loadMore,
    retry,
  };
}
