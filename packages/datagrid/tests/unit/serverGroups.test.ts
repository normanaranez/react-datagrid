import { describe, expect, it } from 'vitest';
import {
  buildServerTree,
  combineAggregates,
  emptyCache,
  groupNodeId,
  groupPathKey,
  isServerNode,
  type PageState,
  type ServerNode,
} from '../../src/features/grouping/serverGroups';
import type { GroupResult } from '../../src/types';

interface Row {
  id: string;
}

const page = <T>(items: T[], extra: Partial<PageState<T>> = {}): PageState<T> => ({
  items,
  nextCursor: undefined,
  hasMore: false,
  status: 'success',
  error: undefined,
  ...extra,
});

const g = (key: string, count = 1): GroupResult => ({ key, count });
const label = (n: Row | ServerNode) => (isServerNode(n) ? (n.__dgServer === 'group' ? n.id : `${n.id}[${n.status}]`) : n.id);

describe('serverGroups', () => {
  it('ids are stable and include the grouping columns', () => {
    expect(groupNodeId(['dept', 'team'], ['Sales'])).toBe(groupNodeId(['dept', 'team'], ['Sales']));
    expect(groupNodeId(['dept', 'team'], ['Sales'])).toContain('dept');
    expect(groupNodeId(['dept', 'team'], ['Sales', 'A'])).toContain('dept,team');
    expect(groupNodeId(['region', 'team'], ['Sales'])).not.toBe(groupNodeId(['dept', 'team'], ['Sales']));
  });

  it('a blank key never collides with the level above or with joined keys', () => {
    expect(groupPathKey([''])).not.toBe(groupPathKey([]));
    expect(groupPathKey(['a', 'b'])).not.toBe(groupPathKey(['a\u001fb']));
    const cache = emptyCache<Row>();
    cache.levels.set(groupPathKey([]), page([g(''), g('Sales')]));
    const blank = groupNodeId(['dept', 'team'], ['']);
    const tree = buildServerTree(cache, ['dept', 'team'], (id) => id === blank);
    expect(tree.children.get(tree.roots[0]!)!.map(label)).toEqual([`more:groups:${groupPathKey([''])}[idle]`]);
  });

  it('builds a two-level tree with one group expanded', () => {
    const cache = emptyCache<Row>();
    cache.levels.set(groupPathKey([]), page([g('Sales'), g('Tech')]));
    cache.levels.set(groupPathKey(['Sales']), page([g('A'), g('B')]));
    const sales = groupNodeId(['dept', 'team'], ['Sales']);
    const tree = buildServerTree(cache, ['dept', 'team'], (id) => id === sales);
    expect(tree.roots.map(label)).toEqual([sales, groupNodeId(['dept', 'team'], ['Tech'])]);
    const salesNode = tree.roots[0]!;
    expect(isServerNode(salesNode) && salesNode.__dgServer === 'group' && salesNode.depth).toBe(0);
    const children = tree.children.get(salesNode)!;
    expect(children.map(label)).toEqual([groupNodeId(['dept', 'team'], ['Sales', 'A']), groupNodeId(['dept', 'team'], ['Sales', 'B'])]);
    const a = children[0] as ServerNode;
    expect(a.__dgServer === 'group' && { depth: a.depth, path: a.path, columnId: a.columnId }).toEqual({
      depth: 1,
      path: ['Sales', 'A'],
      columnId: 'team',
    });
    expect(tree.children.get(tree.roots[1]!)).toBeUndefined();
  });

  it('ends a page that has more with a "more" node', () => {
    const cache = emptyCache<Row>();
    cache.levels.set(groupPathKey([]), page([g('Sales')]));
    cache.leaves.set(groupPathKey(['Sales']), page([{ id: 'a' }, { id: 'b' }], { hasMore: true }));
    const tree = buildServerTree(cache, ['dept'], () => true);
    expect(tree.children.get(tree.roots[0]!)!.map(label)).toEqual(['a', 'b', `more:rows:${groupPathKey(['Sales'])}[success]`]);
  });

  it('a loading or failed page ends with a "more" node carrying its status', () => {
    const cache = emptyCache<Row>();
    cache.levels.set(groupPathKey([]), page([g('Sales')], { status: 'error', error: 'boom' }));
    const tree = buildServerTree(cache, ['dept'], () => false);
    const more = tree.roots.at(-1) as ServerNode;
    expect(label(more)).toBe(`more:groups:${groupPathKey([])}[error]`);
    expect(more.__dgServer === 'more' && more.error).toBe('boom');
  });

  it('an expanded group with nothing cached gets an idle "more" node', () => {
    const cache = emptyCache<Row>();
    cache.levels.set(groupPathKey([]), page([g('Sales')]));
    const tree = buildServerTree(cache, ['dept', 'team'], () => true);
    const children = tree.children.get(tree.roots[0]!)!;
    expect(children.map(label)).toEqual([`more:groups:${groupPathKey(['Sales'])}[idle]`]);
    expect((children[0] as ServerNode).depth).toBe(1);
  });

  it('combines aggregates across groups', () => {
    const groups: GroupResult[] = [
      { key: 'a', count: 1, aggregates: { v: 10 } },
      { key: 'b', count: 3, aggregates: { v: 20 } },
      { key: 'c', count: 2, aggregates: { v: 'n/a' } },
    ];
    expect(combineAggregates('sum', groups, 'v')).toBe(30);
    expect(combineAggregates('count', groups, 'v')).toBe(30);
    expect(combineAggregates('min', groups, 'v')).toBe(10);
    expect(combineAggregates('max', groups, 'v')).toBe(20);
    expect(combineAggregates('avg', groups, 'v')).toBe(17.5);
    expect(combineAggregates(() => 1, groups, 'v')).toBeUndefined();
    expect(combineAggregates(undefined, groups, 'v')).toBeUndefined();
    expect(combineAggregates('sum', [], 'v')).toBeUndefined();
  });
});
