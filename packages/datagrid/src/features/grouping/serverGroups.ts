import type { GridColumnMeta, GroupResult } from '../../types';

/**
 * Server-side grouping model. Groups and rows are cached per level, then turned into a
 * node tree that TanStack renders through `getSubRows` (like tree data), with `manualGrouping`.
 */

export type LoadStatus = 'idle' | 'loading' | 'success' | 'error';

export interface PageState<T> {
  items: T[];
  nextCursor: unknown;
  hasMore: boolean;
  status: LoadStatus;
  error: unknown;
}

export interface ServerGroupCache<TData> {
  /** Groups under a parent, keyed by `groupPathKey(parentPath)`; `TOP_LEVEL_KEY` is the top level. */
  levels: Map<string, PageState<GroupResult>>;
  /** Rows inside a last-level group, keyed by `groupPathKey(path)`. */
  leaves: Map<string, PageState<TData>>;
}

export type ServerNode =
  | { __dgServer: 'group'; id: string; path: string[]; depth: number; columnId: string; group: GroupResult }
  | {
      __dgServer: 'more';
      id: string;
      /** Path of the parent group (`[]` for the top level). */
      path: string[];
      depth: number;
      target: 'groups' | 'rows';
      status: LoadStatus;
      error: unknown;
    };

/** Cache key of a group path. JSON keeps it unambiguous: `[]`, `['']` and `['a', 'b']` never collide. */
export function groupPathKey(path: string[]): string {
  return JSON.stringify(path);
}

/** Cache key of the top level. */
export const TOP_LEVEL_KEY = groupPathKey([]);

/** Includes the grouping columns, so regrouping never reuses another grouping's expanded state. */
export function groupNodeId(grouping: string[], path: string[]): string {
  return `group:${grouping.slice(0, path.length).join(',')}|${groupPathKey(path)}`;
}

/**
 * In an expanded record, "Expand all, except the ids listed as false". Server groups load over time, so turning
 * "Expand all" into a list of what's loaded would leave later groups closed.
 */
export const EXPAND_ALL_KEY = '__dgAll';

/** Whether a server group is open. "Expand all" opens every level that holds groups, never a last level (rows). */
export function isServerGroupOpen(expanded: true | Record<string, boolean>, id: string, path: string[], depth: number): boolean {
  const all = expanded === true || !!expanded[EXPAND_ALL_KEY];
  if (expanded !== true && id in expanded) return !!expanded[id];
  return all && path.length < depth;
}

export function isServerNode(value: unknown): value is ServerNode {
  return typeof value === 'object' && value !== null && '__dgServer' in value;
}

export function emptyCache<TData>(): ServerGroupCache<TData> {
  return { levels: new Map(), leaves: new Map() };
}

type Node<TData> = TData | ServerNode;

export function buildServerTree<TData>(
  cache: ServerGroupCache<TData>,
  grouping: string[],
  isExpanded: (id: string, path: string[]) => boolean,
): { roots: Array<Node<TData>>; children: Map<Node<TData>, Array<Node<TData>>> } {
  const children = new Map<Node<TData>, Array<Node<TData>>>();

  const more = (path: string[], target: 'groups' | 'rows', state: PageState<unknown> | undefined): ServerNode => ({
    __dgServer: 'more',
    id: `more:${target}:${groupPathKey(path)}`,
    path,
    depth: path.length,
    target,
    status: state?.status ?? 'idle',
    error: state?.error,
  });

  const withMore = <T>(items: Node<TData>[], path: string[], target: 'groups' | 'rows', state: PageState<T> | undefined) => {
    if (!state || state.status === 'loading' || state.status === 'error' || state.hasMore) {
      items.push(more(path, target, state as PageState<unknown> | undefined));
    }
    return items;
  };

  const level = (path: string[]): Array<Node<TData>> => {
    const state = cache.levels.get(groupPathKey(path));
    const nodes: Array<Node<TData>> = (state?.items ?? []).map((group) => {
      const childPath = [...path, group.key];
      const node: ServerNode = {
        __dgServer: 'group',
        id: groupNodeId(grouping, childPath),
        path: childPath,
        depth: path.length,
        columnId: grouping[path.length]!,
        group,
      };
      if (isExpanded(node.id, childPath)) children.set(node, inside(childPath));
      return node;
    });
    return withMore(nodes, path, 'groups', state);
  };

  const inside = (path: string[]): Array<Node<TData>> => {
    if (path.length < grouping.length) return level(path);
    const state = cache.leaves.get(groupPathKey(path));
    return withMore([...(state?.items ?? [])], path, 'rows', state);
  };

  return { roots: level([]), children };
}

const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Combines per-group aggregates (footer totals). `avg` is weighted by each group's count. */
export function combineAggregates(kind: GridColumnMeta['aggregation'], groups: GroupResult[], columnId: string): unknown {
  if (typeof kind !== 'string') return undefined;
  const values: Array<{ v: number; count: number }> = [];
  for (const g of groups) {
    const v = g.aggregates?.[columnId];
    if (finite(v)) values.push({ v, count: g.count });
  }
  if (!values.length) return undefined;
  switch (kind) {
    case 'sum':
    case 'count':
      return values.reduce((a, x) => a + x.v, 0);
    case 'min':
      return Math.min(...values.map((x) => x.v));
    case 'max':
      return Math.max(...values.map((x) => x.v));
    case 'avg': {
      const total = values.reduce((a, x) => a + x.count, 0);
      return total ? values.reduce((a, x) => a + x.v * x.count, 0) / total : undefined;
    }
    default:
      return undefined;
  }
}
